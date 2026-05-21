/**
 * SOP API错误分类系统 - 核心类型定义
 * 
 * 本模块定义了API错误分类系统的核心类型，包括错误原因枚举、
 * 结构化错误分类结果、错误上下文信息、重试动作和模型优先级等。
 */

/** 错误原因枚举 - 决定恢复策略 */
export enum FailoverReason {
  /** 401/403 - 认证失败 */
  Auth = 'auth',
  /** 认证失败后刷新仍失败 - 永久失效 */
  AuthPermanent = 'auth_permanent',
  /** 402/信用耗尽 - 账单问题 */
  Billing = 'billing',
  /** 429 - 速率限制 */
  RateLimit = 'rate_limit',
  /** 503/529 - 服务器过载 */
  Overloaded = 'overloaded',
  /** 500/502 - 服务器内部错误 */
  ServerError = 'server_error',
  /** 连接/读取超时 */
  Timeout = 'timeout',
  /** 上下文窗口溢出 */
  ContextOverflow = 'context_overflow',
  /** 413 - 载荷太大 */
  PayloadTooLarge = 'payload_too_large',
  /** 404 - 模型不存在 */
  ModelNotFound = 'model_not_found',
  /** 400 - 请求格式错误 */
  FormatError = 'format_error',
  /** Anthropic思考块签名无效 */
  ThinkingSignature = 'thinking_signature',
  /** Anthropic长上下文层级门控 */
  LongContextTier = 'long_context_tier',
  /** 无法分类的错误 */
  Unknown = 'unknown',
}

/** 重试动作枚举 */
export enum RetryAction {
  /** 立即重试 */
  Retry = 'retry',
  /** 退避后重试 */
  RetryWithBackoff = 'retry_with_backoff',
  /** 压缩后重试 */
  CompressThenRetry = 'compress_then_retry',
  /** 降级模型后重试 */
  FallbackThenRetry = 'fallback_then_retry',
  /** 中止操作 */
  Abort = 'abort',
}

/** 模型优先级枚举 */
export enum ModelPriority {
  /** 质量优先 */
  Quality = 'quality',
  /** 成本优先 */
  Cost = 'cost',
  /** 速度优先 */
  Speed = 'speed',
}

/** API错误的结构化分类结果 */
export interface ClassifiedError {
  /** 错误原因 */
  reason: FailoverReason;
  /** HTTP状态码（可选） */
  statusCode?: number;
  /** 提供商标识（可选） */
  provider?: string;
  /** 模型标识（可选） */
  model?: string;
  /** 错误消息 */
  message: string;
  /** 错误上下文信息 */
  errorContext: Record<string, unknown>;
  
  /** 是否可重试 */
  retryable: boolean;
  /** 是否应触发上下文压缩 */
  shouldCompress: boolean;
  /** 是否应轮换密钥 */
  shouldRotateCredential: boolean;
  /** 是否应降级到其他模型 */
  shouldFallback: boolean;
}

/** 错误分类所需的上下文信息 */
export interface ErrorContext {
  /** 提供商标识 */
  provider: string;
  /** 模型标识 */
  model: string;
  /** 近似token数量 */
  approxTokens: number;
  /** 上下文长度 */
  contextLength: number;
  /** 消息数量（可选） */
  numMessages?: number;
}
