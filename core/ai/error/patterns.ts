/**
 * SOP API 错误分类系统的错误模式常量
 *
 * 定义各类 API 错误的匹配模式，用于错误分类和诊断。
 */

/** 账单耗尽模式 */
export const BILLING_PATTERNS = [
  'insufficient credits',
  'insufficient_quota',
  'credit balance',
  'credits have been exhausted',
  'top up your credits',
  'payment required',
  'billing hard limit',
  'exceeded your current quota',
  'account is deactivated',
  'plan does not include',
];

/** 速率限制模式 */
export const RATE_LIMIT_PATTERNS = [
  'rate limit',
  'rate_limit',
  'too many requests',
  'throttled',
  'requests per minute',
  'tokens per minute',
  'requests per day',
  'try again in',
  'please retry after',
  'resource_exhausted',
  'rate increased too quickly',
  'throttlingexception',
  'too many concurrent requests',
  'servicequotaexceededexception',
];

/** 使用限制模式（需歧义消除） */
export const USAGE_LIMIT_PATTERNS = [
  'usage limit',
  'quota',
  'limit exceeded',
  'key limit exceeded',
];

/** 使用限制的瞬态信号（非账单问题） */
export const USAGE_LIMIT_TRANSIENT_SIGNALS = [
  'try again',
  'retry',
  'resets at',
  'reset in',
  'wait',
  'requests remaining',
  'periodic',
  'window',
];

/** 载荷过大模式 */
export const PAYLOAD_TOO_LARGE_PATTERNS = [
  'request entity too large',
  'payload too large',
  'error code: 413',
];

/** 上下文溢出模式 */
export const CONTEXT_OVERFLOW_PATTERNS = [
  'context length',
  'context size',
  'maximum context',
  'token limit',
  'too many tokens',
  'reduce the length',
  'exceeds the limit',
  'context window',
  'prompt is too long',
  'prompt exceeds max length',
  'max_tokens',
  'maximum number of tokens',
  'exceeds the max_model_len',
  'max_model_len',
  'prompt length',
  'input is too long',
  'maximum model length',
  'context length exceeded',
  'truncating input',
  'slot context',
  'n_ctx_slot',
  '超过最大长度',
  '上下文长度',
  'max input token',
  'input token',
  'exceeds the maximum number of input tokens',
];

/** 模型未找到模式 */
export const MODEL_NOT_FOUND_PATTERNS = [
  'is not a valid model',
  'invalid model',
  'model not found',
  'model_not_found',
  'does not exist',
  'no such model',
  'unknown model',
  'unsupported model',
];

/** 认证失败模式 */
export const AUTH_PATTERNS = [
  'invalid api key',
  'invalid_api_key',
  'authentication',
  'unauthorized',
  'forbidden',
  'invalid token',
  'token expired',
  'token revoked',
  'access denied',
];

/** 传输错误类型 */
export const TRANSPORT_ERROR_TYPES = new Set([
  'ReadTimeout',
  'ConnectTimeout',
  'PoolTimeout',
  'ConnectError',
  'RemoteProtocolError',
  'ConnectionError',
  'ConnectionResetError',
  'ConnectionAbortedError',
  'BrokenPipeError',
  'TimeoutError',
  'ReadError',
  'ServerDisconnectedError',
  'APIConnectionError',
  'APITimeoutError',
]);

/** 服务器断开连接模式 */
export const SERVER_DISCONNECT_PATTERNS = [
  'server disconnected',
  'peer closed connection',
  'connection reset by peer',
  'connection was closed',
  'network connection lost',
  'unexpected eof',
  'incomplete chunked read',
];

/** 思考块签名无效模式 */
export const THINKING_SIG_PATTERNS = ['signature'];

/** 长上下文层级门控模式 */
export const LONG_CONTEXT_TIER_PATTERNS = ['extra usage', 'long context'];

/**
 * 检查消息是否匹配任何模式
 *
 * @param message - 待检查的消息字符串（会自动转为小写进行比较）
 * @param patterns - 模式字符串数组
 * @returns 如果消息包含任何模式则返回 true，否则返回 false
 */
export function matchesAnyPattern(message: string, patterns: string[]): boolean {
  const lowerMessage = message.toLowerCase();
  return patterns.some((pattern) => lowerMessage.includes(pattern));
}

/**
 * 从错误对象中提取 HTTP 状态码
 *
 * @param error - 未知类型的错误对象
 * @returns 状态码（如果可提取），否则返回 undefined
 */
export function extractStatusCode(error: unknown): number | undefined {
  if (error == null || typeof error !== 'object') {
    return undefined;
  }

  const err = error as Record<string, unknown>;

  // 常见状态码字段
  const statusCandidates = ['status', 'statusCode', 'status_code', 'httpStatus', 'http_status'];
  for (const key of statusCandidates) {
    const value = err[key];
    if (typeof value === 'number') {
      return value;
    }
  }

  // 尝试从 response 对象中获取
  const response = err.response;
  if (response != null && typeof response === 'object') {
    const respObj = response as Record<string, unknown>;
    for (const key of statusCandidates) {
      const value = respObj[key];
      if (typeof value === 'number') {
        return value;
      }
    }
  }

  return undefined;
}

/**
 * 从错误对象中提取错误消息
 *
 * @param error - 未知类型的错误对象
 * @returns 错误消息字符串
 */
export function extractErrorMessage(error: unknown): string {
  if (error == null) {
    return 'Unknown error';
  }

  // 如果是字符串，直接返回
  if (typeof error === 'string') {
    return error;
  }

  // 如果是 Error 实例
  if (error instanceof Error) {
    return error.message;
  }

  // 如果是对象，尝试提取消息字段
  if (typeof error === 'object') {
    const err = error as Record<string, unknown>;

    // 常见消息字段
    const messageCandidates = ['message', 'error', 'errorMessage', 'error_message', 'detail', 'msg'];
    for (const key of messageCandidates) {
      const value = err[key];
      if (typeof value === 'string' && value.length > 0) {
        return value;
      }
    }

    // 尝试从 response.data 中获取
    const response = err.response;
    if (response != null && typeof response === 'object') {
      const respObj = response as Record<string, unknown>;
      const data = respObj.data;
      if (data != null && typeof data === 'object') {
        const dataObj = data as Record<string, unknown>;
        for (const key of messageCandidates) {
          const value = dataObj[key];
          if (typeof value === 'string' && value.length > 0) {
            return value;
          }
        }
      }
    }

    // 回退到 JSON 字符串化
    try {
      return JSON.stringify(err);
    } catch {
      return String(error);
    }
  }

  return String(error);
}

/**
 * 从错误对象中提取错误体（结构化数据）
 *
 * @param error - 未知类型的错误对象
 * @returns 错误体对象，如果无法提取则返回空对象
 */
export function extractErrorBody(error: unknown): Record<string, unknown> {
  if (error == null || typeof error !== 'object') {
    return {};
  }

  const err = error as Record<string, unknown>;

  // 优先返回 response.data
  const response = err.response;
  if (response != null && typeof response === 'object') {
    const respObj = response as Record<string, unknown>;
    const data = respObj.data;
    if (data != null && typeof data === 'object') {
      return data as Record<string, unknown>;
    }
  }

  // 返回错误对象本身（排除一些通用字段）
  const excludeKeys = new Set(['response', 'config', 'stack', 'toJSON', 'cause']);
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(err)) {
    if (!excludeKeys.has(key) && typeof value !== 'function') {
      body[key] = value;
    }
  }

  return body;
}
