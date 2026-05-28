/**
 * BuiltinMemoryProvider - 内置记忆提供者
 *
 * 提供用户偏好、环境配置、习惯等内置记忆的管理。
 * 使用 LocalStorage 作为持久化后端。
 *
 * 核心记忆类别：
 * 1. 用户偏好记忆：姓名、工作时段、健身习惯、学习节奏、财务目标等
 * 2. 环境配置记忆：常用应用、工作地点、时区等
 * 3. 习惯记忆：番茄钟设置、任务管理偏好、日记习惯等
 *
 * 设计参考 Hermes Agent 的 BuiltinMemoryProvider（基于 MEMORY.md / USER.md 文件）。
 */

import type { MemoryProvider, MemoryToolSchema, ToolCallArgs } from './MemoryManager';
import { VectorIndex, buildMemoryVectorIndex, createSemanticPrefetcher } from './VectorIndex';
import { getLocalStorageItem, setLocalStorageItem } from '../../services/storageService';

/**
 * 用户偏好记忆
 */
export interface UserPreferences {
  /** 用户姓名 */
  name?: string;
  /** 工作时段（如 "9:00-18:00"） */
  workHours?: string;
  /** 健身习惯描述 */
  fitnessHabits?: string;
  /** 学习节奏偏好 */
  learningPace?: string;
  /** 财务目标描述 */
  financialGoals?: string;
  /** 其他自定义偏好 */
  custom?: Record<string, string>;
}

/**
 * 环境配置记忆
 */
export interface EnvironmentConfig {
  /** 常用应用列表 */
  preferredApps?: string[];
  /** 工作地点 */
  workLocation?: string;
  /** 时区 */
  timezone?: string;
  /** 其他环境配置 */
  custom?: Record<string, string>;
}

/**
 * 习惯记忆
 */
export interface HabitMemory {
  /** 番茄钟设置（工作时长、休息时长） */
  pomodoroSettings?: {
    /** 工作时长（分钟） */
    workMinutes: number;
    /** 短休息时长（分钟） */
    shortBreakMinutes: number;
    /** 长休息时长（分钟） */
    longBreakMinutes: number;
    /** 长休息间隔轮次 */
    longBreakInterval: number;
  };
  /** 任务管理偏好 */
  taskManagementPreference?: string;
  /** 日记习惯 */
  journalingHabits?: string;
  /** 其他习惯 */
  custom?: Record<string, string>;
}

/**
 * 完整的内置记忆数据结构
 */
export interface BuiltinMemoryData {
  /** 用户偏好 */
  userPreferences: UserPreferences;
  /** 环境配置 */
  environmentConfig: EnvironmentConfig;
  /** 习惯记忆 */
  habitMemory: HabitMemory;
  /** 最后更新时间 */
  lastUpdated: number;
  /** 记忆版本（用于后续迁移） */
  version: number;
}

/**
 * LocalStorage 键名常量
 */
const MEMORY_STORAGE_KEY = 'sop_builtin_memory_v1';

/**
 * 默认记忆数据
 */
const DEFAULT_MEMORY_DATA: BuiltinMemoryData = {
  userPreferences: {},
  environmentConfig: {},
  habitMemory: {},
  lastUpdated: Date.now(),
  version: 1
};

/**
 * BuiltinMemoryProvider - 内置记忆提供者实现
 *
 * 管理用户偏好、环境配置、习惯等内置记忆。
 * 使用 LocalStorage 持久化数据。
 */
export class BuiltinMemoryProvider implements MemoryProvider {
  /** 提供者名称（固定为 builtin） */
  readonly name = 'builtin';

  /** 内存中的记忆数据 */
  private _memoryData: BuiltinMemoryData;

  /** 预取缓存（key: 查询语义, value: 预取结果） */
  private _prefetchCache: Map<string, string> = new Map();

  /** 待处理的后台预取任务 */
  private _pendingPrefetch: { query: string; sessionId?: string } | null = null;

  /** 向量索引（用于语义搜索） */
  private _vectorIndex: VectorIndex;

  /** 语义预取器 */
  private _semanticPrefetcher: ((query: string) => Promise<string>) | null = null;

  /** 是否已构建向量索引 */
  private _vectorIndexBuilt = false;

  constructor(initialData?: Partial<BuiltinMemoryData>) {
    this._memoryData = BuiltinMemoryProvider._mergeMemoryData(
      DEFAULT_MEMORY_DATA,
      initialData ?? {}
    );
    this._vectorIndex = new VectorIndex();
  }

  // ===== MemoryProvider 接口实现 =====

  /**
   * 检查提供者是否可用
   *
   * 内置提供者始终可用，除非 LocalStorage 不可用。
   */
  isAvailable(): boolean {
    try {
      // 检查 LocalStorage 是否可用
      const testKey = '__sop_memory_test__';
      localStorage.setItem(testKey, 'test');
      localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 初始化提供者
   *
   * 从 LocalStorage 加载记忆数据，并构建向量索引。
   *
   * @param sessionId - 会话 ID
   * @param kwargs    - 额外参数
   */
  async initialize(sessionId: string, kwargs?: Record<string, unknown>): Promise<void> {
    this._loadFromStorage();

    // 构建向量索引（异步后台任务，不阻塞初始化）
    this._buildVectorIndexAsync().catch(error => {
      console.warn('[BuiltinMemoryProvider] 向量索引构建失败:', error);
    });

    console.log(`[BuiltinMemoryProvider] 已初始化（会话: ${sessionId}）`);
  }

  /**
   * 异步构建向量索引
   *
   * 在后台构建向量索引，完成后切换到语义搜索模式。
   */
  private async _buildVectorIndexAsync(): Promise<void> {
    if (this._vectorIndexBuilt) {
      return;
    }

    try {
      // 尝试从持久化存储加载
      const loaded = await this._vectorIndex.load();

      if (!loaded) {
        // 如果没有缓存，从记忆数据构建
        await buildMemoryVectorIndex(
          {
            userPreferences: this._memoryData.userPreferences,
            environmentConfig: this._memoryData.environmentConfig,
            habitMemory: this._memoryData.habitMemory
          },
          this._vectorIndex
        );

        // 保存索引到持久化存储
        await this._vectorIndex.save();
      }

      // 创建语义预取器
      this._semanticPrefetcher = createSemanticPrefetcher(this._vectorIndex, 3);
      this._vectorIndexBuilt = true;

      console.log(
        `[BuiltinMemoryProvider] 向量索引已构建（${this._vectorIndex.getSize()} 条，` +
        `模式: ${this._vectorIndex.isFallbackMode() ? 'TF-IDF' : 'AI Embedding'}）`
      );
    } catch (error) {
      console.error('[BuiltinMemoryProvider] 向量索引构建失败:', error);
      // 降级到关键词匹配模式
      this._vectorIndexBuilt = false;
    }
  }

  /**
   * 构建系统提示词
   *
   * 返回关于内置记忆提供者的静态信息。
   */
  buildSystemPrompt(): string {
    const parts: string[] = [];

    // 用户偏好部分
    const prefs = this._memoryData.userPreferences;
    if (Object.keys(prefs).length > 0) {
      const prefText = this._formatPreferences(prefs);
      parts.push(`## 用户偏好\n${prefText}`);
    }

    // 环境配置部分
    const env = this._memoryData.environmentConfig;
    if (Object.keys(env).length > 0) {
      const envText = this._formatEnvironment(env);
      parts.push(`## 环境配置\n${envText}`);
    }

    // 习惯记忆部分
    const habits = this._memoryData.habitMemory;
    if (Object.keys(habits).length > 0) {
      const habitText = this._formatHabits(habits);
      parts.push(`## 用户习惯\n${habitText}`);
    }

    if (parts.length === 0) {
      return '';
    }

    return parts.join('\n\n');
  }

  /**
   * 预取相关记忆
   *
   * 根据查询语义返回相关的记忆内容。
   * 优先使用向量语义搜索，如果向量索引未就绪则使用关键词匹配。
   *
   * @param query     - 查询语义（用户消息）
   * @param sessionId - 会话 ID
   * @returns 召回的上下文文本
   */
  prefetch(query: string, sessionId?: string): string {
    // 检查缓存
    const cached = this._prefetchCache.get(query);
    if (cached !== undefined) {
      return cached;
    }

    // 如果向量索引已就绪，使用语义搜索
    if (this._vectorIndexBuilt && this._semanticPrefetcher) {
      // 异步语义搜索，同步返回关键词匹配结果
      this._semanticPrefetcher(query).then(semanticResult => {
        if (semanticResult) {
          this._prefetchCache.set(query, semanticResult);
        }
      }).catch(error => {
        console.warn('[BuiltinMemoryProvider] 语义预取失败:', error);
      });
    }

    const context = this._buildPrefetchContext(query);

    // 缓存结果
    this._prefetchCache.set(query, context);

    // 限制缓存大小
    if (this._prefetchCache.size > 50) {
      const keys = Array.from(this._prefetchCache.keys());
      this._prefetchCache.delete(keys[0]);
    }

    return context;
  }

  /**
   * 排队后台预取
   *
   * 将查询排队，供下一轮 prefetch() 消费。
   *
   * @param query     - 查询语义
   * @param sessionId - 会话 ID
   */
  queuePrefetch(query: string, sessionId?: string): void {
    this._pendingPrefetch = { query, sessionId };
  }

  /**
   * 同步对话轮次到记忆
   *
   * 从对话内容中提取新的偏好和习惯。
   *
   * @param userContent      - 用户消息内容
   * @param assistantContent - 助手回复内容
   * @param sessionId        - 会话 ID
   */
  syncTurn(userContent: string, assistantContent: string, sessionId?: string): void {
    // 异步处理，不阻塞主流程
    setTimeout(() => {
      try {
        this._extractFromConversation(userContent, assistantContent);
        this._saveToStorage();
      } catch (error) {
        console.error('[BuiltinMemoryProvider] syncTurn 失败:', error);
      }
    }, 0);
  }

  /**
   * 获取工具 schema
   *
   * 内置提供者不暴露工具（仅上下文）。
   */
  getToolSchemas(): MemoryToolSchema[] {
    return [];
  }

  /**
   * 处理工具调用
   *
   * 内置提供者不处理工具调用。
   */
  handleToolCall(toolName: string, args: ToolCallArgs): string | Promise<string> {
    return JSON.stringify({
      error: `内置记忆提供者不处理工具调用 '${toolName}'`
    });
  }

  /**
   * 关闭提供者
   *
   * 保存记忆数据到 LocalStorage。
   */
  shutdown(): void {
    this._saveToStorage();
    this._prefetchCache.clear();
    this._pendingPrefetch = null;
    console.log('[BuiltinMemoryProvider] 已关闭');
  }

  // ===== 记忆数据访问接口 =====

  /**
   * 获取完整的记忆数据
   */
  getMemoryData(): Readonly<BuiltinMemoryData> {
    return this._memoryData;
  }

  /**
   * 更新用户偏好
   *
   * @param preferences - 用户偏好数据
   */
  updateUserPreferences(preferences: Partial<UserPreferences>): void {
    this._memoryData.userPreferences = {
      ...this._memoryData.userPreferences,
      ...preferences
    };
    this._memoryData.lastUpdated = Date.now();
    this._saveToStorage();
    this._clearPrefetchCache();
  }

  /**
   * 更新环境配置
   *
   * @param config - 环境配置数据
   */
  updateEnvironmentConfig(config: Partial<EnvironmentConfig>): void {
    this._memoryData.environmentConfig = {
      ...this._memoryData.environmentConfig,
      ...config
    };
    this._memoryData.lastUpdated = Date.now();
    this._saveToStorage();
    this._clearPrefetchCache();
  }

  /**
   * 更新习惯记忆
   *
   * @param habits - 习惯记忆数据
   */
  updateHabitMemory(habits: Partial<HabitMemory>): void {
    this._memoryData.habitMemory = {
      ...this._memoryData.habitMemory,
      ...habits
    };
    this._memoryData.lastUpdated = Date.now();
    this._saveToStorage();
    this._clearPrefetchCache();
  }

  /**
   * 清除所有记忆数据
   */
  clearAllMemory(): void {
    this._memoryData = { ...DEFAULT_MEMORY_DATA, lastUpdated: Date.now() };
    this._saveToStorage();
    this._clearPrefetchCache();
    console.log('[BuiltinMemoryProvider] 已清除所有记忆数据');
  }

  /**
   * 导出记忆数据（用于备份或迁移）
   */
  exportMemoryData(): string {
    return JSON.stringify(this._memoryData, null, 2);
  }

  /**
   * 导入记忆数据（用于恢复或迁移）
   *
   * @param jsonString - JSON 格式的记忆数据
   */
  importMemoryData(jsonString: string): void {
    try {
      const data = JSON.parse(jsonString) as Partial<BuiltinMemoryData>;
      this._memoryData = BuiltinMemoryProvider._mergeMemoryData(this._memoryData, data);
      this._memoryData.lastUpdated = Date.now();
      this._saveToStorage();
      this._clearPrefetchCache();
      console.log('[BuiltinMemoryProvider] 已导入记忆数据');
    } catch (error) {
      console.error('[BuiltinMemoryProvider] 导入记忆数据失败:', error);
      throw new Error('无效的记忆数据格式');
    }
  }

  // ===== 内部实现 =====

  /**
   * 从 LocalStorage 加载记忆数据
   */
  private _loadFromStorage(): void {
    try {
      const parsed = getLocalStorageItem<Partial<BuiltinMemoryData> | null>(MEMORY_STORAGE_KEY, null);
      if (parsed) {
        this._memoryData = BuiltinMemoryProvider._mergeMemoryData(DEFAULT_MEMORY_DATA, parsed);
      }
    } catch (error) {
      console.error('[BuiltinMemoryProvider] 从 LocalStorage 加载失败:', error);
      this._memoryData = { ...DEFAULT_MEMORY_DATA };
    }
  }

  /**
   * 保存记忆数据到 LocalStorage
   */
  private _saveToStorage(): void {
    try {
      setLocalStorageItem(MEMORY_STORAGE_KEY, this._memoryData);
    } catch (error) {
      console.error('[BuiltinMemoryProvider] 保存到 LocalStorage 失败:', error);
      // 如果 LocalStorage 已满，尝试清理缓存
      if (error instanceof DOMException && error.name === 'QuotaExceededError') {
        console.warn('[BuiltinMemoryProvider] LocalStorage 配额已满');
      }
    }
  }

  /**
   * 格式化用户偏好为可读文本
   */
  private _formatPreferences(prefs: UserPreferences): string {
    const lines: string[] = [];

    if (prefs.name) {
      lines.push(`- 姓名: ${prefs.name}`);
    }
    if (prefs.workHours) {
      lines.push(`- 工作时段: ${prefs.workHours}`);
    }
    if (prefs.fitnessHabits) {
      lines.push(`- 健身习惯: ${prefs.fitnessHabits}`);
    }
    if (prefs.learningPace) {
      lines.push(`- 学习节奏: ${prefs.learningPace}`);
    }
    if (prefs.financialGoals) {
      lines.push(`- 财务目标: ${prefs.financialGoals}`);
    }
    if (prefs.custom && Object.keys(prefs.custom).length > 0) {
      for (const [key, value] of Object.entries(prefs.custom)) {
        lines.push(`- ${key}: ${value}`);
      }
    }

    return lines.join('\n');
  }

  /**
   * 格式化环境配置为可读文本
   */
  private _formatEnvironment(env: EnvironmentConfig): string {
    const lines: string[] = [];

    if (env.preferredApps && env.preferredApps.length > 0) {
      lines.push(`- 常用应用: ${env.preferredApps.join(', ')}`);
    }
    if (env.workLocation) {
      lines.push(`- 工作地点: ${env.workLocation}`);
    }
    if (env.timezone) {
      lines.push(`- 时区: ${env.timezone}`);
    }
    if (env.custom && Object.keys(env.custom).length > 0) {
      for (const [key, value] of Object.entries(env.custom)) {
        lines.push(`- ${key}: ${value}`);
      }
    }

    return lines.join('\n');
  }

  /**
   * 格式化习惯记忆为可读文本
   */
  private _formatHabits(habits: HabitMemory): string {
    const lines: string[] = [];

    if (habits.pomodoroSettings) {
      const p = habits.pomodoroSettings;
      lines.push(
        `- 番茄钟: 工作 ${p.workMinutes} 分钟, ` +
        `短休息 ${p.shortBreakMinutes} 分钟, ` +
        `长休息 ${p.longBreakMinutes} 分钟 ` +
        `(每 ${p.longBreakInterval} 轮)`
      );
    }
    if (habits.taskManagementPreference) {
      lines.push(`- 任务管理偏好: ${habits.taskManagementPreference}`);
    }
    if (habits.journalingHabits) {
      lines.push(`- 日记习惯: ${habits.journalingHabits}`);
    }
    if (habits.custom && Object.keys(habits.custom).length > 0) {
      for (const [key, value] of Object.entries(habits.custom)) {
        lines.push(`- ${key}: ${value}`);
      }
    }

    return lines.join('\n');
  }

  /**
   * 根据查询语义构建预取上下文
   *
   * 使用关键词匹配来确定哪些记忆与查询相关。
   *
   * @param query - 查询语义
   * @returns 相关的记忆上下文
   */
  private _buildPrefetchContext(query: string): string {
    const lowerQuery = query.toLowerCase();
    const parts: string[] = [];

    // 关键词到记忆类别的映射
    const keywordMap: Record<string, Array<keyof BuiltinMemoryData>> = {
      name: ['userPreferences'],
      名字: ['userPreferences'],
      姓名: ['userPreferences'],
      工作: ['userPreferences', 'environmentConfig', 'habitMemory'],
      work: ['userPreferences', 'environmentConfig', 'habitMemory'],
      健身: ['userPreferences'],
      fitness: ['userPreferences'],
      运动: ['userPreferences'],
      学习: ['userPreferences'],
      learn: ['userPreferences'],
      财务: ['userPreferences'],
      finance: ['userPreferences'],
      钱: ['userPreferences'],
      应用: ['environmentConfig'],
      app: ['environmentConfig'],
      地点: ['environmentConfig'],
      location: ['environmentConfig'],
      时区: ['environmentConfig'],
      timezone: ['environmentConfig'],
      番茄: ['habitMemory'],
      pomodoro: ['habitMemory'],
      任务: ['habitMemory'],
      task: ['habitMemory'],
      日记: ['habitMemory'],
      journal: ['habitMemory'],
      习惯: ['userPreferences', 'habitMemory'],
      habit: ['userPreferences', 'habitMemory']
    };

    // 匹配相关的记忆类别
    const relevantCategories = new Set<string>();
    for (const [keyword, categories] of Object.entries(keywordMap)) {
      if (lowerQuery.includes(keyword)) {
        for (const category of categories) {
          relevantCategories.add(category);
        }
      }
    }

    // 如果没有匹配的关键词，返回所有记忆
    if (relevantCategories.size === 0) {
      // 仅返回非空类别的记忆
      if (Object.keys(this._memoryData.userPreferences).length > 0) {
        relevantCategories.add('userPreferences');
      }
      if (Object.keys(this._memoryData.environmentConfig).length > 0) {
        relevantCategories.add('environmentConfig');
      }
      if (Object.keys(this._memoryData.habitMemory).length > 0) {
        relevantCategories.add('habitMemory');
      }
    }

    // 构建上下文文本
    if (relevantCategories.has('userPreferences')) {
      const prefs = this._memoryData.userPreferences;
      if (Object.keys(prefs).length > 0) {
        parts.push(`## 用户偏好\n${this._formatPreferences(prefs)}`);
      }
    }

    if (relevantCategories.has('environmentConfig')) {
      const env = this._memoryData.environmentConfig;
      if (Object.keys(env).length > 0) {
        parts.push(`## 环境配置\n${this._formatEnvironment(env)}`);
      }
    }

    if (relevantCategories.has('habitMemory')) {
      const habits = this._memoryData.habitMemory;
      if (Object.keys(habits).length > 0) {
        parts.push(`## 用户习惯\n${this._formatHabits(habits)}`);
      }
    }

    if (parts.length === 0) {
      return '';
    }

    return parts.join('\n\n');
  }

  /**
   * 从对话中提取新的偏好和习惯
   *
   * 这是一个简单的启发式提取器。在实际应用中，
   * 应该使用 AI 模型来更准确地提取信息。
   *
   * @param userContent      - 用户消息
   * @param assistantContent - 助手回复
   */
  private _extractFromConversation(userContent: string, assistantContent: string): void {
    const lowerContent = userContent.toLowerCase();
    let updated = false;

    // 提取姓名
    const namePatterns = [
      /我叫(.+?)[，。,.!！]/i,
      /我的名字是(.+?)[，。,.!！]/i,
      /我是(.+?)[，。,.!！]/i
    ];
    for (const pattern of namePatterns) {
      const match = userContent.match(pattern);
      if (match && match[1]) {
        const name = match[1].trim();
        if (name.length > 0 && name.length < 50) {
          this._memoryData.userPreferences.name = name;
          updated = true;
        }
      }
    }

    // 提取工作时段
    const workHoursPatterns = [
      /我的工作时间是(.+?)[，。,.!！]/i,
      /我通常(.+?)工作/i,
      /我在(.+?)工作/i
    ];
    for (const pattern of workHoursPatterns) {
      const match = userContent.match(pattern);
      if (match && match[1]) {
        this._memoryData.userPreferences.workHours = match[1].trim();
        updated = true;
      }
    }

    // 提取番茄钟设置
    const pomodoroPatterns = [
      /番茄钟.*?(\d+).*?分钟/i,
      /工作.*?(\d+).*?分钟.*?休息/i,
      /工作(\d+).*?短休(\d+).*?长休(\d+)/i
    ];
    for (const pattern of pomodoroPatterns) {
      const match = userContent.match(pattern);
      if (match && match[1]) {
        const workMinutes = parseInt(match[1], 10);
        if (workMinutes > 0 && workMinutes < 120) {
          this._memoryData.habitMemory.pomodoroSettings = {
            workMinutes,
            shortBreakMinutes: 5,
            longBreakMinutes: 15,
            longBreakInterval: 4
          };
          updated = true;
        }
      }
    }

    // 提取常用应用
    const appPatterns = [
      /常用.*?(.+?)[，。,.!！]/i,
      /喜欢用.*?(.+?)[，。,.!！]/i
    ];
    for (const pattern of appPatterns) {
      const match = userContent.match(pattern);
      if (match && match[1]) {
        const apps = match[1].split(/[、,，]/).map(s => s.trim()).filter(Boolean);
        if (apps.length > 0) {
          this._memoryData.environmentConfig.preferredApps = [
            ...(this._memoryData.environmentConfig.preferredApps ?? []),
            ...apps
          ];
          // 去重
          this._memoryData.environmentConfig.preferredApps = Array.from(
            new Set(this._memoryData.environmentConfig.preferredApps)
          );
          updated = true;
        }
      }
    }

    if (updated) {
      this._memoryData.lastUpdated = Date.now();
      console.log('[BuiltinMemoryProvider] 已从对话中提取新的记忆');
    }
  }

  /**
   * 清除预取缓存
   */
  private _clearPrefetchCache(): void {
    this._prefetchCache.clear();
  }

  /**
   * 深度合并两个记忆数据对象
   *
   * @param target - 目标对象
   * @param source - 源对象
   * @returns 合并后的对象
   */
  private static _mergeMemoryData(
    target: BuiltinMemoryData,
    source: Partial<BuiltinMemoryData>
  ): BuiltinMemoryData {
    const result: BuiltinMemoryData = {
      userPreferences: { ...target.userPreferences },
      environmentConfig: {
        ...target.environmentConfig,
        preferredApps: target.environmentConfig.preferredApps
          ? [...target.environmentConfig.preferredApps]
          : undefined
      },
      habitMemory: { ...target.habitMemory },
      lastUpdated: target.lastUpdated,
      version: target.version
    };

    // 合并用户偏好
    if (source.userPreferences) {
      result.userPreferences = {
        ...result.userPreferences,
        ...source.userPreferences
      };
    }

    // 合并环境配置
    if (source.environmentConfig) {
      result.environmentConfig = {
        ...result.environmentConfig,
        ...source.environmentConfig
      };
      if (source.environmentConfig.preferredApps) {
        const existing = result.environmentConfig.preferredApps ?? [];
        result.environmentConfig.preferredApps = Array.from(
          new Set([...existing, ...source.environmentConfig.preferredApps])
        );
      }
    }

    // 合并习惯记忆
    if (source.habitMemory) {
      result.habitMemory = {
        ...result.habitMemory,
        ...source.habitMemory
      };
    }

    // 更新时间戳和版本
    if (source.lastUpdated !== undefined) {
      result.lastUpdated = source.lastUpdated;
    }
    if (source.version !== undefined) {
      result.version = source.version;
    }

    return result;
  }
}
