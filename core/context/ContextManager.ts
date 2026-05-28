/**
 * ContextManager.ts - SOP 项目上下文管理器
 *
 * 实现渐进式压缩流水线（参考 Claude Code 五级压缩设计）：
 *   Level 1: applyToolResultBudget()  - 工具结果预算裁剪
 *   Level 2: microCompact()          - 微压缩（清理旧工具结果）
 *   Level 3: contextCollapse()       - 上下文折叠（投影式只读摘要）
 *   Level 4: autoCompact()           - 自动全量压缩（Fork 子 AI 生成摘要）
 *
 * 核心设计：
 *   - 锚点策略：用最近一次 AI 响应的精确 usage + 粗略估算增量
 *   - 四级压缩按需渐进执行，仅上一级不足时才进入下一级
 *   - prepareContext() 在 Agent Loop 每次调用 AI 前执行
 */

import { Message } from '../ai/SOPAgentLoop';
import { getLocalStorageItem, setLocalStorageItem, removeLocalStorageItem, clearLocalStorage } from '../../services/storageService';

// ============================================================================
// 一、枚举与类型定义
// ============================================================================

/**
 * 上下文压缩策略枚举
 * 对应四级渐进式压缩
 */
export enum ContextCompressionStrategy {
  /** 无压缩 */
  none = 'none',
  /** 微压缩：清理旧工具结果 */
  micro = 'micro',
  /** 上下文折叠：投影式只读摘要 */
  collapse = 'collapse',
  /** 全量压缩：Fork 子 AI 生成摘要 */
  full = 'full',
}

/**
 * 工具结果预算配置
 */
export interface ToolResultBudgetConfig {
  /** 工具结果字符数上限，超过则持久化到 LocalStorage */
  maxToolResultChars: number;
  /** 上下文中保留的预览字符数 */
  previewChars: number;
}

/**
 * 微压缩配置
 */
export interface MicroCompactConfig {
  /** 可压缩工具结果保留数量（最近的 N 个） */
  keepRecentResults: number;
  /** 可压缩工具结果占位符文本 */
  placeholderText: string;
}

/**
 * 折叠摘要存储条目
 */
export interface CollapseSummaryEntry {
  /** 原始消息范围起始索引 */
  startIndex: number;
  /** 原始消息范围结束索引（不含） */
  endIndex: number;
  /** 摘要文本 */
  summary: string;
  /** 创建时间戳 */
  createdAt: number;
}

/**
 * 折叠配置
 */
export interface CollapseConfig {
  /** 保留不折叠的最近消息数 */
  keepRecentMessages: number;
  /** 摘要存储键前缀 */
  summaryStorePrefix: string;
}

/**
 * 全量压缩配置
 */
export interface AutoCompactConfig {
  /** 快速/便宜模型标识（用于 Fork 子 AI） */
  fastModelId: string;
  /** 压缩系统提示词 */
  compactSystemPrompt: string;
  /** 压缩后保留的最近读取文件数 */
  keepRecentFiles: number;
  /** 压缩后保留的激活技能数 */
  keepActiveSkills: number;
}

/**
 * ContextManager 全局配置
 */
export interface ContextManagerConfig {
  /** 模型上下文窗口大小（tokens） */
  contextWindow: number;
  /** 为摘要预留的空间（tokens） */
  reservedForSummary: number;
  /** 缓冲余量（tokens） */
  buffer: number;
  /** 锚点精确 token 数（最近一次 AI 响应的 usage） */
  anchorTokens: number | null;
  /** 工具结果预算配置 */
  toolResultBudget: ToolResultBudgetConfig;
  /** 微压缩配置 */
  microCompact: MicroCompactConfig;
  /** 折叠配置 */
  collapse: CollapseConfig;
  /** 全量压缩配置 */
  autoCompact: AutoCompactConfig;
}

/**
 * Token 锚点信息
 */
export interface TokenAnchor {
  /** 锚点消息索引（最近一次 AI 响应的消息位置） */
  messageIndex: number;
  /** 锚点精确 token 数 */
  exactTokens: number;
  /** 锚点之前消息的估算 token 数 */
  precedingEstimatedTokens: number;
}

/**
 * 压缩结果
 */
export interface CompressionResult {
  /** 应用的压缩策略 */
  strategy: ContextCompressionStrategy;
  /** 释放的 token 数 */
  tokensFreed: number;
  /** 压缩后的消息列表 */
  messages: Message[];
  /** 是否成功 */
  success: boolean;
}

/**
 * 上下文准备结果
 */
export interface PreparedContext {
  /** 准备后的消息列表 */
  messages: Message[];
  /** 当前 token 估算 */
  estimatedTokens: number;
  /** 应用的最终压缩策略 */
  appliedStrategy: ContextCompressionStrategy;
  /** 各阶段压缩结果 */
  compressionResults: CompressionResult[];
}

// ============================================================================
// 二、默认配置
// ============================================================================

const DEFAULT_TOOL_RESULT_BUDGET: ToolResultBudgetConfig = {
  maxToolResultChars: 10000,
  previewChars: 2000,
};

const DEFAULT_MICRO_COMPACT: MicroCompactConfig = {
  keepRecentResults: 3,
  placeholderText: '[旧工具结果已清理]',
};

const DEFAULT_COLLAPSE: CollapseConfig = {
  keepRecentMessages: 10,
  summaryStorePrefix: 'ctx_collapse_',
};

const DEFAULT_AUTO_COMPACT: AutoCompactConfig = {
  fastModelId: 'fast-model',
  compactSystemPrompt:
    '你是一个对话摘要助手。请将以下对话历史压缩为简洁的摘要，保留关键决策、工具调用结果和用户意图。',
  keepRecentFiles: 5,
  keepActiveSkills: 3,
};

const DEFAULT_CONFIG: ContextManagerConfig = {
  contextWindow: 200000,
  reservedForSummary: 20000,
  buffer: 13000,
  anchorTokens: null,
  toolResultBudget: DEFAULT_TOOL_RESULT_BUDGET,
  microCompact: DEFAULT_MICRO_COMPACT,
  collapse: DEFAULT_COLLAPSE,
  autoCompact: DEFAULT_AUTO_COMPACT,
};

// ============================================================================
// 三、摘要存储（模拟 LocalStorage 接口，适配浏览器/Node 环境）
// ============================================================================

/**
 * 摘要存储接口
 * 用于存储折叠摘要和持久化的工具结果
 */
export interface SummaryStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  clear(): void;
  keys(): string[];
}

/**
 * 浏览器 LocalStorage 摘要存储实现
 */
export class BrowserSummaryStore implements SummaryStore {
  get(key: string): string | null {
    try {
      return getLocalStorageItem<string | null>(key, null);
    } catch {
      return null;
    }
  }

  set(key: string, value: string): void {
    try {
      setLocalStorageItem(key, value);
    } catch (e) {
      console.warn('[ContextManager] LocalStorage 写入失败:', e);
    }
  }

  remove(key: string): void {
    try {
      removeLocalStorageItem(key);
    } catch {
      // 忽略删除失败
    }
  }

  clear(): void {
    try {
      clearLocalStorage();
    } catch {
      // 忽略清理失败
    }
  }

  keys(): string[] {
    try {
      return Object.keys(localStorage);
    } catch {
      return [];
    }
  }
}

/**
 * 内存摘要存储（Node 环境或测试环境）
 */
export class InMemorySummaryStore implements SummaryStore {
  private store: Map<string, string> = new Map();

  get(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  set(key: string, value: string): void {
    this.store.set(key, value);
  }

  remove(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  keys(): string[] {
    return Array.from(this.store.keys());
  }
}

// ============================================================================
// 四、ContextManager 核心类
// ============================================================================

/**
 * ContextManager - 上下文管理器（渐进式压缩流水线）
 *
 * 单例模式，提供四级渐进式压缩：
 *   Level 1: applyToolResultBudget() - 工具结果预算裁剪
 *   Level 2: microCompact()          - 微压缩（纯本地操作）
 *   Level 3: contextCollapse()       - 上下文折叠（投影式只读视图）
 *   Level 4: autoCompact()           - 自动全量压缩（Fork 子 AI）
 *
 * 在 Agent Loop 每次调用 AI 前，通过 prepareContext() 依次检查并执行压缩。
 */
export class ContextManager {
  private static instance: ContextManager | null = null;

  /** 配置 */
  private config: ContextManagerConfig;
  /** 摘要存储 */
  private store: SummaryStore;
  /** Token 锚点 */
  private anchor: TokenAnchor | null = null;
  /** 折叠摘要缓存 */
  private collapseSummaries: CollapseSummaryEntry[] = [];
  /** 最近读取的文件缓存 */
  private recentFiles: string[] = [];
  /** 激活的技能缓存 */
  private activeSkills: string[] = [];
  /** 工具结果持久化计数器 */
  private persistedToolResultCounter: number = 0;

  /**
   * 私有构造函数
   */
  private constructor(config?: Partial<ContextManagerConfig>, store?: SummaryStore) {
    this.config = {
      contextWindow: config?.contextWindow ?? DEFAULT_CONFIG.contextWindow,
      reservedForSummary: config?.reservedForSummary ?? DEFAULT_CONFIG.reservedForSummary,
      buffer: config?.buffer ?? DEFAULT_CONFIG.buffer,
      anchorTokens: config?.anchorTokens ?? DEFAULT_CONFIG.anchorTokens,
      toolResultBudget: config?.toolResultBudget ?? DEFAULT_TOOL_RESULT_BUDGET,
      microCompact: config?.microCompact ?? DEFAULT_MICRO_COMPACT,
      collapse: config?.collapse ?? DEFAULT_COLLAPSE,
      autoCompact: config?.autoCompact ?? DEFAULT_AUTO_COMPACT,
    };

    // 根据运行环境选择合适的摘要存储
    this.store =
      store ??
      (typeof localStorage !== 'undefined'
        ? new BrowserSummaryStore()
        : new InMemorySummaryStore());
  }

  /**
   * 获取 ContextManager 单例实例
   */
  static getInstance(config?: Partial<ContextManagerConfig>, store?: SummaryStore): ContextManager {
    if (!ContextManager.instance) {
      ContextManager.instance = new ContextManager(config, store);
    }
    return ContextManager.instance;
  }

  /**
   * 重置单例实例（用于测试）
   */
  static resetInstance(): void {
    ContextManager.instance = null;
  }

  /**
   * 获取当前配置
   */
  getConfig(): Readonly<ContextManagerConfig> {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(partial: Partial<ContextManagerConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  // ============================================================================
  // Token 估算
  // ============================================================================

  /**
   * 基础 Token 估算：字符数 * 0.75
   *
   * @param text - 要估算的文本
   * @returns 估算的 Token 数量
   */
  private estimateTokensRaw(text: string): number {
    if (!text) return 0;
    return Math.ceil(text.length * 0.75);
  }

  /**
   * 计算单条消息的 Token 估算值
   *
   * @param message - 消息对象
   * @returns Token 数量
   */
  private estimateMessageTokens(message: Message): number {
    let tokens = this.estimateTokensRaw(message.content);
    if (message.tool_use_input) {
      tokens += this.estimateTokensRaw(JSON.stringify(message.tool_use_input));
    }
    // 额外元数据开销
    tokens += 10; // role + tool_call_id 等固定开销
    return tokens;
  }

  /**
   * 计算消息数组的总 Token 估算值
   *
   * 锚点策略：
   *   - 如果存在锚点（最近一次 AI 响应的精确 usage），
   *     则使用锚点精确值 + 锚点之后消息的粗略估算
   *   - 无锚点时全部使用字符数 * 0.75 估算
   *
   * @param messages - 消息数组
   * @returns 估算的 Token 总数
   */
  estimateTokens(messages: Message[]): number {
    if (messages.length === 0) return 0;

    // 有锚点时使用锚点策略
    if (this.anchor && this.anchor.messageIndex < messages.length) {
      const anchorIdx = this.anchor.messageIndex;
      // 锚点精确 token 数 = 锚点前估算 + 锚点精确值
      const anchorTotal = this.anchor.precedingEstimatedTokens + this.anchor.exactTokens;

      // 计算锚点之后的增量
      let deltaTokens = 0;
      for (let i = anchorIdx + 1; i < messages.length; i++) {
        deltaTokens += this.estimateMessageTokens(messages[i]);
      }

      return anchorTotal + deltaTokens;
    }

    // 无锚点时全部粗略估算
    let total = 0;
    for (const msg of messages) {
      total += this.estimateMessageTokens(msg);
    }
    return total;
  }

  /**
   * 设置 Token 锚点
   *
   * 在每次收到 AI 响应的精确 usage 后调用，用于后续估算校准。
   *
   * @param messageIndex - 锚点消息在消息数组中的索引
   * @param exactTokens  - 锚点消息的精确 token 数（来自 API 返回的 usage）
   */
  setTokenAnchor(messageIndex: number, exactTokens: number, messages: Message[]): void {
    // 计算锚点之前消息的估算值
    let precedingTokens = 0;
    for (let i = 0; i < messageIndex; i++) {
      precedingTokens += this.estimateMessageTokens(messages[i]);
    }

    this.anchor = {
      messageIndex,
      exactTokens,
      precedingEstimatedTokens: precedingTokens,
    };
  }

  /**
   * 清除 Token 锚点
   */
  clearTokenAnchor(): void {
    this.anchor = null;
  }

  // ============================================================================
  // 压缩触发判断
  // ============================================================================

  /**
   * 计算有效上下文窗口
   *
   * 有效窗口 = contextWindow - reservedForSummary
   */
  private getEffectiveWindow(): number {
    return this.config.contextWindow - this.config.reservedForSummary;
  }

  /**
   * 计算压缩阈值
   *
   * 阈值 = effectiveWindow - buffer
   * buffer 默认为 13000 tokens，为即将到来的 AI 响应预留空间
   */
  private getCompressThreshold(): number {
    return this.getEffectiveWindow() - this.config.buffer;
  }

  /**
   * 判断是否需要压缩
   *
   * @param messages  - 当前消息列表
   * @param threshold - 自定义阈值（可选，默认使用计算值）
   * @returns 是否需要压缩
   */
  shouldCompress(messages: Message[], threshold?: number): boolean {
    const currentTokens = this.estimateTokens(messages);
    const effectiveThreshold = threshold ?? this.getCompressThreshold();
    return currentTokens >= effectiveThreshold;
  }

  /**
   * 获取当前 Token 使用百分比
   */
  getTokenUsagePercent(messages: Message[]): number {
    const currentTokens = this.estimateTokens(messages);
    return Math.min(100, (currentTokens / this.config.contextWindow) * 100);
  }

  // ============================================================================
  // Level 1: 工具结果预算裁剪
  // ============================================================================

  /**
   * Level 1: 工具结果预算裁剪
   *
   * 策略：
   *   - 大工具结果（超过 maxToolResultChars 字符）持久化到 LocalStorage
   *   - 上下文中只保留预览（前 previewChars 字符）
   *   - 返回裁剪后的消息列表
   *
   * 这是最轻量的压缩级别，仅修改 tool_result 消息的内容。
   *
   * @param messages - 原始消息列表
   * @returns 裁剪后的消息列表
   */
  applyToolResultBudget(messages: Message[]): Message[] {
    const { maxToolResultChars, previewChars } = this.config.toolResultBudget;
    const result: Message[] = [];

    for (const msg of messages) {
      if (msg.role === 'tool_result' && msg.content.length > maxToolResultChars) {
        // 持久化完整工具结果到存储
        const persistKey = `${this.config.collapse.summaryStorePrefix}tool_result_${++this.persistedToolResultCounter}`;
        this.store.set(persistKey, msg.content);

        // 仅保留预览部分
        const preview =
          msg.content.substring(0, previewChars) +
          `\n\n... [工具结果已裁剪，完整内容已持久化，键: ${persistKey}]`;

        result.push({
          ...msg,
          content: preview,
        });
      } else {
        result.push(msg);
      }
    }

    return result;
  }

  // ============================================================================
  // Level 2: 微压缩（microCompact）
  // ============================================================================

  /**
   * Level 2: 微压缩 - 清理旧工具结果
   *
   * 策略：
   *   - 保留最近 N 个可压缩工具的结果（keepRecentResults）
   *   - 将旧结果替换为占位符 "[旧工具结果已清理]"
   *   - 不调用 API，纯本地操作
   *
   * 此级别不修改原始消息结构，仅替换内容。
   *
   * @param messages - 已执行 Level 1 压缩后的消息列表
   * @returns 微压缩后的消息列表
   */
  microCompact(messages: Message[]): Message[] {
    const { keepRecentResults, placeholderText } = this.config.microCompact;

    // 收集所有 tool_result 消息的索引
    const toolResultIndices: number[] = [];
    messages.forEach((msg, idx) => {
      if (msg.role === 'tool_result') {
        toolResultIndices.push(idx);
      }
    });

    // 如果 tool_result 数量未超过保留阈值，无需压缩
    if (toolResultIndices.length <= keepRecentResults) {
      return [...messages];
    }

    // 计算需要清理的数量
    const cleanupCount = toolResultIndices.length - keepRecentResults;
    const indicesToCleanup = toolResultIndices.slice(0, cleanupCount);

    // 创建新数组（不修改原始消息）
    const result = [...messages];

    for (const idx of indicesToCleanup) {
      result[idx] = {
        ...result[idx],
        content: placeholderText,
      };
    }

    return result;
  }

  // ============================================================================
  // Level 3: 上下文折叠（contextCollapse）
  // ============================================================================

  /**
   * Level 3: 上下文折叠 - 投影式只读视图
   *
   * 策略：
   *   - 不修改原始消息
   *   - 将不重要的早期消息替换为摘要
   *   - 摘要存储在独立的 collapseStore 中
   *   - 保留最近的 keepRecentMessages 条消息不被折叠
   *
   * 此级别生成一个"投影"视图，原始消息保持不变，
   * 折叠摘要持久化到存储中以便后续检索。
   *
   * @param messages  - 已执行 Level 2 压缩后的消息列表
   * @param forceSummary - 强制使用的摘要文本（可选，用于外部提供摘要）
   * @returns 折叠后的投影消息视图
   */
  contextCollapse(messages: Message[], forceSummary?: string): Message[] {
    const { keepRecentMessages, summaryStorePrefix } = this.config.collapse;

    // 保留系统提示和最近的消息
    const systemMessages = messages.filter((m) => m.role === 'system');
    const nonSystemMessages = messages.filter((m) => m.role !== 'system');

    // 如果消息数量未超过保留阈值，无需折叠
    if (nonSystemMessages.length <= keepRecentMessages) {
      return [...messages];
    }

    // 计算需要折叠的消息数量
    const collapseCount = nonSystemMessages.length - keepRecentMessages;
    const messagesToCollapse = nonSystemMessages.slice(0, collapseCount);
    const messagesToKeep = nonSystemMessages.slice(collapseCount);

    // 生成摘要（简单拼接 + 截断，实际场景中可由外部提供）
    let summary: string;
    if (forceSummary) {
      summary = forceSummary;
    } else {
      summary = this.generateLocalSummary(messagesToCollapse);
    }

    // 存储摘要到 collapseStore
    const summaryKey = `${summaryStorePrefix}collapse_${Date.now()}`;
    const entry: CollapseSummaryEntry = {
      startIndex: 0,
      endIndex: collapseCount,
      summary: summary,
      createdAt: Date.now(),
    };
    this.store.set(summaryKey, JSON.stringify(entry));
    this.collapseSummaries.push(entry);

    // 构建投影视图
    const collapsedMessage: Message = {
      role: 'assistant',
      content: `📋 [上下文折叠摘要]\n\n${summary}\n\n[共折叠 ${collapseCount} 条早期消息，完整摘要键: ${summaryKey}]`,
      timestamp: Date.now(),
    };

    return [...systemMessages, collapsedMessage, ...messagesToKeep];
  }

  /**
   * 生成本地摘要（简单启发式）
   *
   * @param messages - 需要折叠的消息列表
   * @returns 摘要文本
   */
  private generateLocalSummary(messages: Message[]): string {
    if (messages.length === 0) return '无消息需要折叠。';

    const parts: string[] = [];
    let userTurnCount = 0;
    let toolCallCount = 0;

    for (const msg of messages) {
      switch (msg.role) {
        case 'user':
          userTurnCount++;
          // 提取用户消息的前 80 个字符作为摘要
          const preview =
            msg.content.length > 80 ? msg.content.substring(0, 80) + '...' : msg.content;
          parts.push(`用户: "${preview}"`);
          break;
        case 'tool_use':
          toolCallCount++;
          if (msg.tool_use_name) {
            parts.push(`工具调用: ${msg.tool_use_name}`);
          }
          break;
        case 'assistant':
          if (msg.content && msg.content.trim()) {
            const preview =
              msg.content.length > 60 ? msg.content.substring(0, 60) + '...' : msg.content;
            parts.push(`AI: "${preview}"`);
          }
          break;
        default:
          break;
      }
    }

    // 如果摘要太长，截断并附加说明
    let summary = parts.join('\n');
    if (summary.length > 500) {
      summary = summary.substring(0, 500) + '\n... (摘要已截断)';
    }

    return `折叠了 ${messages.length} 条消息（${userTurnCount} 轮用户对话，${toolCallCount} 次工具调用）：\n${summary}`;
  }

  // ============================================================================
  // Level 4: 自动全量压缩（autoCompact）
  // ============================================================================

  /**
   * Level 4: 自动全量压缩
   *
   * 策略：
   *   - 当 Token 使用量 >= 阈值时触发
   *   - Fork 子 AI 使用快速/便宜的模型生成对话摘要
   *   - 压缩后保留最近读取的文件和激活的技能
   *
   * 此级别需要外部提供 AI 摘要生成函数。
   *
   * @param messages          - 已执行 Level 3 压缩后的消息列表
   * @param aiCompactFunction - 外部 AI 摘要生成函数（可选）
   *                            签名: (messages: Message[], modelId: string, prompt: string) => Promise<string>
   * @returns 全量压缩后的消息列表
   */
  async autoCompact(
    messages: Message[],
    aiCompactFunction?: (
      messages: Message[],
      modelId: string,
      prompt: string,
    ) => Promise<string>,
  ): Promise<Message[]> {
    const { fastModelId, compactSystemPrompt, keepRecentFiles, keepActiveSkills } =
      this.config.autoCompact;

    // 分离系统消息和非系统消息
    const systemMessages = messages.filter((m) => m.role === 'system');
    const nonSystemMessages = messages.filter((m) => m.role !== 'system');

    // 如果消息数量太少，无需全量压缩
    if (nonSystemMessages.length <= 5) {
      return [...messages];
    }

    // 构建需要摘要的消息范围（保留最近的部分消息）
    const keepCount = Math.min(5, Math.floor(nonSystemMessages.length * 0.3));
    const messagesToSummarize = nonSystemMessages.slice(0, -keepCount);
    const messagesToKeep = nonSystemMessages.slice(-keepCount);

    let summary: string;

    if (aiCompactFunction) {
      try {
        // Fork 子 AI 生成摘要
        summary = await aiCompactFunction(
          messagesToSummarize,
          fastModelId,
          compactSystemPrompt,
        );
      } catch (error) {
        console.warn('[ContextManager] AI 全量压缩失败，降级为本地摘要:', error);
        summary = this.generateLocalSummary(messagesToSummarize);
      }
    } else {
      // 无外部函数时使用本地摘要
      summary = this.generateLocalSummary(messagesToSummarize);
    }

    // 保留最近读取的文件信息
    const filesInfo =
      this.recentFiles.length > 0
        ? `\n\n📁 [最近读取的文件]\n${this.recentFiles.slice(-keepRecentFiles).join('\n')}`
        : '';

    // 保留激活的技能信息
    const skillsInfo =
      this.activeSkills.length > 0
        ? `\n\n🔧 [激活的技能]\n${this.activeSkills.slice(-keepActiveSkills).join('\n')}`
        : '';

    // 构建压缩后的消息
    const compactedMessage: Message = {
      role: 'assistant',
      content:
        `📦 [全量上下文摘要]\n\n${summary}${filesInfo}${skillsInfo}\n\n[共压缩 ${messagesToSummarize.length} 条消息]`,
      timestamp: Date.now(),
    };

    // 更新 Token 锚点
    const compactedMessages = [...systemMessages, compactedMessage, ...messagesToKeep];
    const anchorIndex = systemMessages.length; // 摘要消息的索引
    // 摘要的 token 估算（精确值需要 API 返回，这里用估算）
    const summaryTokens = this.estimateMessageTokens(compactedMessage);

    this.anchor = {
      messageIndex: anchorIndex,
      exactTokens: summaryTokens,
      precedingEstimatedTokens: systemMessages.reduce(
        (sum, m) => sum + this.estimateMessageTokens(m),
        0,
      ),
    };

    return compactedMessages;
  }

  // ============================================================================
  // 辅助方法：设置最近读取的文件和激活的技能
  // ============================================================================

  /**
   * 记录最近读取的文件
   */
  addRecentFile(filePath: string): void {
    // 去重并追加
    this.recentFiles = this.recentFiles.filter((f) => f !== filePath);
    this.recentFiles.push(filePath);
    // 只保留最近的 20 条
    if (this.recentFiles.length > 20) {
      this.recentFiles = this.recentFiles.slice(-20);
    }
  }

  /**
   * 记录激活的技能
   */
  addActiveSkill(skillName: string): void {
    this.activeSkills = this.activeSkills.filter((s) => s !== skillName);
    this.activeSkills.push(skillName);
    // 只保留最近的 10 个
    if (this.activeSkills.length > 10) {
      this.activeSkills = this.activeSkills.slice(-10);
    }
  }

  /**
   * 获取最近读取的文件
   */
  getRecentFiles(): ReadonlyArray<string> {
    return [...this.recentFiles];
  }

  /**
   * 获取激活的技能
   */
  getActiveSkills(): ReadonlyArray<string> {
    return [...this.activeSkills];
  }

  // ============================================================================
  // prepareContext() - Agent Loop 调用 AI 前的上下文准备
  // ============================================================================

  /**
   * prepareContext - 准备发送给 AI 的上下文
   *
   * 在 Agent Loop 每次调用 AI 前执行：
   *   1. 判断是否需要压缩
   *   2. 依次检查并执行压缩级别（Level 1 -> Level 2 -> Level 3 -> Level 4）
   *   3. 仅当上一级不足以释放空间时才进入下一级
   *
   * @param messages            - 原始消息列表
   * @param aiCompactFunction   - 外部 AI 摘要生成函数（用于 Level 4）
   * @returns 准备后的上下文
   */
  async prepareContext(
    messages: Message[],
    aiCompactFunction?: (
      messages: Message[],
      modelId: string,
      prompt: string,
    ) => Promise<string>,
  ): Promise<PreparedContext> {
    const compressionResults: CompressionResult[] = [];
    let currentMessages = [...messages];
    let appliedStrategy = ContextCompressionStrategy.none;

    // 初始 Token 估算
    let currentTokens = this.estimateTokens(currentMessages);
    const threshold = this.getCompressThreshold();

    // 如果不需要压缩，直接返回
    if (!this.shouldCompress(currentMessages)) {
      return {
        messages: currentMessages,
        estimatedTokens: currentTokens,
        appliedStrategy: ContextCompressionStrategy.none,
        compressionResults: [],
      };
    }

    // ------------------------------------------------------------------
    // Level 1: 工具结果预算裁剪
    // ------------------------------------------------------------------
    const level1Messages = this.applyToolResultBudget(currentMessages);
    const level1Tokens = this.estimateTokens(level1Messages);
    const level1Freed = currentTokens - level1Tokens;

    compressionResults.push({
      strategy: ContextCompressionStrategy.micro, // Level 1 是预算裁剪，归类为轻量级
      tokensFreed: level1Freed,
      messages: level1Messages,
      success: level1Freed > 0,
    });

    currentMessages = level1Messages;
    currentTokens = level1Tokens;

    // 如果 Level 1 已释放足够空间，不再继续
    if (currentTokens < threshold) {
      appliedStrategy = ContextCompressionStrategy.micro;
      return {
        messages: currentMessages,
        estimatedTokens: currentTokens,
        appliedStrategy,
        compressionResults,
      };
    }

    // ------------------------------------------------------------------
    // Level 2: 微压缩
    // ------------------------------------------------------------------
    const level2Messages = this.microCompact(currentMessages);
    const level2Tokens = this.estimateTokens(level2Messages);
    const level2Freed = currentTokens - level2Tokens;

    compressionResults.push({
      strategy: ContextCompressionStrategy.micro,
      tokensFreed: level2Freed,
      messages: level2Messages,
      success: level2Freed > 0,
    });

    currentMessages = level2Messages;
    currentTokens = level2Tokens;

    // 如果 Level 2 已释放足够空间，不再继续
    if (currentTokens < threshold) {
      appliedStrategy = ContextCompressionStrategy.micro;
      return {
        messages: currentMessages,
        estimatedTokens: currentTokens,
        appliedStrategy,
        compressionResults,
      };
    }

    // ------------------------------------------------------------------
    // Level 3: 上下文折叠
    // ------------------------------------------------------------------
    const level3Messages = this.contextCollapse(currentMessages);
    const level3Tokens = this.estimateTokens(level3Messages);
    const level3Freed = currentTokens - level3Tokens;

    compressionResults.push({
      strategy: ContextCompressionStrategy.collapse,
      tokensFreed: level3Freed,
      messages: level3Messages,
      success: level3Freed > 0,
    });

    currentMessages = level3Messages;
    currentTokens = level3Tokens;

    // 如果 Level 3 已释放足够空间，不再继续
    if (currentTokens < threshold) {
      appliedStrategy = ContextCompressionStrategy.collapse;
      return {
        messages: currentMessages,
        estimatedTokens: currentTokens,
        appliedStrategy,
        compressionResults,
      };
    }

    // ------------------------------------------------------------------
    // Level 4: 自动全量压缩
    // ------------------------------------------------------------------
    const level4Messages = await this.autoCompact(currentMessages, aiCompactFunction);
    const level4Tokens = this.estimateTokens(level4Messages);
    const level4Freed = currentTokens - level4Tokens;

    compressionResults.push({
      strategy: ContextCompressionStrategy.full,
      tokensFreed: level4Freed,
      messages: level4Messages,
      success: level4Freed > 0,
    });

    currentMessages = level4Messages;
    currentTokens = level4Tokens;
    appliedStrategy = ContextCompressionStrategy.full;

    return {
      messages: currentMessages,
      estimatedTokens: currentTokens,
      appliedStrategy,
      compressionResults,
    };
  }

  // ============================================================================
  // 状态查询与清理
  // ============================================================================

  /**
   * 获取当前压缩状态摘要
   */
  getStatus(messages: Message[]): {
    currentTokens: number;
    contextWindow: number;
    effectiveWindow: number;
    threshold: number;
    usagePercent: number;
    needsCompression: boolean;
    collapseSummaryCount: number;
    persistedToolResultCount: number;
  } {
    const currentTokens = this.estimateTokens(messages);
    const effectiveWindow = this.getEffectiveWindow();
    const threshold = this.getCompressThreshold();

    return {
      currentTokens,
      contextWindow: this.config.contextWindow,
      effectiveWindow,
      threshold,
      usagePercent: this.getTokenUsagePercent(messages),
      needsCompression: this.shouldCompress(messages),
      collapseSummaryCount: this.collapseSummaries.length,
      persistedToolResultCount: this.persistedToolResultCounter,
    };
  }

  /**
   * 清理所有持久化的摘要数据
   */
  clearPersistedData(): void {
    this.collapseSummaries = [];
    this.persistedToolResultCounter = 0;
    this.recentFiles = [];
    this.activeSkills = [];
    this.anchor = null;

    // 清理存储中所有以 prefix 开头的键
    const prefix = this.config.collapse.summaryStorePrefix;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.remove(key);
      }
    }
  }

  /**
   * 获取摘要存储引用（用于调试）
   */
  getStore(): SummaryStore {
    return this.store;
  }
}
