/**
 * SOP API错误分类与智能降级系统
 * 
 * @module core/ai/error
 * @description 提供API错误的智能分类、模型路由和重试策略
 */

export {
  FailoverReason,
  ClassifiedError,
  ErrorContext,
  RetryAction,
  ModelPriority,
} from './types';

export { ErrorClassifier, errorClassifier } from './ErrorClassifier';

export {
  BILLING_PATTERNS,
  RATE_LIMIT_PATTERNS,
  USAGE_LIMIT_PATTERNS,
  USAGE_LIMIT_TRANSIENT_SIGNALS,
  PAYLOAD_TOO_LARGE_PATTERNS,
  CONTEXT_OVERFLOW_PATTERNS,
  MODEL_NOT_FOUND_PATTERNS,
  AUTH_PATTERNS,
  TRANSPORT_ERROR_TYPES,
  SERVER_DISCONNECT_PATTERNS,
  THINKING_SIG_PATTERNS,
  LONG_CONTEXT_TIER_PATTERNS,
  matchesAnyPattern,
  extractStatusCode,
  extractErrorMessage,
  extractErrorBody,
} from './patterns';
