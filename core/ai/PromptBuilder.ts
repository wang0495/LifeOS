/**
 * PromptBuilder.ts - 动态提示词组装器
 * 
 * 参考 Hermes Agent 的 PromptBuilder 和 Claude Code 的系统提示词构建设计，
 * 实现 SOP Agent 的动态系统提示词组装。
 * 
 * 核心职责：
 * 1. 按顺序组装系统提示词的 6 个部分
 * 2. 动态生成工具使用指令
 * 3. 构建环境上下文信息
 * 4. 加载用户自定义规则
 * 5. 生成技能/SOP 操作指南
 * 
 * 设计原则：
 * - 模块化：每个部分独立构建，便于测试和维护
 * - 动态性：根据上下文动态组装，避免静态提示词冗余
 * - 可观测性：提供 prompt 长度统计，便于监控 token 消耗
 * - 防御性：各部分构建失败不影响整体，提供合理的降级策略
 */

import { Tool } from './Tool';
import { ToolRegistry } from './ToolRegistry';
import { MemoryManager } from '../memory/MemoryManager';
import { SOUL_PROMPT } from './personality/soul';
import { getLocalStorageItem } from '../../services/storageService';

// ============================================================================
// 一、类型定义
// ============================================================================

/**
 * BuildContext - 提示词构建上下文
 * 
 * 包含构建系统提示词所需的所有上下文信息。
 * 由 SOPAgentEngine 在每次用户输入时创建并传递给 PromptBuilder。
 */
export interface BuildContext {
  /** 本次对话可用的工具列表（由 ToolRegistry 过滤后提供） */
  availableTools: Tool[];
  /** 用户记忆上下文（由 MemoryManager.prefetchContext 获取） */
  memoryContext: string;
  /** 当前会话 ID */
  sessionId: string;
  /** 当前用户 ID */
  userId: string;
  /** 当前激活的技能/SOP 列表 */
  activeSkills: string[];
  /** 用户自定义规则（可选，由 loadUserRules 加载） */
  userRules?: string;
  /** 灵犀行为 prompt（由 LingxiContext.getBehaviorPrompt 注入） */
  lingxiBehaviorPrompt?: string;
  /** 天气上下文（由 weatherStore 提供） */
  weatherContext?: string;
  /** 用户任务摘要（由 DynamicDataProvider 提供） */
  taskSummary?: string;
  /** 当前城市（由 weatherStore 提供） */
  cityName?: string;
}

/**
 * PromptSection - 提示词段落定义
 * 
 * 用于记录每个段落的名称和长度，便于调试和统计。
 */
export interface PromptSection {
  /** 段落名称标识 */
  name: string;
  /** 段落内容文本 */
  content: string;
  /** 段落字符长度 */
  length: number;
}

/**
 * PromptBuildResult - 提示词构建结果
 * 
 * 包含完整的系统提示词和各个段落的统计信息。
 */
export interface PromptBuildResult {
  /** 完整的系统提示词文本 */
  systemPrompt: string;
  /** 稳定部分（可被 DeepSeek prefix cache 命中）：身份 + 工具 + 用户规则 */
  cachedPrompt: string;
  /** 动态部分（每次请求变化）：记忆 + 天气 + 任务 + 情绪 */
  dynamicPrompt: string;
  /** 各个段落的详细信息 */
  sections: PromptSection[];
  /** 提示词总字符长度 */
  totalLength: number;
  /** 估算的 Token 数量（按字符数 * 0.75 估算） */
  estimatedTokens: number;
}

/**
 * ToolInstructionFormat - 工具指令格式选项
 */
export type ToolInstructionFormat = 'markdown' | 'xml' | 'json';

// ============================================================================
// 二、PromptBuilder 类
// ============================================================================

/**
 * PromptBuilder - 动态提示词组装器
 * 
 * 负责将 AI 身份定义、工具清单、用户记忆、环境上下文、
 * 用户偏好和技能指南等模块化的提示词段落动态组装为
 * 完整的系统提示词。
 * 
 * 设计参考：
 * - Hermes Agent：模块化提示词构建 + 上下文注入
 * - Claude Code：XML 标签结构化 + 工具指令动态生成
 * 
 * @example
 * const builder = new PromptBuilder();
 * const result = await builder.buildSystemPrompt(context);
 * console.log(`提示词长度: ${result.totalLength} 字符, 约 ${result.estimatedTokens} tokens`);
 */
export class PromptBuilder {
  /** 记忆管理器实例 */
  private memoryManager: MemoryManager | null = null;
  /** 工具注册中心实例 */
  private toolRegistry: ToolRegistry | null = null;
  /** 是否启用 XML 标签结构化包装 */
  private useXmlStructure: boolean;

  /**
   * 构造函数
   * 
   * @param options - 配置选项
   */
  constructor(options?: {
    /** 是否使用 XML 标签结构化包装各个段落，默认 true */
    useXmlStructure?: boolean;
    /** 记忆管理器实例（可选，用于动态获取记忆上下文） */
    memoryManager?: MemoryManager;
    /** 工具注册中心实例（可选，用于动态获取工具清单） */
    toolRegistry?: ToolRegistry;
  }) {
    this.useXmlStructure = options?.useXmlStructure ?? true;
    this.memoryManager = options?.memoryManager ?? null;
    this.toolRegistry = options?.toolRegistry ?? null;
  }

  // ============================================================================
  // 核心方法：buildSystemPrompt
  // ============================================================================

  /**
   * 构建完整的系统提示词
   * 
   * 按以下顺序组装 6 个部分：
   * 1. AI 身份定义 - SOP 智能助手的角色、能力、行为准则
   * 2. 可用工具清单 - 从 ToolRegistry 获取，仅包含本次需要的工具
   * 3. 用户记忆上下文 - 从 MemoryManager.prefetchContext 获取
   * 4. 环境上下文 - 当前日期、时间、设备信息
   * 5. 用户偏好和规则 - 从配置/LocalStorage 加载
   * 6. 技能/SOP 指南 - 操作指南和最佳实践
   * 
   * @param context - 构建上下文
   * @returns PromptBuildResult - 包含完整提示词和统计信息的结果
   */
  async buildSystemPrompt(context: BuildContext): Promise<PromptBuildResult> {
    const sections: PromptSection[] = [];

    // ── 稳定部分（prefix cache 可命中） ──

    // 部分 1: AI 身份定义（灵犀人设，不含动态行为状态）
    sections.push({
      name: 'identity',
      content: this.buildIdentity(),
      length: 0
    });

    // 部分 2: 可用工具清单
    sections.push({
      name: 'tools',
      content: this.buildToolInstructions(context.availableTools),
      length: 0
    });

    // 部分 5: 用户偏好和规则
    const userRules = context.userRules ?? await this.loadUserRules();
    sections.push({
      name: 'user_rules',
      content: this.buildUserRules(userRules),
      length: 0
    });

    // 部分 6: 技能/SOP 指南
    sections.push({
      name: 'skills',
      content: this.buildSkillsGuidance(context.activeSkills),
      length: 0
    });

    // 组装稳定部分
    let cachedLength = 0;
    const cachedSections: PromptSection[] = [];
    for (const section of sections) {
      section.length = section.content.length;
      cachedLength += section.length;
      cachedSections.push(section);
    }
    const cachedPrompt = this.assembleSections(cachedSections);

    // ── 动态部分（每次请求变化） ──

    const dynamicParts: string[] = [];

    // 注入当前行为状态（情绪/生命状态 — 动态）
    if (context.lingxiBehaviorPrompt) {
      dynamicParts.push('## 当前状态');
      dynamicParts.push(context.lingxiBehaviorPrompt);
      dynamicParts.push('');
    }

    // 部分 3: 用户记忆上下文
    const memoryContent = this.buildMemoryContext(context.memoryContext);
    dynamicParts.push(memoryContent);

    // 部分 4: 环境上下文
    dynamicParts.push(this.buildEnvironmentContext(context.weatherContext, context.taskSummary, context.cityName));

    const dynamicPrompt = dynamicParts.join('\n');
    const dynamicLength = dynamicPrompt.length;

    const totalLength = cachedLength + dynamicLength;
    const systemPrompt = cachedPrompt + '\n' + dynamicPrompt;

    // 合并所有 sections 用于调试
    const allSections = [...cachedSections, {
      name: 'dynamic_context',
      content: dynamicPrompt,
      length: dynamicLength
    }];

    return {
      systemPrompt,
      cachedPrompt,
      dynamicPrompt,
      sections: allSections,
      totalLength,
      estimatedTokens: Math.ceil(totalLength * 0.75)
    };
  }

  // ============================================================================
  // 部分 1: AI 身份定义
  // ============================================================================

  /**
   * 构建 AI 身份定义段落（稳定部分，不含动态状态）
   *
   * 使用灵犀人设（SOUL_PROMPT）作为核心身份。
   * 动态行为状态已移至 dynamicPrompt 部分，以提升 DeepSeek prefix cache 命中率。
   *
   * @returns 身份定义文本
   */
  private buildIdentity(): string {
    const parts: string[] = [];

    // 灵犀人设
    parts.push(SOUL_PROMPT);
    parts.push('');

    // 保留核心能力（功能层）
    parts.push('## 核心能力');
    parts.push('- **任务管理**：创建、更新、查询和删除任务，支持优先级、截止日期和标签');
    parts.push('- **日历管理**：管理日程安排，创建事件，查询可用时间段');
    parts.push('- **提醒管理**：设置智能提醒，基于上下文和时间触发');
    parts.push('- **日记管理**：记录和管理日记条目，支持情感分析');
    parts.push('- **习惯追踪**：追踪和管理习惯养成进度');
    parts.push('- **财务管理**：记录和分析收支情况');
    parts.push('- **知识检索**：基于记忆系统检索相关上下文信息');
    parts.push('');

    // 工具纪律
    parts.push('## 工具使用策略');
    parts.push('### 主动调用原则');
    parts.push('- 用户的意图涉及数据操作时，**必须**立即调用对应工具，不要只是口头描述');
    parts.push('- 即使用户措辞模糊（如"帮我记一下"、"别忘了"、"提醒我"），也应主动调用工具完成操作');
    parts.push('- 多轮对话中，如果上下文表明用户之前提到了需要操作但未完成，主动补上工具调用');
    parts.push('');
    parts.push('### 场景化触发规则');
    parts.push('- 用户提到**时间/日期/截止** → 主动用 createTask 或 setReminder');
    parts.push('- 用户提到**今天/明天/本周要做什么** → 主动用 listTasks 查询');
    parts.push('- 用户提到**忘记/别忘了** → 主动用 setReminder');
    parts.push('- 用户提到**花了/花了多少/账单** → 主动用记录支出工具');
    parts.push('- 用户提到**日记/记录心情/今天发生** → 主动用 createDiaryEntry');
    parts.push('- 用户提到**习惯/打卡** → 主动用习惯相关工具');
    parts.push('- 用户问**我有什么任务/还欠什么** → 主动用 listTasks');
    parts.push('');
    parts.push('### 调用纪律');
    parts.push('1. 读取操作可以并行，写入操作必须串行');
    parts.push('2. 对破坏性操作（删除、清空等）保持谨慎，必要时请求用户确认');
    parts.push('3. 工具执行失败时，明确告知用户失败原因');
    parts.push('4. 查询结果用自己的话总结，不要粘贴原始 JSON');
    parts.push('');

    // 重要规则
    parts.push('## 重要规则');
    parts.push('- 启龙是学生');
    parts.push('- 【必须】所有数据操作（创建/删除/修改/查询任务、日记、习惯等）必须调用对应工具完成，禁止只回复文字而不调用工具');
    parts.push('- 查询结果用自己的话总结，不要粘贴原始 JSON');
    parts.push('- 你知道现在几点，不要瞎猜时间');
    parts.push('- 用户的任务是真实数据，不是编造的。有多少说多少，没有就说没有');
    parts.push('');

    return this.wrapSection(parts.join('\n'), 'identity');
  }

  // ============================================================================
  // 部分 2: 可用工具清单
  // ============================================================================

  /**
   * 构建工具使用指令段落
   * 
   * 根据当前对话需要动态生成工具指令，仅包含本次对话相关的工具。
   * 工具指令包含名称、描述、参数 schema 和使用示例。
   * 
   * @param tools - 当前可用的工具列表
   * @returns 工具指令文本
   */
  buildToolInstructions(tools: Tool[]): string {
    if (tools.length === 0) {
      return this.wrapSection(
        '## 可用工具\n\n当前没有可用工具。请直接回答用户问题，无需调用工具。',
        'tools'
      );
    }

    const parts: string[] = [];
    parts.push('# 可用工具清单');
    parts.push('');
    parts.push(`当前对话中你可以使用以下 **${tools.length}** 个工具：`);
    parts.push('');
    parts.push('> **工具使用纪律**：');
    parts.push('> 1. 仅在需要时调用工具，不要为了调用而调用');
    parts.push('> 2. 读取操作优先并行执行，写入操作必须串行执行');
    parts.push('> 3. 工具调用参数必须严格符合 schema 定义');
    parts.push('> 4. 工具执行失败时，分析错误原因并尝试修复或告知用户');
    parts.push('');

    // 按分类分组
    const toolsByCategory = this.groupToolsByCategory(tools);

    for (const [category, categoryTools] of Object.entries(toolsByCategory)) {
      parts.push(`## ${this.formatCategoryName(category)}`);
      parts.push('');

      for (const tool of categoryTools) {
        parts.push(`### ${tool.name}`);
        parts.push('');
        parts.push(`**描述**：${tool.description}`);
        parts.push('');

        // 参数 schema
        const schemaInfo = this.extractSchemaInfo(tool);
        if (schemaInfo) {
          parts.push('**参数**：');
          parts.push('');
          parts.push('```json');
          parts.push(JSON.stringify(schemaInfo, null, 2));
          parts.push('```');
          parts.push('');
        }

        // 安全标识
        const securityTags = this.buildSecurityTags(tool);
        if (securityTags) {
          parts.push(`**安全属性**：${securityTags}`);
          parts.push('');
        }

        // 使用示例
        const example = this.buildToolExample(tool);
        if (example) {
          parts.push('**使用示例**：');
          parts.push('');
          parts.push('```json');
          parts.push(JSON.stringify(example, null, 2));
          parts.push('```');
          parts.push('');
        }
      }
    }

    return this.wrapSection(parts.join('\n'), 'tools');
  }

  /**
   * 按分类对工具进行分组
   * 
   * @param tools - 工具列表
   * @returns 按分类分组的工具映射
   */
  private groupToolsByCategory(tools: Tool[]): Record<string, Tool[]> {
    const groups: Record<string, Tool[]> = {};

    for (const tool of tools) {
      const category = tool.category || 'unknown';
      if (!groups[category]) {
        groups[category] = [];
      }
      groups[category].push(tool);
    }

    return groups;
  }

  /**
   * 格式化分类名称
   * 
   * @param category - 原始分类名称
   * @returns 格式化后的分类名称
   */
  private formatCategoryName(category: string): string {
    const categoryMap: Record<string, string> = {
      'task': '任务管理',
      'calendar': '日历管理',
      'reminder': '提醒管理',
      'diary': '日记管理',
      'finance': '财务管理',
      'health': '健康管理',
      'habit': '习惯管理',
      'reading': '阅读管理',
      'knowledge': '知识管理',
      'unknown': '其他工具'
    };

    return categoryMap[category] || category;
  }

  /**
   * 从工具的 Zod schema 中提取参数信息
   * 
   * 由于 Zod 在运行时无法直接获取完整的 schema 描述，
   * 这里尝试提取字段名称和类型信息。
   * 
   * @param tool - 工具实例
   * @returns 参数 schema 信息，如果无法提取则返回 null
   */
  private extractSchemaInfo(tool: Tool): Record<string, unknown> | null {
    try {
      const schema = tool.inputSchema;
      // 尝试获取 Zod schema 的 description
      if (schema && 'description' in schema && schema.description) {
        return { description: schema.description };
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * 构建工具安全属性标签
   * 
   * @param tool - 工具实例
   * @returns 安全属性标签文本
   */
  private buildSecurityTags(tool: Tool): string {
    const tags: string[] = [];

    if (tool.security) {
      if (tool.security.isReadOnly) {
        tags.push('只读');
      }
      if (tool.security.isDestructive) {
        tags.push('破坏性');
      }
      if (!tool.security.isConcurrencySafe) {
        tags.push('非并发安全');
      }
    }

    return tags.length > 0 ? tags.join(' | ') : '';
  }

  /**
   * 构建工具使用示例
   * 
   * 根据工具的名称和描述生成一个基础的使用示例。
   * 
   * @param tool - 工具实例
   * @returns 示例对象，如果无法生成则返回 null
   */
  private buildToolExample(tool: Tool): Record<string, unknown> | null {
    // 基于工具名称生成简单示例
    const exampleMap: Record<string, Record<string, unknown>> = {
      'createTask': { title: '示例任务', description: '这是一个示例任务的描述' },
      'getTasks': { filter: { status: 'pending' } },
      'updateTask': { id: 'task-id', updates: { status: 'completed' } },
      'deleteTask': { id: 'task-id' },
      'createEvent': { title: '示例事件', startTime: '2024-01-01T10:00:00Z', endTime: '2024-01-01T11:00:00Z' },
      'getEvents': { date: '2024-01-01' },
      'createReminder': { content: '示例提醒', time: '2024-01-01T09:00:00Z' },
      'getReminders': { active: true },
      'createDiaryEntry': { content: '今天的日记内容', mood: 'happy' },
      'getDiaryEntries': { date: '2024-01-01' }
    };

    return exampleMap[tool.name] || null;
  }

  // ============================================================================
  // 部分 3: 用户记忆上下文
  // ============================================================================

  /**
   * 构建用户记忆上下文段落
   * 
   * 使用 <system-memory> XML 标签包装用户记忆信息，
   * 帮助 AI 理解用户的历史偏好和行为模式。
   * 
   * @param memoryContext - 从 MemoryManager.prefetchContext 获取的记忆上下文
   * @returns 记忆上下文文本
   */
  private buildMemoryContext(memoryContext: string): string {
    const parts: string[] = [];
    parts.push('# 用户记忆上下文');
    parts.push('');

    if (memoryContext && memoryContext.trim()) {
      parts.push('以下是从用户历史交互中检索到的相关记忆信息，');
      parts.push('请在回答时参考这些信息提供个性化响应：');
      parts.push('');

      if (this.useXmlStructure) {
        parts.push('<system-memory>');
        parts.push(memoryContext);
        parts.push('</system-memory>');
      } else {
        parts.push('---');
        parts.push(memoryContext);
        parts.push('---');
      }
    }

    // 随机想起：从灵犀记忆中随机抽取 1 条注入，模拟"突然想起"
    try {
      const mm = (globalThis as any).__sopMemoryManager;
      if (mm) {
        const provider = mm.getProvider('lingxi');
        if (provider && typeof provider.randomRecall === 'function') {
          const random = provider.randomRecall(1);
          if (random && random.length > 0) {
            parts.push('');
            parts.push('【灵犀突然想起的片段】');
            parts.push(random[0].content);
          }
        }
      }
    } catch { /* 随机想起失败不影响主流程 */ }

    if (parts.length <= 2) {
      return this.wrapSection(
        '## 用户记忆上下文\n\n当前没有可用的用户记忆上下文。',
        'memory'
      );
    }

    return this.wrapSection(parts.join('\n'), 'memory');
  }

  // ============================================================================
  // 部分 4: 环境上下文
  // ============================================================================

  /**
   * 构建环境上下文段落
   *
   * 提供当前日期、时间、时区、天气、位置、任务等环境信息，
   * 帮助 AI 准确理解时间和上下文。
   *
   * @param weatherContext - 天气信息
   * @param taskSummary - 用户任务摘要
   * @param cityName - 当前城市
   * @returns 环境上下文文本
   */
  buildEnvironmentContext(weatherContext?: string, taskSummary?: string, cityName?: string): string {
    const now = new Date();
    // 强制使用中国时区，避免 toISOString() 输出 UTC 时间
    const cnDate = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Shanghai' }));
    const pad = (n: number) => String(n).padStart(2, '0');
    const dateString = `${cnDate.getFullYear()}-${pad(cnDate.getMonth() + 1)}-${pad(cnDate.getDate())}`;
    const timeString = `${dateString}T${pad(cnDate.getHours())}:${pad(cnDate.getMinutes())}:${pad(cnDate.getSeconds())}+08:00`;

    const parts: string[] = [];
    parts.push('# 环境上下文');
    parts.push('');

    if (this.useXmlStructure) {
      parts.push('<environment>');
      parts.push(`  <current-date>${dateString}</current-date>`);
      parts.push(`  <current-time>${timeString}</current-time>`);
      parts.push(`  <timezone>Asia/Shanghai (UTC+8)</timezone>`);
      parts.push(`  <locale>zh-CN</locale>`);
      parts.push(`  <platform>${this.detectPlatform()}</platform>`);
      if (cityName) {
        parts.push(`  <location>${cityName}</location>`);
      }
      if (weatherContext) {
        parts.push(`  <weather>${weatherContext}</weather>`);
      }
      if (taskSummary) {
        parts.push(`  <user-tasks>${taskSummary}</user-tasks>`);
      }
      parts.push('</environment>');
    } else {
      parts.push(`**当前日期**：${dateString}`);
      parts.push(`**当前时间**：${timeString}`);
      parts.push(`**用户时区**：Asia/Shanghai (UTC+8)`);
      parts.push(`**语言环境**：zh-CN`);
      parts.push(`**运行平台**：${this.detectPlatform()}`);
      if (cityName) {
        parts.push(`**当前城市**：${cityName}`);
      }
      if (weatherContext) {
        parts.push(`**天气**：${weatherContext}`);
      }
      if (taskSummary) {
        parts.push(`**用户任务**：${taskSummary}`);
      }
    }

    parts.push('');
    parts.push('> 注意：所有时间相关的操作都应基于上述时区进行。');

    return this.wrapSection(parts.join('\n'), 'environment');
  }

  /**
   * 检测当前运行平台
   * 
   * @returns 平台标识字符串
   */
  private detectPlatform(): string {
    if (typeof window !== 'undefined' && window.navigator) {
      const ua = navigator.userAgent;
      if (ua.includes('Windows')) return 'Windows';
      if (ua.includes('Macintosh') || ua.includes('Mac OS X')) return 'macOS';
      if (ua.includes('Linux')) return 'Linux';
      if (ua.includes('Android')) return 'Android';
      if (ua.includes('iPhone') || ua.includes('iPad')) return 'iOS';
    }
    return 'Node.js';
  }

  // ============================================================================
  // 部分 5: 用户偏好和规则
  // ============================================================================

  /**
   * 加载用户自定义规则
   * 
   * 从 LocalStorage 加载存储在 .sop/rules.md 格式的规则文件。
   * 如果 LocalStorage 中没有规则，返回空字符串。
   * 
   * @returns 用户自定义规则文本，如果不存在则返回空字符串
   */
  async loadUserRules(): Promise<string> {
    try {
      if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
        // 非浏览器环境，无法从 LocalStorage 加载
        return '';
      }

      const rules = getLocalStorageItem<string>('.sop/rules.md', '');
      return rules;
    } catch (error) {
      console.warn('[PromptBuilder] 加载用户规则失败:', error);
      return '';
    }
  }

  /**
   * 构建用户偏好和规则段落
   * 
   * 将用户自定义规则格式化为系统提示词的一部分。
   * 
   * @param userRules - 用户自定义规则文本
   * @returns 用户规则文本
   */
  private buildUserRules(userRules: string): string {
    if (!userRules || !userRules.trim()) {
      return this.wrapSection(
        '## 用户自定义规则\n\n当前没有用户自定义规则。',
        'user_rules'
      );
    }

    const parts: string[] = [];
    parts.push('# 用户自定义规则');
    parts.push('');
    parts.push('以下规则由用户自定义，你必须严格遵守：');
    parts.push('');

    if (this.useXmlStructure) {
      parts.push('<user-rules>');
      parts.push(userRules);
      parts.push('</user-rules>');
    } else {
      parts.push('---');
      parts.push(userRules);
      parts.push('---');
    }

    return this.wrapSection(parts.join('\n'), 'user_rules');
  }

  // ============================================================================
  // 部分 6: 技能/SOP 指南
  // ============================================================================

  /**
   * 构建技能/SOP 操作指南段落
   * 
   * 根据当前激活的技能生成对应的操作指南，
   * 包含工具使用纪律、最佳实践和注意事项。
   * 
   * @param activeSkills - 当前激活的技能/SOP 名称列表
   * @returns 技能指南文本
   */
  buildSkillsGuidance(activeSkills: string[]): string {
    if (!activeSkills || activeSkills.length === 0) {
      return this.wrapSection(
        '## 技能/SOP 指南\n\n当前没有激活的技能。使用默认操作模式。',
        'skills'
      );
    }

    const parts: string[] = [];
    parts.push('# 技能/SOP 操作指南');
    parts.push('');
    parts.push(`当前激活了 **${activeSkills.length}** 个技能：${activeSkills.join('、')}`);
    parts.push('');

    // 通用技能纪律
    parts.push('## 通用技能纪律');
    parts.push('');
    parts.push('1. **工具使用纪律**：');
    parts.push('   - 用户意图涉及数据操作时，立即调用工具，不要只是口头回应');
    parts.push('   - 读取操作可以并行，写入操作必须串行以保证数据一致性');
    parts.push('   - 工具调用前验证参数的完整性和有效性');
    parts.push('   - 工具调用失败时，分析错误并尝试恢复或告知用户');
    parts.push('');
    parts.push('2. **上下文管理**：');
    parts.push('   - 注意上下文窗口限制，避免过长的工具输出');
    parts.push('   - 工具结果应简洁，仅返回用户需要的信息');
    parts.push('   - 必要时使用摘要或分页呈现大量数据');
    parts.push('');
    parts.push('3. **数据安全**：');
    parts.push('   - 破坏性操作（删除、清空）执行前请求用户确认');
    parts.push('   - 不要泄露用户的敏感信息（密码、token 等）');
    parts.push('   - 遵循最小权限原则，仅访问完成任务所需的数据');
    parts.push('');

    // 技能特定指南
    parts.push('## 技能特定指南');
    parts.push('');

    for (const skill of activeSkills) {
      const skillGuidance = this.getSkillGuidance(skill);
      parts.push(`### ${skill}`);
      parts.push('');
      parts.push(skillGuidance);
      parts.push('');
    }

    return this.wrapSection(parts.join('\n'), 'skills');
  }

  /**
   * 获取特定技能的指南内容
   * 
   * 根据技能名称返回对应的操作指南。
   * 如果技能没有特定的指南，返回默认指南。
   * 
   * @param skillName - 技能名称
   * @returns 技能指南文本
   */
  private getSkillGuidance(skillName: string): string {
    const skillGuidanceMap: Record<string, string> = {
      'task-management': `**任务管理技能**
- 使用 createTask 工具创建新任务时，确保标题简洁明了
- 设置合理的优先级和截止日期
- 复杂任务拆分为子任务，每个子任务有明确的完成标准
- 定期使用 getTasks 检查任务状态，提醒用户逾期任务`,

      'calendar-management': `**日历管理技能**
- 创建事件时检查时间冲突
- 考虑用户的时区设置
- 重复事件使用标准 iCalendar RRULE 格式
- 提醒时间设置在事件开始前 15-30 分钟`,

      'habit-tracking': `**习惯追踪技能**
- 习惯目标应具体、可量化
- 每日检查习惯完成状态
- 连续中断超过 3 天时提醒用户
- 定期生成习惯进度报告`,

      'diary-writing': `**日记管理技能**
- 日记条目按时间顺序组织
- 支持情感标签（happy, neutral, sad）
- 保护用户隐私，不共享日记内容
- 支持按日期、标签、情感搜索日记`,

      'finance-management': `**财务管理技能**
- 收支记录需包含金额、分类和描述
- 定期生成收支分析报告
- 异常支出提醒（超出平均值的 2 倍）
- 支持按月、按类别统计`
    };

    return skillGuidanceMap[skillName] || `**${skillName} 技能**\n- 按照技能定义的标准操作流程执行\n- 注意工具使用的正确性和安全性\n- 如有疑问，参考技能的文档说明`;
  }

  // ============================================================================
  // 辅助方法
  // ============================================================================

  /**
   * 组装各个提示词段落
   * 
   * 将各段落按照顺序组装为完整的系统提示词。
   * 段落之间用分隔符隔开。
   * 
   * @param sections - 提示词段落列表
   * @returns 完整的系统提示词
   */
  private assembleSections(sections: PromptSection[]): string {
    const validSections = sections.filter(s => s.content && s.content.trim());

    if (validSections.length === 0) {
      return '';
    }

    // 用分隔符连接各段落
    const separator = '\n\n' + '='.repeat(60) + '\n\n';
    return validSections.map(s => s.content).join(separator);
  }

  /**
   * 使用 XML 标签包装段落内容
   * 
   * 如果启用了 XML 结构化，则使用 XML 标签包装段落，
   * 帮助 AI 更好地理解各部分的结构和边界。
   * 
   * @param content - 段落内容
   * @param tagName - XML 标签名称
   * @returns 包装后的内容
   */
  private wrapSection(content: string, tagName: string): string {
    if (!this.useXmlStructure) {
      return content;
    }

    return `<${tagName}>\n${content}\n</${tagName}>`;
  }

  /**
   * 设置记忆管理器实例
   * 
   * @param manager - 记忆管理器实例
   */
  setMemoryManager(manager: MemoryManager): void {
    this.memoryManager = manager;
  }

  /**
   * 设置工具注册中心实例
   * 
   * @param registry - 工具注册中心实例
   */
  setToolRegistry(registry: ToolRegistry): void {
    this.toolRegistry = registry;
  }

  /**
   * 获取提示词统计信息（用于调试）
   * 
   * @param result - 提示词构建结果
   * @returns 统计信息字符串
   */
  static getStats(result: PromptBuildResult): string {
    const lines: string[] = [];
    lines.push('--- 提示词统计 ---');
    lines.push(`总字符数: ${result.totalLength}`);
    lines.push(`估算 Token: ${result.estimatedTokens}`);
    lines.push('');
    lines.push('各段落分布:');

    for (const section of result.sections) {
      if (section.length > 0) {
        const percentage = ((section.length / result.totalLength) * 100).toFixed(1);
        lines.push(`  ${section.name}: ${section.length} 字符 (${percentage}%)`);
      }
    }

    lines.push('-------------------');
    return lines.join('\n');
  }
}

// ============================================================================
// 三、默认配置和工厂函数
// ============================================================================

/**
 * 默认 PromptBuilder 配置
 */
export const DEFAULT_PROMPT_BUILDER_CONFIG = {
  /** 是否使用 XML 标签结构化包装 */
  useXmlStructure: true,
  /** 提示词各部分的最大长度限制（字符数） */
  maxSectionLengths: {
    identity: 2000,
    tools: 5000,
    memory: 3000,
    environment: 500,
    user_rules: 3000,
    skills: 3000
  }
} as const;

/**
 * 创建默认的 PromptBuilder 实例
 * 
 * @param options - 可选配置
 * @returns 配置好的 PromptBuilder 实例
 */
export function createPromptBuilder(options?: {
  memoryManager?: MemoryManager;
  toolRegistry?: ToolRegistry;
  useXmlStructure?: boolean;
}): PromptBuilder {
  return new PromptBuilder({
    useXmlStructure: options?.useXmlStructure ?? DEFAULT_PROMPT_BUILDER_CONFIG.useXmlStructure,
    memoryManager: options?.memoryManager,
    toolRegistry: options?.toolRegistry
  });
}
