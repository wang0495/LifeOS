// ============================================================================
// 一、Hook 事件类型枚举
// ============================================================================

// 工具生命周期事件
export const TOOL_HOOK_EVENTS = [
  'PreToolUse',    // 工具执行前
  'PostToolUse',   // 工具执行成功
  'PostToolUseFailure'  // 工具执行失败
] as const;

// 数据操作事件
export const DATA_HOOK_EVENTS = [
  'PreDataWrite',   // 数据写入前
  'PostDataWrite',  // 数据写入后
  'PreDataDelete',  // 数据删除前
  'PostDataDelete'  // 数据删除后
] as const;

// 模块联动事件
export const MODULE_HOOK_EVENTS = [
  'TaskCreated',      // 任务创建
  'TaskCompleted',    // 任务完成
  'TaskUpdated',      // 任务更新
  'TaskDeleted',      // 任务删除
  'EventCreated',     // 日历事件创建
  'HabitTracked',     // 习惯打卡
  'EmotionRecorded',  // 情绪记录
  'TransactionAdded'  // 财务交易添加
] as const;

// 会话生命周期事件
export const SESSION_HOOK_EVENTS = [
  'SessionStart',      // 会话开始
  'SessionEnd',        // 会话结束
  'UserPromptSubmit'  // 用户提交输入
] as const;

// AI 决策事件
export const AI_HOOK_EVENTS = [
  'PreAIResponse',     // AI 响应前
  'PostAIResponse',    // AI 响应后
  'AIInsightGenerated', // AI 生成洞察
  'AIRecommendation'   // AI 生成推荐
] as const;

// API 错误与降级事件
export const API_ERROR_HOOK_EVENTS = [
  'ApiError',         // API 错误事件
  'ModelFallback'     // 模型降级事件
] as const;

// 环境变化事件
export const ENV_HOOK_EVENTS = [
  'TimeChanged',      // 时间变化（整点等）
  'LocationChanged',   // 位置变化
  'WeatherChanged',   // 天气变化
  'DayChanged'       // 日期变化（跨天）
] as const;

// 合并所有事件类型
export const ALL_HOOK_EVENTS = [
  ...TOOL_HOOK_EVENTS,
  ...DATA_HOOK_EVENTS,
  ...MODULE_HOOK_EVENTS,
  ...SESSION_HOOK_EVENTS,
  ...AI_HOOK_EVENTS,
  ...API_ERROR_HOOK_EVENTS,
  ...ENV_HOOK_EVENTS
] as const;

export type HookEventType = typeof ALL_HOOK_EVENTS[number];

// ============================================================================
// 二、Hook 类型枚举和配置接口
// ============================================================================

// Hook 类型
export type HookType = 'command' | 'prompt' | 'agent' | 'callback';

// Command Hook 配置
export interface CommandHookConfig {
  type: 'command';
  command: string;           // Shell 命令
  shell?: 'bash' | 'powershell' | 'cmd';  // Shell 类型
  timeout?: number;          // 超时（毫秒）
  if?: string;              // 条件过滤
  once?: boolean;           // 执行一次后自动移除
  async?: boolean;          // 异步执行，不阻塞
}

// Prompt Hook 配置
export interface PromptHookConfig {
  type: 'prompt';
  prompt: string;           // 提示词
  model?: string;           // 指定模型
  timeout?: number;          // 超时（毫秒）
  if?: string;              // 条件过滤
  once?: boolean;
}

// Agent Hook 配置
export interface AgentHookConfig {
  type: 'agent';
  prompt: string;           // 验证指令
  model?: string;           // 指定模型
  timeout?: number;          // 超时（毫秒）
  once?: boolean;
}

// Callback Hook 配置
export interface CallbackHookConfig {
  type: 'callback';
  callback: (input: HookInput, context: HookContext) => Promise<HookResult>;
  timeout?: number;          // 超时（毫秒）
  internal?: boolean;       // 内部 Hook，启用快速路径
}

export type HookConfig = CommandHookConfig | PromptHookConfig | AgentHookConfig | CallbackHookConfig;

// ============================================================================
// 三、Hook 匹配器和配置
// ============================================================================

// Hook Matcher
export interface HookMatcher {
  matcher?: string;          // 匹配模式（工具名、事件类型）
  hooks: HookDefinition[];  // 该匹配下要执行的 Hook 列表
}

// Hook 定义
export interface HookDefinition {
  id: string;               // 唯一标识
  name?: string;            // 名称（可选）
  config: HookConfig;       // Hook 配置
  enabled?: boolean;         // 是否启用
}

// Hook 配置（按事件分组）
export interface HooksConfig {
  [event: string]: HookMatcher[];
}

// ============================================================================
// 四、Hook 执行上下文和结果
// ============================================================================

// Hook 输入
export interface HookInput {
  event: HookEventType;
  timestamp: number;
  sessionId?: string;
  userId?: string;

  // 工具相关字段（工具事件时填充）
  toolName?: string;
  toolInput?: any;
  toolResult?: any;

  // 数据相关字段（数据事件时填充）
  storageKey?: string;
  data?: any;

  // AI 相关字段（AI 事件时填充）
  aiPrompt?: string;
  aiResponse?: string;

  // 自定义字段
  metadata?: Record<string, any>;
}

// Hook 执行上下文
export interface HookContext {
  sessionId: string;
  userId?: string;
  workingDir?: string;
  envVars?: Record<string, string>;
}

// Hook 执行结果
export interface HookResult {
  id: string;
  success: boolean;
  output?: any;
  error?: string;
  blocked?: boolean;         // 是否被阻塞（需要用户确认）
  blockingReason?: string;   // 阻塞原因
  executionTime: number;     // 执行时间（毫秒）
}

// ============================================================================
// 五、Hook 事件发射器接口
// ============================================================================

export interface HookEmitter {
  emit(event: HookEventType, input: HookInput): Promise<HookResult[]>;
}

// ============================================================================
// 六、API 错误 Hook 输入类型
// ============================================================================

/**
 * API 错误 Hook 输入
 *
 * 当 AI 模型 API 调用发生错误时触发，提供完整的错误分类信息
 * 和重试策略，用于外部系统监控、告警和自动化响应。
 */
export interface ApiErrorHookInput extends HookInput {
  /** 事件类型 */
  event: 'ApiError';
  /** API 错误相关数据 */
  data: {
    /** 分类后的错误对象 */
    error: {
      reason: string;
      statusCode?: number;
      provider?: string;
      model?: string;
      message: string;
      retryable: boolean;
      shouldCompress: boolean;
      shouldRotateCredential: boolean;
      shouldFallback: boolean;
    };
    /** 重试策略动作 */
    retryAction: string;
    /** 当前使用的模型名称 */
    model: string;
  };
}

/**
 * 模型降级 Hook 输入
 *
 * 当系统因错误降级到备用模型时触发，提供降级前后的模型信息
 * 和降级原因，用于外部系统监控和分析降级频率。
 */
export interface ModelFallbackHookInput extends HookInput {
  /** 事件类型 */
  event: 'ModelFallback';
  /** 模型降级相关数据 */
  data: {
    /** 降级前的模型名称 */
    previousModel: string;
    /** 降级后的模型名称 */
    fallbackModel: string;
    /** 降级原因 */
    reason: string;
  };
}
