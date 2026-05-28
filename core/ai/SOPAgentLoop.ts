/**
 * SOPAgentLoop.ts - SOP Agent Loop 核心引擎
 *
 * 参考 Claude Code 的双层生成器架构设计：
 * - agentLoop()：单次查询循环，负责消息压缩、API 调用、工具执行
 * - SOPAgentEngine：会话生命周期管理，驱动完整用户交互
 *
 * 核心架构：
 * 1. 定义 AgentState 接口和消息类型
 * 2. 实现 agentLoop 异步生成器函数
 * 3. 实现 SOPAgentEngine 类（会话管理层）
 * 4. 集成 ToolOrchestrator 和预算控制
 * 5. 集成 HookEngine，支持 AI 响应前后的 Hook 触发
 */

// ============================================================================
// 一、类型定义
// ============================================================================

import { HookEngine, HookInput, HookContext as HookExecContext, HookEventType } from '../hooks';
import { SkillRegistry } from '../skills/SkillRegistry';
import { SkillDiscovery, SkillListingItem } from '../skills/SkillDiscovery';
import { Skill } from '../skills/types';
import { taskStore } from '../tasks/TaskStore';
import { TaskContext } from '../tasks/types';
import { ErrorClassifier } from './error/ErrorClassifier';
import { modelRouter } from './ModelRouter';
import { RetryStrategy } from './RetryStrategy';
import { ClassifiedError, RetryAction, FailoverReason, ErrorContext } from './error/types';

/**
 * 任务提醒配置
 * 用于在 AI 长时间未使用任务工具时注入提醒
 */
const TASK_REMINDER_CONFIG = {
  /** 距上次 TaskCreate/Update 多少轮触发提醒 */
  TURNS_SINCE_WRITE: 10,
  /** 两次提醒之间至少需要多少轮 */
  TURNS_BETWEEN_REMINDERS: 10,
};

/**
 * 生成任务提醒消息
 *
 * 当 AI 长时间未使用任务工具时，生成提醒消息以提示任务状态。
 *
 * @param context - 任务上下文（包含 taskListId 等信息）
 * @returns 格式化的提醒消息
 */
function generateTaskReminder(context: TaskContext): string {
  const tasks = taskStore.listTasks(context);
  const taskItems = tasks
    .filter(t => t.status !== 'completed' && t.status !== 'cancelled')
    .map(t => `#${t.id}. [${t.status}] ${t.subject}`)
    .join('\n');

  return `<system-reminder>
The task tools haven't been used recently. If you're working on tasks that would benefit from creating and updating task status...

Here are the existing tasks:

${taskItems}
</system-reminder>`;
}

/**
 * 对话消息类型
 */
export type MessageRole =
  | 'system'
  | 'user'
  | 'assistant'
  | 'tool_result'
  | 'tool_use';

/**
 * 对话历史消息接口
 */
export interface Message {
  /** 消息角色 */
  role: MessageRole;
  /** 消息内容 */
  content: string;
  /** 工具调用 ID（tool_result 消息时使用） */
  tool_call_id?: string;
  /** 工具调用名称（tool_use 消息时使用） */
  tool_use_name?: string;
  /** 工具调用参数（tool_use 消息时使用） */
  tool_use_input?: Record<string, unknown>;
  /** API 错误标记（用于错误扣留机制） */
  apiError?: string;
  /** 消息创建时间戳 */
  timestamp?: number;
  /** DeepSeek 思考模式返回的推理内容（需原样回传） */
  reasoning_content?: string;
}

/**
 * 工具执行结果
 */
export interface ToolExecutionResult {
  /** 工具调用 ID */
  toolCallId: string;
  /** 工具名称 */
  toolName: string;
  /** 是否执行成功 */
  success: boolean;
  /** 执行结果数据 */
  data?: unknown;
  /** 错误信息 */
  error?: string;
}

/**
 * 工具调用定义（从 AI 响应中解析出）
 */
export interface ParsedToolCall {
  /** 工具调用 ID */
  id: string;
  /** 工具名称 */
  name: string;
  /** 工具输入参数 */
  input: Record<string, unknown>;
}

/**
 * Agent 状态（循环内可变状态）
 */
export interface AgentState {
  /** 对话历史消息 */
  messages: Message[];
  /** 工具执行结果 Map */
  toolResults: Map<string, ToolExecutionResult>;
  /** 预算控制 */
  budget: BudgetControl;
  /** 上下文窗口管理 */
  contextWindow: ContextWindow;
  /** 当前轮次计数 */
  turnCount: number;
  /** 上一次循环继续的原因 */
  transition: ContinueReason | undefined;
  /** 是否尝试过上下文压缩 */
  hasAttemptedCompression: boolean;
  /** 压缩失败次数（熔断器） */
  consecutiveCompressionFailures: number;
  /** 距上次任务创建/更新的轮次计数 */
  turnsSinceLastTaskWrite: number;
  /** 距上次任务提醒的轮次计数 */
  turnsSinceLastTaskReminder: number;
  /** 当前使用的模型名称 */
  currentModel: string;
  /** 当前重试次数 */
  retryCount: number;
  /** 最后一次分类错误 */
  lastError: ClassifiedError | null;
}

/**
 * 预算控制配置
 */
export interface BudgetControl {
  /** 最大工具调用轮次 */
  maxTurns: number;
  /** 当前已执行轮次 */
  currentTurns: number;
  /** 最大 Token 数量 */
  maxTokens: number;
  /** 估算的已使用 Token */
  estimatedTokens: number;
  /** 最大 API 调用次数 */
  maxApiCalls: number;
  /** 当前 API 调用次数 */
  currentApiCalls: number;
}

/**
 * 上下文窗口管理配置
 */
export interface ContextWindow {
  /** 当前上下文窗口中的 Token 估算值 */
  currentTokens: number;
  /** 触发压缩的阈值（Token 数） */
  threshold: number;
  /** 压缩策略 */
  compressStrategy: 'truncate' | 'summarize' | 'keep_recent' | 'archive_to_memory';
  /** 记忆管理器（archive_to_memory 策略需要） */
  memoryManager?: any;
}

/**
 * 循环继续原因
 */
export enum ContinueReason {
  /** 正常继续：模型调用了工具 */
  next_turn = 'next_turn',
  /** 预算限制：达到最大轮次或 Token 限制 */
  budget_limit = 'budget_limit',
  /** 错误恢复：PTL/MOT 错误后重试 */
  error_recovery = 'error_recovery',
  /** 上下文压缩后重试 */
  compress_retry = 'compress_retry',
}

/**
 * Agent 事件类型（用于流式输出）
 */
export type AgentEvent =
  | { type: 'token'; content: string }
  | { type: 'tool_start'; toolName: string; toolCallId: string; input: Record<string, unknown> }
  | { type: 'tool_result'; toolName: string; toolCallId: string; success: boolean; data?: unknown; error?: string }
  | { type: 'complete'; finalMessage: string; turnCount: number; usage: UsageStats }
  | { type: 'error'; message: string; recoverable: boolean }
  | { type: 'system_init'; info: string }
  | { type: 'compression'; strategy: string; tokensFreed: number };

/**
 * 使用统计信息
 */
export interface UsageStats {
  /** 总轮次数 */
  totalTurns: number;
  /** API 调用次数 */
  apiCalls: number;
  /** 估算 Token 总数 */
  estimatedTokens: number;
  /** 工具调用总数 */
  toolCalls: number;
  /** 总耗时（毫秒） */
  totalDuration: number;
}

/**
 * 继续点终止状态
 */
export interface TerminalState {
  /** 终止原因 */
  reason: 'no_tool_calls' | 'max_turns' | 'budget_exceeded' | 'user_abort' | 'unrecoverable_error' | 'compression_failure';
  /** 最后一条消息 */
  finalMessage: string;
  /** 使用统计 */
  usage: UsageStats;
}

// ============================================================================
// 二、配置参数接口
// ============================================================================

/**
 * Agent Loop 配置参数
 */
export interface AgentLoopConfig {
  /** 系统提示词 */
  systemPrompt: string;
  /** 用户 ID */
  userId?: string;
  /** 会话 ID */
  sessionId?: string;
  /** 最大工具调用轮次（默认 20） */
  maxTurns?: number;
  /** 最大 Token 数量（默认 128000） */
  maxTokens?: number;
  /** 最大 API 调用次数（默认 25） */
  maxApiCalls?: number;
  /** 上下文压缩阈值（默认 8000） */
  compressionThreshold?: number;
  /** 压缩策略 */
  compressionStrategy?: 'truncate' | 'summarize' | 'keep_recent' | 'archive_to_memory';
  /** 取消控制器 */
  abortController?: AbortController;
  /** 详细日志模式 */
  verbose?: boolean;
  /** 技能注册中心实例（可选） */
  skillRegistry?: SkillRegistry;
  /** 技能发现实例（可选） */
  skillDiscovery?: SkillDiscovery;
  /** 上下文窗口大小（用于技能列表 token 预算计算，默认 200000） */
  contextWindowSize?: number;
  /** 当前使用的模型名称（用于错误降级） */
  currentModel?: string;
}

/**
 * Agent Engine 配置参数
 */
export interface AgentEngineConfig extends AgentLoopConfig {
  /** 用户 ID */
  userId: string;
  /** 会话 ID */
  sessionId: string;
  /** AIModelManager 实例 */
  aiModelManager: any; // AIModelManager 实例（用于避免循环导入）
  /** 工具编排器实例 */
  toolOrchestrator: any; // ToolOrchestrator 实例
  /** 当前使用的模型名称（可选，默认 claude-sonnet-4-20250514） */
  currentModel?: string;
}

// ============================================================================
// 三、工具函数
// ============================================================================

/**
 * 使用工具辅助函数
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 处理 API 错误
 *
 * 使用错误分类系统对 API 错误进行分类，并根据分类结果触发相应的恢复策略：
 * 1. 分类错误：使用 ErrorClassifier 对错误进行分类
 * 2. 触发压缩：如果错误指示上下文溢出，触发上下文压缩
 * 3. 模型降级：如果错误需要降级，切换到降级模型
 * 4. 决定重试动作：使用 RetryStrategy 决定下一步动作
 * 5. 触发 Hook：触发 ApiError 和 ModelFallback Hook 事件
 *
 * @param error - 原始错误对象
 * @param state - 当前 Agent 状态（用于更新状态字段）
 * @param context - 错误上下文信息
 * @returns 重试动作枚举值，决定下一步操作
 */
async function handleApiError(
  error: Error,
  state: AgentState,
  context: ErrorContext,
): Promise<RetryAction> {
  // 1. 分类错误
  const classified = ErrorClassifier.classify(error, context);
  state.lastError = classified;
  state.retryCount++;

  console.log(
    `[SOPAgent] 错误分类: ${classified.reason} | 重试次数: ${state.retryCount}`,
  );

  // 2. 如果应压缩，触发压缩
  if (classified.shouldCompress) {
    console.log('[SOPAgent] 触发上下文压缩');
    applyCompression(state);
  }

  // 3. 如果应降级，切换模型
  if (classified.shouldFallback) {
    const fallbackModel = modelRouter.fallback(
      state.currentModel,
      classified.reason,
    );
    if (fallbackModel && fallbackModel !== state.currentModel) {
      const oldModel = state.currentModel;
      state.currentModel = fallbackModel;
      console.log(`[SOPAgent] 降级模型: ${oldModel} -> ${state.currentModel}`);

      // 触发模型降级 Hook
      triggerModelFallbackHook(state, oldModel, fallbackModel, classified.reason);
    }
  }

  // 5. 决定重试动作
  const action = RetryStrategy.determineRetryAction(classified);
  console.log(`[SOPAgent] 重试动作: ${action}`);

  // 6. 触发 API 错误 Hook
  triggerApiErrorHook(state, classified, action);

  return action;
}

/**
 * 触发 API 错误 Hook 事件
 *
 * 当 API 调用发生错误时触发，提供完整的错误分类信息和重试策略。
 * Hook 执行失败不影响主流程，仅记录警告日志。
 *
 * @param state - Agent 状态
 * @param classified - 分类后的错误对象
 * @param action - 重试策略动作
 */
function triggerApiErrorHook(
  state: AgentState,
  classified: ClassifiedError,
  action: RetryAction,
): void {
  const hookEngine = HookEngine.getInstance();
  const hookInput: HookInput = {
    event: 'ApiError',
    timestamp: Date.now(),
    sessionId: 'default-session',
    userId: 'unknown',
    data: {
      error: {
        reason: classified.reason,
        statusCode: classified.statusCode,
        provider: classified.provider,
        model: classified.model,
        message: classified.message,
        retryable: classified.retryable,
        shouldCompress: classified.shouldCompress,
        shouldRotateCredential: classified.shouldRotateCredential,
        shouldFallback: classified.shouldFallback,
      },
      retryAction: action,
      model: state.currentModel,
    },
  };

  hookEngine.executeHooks('ApiError', hookInput, {
    sessionId: 'default-session',
  }).catch((error) => {
    console.warn('[SOPAgent] ApiError Hook 执行出错:', error);
  });
}

/**
 * 触发模型降级 Hook 事件
 *
 * 当系统因错误降级到备用模型时触发，提供降级前后的模型信息和降级原因。
 * Hook 执行失败不影响主流程，仅记录警告日志。
 *
 * @param state - Agent 状态
 * @param previousModel - 降级前的模型名称
 * @param fallbackModel - 降级后的模型名称
 * @param reason - 降级原因
 */
function triggerModelFallbackHook(
  state: AgentState,
  previousModel: string,
  fallbackModel: string,
  reason: FailoverReason,
): void {
  const hookEngine = HookEngine.getInstance();
  const hookInput: HookInput = {
    event: 'ModelFallback',
    timestamp: Date.now(),
    sessionId: 'default-session',
    userId: 'unknown',
    data: {
      previousModel,
      fallbackModel,
      reason,
    },
  };

  hookEngine.executeHooks('ModelFallback', hookInput, {
    sessionId: 'default-session',
  }).catch((error) => {
    console.warn('[SOPAgent] ModelFallback Hook 执行出错:', error);
  });
}

/**
 * Token 估算（简单方法：字符数 * 0.75）
 *
 * @param text - 要估算的文本
 * @returns 估算的 Token 数量
 */
/**
 * 估算文本的 Token 数量
 *
 * CJK 字符（中日韩）每个约 1.5-2 token，ASCII 约 0.75 token。
 * 使用混合估算：CJK 字符 × 2 + 其他字符 × 0.5
 *
 * @param text - 输入文本
 * @returns 估算的 Token 数量
 */
function estimateTokens(text: string): number {
  if (!text) return 0;
  let tokens = 0;
  for (let i = 0; i < text.length; i++) {
    const cp = text.charCodeAt(i);
    // CJK Unified Ideographs + CJK Extension A/B + Hiragana + Katakana + Hangul
    if (
      (cp >= 0x4E00 && cp <= 0x9FFF) ||
      (cp >= 0x3400 && cp <= 0x4DBF) ||
      (cp >= 0x3040 && cp <= 0x309F) ||
      (cp >= 0x30A0 && cp <= 0x30FF) ||
      (cp >= 0xAC00 && cp <= 0xD7AF) ||
      (cp >= 0xFF00 && cp <= 0xFFEF)
    ) {
      tokens += 2;
    } else if (cp < 128) {
      tokens += 0.5;
    } else {
      tokens += 1;
    }
  }
  return Math.ceil(tokens);
}

/**
 * 计算消息数组的总 Token 估算值
 *
 * @param messages - 消息数组
 * @returns 总 Token 数
 */
function calculateTotalTokens(messages: Message[]): number {
  return messages.reduce((total, msg) => {
    let tokens = estimateTokens(msg.content);
    if (msg.tool_use_input) {
      tokens += estimateTokens(JSON.stringify(msg.tool_use_input));
    }
    return total + tokens;
  }, 0);
}

/**
 * 生成唯一的工具调用 ID
 */
function generateToolCallId(): string {
  return `tool_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * 从 AI 响应中解析工具调用
 *
 * 支持两种格式：
 * 1. OpenAI 格式：toolCalls 数组，每个元素包含 id, name, input
 * 2. Anthropic 格式：toolCalls 数组，每个元素包含 id, name, input, type
 *
 * @param toolCalls - 原始工具调用数据
 * @returns 解析后的工具调用数组
 */
function parseToolCalls(toolCalls: any[]): ParsedToolCall[] {
  return toolCalls.map((tc) => {
    let parsedInput: Record<string, unknown> = {};
    if (typeof tc.input === 'string') {
      try {
        parsedInput = JSON.parse(tc.input);
      } catch {
        console.warn(`[SOPAgent] 工具调用参数 JSON 解析失败，使用空对象: ${tc.input?.substring(0, 100)}`);
      }
    } else if (tc.input && typeof tc.input === 'object') {
      parsedInput = tc.input;
    }
    return {
      id: tc.id || generateToolCallId(),
      name: tc.name,
      input: parsedInput,
    };
  });
}

/**
 * 构建完整的系统提示词
 *
 * @param basePrompt - 基础系统提示词
 * @param availableTools - 可用工具描述
 * @param skillListing - 技能列表条目（可选）
 * @returns 完整的系统提示词
 */
function buildSystemPrompt(
  basePrompt: string,
  availableTools: any[],
  skillListing?: SkillListingItem[]
): string {
  let prompt = basePrompt;

  // 添加技能列表（如果有）
  if (skillListing && skillListing.length > 0) {
    prompt += '\n\n## 可用技能\n\n';
    prompt += '你可以使用以下技能来帮助用户完成任务：\n\n';
    for (const skill of skillListing) {
      prompt += `### ${skill.name}\n`;
      prompt += `${skill.description}`;
      if (skill.whenToUse) {
        prompt += `\n**使用场景**: ${skill.whenToUse}`;
      }
      prompt += '\n\n';
    }
    prompt += '使用 Skill 工具调用技能，参数为技能名称。\n\n';
  }

  // 添加工具列表
  if (availableTools.length > 0) {
    prompt += '\n\n## 可用工具（用户要求操作数据时，必须调用工具，禁止仅回复文字）\n\n';
    for (const tool of availableTools) {
      prompt += `### ${tool.name}\n`;
      prompt += `${tool.description}\n\n`;
    }
  }

  return prompt;
}

/**
 * 将 Agent 消息转换为 OpenAI function calling 所需的格式
 *
 * 正确合并 tool_use → assistant(tool_calls) 和 tool_result → tool 消息
 *
 * @param messages - Agent 消息数组
 * @returns API 格式的消息数组
 */
function convertToApiMessages(messages: Message[]): Array<Record<string, any>> {
  const result: Array<Record<string, any>> = [];
  for (const msg of messages) {
    // 跳过已有的 system 消息 —— agentLoop 会单独 prepend system prompt
    // 避免 API 收到两条重复的 system message
    if (msg.role === 'system') continue;

    if (msg.role === 'tool_use') {
      const toolCall = {
        id: msg.tool_call_id || `tc_${Date.now()}`,
        type: 'function' as const,
        function: {
          name: msg.tool_use_name || '',
          arguments: JSON.stringify(msg.tool_use_input || {}),
        },
      };
      // 合并到前一个 assistant 消息（DeepSeek 要求 reasoning_content 和 tool_calls 在同一条消息中）
      const prev = result[result.length - 1];
      if (prev && prev.role === 'assistant') {
        if (!Array.isArray(prev.tool_calls)) {
          prev.tool_calls = [];
          prev.content = null; // tool_calls 存在时 content 必须为 null
        }
        prev.tool_calls.push(toolCall);
      } else {
        result.push({ role: 'assistant', content: null, tool_calls: [toolCall] });
      }
    } else if (msg.role === 'tool_result') {
      result.push({ role: 'tool', tool_call_id: msg.tool_call_id || '', content: msg.content });
    } else if (msg.role === 'assistant') {
      const assistantMsg: Record<string, any> = { role: 'assistant', content: msg.content };
      if (msg.reasoning_content) assistantMsg.reasoning_content = msg.reasoning_content;
      result.push(assistantMsg);
    } else {
      result.push({ role: msg.role, content: msg.content });
    }
  }

  // 清理不完整的 tool_calls（历史消息中间可能有 tool_calls 但没有对应的 tool 响应）
  // DeepSeek 要求：每个 assistant(tool_calls) 的每个 tool_call_id 都必须有对应的 tool 响应
  const toolResponseIds = new Set<string>();
  for (const msg of result) {
    if (msg.role === 'tool' && msg.tool_call_id) {
      toolResponseIds.add(msg.tool_call_id);
    }
  }
  for (const msg of result) {
    if (msg.role === 'assistant' && Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0) {
      const hasMissingResponse = msg.tool_calls.some(tc => !toolResponseIds.has(tc.id));
      if (hasMissingResponse) {
        // 有缺失的 tool 响应，移除所有 tool_calls，保留文本内容
        delete msg.tool_calls;
        if (!msg.content) msg.content = '';
      }
    }
  }

  // 移除孤儿 tool 消息（其 tool_call_id 不在任何 assistant(tool_calls) 中）
  const remainingCallIds = new Set<string>();
  for (const msg of result) {
    if (msg.role === 'assistant' && Array.isArray(msg.tool_calls)) {
      for (const tc of msg.tool_calls) remainingCallIds.add(tc.id);
    }
  }
  for (let i = result.length - 1; i >= 0; i--) {
    if (result[i].role === 'tool' && result[i].tool_call_id && !remainingCallIds.has(result[i].tool_call_id)) {
      result.splice(i, 1);
    }
  }

  return result;
}

// ============================================================================
// 四、核心循环：agentLoop 异步生成器
// ============================================================================

/**
 * agentLoop - Agent 核心循环
 *
 * 这是一个异步生成器函数，采用与 Claude Code query() 类似的设计：
 * 每次迭代执行以下步骤：
 * 1. 上下文窗口管理（压缩/裁剪）
 * 2. 构建 API 请求（系统提示 + 工具列表 + 消息历史）
 * 3. 调用 AI 模型（流式输出）
 * 4. 解析工具调用
 * 5. 执行工具（通过 ToolOrchestrator）
 * 6. 将工具结果注入对话历史
 * 7. 检查停止条件
 *
 * @param state - 可变 Agent 状态
 * @param config - 循环配置
 * @param aiModelManager - AI 模型管理器实例
 * @param toolOrchestrator - 工具编排器实例
 * @yields AgentEvent - 流式事件
 * @returns TerminalState - 终止状态
 */
export async function* agentLoop(
  state: AgentState,
  config: AgentLoopConfig,
  aiModelManager: any,
  toolOrchestrator: any,
): AsyncGenerator<AgentEvent, TerminalState, void> {
  const startTime = Date.now();
  const abortSignal = config.abortController?.signal;

  // 初始化新状态字段（如果未设置）
  if (!state.currentModel) {
    state.currentModel = config.currentModel || 'claude-sonnet-4-20250514';
  }
  if (state.retryCount === undefined) {
    state.retryCount = 0;
  }
  if (state.lastError === undefined) {
    state.lastError = null;
  }

  // 检查取消信号
  const checkAbort = () => {
    if (abortSignal?.aborted) {
      return true;
    }
    return false;
  };

  // 主循环
  while (true) {
    // 1. 检查取消
    if (checkAbort()) {
      return {
        reason: 'user_abort',
        finalMessage: '用户中断了对话',
        usage: {
          totalTurns: state.turnCount,
          apiCalls: state.budget.currentApiCalls,
          estimatedTokens: state.budget.estimatedTokens,
          toolCalls: state.toolResults.size,
          totalDuration: Date.now() - startTime,
        },
      };
    }

    // 2. 检查预算
    if (state.turnCount >= state.budget.maxTurns) {
      // 尝试从最近的 assistant 消息中提取有意义的文本
      let maxTurnMessage = `已达到最大工具调用轮次限制（${state.budget.maxTurns} 轮）`;
      const lastAssistantMsg = [...state.messages].reverse().find(m => m.role === 'assistant' && m.content);
      if (lastAssistantMsg?.content) {
        maxTurnMessage = lastAssistantMsg.content;
      } else if (state.toolResults.size > 0) {
        // 所有工具都执行了但没有文字回复，拼接工具结果摘要
        const summaries: string[] = [];
        state.toolResults.forEach((r) => {
          if (r.success) {
            summaries.push(`${r.toolName}: 执行成功`);
          } else {
            summaries.push(`${r.toolName}: ${r.error || '执行失败'}`);
          }
        });
        maxTurnMessage = `操作完成。工具执行结果：\n${summaries.join('\n')}`;
      }
      return {
        reason: 'max_turns',
        finalMessage: maxTurnMessage,
        usage: {
          totalTurns: state.turnCount,
          apiCalls: state.budget.currentApiCalls,
          estimatedTokens: state.budget.estimatedTokens,
          toolCalls: state.toolResults.size,
          totalDuration: Date.now() - startTime,
        },
      };
    }

    if (state.budget.currentApiCalls >= state.budget.maxApiCalls) {
      return {
        reason: 'budget_exceeded',
        finalMessage: `已达到最大 API 调用次数限制（${state.budget.maxApiCalls} 次）`,
        usage: {
          totalTurns: state.turnCount,
          apiCalls: state.budget.currentApiCalls,
          estimatedTokens: state.budget.estimatedTokens,
          toolCalls: state.toolResults.size,
          totalDuration: Date.now() - startTime,
        },
      };
    }

    if (state.budget.estimatedTokens >= state.budget.maxTokens) {
      return {
        reason: 'budget_exceeded',
        finalMessage: `已达到 Token 限制（${state.budget.maxTokens} tokens）`,
        usage: {
          totalTurns: state.turnCount,
          apiCalls: state.budget.currentApiCalls,
          estimatedTokens: state.budget.estimatedTokens,
          toolCalls: state.toolResults.size,
          totalDuration: Date.now() - startTime,
        },
      };
    }

    // 3. 上下文窗口管理
    state.contextWindow.currentTokens = calculateTotalTokens(state.messages);

    if (state.contextWindow.currentTokens > state.contextWindow.threshold) {
      const tokensFreed = applyCompression(state);
      if (tokensFreed > 0) {
        yield {
          type: 'compression',
          strategy: state.contextWindow.compressStrategy,
          tokensFreed,
        };
        state.consecutiveCompressionFailures = 0;
      } else {
        state.consecutiveCompressionFailures++;
        // 熔断器：连续压缩失败 3 次终止
        if (state.consecutiveCompressionFailures >= 3) {
          return {
            reason: 'compression_failure',
            finalMessage: '上下文压缩连续失败 3 次，终止对话',
            usage: {
              totalTurns: state.turnCount,
              apiCalls: state.budget.currentApiCalls,
              estimatedTokens: state.budget.estimatedTokens,
              toolCalls: state.toolResults.size,
              totalDuration: Date.now() - startTime,
            },
          };
        }
      }
    }

    // 4. 构建 API 请求
    const toolRegistry = toolOrchestrator['registry'] || toolOrchestrator.getRegistry?.();
    const availableTools = toolRegistry?.getAllTools?.() || [];

    // 获取技能列表用于系统提示词注入
    const skillListing = config.skillDiscovery?.getSkillListing(
      Array.from(config.skillRegistry?.getAllSkills?.() || []),
      config.contextWindowSize,
    );

    const fullSystemPrompt = config.systemPrompt.includes('<identity>')
      ? config.systemPrompt  // PromptBuilder 已构建完整 prompt
      : buildSystemPrompt(config.systemPrompt || '', availableTools, skillListing);  // 降级：追加工具列表

    const apiMessages = [
      { role: 'system', content: fullSystemPrompt },
      ...convertToApiMessages(state.messages),
    ];

    // DEBUG: 检查 tool_calls 完整性
    for (let i = 0; i < apiMessages.length; i++) {
      const msg = apiMessages[i];
      if (msg.role === 'assistant' && Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0) {
        const ids = msg.tool_calls.map((tc: any) => tc.id);
        const nextMsg = apiMessages[i + 1];
        if (!nextMsg || nextMsg.role !== 'tool') {
          console.error(`[DEBUG] assistant(tool_calls) at index ${i} has NO tool response following it! IDs:`, ids);
        }
      }
    }

    // ========== 任务提醒检查 ==========
    // 当 AI 长时间未使用任务工具时，注入提醒消息
    if (state.turnsSinceLastTaskWrite >= TASK_REMINDER_CONFIG.TURNS_SINCE_WRITE &&
        state.turnsSinceLastTaskReminder >= TASK_REMINDER_CONFIG.TURNS_BETWEEN_REMINDERS) {
      const taskContext: TaskContext = {
        taskListId: 'default',
        agentId: config.userId
      };
      const reminderMessage = generateTaskReminder(taskContext);
      state.messages.push({
        role: 'user',
        content: reminderMessage,
        timestamp: Date.now(),
      });
      state.turnsSinceLastTaskReminder = 0;
      // 重新计算 API 消息
      apiMessages.splice(1, 0, { role: 'user', content: reminderMessage });
    }

    // 5. 调用 AI 模型
    state.budget.currentApiCalls++;
    let assistantContent = '';
    let toolCalls: ParsedToolCall[] = [];

    // ========== 触发 PreAIResponse Hook（AI 响应前）==========
    // 直接使用 HookEngine，不阻塞主流程
    HookEngine.getInstance().executeHooks('PreAIResponse', {
      event: 'PreAIResponse',
      timestamp: Date.now(),
      sessionId: config.sessionId || 'default-session',
      userId: state.messages.find(m => m.role === 'user')?.content?.substring(0, 50) || 'unknown',
      aiPrompt: fullSystemPrompt,
      metadata: {
        apiMessagesCount: apiMessages.length,
        availableToolsCount: availableTools.length
      }
    }, { sessionId: config.sessionId || 'default-session' }).catch((error) => {
      console.warn('[agentLoop] PreAIResponse Hook 执行出错:', error);
    });

    try {
      // 用于收集流式 token 的缓冲区
      const tokenChunks: string[] = [];

      // 调用 AI 模型（使用 currentModel 而非自动路由）
      const callResult = await aiModelManager.callModel(apiMessages, {
        model: state.currentModel,
        stream: true,
        tools: toolRegistry?.toOpenAIFormat?.() || undefined,
        toolChoice: 'auto',
        signal: abortSignal,
        onChunk: (chunk: string) => {
          if (chunk) {
            tokenChunks.push(chunk);
          }
        },
      });

      assistantContent = callResult.content || tokenChunks.join('');
      if (callResult.toolCalls && callResult.toolCalls.length > 0) {
        toolCalls = parseToolCalls(callResult.toolCalls);
      }

      // ========== 触发 PostAIResponse Hook（AI 响应后）==========
      HookEngine.getInstance().executeHooks('PostAIResponse', {
        event: 'PostAIResponse',
        timestamp: Date.now(),
        sessionId: config.sessionId || 'default-session',
        userId: state.messages.find(m => m.role === 'user')?.content?.substring(0, 50) || 'unknown',
        aiPrompt: fullSystemPrompt,
        aiResponse: assistantContent,
        metadata: {
          hasToolCalls: toolCalls.length > 0,
          toolCallsCount: toolCalls.length
        }
      }, { sessionId: config.sessionId || 'default-session' }).catch((error) => {
        console.warn('[agentLoop] PostAIResponse Hook 执行出错:', error);
      });

      // 将收集的 token 作为流式事件 yield 出去
      for (const chunk of tokenChunks) {
        yield { type: 'token', content: chunk };
      }

      // 添加 assistant 消息到历史
      if (assistantContent || toolCalls.length > 0) {
        const assistantMsg: Message = {
          role: 'assistant',
          content: assistantContent,
          timestamp: Date.now(),
        };
        // DeepSeek 思考模式要求原样回传 reasoning_content
        if (callResult.reasoning_content) {
          assistantMsg.reasoning_content = callResult.reasoning_content;
        }
        state.messages.push(assistantMsg);

        // 如果有工具调用，添加 tool_use 消息
        for (const tc of toolCalls) {
          state.messages.push({
            role: 'tool_use',
            content: '',
            tool_use_name: tc.name,
            tool_use_input: tc.input,
            tool_call_id: tc.id,
            timestamp: Date.now(),
          });
        }
      }

      // 6. 解析并执行工具
      if (toolCalls.length > 0) {
        // 更新预算
        state.turnCount++;
        state.budget.currentTurns = state.turnCount;
        state.transition = ContinueReason.next_turn;

        // 为每个工具调用生成流式事件
        for (const tc of toolCalls) {
          yield {
            type: 'tool_start',
            toolName: tc.name,
            toolCallId: tc.id,
            input: tc.input,
          };
        }

        // 执行工具调用
        const toolContext = {
          userId: config.systemPrompt?.includes('userId:')
            ? config.systemPrompt.match(/userId:(\w+)/)?.[1] || 'unknown'
            : 'unknown',
          sessionId: 'default-session',
          availableTools: availableTools,
        };

        // 转换格式以适配 ToolOrchestrator
        const toolCallObjects = toolCalls.map((tc) => ({
          id: tc.id,
          name: tc.name,
          arguments: tc.input,
        }));

        const toolResults = await toolOrchestrator.executeTools(toolCallObjects, toolContext);

        // 处理工具执行结果
        for (const result of toolResults) {
          // 存储结果
          state.toolResults.set(result.toolCallId, result);

          // 流式输出结果事件
          yield {
            type: 'tool_result',
            toolName: result.toolName,
            toolCallId: result.toolCallId,
            success: result.success,
            data: result.data,
            error: result.error,
          };

          // 将工具结果注入对话历史
          const resultContent = result.success
            ? JSON.stringify(result.data, null, 2)
            : `工具执行失败: ${result.error || '未知错误'}`;

          state.messages.push({
            role: 'tool_result',
            content: resultContent,
            tool_call_id: result.toolCallId,
            timestamp: Date.now(),
          });

          // 更新 Token 估算
          state.budget.estimatedTokens += estimateTokens(resultContent);

          // 当 AI 调用 TaskCreate 或 TaskUpdate 时，重置任务写入计数器
          if (result.toolName === 'TaskCreate' || result.toolName === 'TaskUpdate') {
            state.turnsSinceLastTaskWrite = 0;
          }

          // 每轮结束时增加任务提醒计数器
          state.turnsSinceLastTaskReminder++;
        }

        // ========== 工具结果后注入提醒 ==========
        // 在工具结果之后注入一条 user 消息，强化 AI 在后续对话中继续使用工具的纪律。
        // 这是解决"多轮对话中 AI 忽略工具调用"的关键措施。
        const toolNames = toolCalls.map(tc => tc.name);
        state.messages.push({
          role: 'user',
          content: `<system-reminder>工具 ${toolNames.join(', ')} 已执行完毕。` +
            `请根据执行结果回复用户。如果用户后续请求涉及数据操作（创建/修改/查询任务、日记、习惯、财务等），` +
            `必须继续调用对应工具，禁止仅回复文字。现在请回复用户。</system-reminder>`,
          timestamp: Date.now(),
        });

        // 继续下一轮
        state.transition = ContinueReason.next_turn;
        continue;
      }

      // 7. 无工具调用，正常结束
      const finalMessage = assistantContent || '模型未返回任何内容';
      return {
        reason: 'no_tool_calls',
        finalMessage,
        usage: {
          totalTurns: state.turnCount,
          apiCalls: state.budget.currentApiCalls,
          estimatedTokens: state.budget.estimatedTokens,
          toolCalls: state.toolResults.size,
          totalDuration: Date.now() - startTime,
        },
      };
    } catch (error) {
      const rawError = error instanceof Error ? error : new Error(String(error));
      const errorMessage = rawError.message;

      // 检查是否为用户中断
      if (abortSignal?.aborted || errorMessage.includes('AbortError')) {
        return {
          reason: 'user_abort',
          finalMessage: '用户中断了对话',
          usage: {
            totalTurns: state.turnCount,
            apiCalls: state.budget.currentApiCalls,
            estimatedTokens: state.budget.estimatedTokens,
            toolCalls: state.toolResults.size,
            totalDuration: Date.now() - startTime,
          },
        };
      }

      // 构建错误上下文
      const errorContext: ErrorContext = {
        provider: 'openai', // 默认提供商，可根据实际情况调整
        model: state.currentModel,
        approxTokens: state.budget.estimatedTokens,
        contextLength: state.contextWindow.currentTokens,
        numMessages: state.messages.length,
      };

      // 使用错误分类系统处理错误
      const action = await handleApiError(rawError, state, errorContext);

      // 根据重试动作执行相应策略
      switch (action) {
        case RetryAction.Retry:
          // 立即重试
          console.log('[SOPAgent] 立即重试');
          state.transition = ContinueReason.error_recovery;
          continue;

        case RetryAction.RetryWithBackoff: {
          // 立即重试（不退避，避免无意义的等待）
          console.log('[SOPAgent] 立即重试');
          state.transition = ContinueReason.error_recovery;
          continue;
        }

        case RetryAction.CompressThenRetry: {
          // 压缩后重试
          console.log('[SOPAgent] 压缩上下文后重试');
          state.transition = ContinueReason.compress_retry;
          state.hasAttemptedCompression = true;

          const tokensFreed = applyCompression(state);
          yield {
            type: 'compression',
            strategy: state.contextWindow.compressStrategy,
            tokensFreed,
          };

          if (tokensFreed > 0) {
            continue;
          } else {
            state.consecutiveCompressionFailures++;
            if (state.consecutiveCompressionFailures >= 3) {
              return {
                reason: 'compression_failure',
                finalMessage: '上下文压缩连续失败 3 次，终止对话',
                usage: {
                  totalTurns: state.turnCount,
                  apiCalls: state.budget.currentApiCalls,
                  estimatedTokens: state.budget.estimatedTokens,
                  toolCalls: state.toolResults.size,
                  totalDuration: Date.now() - startTime,
                },
              };
            }
            continue;
          }
        }

        case RetryAction.FallbackThenRetry:
          // 降级后重试（降级已在 handleApiError 中执行）
          console.log('[SOPAgent] 使用降级模型重试');
          state.transition = ContinueReason.error_recovery;
          continue;

        case RetryAction.Abort:
          // 中止操作
          console.log(`[SOPAgent] 中止操作: ${errorMessage}`);
          return {
            reason: 'unrecoverable_error',
            finalMessage: `不可恢复的错误: ${errorMessage}`,
            usage: {
              totalTurns: state.turnCount,
              apiCalls: state.budget.currentApiCalls,
              estimatedTokens: state.budget.estimatedTokens,
              toolCalls: state.toolResults.size,
              totalDuration: Date.now() - startTime,
            },
          };

        default:
          // 未知动作，默认中止
          return {
            reason: 'unrecoverable_error',
            finalMessage: `未知重试动作: ${action}`,
            usage: {
              totalTurns: state.turnCount,
              apiCalls: state.budget.currentApiCalls,
              estimatedTokens: state.budget.estimatedTokens,
              toolCalls: state.toolResults.size,
              totalDuration: Date.now() - startTime,
            },
          };
      }
    }
  }
}

/**
 * 应用上下文压缩
 *
 * 策略：
 * - archive_to_memory: 将旧消息归档到记忆系统，保留 system + 摘要占位 + 最近消息
 *   （压缩丢弃的内容不是丢失，而是进入记忆系统的 observation 层）
 * - truncate: 保留最近 50% 的消息
 * - summarize: 截断到100字拼接（降级策略，不推荐）
 * - keep_recent: 保留最近的 15 条消息
 *
 * @param state - Agent 状态
 * @returns 释放的 Token 数量
 */
function applyCompression(state: AgentState): number {
  const oldTokens = calculateTotalTokens(state.messages);

  switch (state.contextWindow.compressStrategy) {
    case 'archive_to_memory': {
      // 分离 system 消息、早期消息和最近消息
      const systemMessages = state.messages.filter((m) => m.role === 'system');
      const nonSystem = state.messages.filter((m) => m.role !== 'system');
      const recentCount = 10;
      const recentMessages = nonSystem.slice(-recentCount);
      const oldMessages = nonSystem.slice(0, -recentCount);

      if (oldMessages.length > 0) {
        // 1. 将旧消息归档到记忆系统
        const mm = state.contextWindow.memoryManager;
        if (mm) {
          for (let i = 0; i < oldMessages.length; i++) {
            const m = oldMessages[i];
            if (m.role === 'user' || m.role === 'assistant') {
              try {
                mm.syncAll(m.content, '', 'archive');
              } catch (e) {
                console.warn('[applyCompression] 归档到记忆系统失败:', e);
              }
            }
          }
          console.log(`[applyCompression] 已归档 ${oldMessages.length} 条旧消息到记忆系统`);
        }

        // 2. 生成摘要占位（后续由 LLM 异步摘要覆盖，此处先用简短占位）
        const summaryContent = `[对话摘要] 之前的 ${oldMessages.length} 条对话已归档到记忆系统。灵犀可以通过记忆系统回忆这些内容。`;

        state.messages = [
          ...systemMessages,
          { role: 'user' as const, content: summaryContent, timestamp: Date.now() },
          { role: 'assistant' as const, content: '[已了解之前的对话内容，需要时可以回忆]', timestamp: Date.now() },
          ...recentMessages,
        ];
      } else {
        state.messages = [...systemMessages, ...recentMessages];
      }
      break;
    }

    case 'truncate': {
      const keepCount = Math.max(2, Math.floor(state.messages.length * 0.5));
      state.messages = state.messages.slice(-keepCount);
      break;
    }

    case 'summarize': {
      // 分离 system 消息、早期消息和最近消息
      const systemMessages = state.messages.filter((m) => m.role === 'system');
      const nonSystem = state.messages.filter((m) => m.role !== 'system');
      const recentCount = 10;
      const recentMessages = nonSystem.slice(-recentCount);
      const oldMessages = nonSystem.slice(0, -recentCount);

      if (oldMessages.length > 0) {
        // 将早期对话压缩为一条摘要消息
        const summaryParts: string[] = [];
        for (const m of oldMessages) {
          if (m.role === 'user' || m.role === 'assistant') {
            const preview = m.content.length > 100 ? m.content.substring(0, 100) + '...' : m.content;
            summaryParts.push(`[${m.role}]: ${preview}`);
          }
        }
        const summaryContent = `[对话摘要] 以下是之前对话的关键内容摘要（共 ${oldMessages.length} 条消息被压缩）：\n${summaryParts.join('\n')}`;

        state.messages = [
          ...systemMessages,
          { role: 'user' as const, content: summaryContent, timestamp: Date.now() },
          { role: 'assistant' as const, content: '[已了解之前的对话内容]', timestamp: Date.now() },
          ...recentMessages,
        ];
      } else {
        state.messages = [...systemMessages, ...recentMessages];
      }
      break;
    }

    case 'keep_recent': {
      state.messages = state.messages.slice(-15);
      break;
    }

    default: {
      state.messages = state.messages.slice(-10);
    }
  }

  const newTokens = calculateTotalTokens(state.messages);
  return oldTokens - newTokens;
}

// ============================================================================
// 五、会话管理层：SOPAgentEngine
// ============================================================================

/**
 * SOPAgentEngine - Agent 引擎（双层架构的会话管理层）
 *
 * 参考 Claude Code 的 QueryEngine 设计，负责：
 * 1. 会话生命周期管理（mutableMessages, usage tracking, budget tracking）
 * 2. 驱动一次完整的用户交互（submitUserInput）
 * 3. 支持取消控制器（AbortController）
 * 4. 错误处理和恢复策略
 * 5. 结构化结果提取
 *
 * 与 agentLoop() 的分工：
 * - SOPAgentEngine 关注：用户说了什么、花了多少资源、这轮结果是否成功
 * - agentLoop() 关注：消息是否需要压缩、API 返回了什么、工具执行是否成功
 */
export class SOPAgentEngine {
  /** 可变消息历史（会话期间持久化） */
  private mutableMessages: Message[] = [];

  /** 工具执行结果 Map */
  private toolResults: Map<string, ToolExecutionResult> = new Map();

  /** 预算控制 */
  private budget: BudgetControl;

  /** 上下文窗口管理 */
  private contextWindow: ContextWindow;

  /** AI 模型管理器实例 */
  private aiModelManager: any;

  /** 工具编排器实例 */
  private toolOrchestrator: any;

  /** 配置参数 */
  private config: AgentEngineConfig;

  /** 是否已初始化 */
  private initialized: boolean = false;

  /** 会话开始时间 */
  private sessionStartTime: number = 0;

  /** 当前活跃的 AbortController */
  private activeAbortController: AbortController | null = null;

  /** 灵犀引擎处理器（可选，由外部注入） */
  private lingxiHandler: { handleUserMessage: (msg: string) => void; getBehaviorPrompt: () => string } | null = null;

  /** 记忆管理器（可选，由外部注入） */
  private memoryManager: any | null = null; // MemoryManager 实例

  /**
   * 构造函数
   *
   * @param config - Agent 引擎配置
   */
  constructor(config: AgentEngineConfig) {
    this.config = config;
    this.aiModelManager = config.aiModelManager;
    this.toolOrchestrator = config.toolOrchestrator;

    this.budget = {
      maxTurns: config.maxTurns ?? 20,
      currentTurns: 0,
      maxTokens: config.maxTokens ?? 128000,
      estimatedTokens: 0,
      maxApiCalls: config.maxApiCalls ?? 25,
      currentApiCalls: 0,
    };

    this.contextWindow = {
      currentTokens: 0,
      threshold: config.compressionThreshold ?? 8000,
      compressStrategy: config.compressionStrategy ?? 'archive_to_memory',
    };

    // 初始化系统提示消息
    if (config.systemPrompt) {
      this.mutableMessages.push({
        role: 'system',
        content: config.systemPrompt,
        timestamp: Date.now(),
      });
    }
  }

  /**
   * 注入灵犀引擎处理器
   *
   * 由外部（如 AIChatInterface）在创建引擎后调用，
   * 将 LingxiContext 的方法注入到 Agent 引擎中。
   */
  setLingxiHandler(handler: { handleUserMessage: (msg: string) => void; getBehaviorPrompt: () => string }): void {
    this.lingxiHandler = handler;
  }

  /**
   * 注入记忆管理器
   *
   * 由外部（如 InfiniteCanvas）在创建引擎后调用，
   * 将 MemoryManager 注入，用于对话前预取记忆、对话后同步记忆。
   */
  setMemoryManager(manager: any): void {
    this.memoryManager = manager;
    this.contextWindow.memoryManager = manager;
    console.log('[SOPAgentEngine] MemoryManager 已注入');
  }

  /**
   * 获取记忆管理器（供外部使用）
   */
  getMemoryManager(): any {
    return this.memoryManager;
  }

  /** PromptBuilder 实例（用于结构化 system prompt 构建） */
  private promptBuilder: any | null = null;
  /** DeepSeek prefix cache: 缓存的稳定 system prompt 前缀 */
  private _cachedPrefix: string | null = null;
  /** 动态数据提供者（天气/任务/城市，每次对话前调用获取最新值） */
  private dynamicDataProvider: (() => { weatherInfo: string; taskSummary: string; cityName: string }) | null = null;

  /**
   * 注入 PromptBuilder 实例
   */
  setPromptBuilder(builder: any): void {
    this.promptBuilder = builder;
    console.log('[SOPAgentEngine] PromptBuilder 已注入');
  }

  /**
   * 注入动态数据提供者（天气/任务/城市）
   */
  setDynamicDataProvider(provider: () => { weatherInfo: string; taskSummary: string; cityName: string }): void {
    this.dynamicDataProvider = provider;
  }

  /**
   * 提交用户输入，驱动一次完整交互
   *
   * 这是 SOPAgentEngine 的核心方法，对应 QueryEngine 的 submitMessage()。
   * 采用与 Claude Code 类似的分阶段设计：
   * 1. 设置阶段：初始化状态，检查预算
   * 2. 用户输入处理：将用户消息注入历史
   * 3. 系统初始化消息：yield 工具和系统信息
   * 4. 主查询循环：for await of agentLoop(...)
   * 5. 预算检查：USD/轮次限制
   * 6. 结果提取：最终结果输出
   *
   * @param input - 用户输入文本
   * @yields AgentEvent - 流式事件
   * @returns 最终结果信息
   */
  async *submitUserInput(input: string): AsyncGenerator<AgentEvent, TerminalState, void> {
    // 阶段 1：设置
    if (!this.initialized) {
      this.sessionStartTime = Date.now();
      this.initialized = true;

      // ========== 触发 SessionStart Hook（会话开始时）==========
      HookEngine.getInstance().executeHooks('SessionStart', {
        event: 'SessionStart',
        timestamp: Date.now(),
        sessionId: this.config.sessionId || 'default-session',
        userId: this.config.userId,
        metadata: {
          systemPromptLength: this.config.systemPrompt?.length || 0,
          maxTurns: this.budget.maxTurns
        }
      }, { sessionId: this.config.sessionId || 'default-session', userId: this.config.userId }).catch((error) => {
        console.warn('[SOPAgentEngine] SessionStart Hook 执行出错:', error);
      });
    }

    // 创建新的 AbortController
    this.activeAbortController = this.config.abortController ?? new AbortController();
    const abortSignal = this.activeAbortController.signal;

    // 阶段 2：用户输入处理
    const userMessage: Message = {
      role: 'user',
      content: input,
      timestamp: Date.now(),
    };
    this.mutableMessages.push(userMessage);

    // ========== 灵犀引擎：情绪检测 + 生命状态更新 ==========
    if (this.lingxiHandler) {
      try {
        this.lingxiHandler.handleUserMessage(input);
      } catch (e) {
        console.warn('[SOPAgentEngine] 灵犀引擎处理出错:', e);
      }
    }

    // ========== 记忆系统：对话前预取相关记忆 ==========
    let memoryContext = '';
    if (this.memoryManager) {
      try {
        memoryContext = this.memoryManager.prefetchAll(input, this.config.sessionId);
        if (memoryContext) {
          console.log('[SOPAgentEngine] 记忆预取成功，上下文长度:', memoryContext.length);
        }
      } catch (e) {
        console.warn('[SOPAgentEngine] 记忆预取失败:', e);
      }
    }

    // ========== 触发 UserPromptSubmit Hook（用户提交输入时）==========
    HookEngine.getInstance().executeHooks('UserPromptSubmit', {
      event: 'UserPromptSubmit',
      timestamp: Date.now(),
      sessionId: this.config.sessionId || 'default-session',
      userId: this.config.userId,
      aiPrompt: input,
      metadata: {
        messageCount: this.mutableMessages.length,
        turnCount: this.budget.currentTurns
      }
    }, { sessionId: this.config.sessionId || 'default-session', userId: this.config.userId }).catch((error) => {
      console.warn('[SOPAgentEngine] UserPromptSubmit Hook 执行出错:', error);
    });

    // 阶段 3：yield 系统初始化消息
    yield {
      type: 'system_init',
      info: `会话已启动，系统提示词: ${this.config.systemPrompt?.substring(0, 50)}...`,
    };

    // 阶段 4：主查询循环
    // 动态构建 system prompt（PromptBuilder 优先，降级走手拼）
    let dynamicSystemPrompt: string;

    if (this.promptBuilder) {
      // 新路径：PromptBuilder 一次性构建完整 system prompt
      const behaviorPrompt = this.lingxiHandler?.getBehaviorPrompt?.() || '';
      const dynamicData = this.dynamicDataProvider?.() || { weatherInfo: '', taskSummary: '', cityName: '' };
      const availableTools = this.toolOrchestrator.getRegistry().getAllTools();

      const result = await this.promptBuilder.buildSystemPrompt({
        availableTools,
        memoryContext,
        lingxiBehaviorPrompt: behaviorPrompt,
        weatherContext: dynamicData.weatherInfo,
        taskSummary: dynamicData.taskSummary,
        cityName: dynamicData.cityName,
        sessionId: this.config.sessionId,
        userId: this.config.userId,
        activeSkills: [],
      });
      dynamicSystemPrompt = result.systemPrompt;

      // DeepSeek prefix cache 优化：
      // system prompt 分为 cachedPrompt（稳定） + dynamicPrompt（动态）
      // 稳定前缀保持不变，动态部分用第二条 system 消息追加
      if (result.cachedPrompt && result.dynamicPrompt) {
        // 首次构建或稳定前缀变化时，设置 cached 部分
        if (!this._cachedPrefix || this._cachedPrefix !== result.cachedPrompt) {
          this._cachedPrefix = result.cachedPrompt;
          if (this.mutableMessages[0]?.role === 'system') {
            this.mutableMessages[0].content = result.cachedPrompt;
          } else {
            this.mutableMessages.unshift({ role: 'system', content: result.cachedPrompt, timestamp: Date.now() });
          }
        }

        // 动态部分：更新第二条 system 消息（或插入）
        const dynamicIdx = this.mutableMessages.findIndex((m: any, i: number) => i > 0 && m.role === 'system');
        if (dynamicIdx >= 0) {
          this.mutableMessages[dynamicIdx].content = result.dynamicPrompt;
        } else {
          this.mutableMessages.splice(1, 0, { role: 'system', content: result.dynamicPrompt, timestamp: Date.now() });
        }
      } else {
        // 降级：没有分离缓存时，整体更新
        if (this.mutableMessages[0]?.role === 'system') {
          this.mutableMessages[0].content = dynamicSystemPrompt;
        }
      }
    } else {
      // 降级路径：原来的字符串拼接（向后兼容）
      dynamicSystemPrompt = this.config.systemPrompt || '';
      if (this.lingxiHandler) {
        const behaviorPrompt = this.lingxiHandler.getBehaviorPrompt();
        if (behaviorPrompt) {
          dynamicSystemPrompt += `\n\n${behaviorPrompt}`;
        }
      }
      if (memoryContext) {
        dynamicSystemPrompt += `\n\n${memoryContext}`;
      }
    }

    const state: AgentState = {
      messages: [...this.mutableMessages],
      toolResults: this.toolResults,
      budget: { ...this.budget, currentApiCalls: 0, currentTurns: 0 },
      contextWindow: { ...this.contextWindow },
      turnCount: 0,  // 每次用户发新消息都重置，避免跨消息累积导致后续轮次不足
      transition: undefined,
      hasAttemptedCompression: false,
      consecutiveCompressionFailures: 0,
      turnsSinceLastTaskWrite: 0,
      turnsSinceLastTaskReminder: 0,
      currentModel: this.config.currentModel || 'claude-sonnet-4-20250514',
      retryCount: 0,
      lastError: null,
    };

    let terminalResult: TerminalState;
    const loopGenerator = agentLoop(
      state,
      {
        systemPrompt: dynamicSystemPrompt,
        maxTurns: this.budget.maxTurns,
        maxTokens: this.budget.maxTokens,
        maxApiCalls: this.budget.maxApiCalls,
        compressionThreshold: this.contextWindow.threshold,
        compressionStrategy: this.contextWindow.compressStrategy,
        abortController: this.activeAbortController,
        verbose: this.config.verbose,
        currentModel: state.currentModel,
      },
      this.aiModelManager,
      this.toolOrchestrator,
    );

    try {
      // 手动迭代生成器，以捕获 return 值
      let iteration = await loopGenerator.next();
      while (!iteration.done) {
        yield iteration.value as AgentEvent;
        iteration = await loopGenerator.next();
      }
      // iteration.value 是 agentLoop 的 return 值（TerminalState）
      terminalResult = iteration.value as TerminalState;

      // 如果终止原因是 max_turns 且 AI 没有输出文字，
      // yield complete 事件让前端拿到有意义的消息
      if (terminalResult.reason === 'max_turns' && terminalResult.finalMessage) {
        yield {
          type: 'complete' as const,
          finalMessage: terminalResult.finalMessage,
          turnCount: terminalResult.usage.totalTurns,
          usage: terminalResult.usage,
        } as AgentEvent;
      }
    } catch (error) {
      terminalResult = {
        reason: 'unrecoverable_error',
        finalMessage: error instanceof Error ? error.message : String(error),
        usage: {
          totalTurns: state.turnCount,
          apiCalls: state.budget.currentApiCalls,
          estimatedTokens: state.budget.estimatedTokens,
          toolCalls: state.toolResults.size,
          totalDuration: Date.now() - this.sessionStartTime,
        },
      };

      yield {
        type: 'error',
        message: terminalResult.finalMessage,
        recoverable: false,
      };
    }

    // 阶段 5：更新内部状态
    // 写回前清理孤儿 tool_use（防止工具执行中途异常导致 tool_use 无配对 tool_result）
    const cleanedMessages = this._cleanOrphanToolMessages(state.messages);
    this.mutableMessages = cleanedMessages;
    this.toolResults = state.toolResults;
    this.budget.currentTurns = state.budget.currentTurns;
    this.budget.currentApiCalls = state.budget.currentApiCalls;
    this.budget.estimatedTokens = state.budget.estimatedTokens;
    this.contextWindow.currentTokens = state.contextWindow.currentTokens;

    // ========== 触发 SessionEnd Hook（会话结束时）==========
    HookEngine.getInstance().executeHooks('SessionEnd', {
      event: 'SessionEnd',
      timestamp: Date.now(),
      sessionId: this.config.sessionId || 'default-session',
      userId: this.config.userId,
      metadata: {
        reason: terminalResult.reason,
        totalTurns: terminalResult.usage.totalTurns,
        apiCalls: terminalResult.usage.apiCalls,
        toolCalls: terminalResult.usage.toolCalls,
        duration: terminalResult.usage.totalDuration
      }
    }, { sessionId: this.config.sessionId || 'default-session', userId: this.config.userId }).catch((error) => {
      console.warn('[SOPAgentEngine] SessionEnd Hook 执行出错:', error);
    });

    // 阶段 6：返回终止状态
    return terminalResult;
  }

  /**
   * 清理消息历史中的孤儿 tool_use
   *
   * 当工具执行中途异常时，tool_use 已 push 但 tool_result 没 push，
   * 导致消息历史中存在没有配对 tool_result 的 tool_use。
   * 这些孤儿 tool_use 会在下次 convertToApiMessages 时被合并为
   * assistant(tool_calls)，但缺少对应的 tool 响应，导致 DeepSeek 400。
   *
   * @param messages - 原始消息数组
   * @returns 清理后的消息数组
   */
  private _cleanOrphanToolMessages(messages: Message[]): Message[] {
    // 收集所有 tool_result 的 tool_call_id
    const resultIds = new Set<string>();
    for (const msg of messages) {
      if (msg.role === 'tool_result' && msg.tool_call_id) {
        resultIds.add(msg.tool_call_id);
      }
    }

    // 移除没有配对 tool_result 的 tool_use
    return messages.filter(msg => {
      if (msg.role === 'tool_use' && msg.tool_call_id) {
        return resultIds.has(msg.tool_call_id);
      }
      return true;
    });
  }

  /**
   * 提交用户输入（返回完整结果的版本）
   *
   * 这是 submitUserInput() 的包装版本，收集所有事件后返回完整结果。
   * 适用于不需要流式输出的场景。
   *
   * @param input - 用户输入文本
   * @returns 完整结果
   */
  async submitAndGetResult(input: string): Promise<TerminalState> {
    const events: AgentEvent[] = [];
    let terminalResult: TerminalState;

    // @ts-ignore: generator 迭代
    for await (const event of this.submitUserInput(input)) {
      events.push(event);
    }

    // 提取最终结果
    const completeEvent = events.find((e) => e.type === 'complete') as
      | { type: 'complete'; finalMessage: string; turnCount: number; usage: UsageStats }
      | undefined;

    if (completeEvent) {
      terminalResult = {
        reason: 'no_tool_calls',
        finalMessage: completeEvent.finalMessage,
        usage: completeEvent.usage,
      };
    } else {
      terminalResult = {
        reason: 'no_tool_calls',
        finalMessage: '对话正常结束',
        usage: {
          totalTurns: this.budget.currentTurns,
          apiCalls: this.budget.currentApiCalls,
          estimatedTokens: this.budget.estimatedTokens,
          toolCalls: this.toolResults.size,
          totalDuration: Date.now() - this.sessionStartTime,
        },
      };
    }

    return terminalResult;
  }

  /**
   * 取消当前会话
   *
   * 通过触发 AbortController 中断正在进行的 agentLoop。
   */
  cancel(): void {
    if (this.activeAbortController && !this.activeAbortController.signal.aborted) {
      this.activeAbortController.abort();
      console.log('[SOPAgentEngine] 会话已取消');
    }
  }

  /**
   * 获取当前会话状态
   *
   * @returns 会话状态信息
   */
  getSessionState(): {
    messageCount: number;
    turnCount: number;
    apiCalls: number;
    estimatedTokens: number;
    toolResults: number;
    isInitialized: boolean;
  } {
    return {
      messageCount: this.mutableMessages.length,
      turnCount: this.budget.currentTurns,
      apiCalls: this.budget.currentApiCalls,
      estimatedTokens: this.budget.estimatedTokens,
      toolResults: this.toolResults.size,
      isInitialized: this.initialized,
    };
  }

  /**
   * 获取完整使用统计
   *
   * @returns 使用统计信息
   */
  getUsageStats(): UsageStats {
    return {
      totalTurns: this.budget.currentTurns,
      apiCalls: this.budget.currentApiCalls,
      estimatedTokens: this.budget.estimatedTokens,
      toolCalls: this.toolResults.size,
      totalDuration: Date.now() - this.sessionStartTime,
    };
  }

  /**
   * 重置会话状态
   *
   * 清除所有消息历史、工具结果和预算计数。
   */
  reset(): void {
    this.mutableMessages = [];
    this.toolResults.clear();
    this.budget.currentTurns = 0;
    this.budget.currentApiCalls = 0;
    this.budget.estimatedTokens = 0;
    this.contextWindow.currentTokens = 0;
    this.initialized = false;
    this.sessionStartTime = 0;
    this.activeAbortController = null;

    // 重新添加系统提示
    if (this.config.systemPrompt) {
      this.mutableMessages.push({
        role: 'system',
        content: this.config.systemPrompt,
        timestamp: Date.now(),
      });
    }

    console.log('[SOPAgentEngine] 会话状态已重置');
  }

  /**
   * 销毁引擎实例
   *
   * 取消正在进行的会话，释放所有资源。
   */
  destroy(): void {
    this.cancel();
    this.reset();
    console.log('[SOPAgentEngine] 引擎已销毁');
  }
}

// ============================================================================
// 六、导出
// 所有类型已在声明处使用 export 关键字导出，无需重复导出
// ============================================================================
