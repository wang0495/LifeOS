/**
 * PromptCaching.ts - Anthropic Prompt Caching 策略
 *
 * 实现 system_and_3 缓存策略，在最多 4 个断点设置 cache_control 标记。
 * 通过 Anthropic 的 Prompt Caching API 功能，将系统提示词和最近的消息
 * 缓存起来，后续调用可节省约 75% 的输入 token 成本。
 *
 * 核心设计：
 * 1. 系统提示词（所有轮次稳定）始终缓存
 * 2. 最后 3 条非系统消息（滚动窗口）缓存
 * 3. 总共最多 4 个缓存断点
 *
 * 参考：Claude Code 的 apply_anthropic_cache_control 实现
 */

// ============================================================================
// 一、类型定义
// ============================================================================

/**
 * 缓存控制标记接口
 *
 * 用于标记消息内容块应该被缓存。
 * Anthropic API 会在后续请求中重用这些缓存的内容块。
 */
export interface CacheControlMarker {
  /** 缓存类型，固定为 'ephemeral'（临时缓存） */
  type: 'ephemeral';
  /** 缓存存活时间 */
  ttl?: '5m' | '1h';
}

/**
 * 文本内容块接口
 *
 * 表示消息中的一个文本内容块。
 * 当消息内容为数组格式时使用此结构。
 */
export interface TextContentBlock {
  /** 内容块类型 */
  type: 'text';
  /** 文本内容 */
  text: string;
  /** 可选的缓存控制标记 */
  cache_control?: CacheControlMarker;
}

/**
 * 内容块联合类型
 *
 * 消息内容可以是字符串或内容块数组。
 */
export type ContentBlock = string | TextContentBlock[];

/**
 * 对话消息接口（支持缓存标记）
 *
 * 扩展自 SOPAgentLoop 的 Message 类型，
 * 添加了对 Anthropic 原生 cache_control 字段的支持。
 */
export interface Message {
  /** 消息角色 */
  role: string;
  /** 消息内容，支持字符串或内容块数组 */
  content: ContentBlock;
  /** 工具调用 ID（tool_result 消息时使用） */
  tool_call_id?: string;
  /** 工具调用名称（tool_use 消息时使用） */
  tool_use_name?: string;
  /** 工具调用参数（tool_use 消息时使用） */
  tool_use_input?: Record<string, unknown>;
  /** API 错误标记 */
  apiError?: string;
  /** 消息创建时间戳 */
  timestamp?: number;
  /** Anthropic 原生缓存控制标记（tool 角色消息时使用） */
  cache_control?: CacheControlMarker;
}

/**
 * 缓存配置选项
 */
export interface CacheOptions {
  /** 缓存存活时间，默认 '5m' */
  cacheTTL?: '5m' | '1h';
  /** 最大缓存断点数量，默认 4 */
  maxBreakpoints?: number;
}

/**
 * 消息内容格式判断结果
 */
type ContentFormat = 'string' | 'array' | 'tool_role';

// ============================================================================
// 二、核心常量
// ============================================================================

/** 默认最大缓存断点数量 */
const DEFAULT_MAX_BREAKPOINTS = 4;

/** 默认缓存存活时间 */
const DEFAULT_CACHE_TTL: '5m' | '1h' = '5m';

// ============================================================================
// 三、辅助函数
// ============================================================================

/**
 * 深拷贝消息数组
 *
 * 使用结构化克隆确保所有嵌套对象都被正确复制，
 * 避免修改原始消息数据。
 *
 * @param messages - 原始消息数组
 * @returns 深拷贝后的消息数组
 */
function deepCloneMessages(messages: Message[]): Message[] {
  return messages.map((msg) => ({
    ...msg,
    // 对 content 进行深拷贝
    content:
      typeof msg.content === 'string'
        ? msg.content
        : JSON.parse(JSON.stringify(msg.content)),
    // 对其他可选字段进行拷贝
    tool_use_input: msg.tool_use_input
      ? JSON.parse(JSON.stringify(msg.tool_use_input))
      : undefined,
  }));
}

/**
 * 判断消息是否为系统提示词
 *
 * @param message - 消息对象
 * @returns 是否为系统消息
 */
function isSystemMessage(message: Message): boolean {
  return message.role === 'system';
}

/**
 * 判断消息内容格式类型
 *
 * 根据消息的 role 和 content 结构判断应该使用哪种缓存标记策略。
 *
 * @param message - 消息对象
 * @returns 内容格式类型
 */
function detectContentFormat(message: Message): ContentFormat {
  // tool 角色消息使用原生 Anthropic 模式（直接在消息级别添加 cache_control）
  if (message.role === 'tool') {
    return 'tool_role';
  }

  // 数组格式的内容
  if (Array.isArray(message.content)) {
    return 'array';
  }

  // 默认字符串格式
  return 'string';
}

/**
 * 创建缓存控制标记
 *
 * 根据配置选项创建 CacheControlMarker 对象。
 *
 * @param options - 缓存配置选项
 * @returns 缓存控制标记对象
 */
function createCacheMarker(options: CacheOptions): CacheControlMarker {
  return {
    type: 'ephemeral',
    ttl: options.cacheTTL ?? DEFAULT_CACHE_TTL,
  };
}

/**
 * 应用缓存标记到消息内容
 *
 * 根据不同的消息格式，将 cache_control 标记应用到正确的位置：
 *
 * - **字符串内容**：转换为 `[{type: "text", text: content, cache_control: marker}]`
 * - **数组内容**：在最后一个元素添加 `cache_control`
 * - **工具角色**：直接在消息添加 `cache_control`（原生 Anthropic 模式）
 *
 * @param message - 要应用标记的消息对象（已深拷贝）
 * @param marker - 缓存控制标记
 */
function applyCacheMarker(
  message: Message,
  marker: CacheControlMarker,
): void {
  const format = detectContentFormat(message);

  switch (format) {
    case 'tool_role':
      // 原生 Anthropic 模式：直接在消息级别添加 cache_control
      message.cache_control = marker;
      break;

    case 'array': {
      // 数组内容：在最后一个元素添加 cache_control
      const contentBlocks = message.content as TextContentBlock[];
      if (contentBlocks.length > 0) {
        const lastBlock = contentBlocks[contentBlocks.length - 1];
        lastBlock.cache_control = marker;
      }
      break;
    }

    case 'string':
    default: {
      // 字符串内容：转换为数组格式，并添加 cache_control
      const textContent = message.content as string;
      message.content = [
        {
          type: 'text',
          text: textContent,
          cache_control: marker,
        },
      ];
      break;
    }
  }
}

// ============================================================================
// 四、核心导出函数
// ============================================================================

/**
 * 应用 system_and_3 缓存策略到消息列表
 *
 * 在最多 4 个断点设置 cache_control 标记：
 * 1. 系统提示词（所有轮次稳定）- 始终缓存
 * 2-4. 最后 3 条非系统消息（滚动窗口）- 动态缓存
 *
 * 该策略基于 Anthropic 的 Prompt Caching API，通过将稳定的系统提示词
 * 和最近的消息缓存起来，后续 API 调用可以重用这些缓存，节省约 75% 的
 * 输入 token 成本。
 *
 * 工作流程：
 * 1. 深拷贝消息列表，不修改原始数据
 * 2. 如果第一条消息是系统提示词，应用缓存标记
 * 3. 从后往前找到最后 N 条非系统消息（N = maxBreakpoints - 1）
 * 4. 对这些消息应用缓存标记
 *
 * @param messages - 原始消息列表
 * @param options - 缓存配置选项（可选）
 * @returns 应用了缓存标记的深拷贝消息列表
 *
 * @example
 * ```typescript
 * const messages = [
 *   { role: 'system', content: '你是一个助手...' },
 *   { role: 'user', content: '你好' },
 *   { role: 'assistant', content: '你好！有什么可以帮助你的？' },
 *   { role: 'user', content: '请帮我写代码' },
 * ];
 *
 * const cachedMessages = applyCacheControl(messages, { cacheTTL: '5m' });
 * // 结果：
 * // - messages[0] (system) 添加了 cache_control
 * // - messages[3] (最后一条 user) 添加了 cache_control
 * // - messages[2] (倒数第二条 assistant) 添加了 cache_control
 * // - messages[1] (倒数第三条 user) 添加了 cache_control
 * // 原始 messages 数组未被修改
 * ```
 */
export function applyCacheControl(
  messages: Message[],
  options?: CacheOptions,
): Message[] {
  // 步骤 1：深拷贝消息列表，确保不修改原始数据
  const clonedMessages = deepCloneMessages(messages);

  // 如果消息为空，直接返回
  if (clonedMessages.length === 0) {
    return clonedMessages;
  }

  // 解析配置选项
  const maxBreakpoints = options?.maxBreakpoints ?? DEFAULT_MAX_BREAKPOINTS;

  // 步骤 2：创建缓存标记
  const marker = createCacheMarker(options ?? {});

  // 步骤 3：如果第一条消息是系统提示词，应用缓存标记
  let breakpointsUsed = 0;

  if (isSystemMessage(clonedMessages[0])) {
    applyCacheMarker(clonedMessages[0], marker);
    breakpointsUsed++;
  }

  // 步骤 4：找到最后 N 条非系统消息（N = maxBreakpoints - 已用断点数）
  const remainingBreakpoints = maxBreakpoints - breakpointsUsed;

  if (remainingBreakpoints <= 0) {
    // 如果系统提示词已经用完了所有断点，直接返回
    return clonedMessages;
  }

  // 从后往前收集非系统消息
  const nonSystemMessages: number[] = [];
  for (let i = clonedMessages.length - 1; i >= 0; i--) {
    if (!isSystemMessage(clonedMessages[i])) {
      nonSystemMessages.push(i);
    }
    // 收集到足够的消息后停止
    if (nonSystemMessages.length >= remainingBreakpoints) {
      break;
    }
  }

  // 步骤 5：对收集到的非系统消息应用缓存标记
  // 注意：nonSystemMessages 是从后往前收集的，需要反转为从前往后的顺序
  for (const index of nonSystemMessages.reverse()) {
    applyCacheMarker(clonedMessages[index], marker);
  }

  return clonedMessages;
}

// ============================================================================
// 五、导出
// ============================================================================

export { applyCacheMarker, detectContentFormat, createCacheMarker };
