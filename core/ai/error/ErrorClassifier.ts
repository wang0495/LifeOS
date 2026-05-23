/**
 * SOP API 错误分类器
 * 
 * 实现优先级排序的分类管线，将 API 错误分类为特定类型，
 * 并确定相应的恢复策略（重试、轮换凭证、降级、压缩上下文或中止）。
 * 
 * 分类管线（按优先级排序）：
 *   阶段1: 特殊模式匹配（供应商特定模式，如思考块签名、长上下文层级）
 *   阶段2: HTTP 状态码分类（带消息感知的细化）
 *   阶段3: 错误码分类（从响应体中提取结构化错误码）
 *   阶段4: 消息模式匹配（账单、速率限制、上下文溢出、认证等）
 *   阶段5: 传输错误启发式（超时、连接错误）
 *   阶段6: 兜底 - 未知错误
 */

import { FailoverReason, ClassifiedError, ErrorContext } from './types';
import {
  BILLING_PATTERNS,
  RATE_LIMIT_PATTERNS,
  USAGE_LIMIT_PATTERNS,
  USAGE_LIMIT_TRANSIENT_SIGNALS,
  CONTEXT_OVERFLOW_PATTERNS,
  MODEL_NOT_FOUND_PATTERNS,
  AUTH_PATTERNS,
  PAYLOAD_TOO_LARGE_PATTERNS,
  THINKING_SIG_PATTERNS,
  LONG_CONTEXT_TIER_PATTERNS,
  TRANSPORT_ERROR_TYPES,
  SERVER_DISCONNECT_PATTERNS,
  matchesAnyPattern,
  extractStatusCode,
  extractErrorMessage,
  extractErrorBody,
} from './patterns';

/**
 * 恢复策略映射表
 * 
 * 根据错误原因确定恢复标志：
 * - retryable: 是否可以直接重试
 * - shouldCompress: 是否应触发上下文压缩
 * - shouldRotateCredential: 是否应轮换密钥
 * - shouldFallback: 是否应降级到其他模型
 */
const FLAG_MAP: Record<FailoverReason, {
  retryable: boolean;
  shouldCompress: boolean;
  shouldRotateCredential: boolean;
  shouldFallback: boolean;
}> = {
  [FailoverReason.Auth]: {
    retryable: false,
    shouldCompress: false,
    shouldRotateCredential: true,
    shouldFallback: true,
  },
  [FailoverReason.AuthPermanent]: {
    retryable: false,
    shouldCompress: false,
    shouldRotateCredential: true,
    shouldFallback: true,
  },
  [FailoverReason.Billing]: {
    retryable: false,
    shouldCompress: false,
    shouldRotateCredential: true,
    shouldFallback: true,
  },
  [FailoverReason.RateLimit]: {
    retryable: true,
    shouldCompress: false,
    shouldRotateCredential: true,
    shouldFallback: true,
  },
  [FailoverReason.Overloaded]: {
    retryable: true,
    shouldCompress: false,
    shouldRotateCredential: false,
    shouldFallback: true,
  },
  [FailoverReason.ServerError]: {
    retryable: true,
    shouldCompress: false,
    shouldRotateCredential: false,
    shouldFallback: false,
  },
  [FailoverReason.Timeout]: {
    retryable: true,
    shouldCompress: false,
    shouldRotateCredential: false,
    shouldFallback: false,
  },
  [FailoverReason.ContextOverflow]: {
    retryable: true,
    shouldCompress: true,
    shouldRotateCredential: false,
    shouldFallback: true,
  },
  [FailoverReason.PayloadTooLarge]: {
    retryable: true,
    shouldCompress: true,
    shouldRotateCredential: false,
    shouldFallback: true,
  },
  [FailoverReason.ModelNotFound]: {
    retryable: false,
    shouldCompress: false,
    shouldRotateCredential: false,
    shouldFallback: true,
  },
  [FailoverReason.ThinkingSignature]: {
    retryable: true,
    shouldCompress: false,
    shouldRotateCredential: false,
    shouldFallback: false,
  },
  [FailoverReason.LongContextTier]: {
    retryable: true,
    shouldCompress: true,
    shouldRotateCredential: false,
    shouldFallback: false,
  },
  [FailoverReason.FormatError]: {
    retryable: false,
    shouldCompress: false,
    shouldRotateCredential: false,
    shouldFallback: false,
  },
  [FailoverReason.Unknown]: {
    retryable: true,
    shouldCompress: false,
    shouldRotateCredential: false,
    shouldFallback: false,
  },
};

/**
 * 错误分类器类
 * 
 * 采用优先级排序的分类管线对 API 错误进行分类，
 * 每个阶段按顺序检查，第一个匹配的阶段返回分类结果。
 */
export class ErrorClassifier {
  /**
   * 静态分类方法 - 将 API 错误分类为特定类型
   * 
   * 这是分类管线的主入口点，按优先级顺序执行以下阶段：
   * 1. 特殊模式匹配（供应商特定模式）
   * 2. HTTP 状态码分类
   * 3. 错误码分类
   * 4. 消息模式匹配
   * 5. 传输错误启发式
   * 6. 兜底 - 未知错误
   * 
   * @param error - 原始错误对象
   * @param context - 错误上下文信息（提供商、模型、token 数量等）
   * @returns 分类后的错误结果，包含恢复策略标志
   */
  static classify(error: unknown, context: ErrorContext): ClassifiedError {
    const statusCode = extractStatusCode(error);
    const body = extractErrorBody(error);
    const errorCode = ErrorClassifier.extractErrorCode(body);

    // 构建综合错误消息用于模式匹配
    const errorMessage = ErrorClassifier.buildComprehensiveMessage(error, body);
    const provider = (context.provider ?? '').trim().toLowerCase();
    const model = (context.model ?? '').trim().toLowerCase();

    // 阶段1: 特殊模式匹配（供应商特定模式，最高优先级）
    const specialResult = ErrorClassifier.classifySpecialPatterns(
      errorMessage,
      statusCode,
      body,
    );
    if (specialResult !== null) {
      const flags = ErrorClassifier.determineFlags(specialResult);
      return {
        reason: specialResult,
        statusCode,
        provider: context.provider,
        model: context.model,
        message: ErrorClassifier.extractBestMessage(error, body),
        errorContext: { context, errorCode },
        ...flags,
      };
    }

    // 阶段2: HTTP 状态码分类
    const statusResult = ErrorClassifier.classifyByStatusCode(
      statusCode,
      errorMessage,
      errorCode,
      body,
      provider,
      model,
      context,
    );
    if (statusResult !== null) {
      return statusResult;
    }

    // 阶段3: 错误码分类
    const codeResult = ErrorClassifier.classifyByErrorCode(
      errorCode,
      errorMessage,
      context,
      statusCode,
    );
    if (codeResult !== null) {
      return codeResult;
    }

    // 阶段4: 消息模式匹配
    const messageResult = ErrorClassifier.classifyByMessagePatterns(
      errorMessage,
      context,
      statusCode,
    );
    if (messageResult !== null) {
      return messageResult;
    }

    // 阶段5: 传输错误启发式
    const transportResult = ErrorClassifier.classifyTransportError(
      error,
      errorMessage,
      context,
      statusCode,
    );
    if (transportResult !== null) {
      return transportResult;
    }

    // 阶段6: 兜底 - 未知错误
    const fallbackReason = ErrorClassifier.fallback();
    const fallbackFlags = ErrorClassifier.determineFlags(fallbackReason);
    return {
      reason: fallbackReason,
      statusCode,
      provider: context.provider,
      model: context.model,
      message: ErrorClassifier.extractBestMessage(error, body),
      errorContext: { context, errorCode },
      ...fallbackFlags,
    };
  }

  /**
   * 阶段1: 特殊模式匹配（供应商特定模式）
   * 
   * 检查最高优先级的供应商特定错误模式，这些模式具有独特的特征，
   * 应该在其他通用分类之前被识别：
   * - Anthropic 思考块签名无效（400 状态码 + "signature" + "thinking"）
   * - Anthropic 长上下文层级门控（429 状态码 + "extra usage" + "long context"）
   * 
   * 注意：不限制提供商名称，因为 OpenRouter 等代理会透传 Anthropic 错误，
   * 提供商可能是 "openrouter"，但错误消息模式足够独特。
   * 
   * @param message - 综合错误消息（小写）
   * @param statusCode - HTTP 状态码
   * @param body - 错误响应体
   * @returns 匹配到的 FailoverReason，或 null
   */
  private static classifySpecialPatterns(
    message: string,
    statusCode: number | undefined,
    body: Record<string, unknown>,
  ): FailoverReason | null {
    // Anthropic 思考块签名无效（400）
    // 消息模式（"signature" + "thinking"）足够独特，不需要检查提供商
    if (
      statusCode === 400
      && message.includes('signature')
      && message.includes('thinking')
    ) {
      return FailoverReason.ThinkingSignature;
    }

    // Anthropic 长上下文层级门控（429 "extra usage" + "long context"）
    if (
      statusCode === 429
      && message.includes('extra usage')
      && message.includes('long context')
    ) {
      return FailoverReason.LongContextTier;
    }

    return null;
  }

  /**
   * 阶段2: HTTP 状态码分类
   * 
   * 根据 HTTP 状态码对错误进行分类，并结合错误消息进行细化判断：
   * - 401: 认证失败，需要轮换凭证
   * - 403: 授权失败，OpenRouter 的 "key limit exceeded" 实际是账单问题
   * - 402: 需要歧义消除（可能是账单耗尽或瞬态使用限制）
   * - 404: 模型未找到
   * - 413: 载荷过大
   * - 429: 速率限制
   * - 400: 需要进一步分类（上下文溢出、模型未找到、速率限制、账单、格式错误）
   * - 500/502: 服务器内部错误
   * - 503/529: 服务器过载
   * - 其他 4xx: 格式错误
   * - 其他 5xx: 服务器错误
   * 
   * @param statusCode - HTTP 状态码
   * @param message - 综合错误消息（小写）
   * @param errorCode - 错误码
   * @param body - 错误响应体
   * @param provider - 提供商标识（小写）
   * @param model - 模型标识（小写）
   * @param context - 错误上下文
   * @returns 分类后的 ClassifiedError，或 null
   */
  private static classifyByStatusCode(
    statusCode: number | undefined,
    message: string,
    errorCode: string,
    body: Record<string, unknown>,
    provider: string,
    model: string,
    context: ErrorContext,
  ): ClassifiedError | null {
    if (statusCode == null) {
      return null;
    }

    switch (statusCode) {
      case 401:
        return ErrorClassifier.buildClassifiedError(
          FailoverReason.Auth,
          statusCode,
          context,
          body,
        );

      case 403:
        // OpenRouter 403 "key limit exceeded" 实际是账单问题
        if (message.includes('key limit exceeded') || message.includes('spending limit')) {
          return ErrorClassifier.buildClassifiedError(
            FailoverReason.Billing,
            statusCode,
            context,
            body,
          );
        }
        return ErrorClassifier.buildClassifiedError(
          FailoverReason.Auth,
          statusCode,
          context,
          body,
        );

      case 402:
        return ErrorClassifier.buildClassifiedError(
          ErrorClassifier.disambiguate402(message, body),
          statusCode,
          context,
          body,
        );

      case 404:
        return ErrorClassifier.buildClassifiedError(
          FailoverReason.ModelNotFound,
          statusCode,
          context,
          body,
        );

      case 413:
        return ErrorClassifier.buildClassifiedError(
          FailoverReason.PayloadTooLarge,
          statusCode,
          context,
          body,
        );

      case 429:
        // 长上下文层级已在阶段1检查过，此处为普通速率限制
        return ErrorClassifier.buildClassifiedError(
          FailoverReason.RateLimit,
          statusCode,
          context,
          body,
        );

      case 400:
        return ErrorClassifier.classify400(
          message,
          errorCode,
          body,
          provider,
          model,
          context,
          statusCode,
        );

      case 500:
      case 502:
        return ErrorClassifier.buildClassifiedError(
          FailoverReason.ServerError,
          statusCode,
          context,
          body,
        );

      case 503:
      case 529:
        return ErrorClassifier.buildClassifiedError(
          FailoverReason.Overloaded,
          statusCode,
          context,
          body,
        );

      default:
        // 其他 4xx - 非重试性格式错误
        if (statusCode >= 400 && statusCode < 500) {
          return ErrorClassifier.buildClassifiedError(
            FailoverReason.FormatError,
            statusCode,
            context,
            body,
          );
        }
        // 其他 5xx - 可重试的服务器错误
        if (statusCode >= 500 && statusCode < 600) {
          return ErrorClassifier.buildClassifiedError(
            FailoverReason.ServerError,
            statusCode,
            context,
            body,
          );
        }
        return null;
    }
  }

  /**
   * 消除 402 错误的歧义
   * 
   * 关键洞察：某些 402 错误是伪装的速率限制。
   * 例如 "Usage limit, try again in 5 minutes" 不是账单问题，
   * 而是周期性配额限制，会自动重置。
   * 
   * 判断逻辑：
   * - 如果消息同时包含使用限制模式（如 "usage limit"、"quota"）和
   *   瞬态信号（如 "try again"、"retry"、"resets at"），则为速率限制
   * - 否则确认为账单耗尽
   * 
   * @param message - 综合错误消息（小写）
   * @param body - 错误响应体
   * @returns 消除歧义后的 FailoverReason
   */
  static disambiguate402(
    message: string,
    body: Record<string, unknown>,
  ): FailoverReason {
    // 检查是否存在使用限制模式
    const hasUsageLimit = matchesAnyPattern(message, USAGE_LIMIT_PATTERNS);

    if (hasUsageLimit) {
      // 检查是否存在瞬态信号（确认是周期性配额而非账单耗尽）
      const hasTransientSignal = matchesAnyPattern(message, USAGE_LIMIT_TRANSIENT_SIGNALS);

      if (hasTransientSignal) {
        // 瞬态配额 - 视为速率限制，而非账单问题
        return FailoverReason.RateLimit;
      }
    }

    // 确认账单耗尽
    return FailoverReason.Billing;
  }

  /**
   * 分类 400 Bad Request 错误
   * 
   * 400 错误需要进一步分类，因为不同提供商可能用 400 表示不同的问题：
   * - 上下文溢出（某些提供商用 400 而非 413）
   * - 模型未找到（某些提供商用 400 而非 404）
   * - 速率限制/账单错误（某些提供商用 400 而非 429/402）
   * - 通用格式错误（不可重试）
   * - 通用 400 + 大会话 = 可能的上下文溢出
   * 
   * @param message - 综合错误消息（小写）
   * @param errorCode - 错误码
   * @param body - 错误响应体
   * @param provider - 提供商标识（小写）
   * @param model - 模型标识（小写）
   * @param context - 错误上下文
   * @param statusCode - HTTP 状态码（固定为 400）
   * @returns 分类后的 ClassifiedError
   */
  private static classify400(
    message: string,
    errorCode: string,
    body: Record<string, unknown>,
    provider: string,
    model: string,
    context: ErrorContext,
    statusCode: number,
  ): ClassifiedError {
    // 400 中的上下文溢出
    if (matchesAnyPattern(message, CONTEXT_OVERFLOW_PATTERNS)) {
      return ErrorClassifier.buildClassifiedError(
        FailoverReason.ContextOverflow,
        statusCode,
        context,
        body,
      );
    }

    // 某些提供商返回 400 而非 404 表示模型未找到（如 OpenRouter）
    if (matchesAnyPattern(message, MODEL_NOT_FOUND_PATTERNS)) {
      return ErrorClassifier.buildClassifiedError(
        FailoverReason.ModelNotFound,
        statusCode,
        context,
        body,
      );
    }

    // 某些提供商返回 400 而非 429/402 表示速率限制/账单错误
    if (matchesAnyPattern(message, RATE_LIMIT_PATTERNS)) {
      return ErrorClassifier.buildClassifiedError(
        FailoverReason.RateLimit,
        statusCode,
        context,
        body,
      );
    }

    if (matchesAnyPattern(message, BILLING_PATTERNS)) {
      return ErrorClassifier.buildClassifiedError(
        FailoverReason.Billing,
        statusCode,
        context,
        body,
      );
    }

    // 通用 400 + 大会话 = 可能的上下文溢出
    // Anthropic 在上下文过大时有时返回裸 "Error" 消息
    const errorBodyMessage = ErrorClassifier.extractErrorBodyMessage(body);
    const isGenericMessage = errorBodyMessage.length < 30
      || errorBodyMessage === 'error'
      || errorBodyMessage === '';
    const isLargeSession = ErrorClassifier.isLargeSession(context);

    if (isGenericMessage && isLargeSession) {
      return ErrorClassifier.buildClassifiedError(
        FailoverReason.ContextOverflow,
        statusCode,
        context,
        body,
      );
    }

    // 非重试性格式错误
    return ErrorClassifier.buildClassifiedError(
      FailoverReason.FormatError,
      statusCode,
      context,
      body,
    );
  }

  /**
   * 阶段3: 错误码分类
   * 
   * 从响应体中的结构化错误码进行分类。
   * 错误码通常位于 body.error.code 或 body.code。
   * 
   * @param errorCode - 提取的错误码
   * @param message - 综合错误消息（小写）
   * @param context - 错误上下文
   * @param statusCode - HTTP 状态码（可选）
   * @returns 分类后的 ClassifiedError，或 null
   */
  private static classifyByErrorCode(
    errorCode: string,
    message: string,
    context: ErrorContext,
    statusCode: number | undefined,
  ): ClassifiedError | null {
    if (!errorCode) {
      return null;
    }

    const codeLower = errorCode.toLowerCase();

    switch (codeLower) {
      case 'resource_exhausted':
      case 'throttled':
      case 'rate_limit_exceeded':
        return ErrorClassifier.buildClassifiedError(
          FailoverReason.RateLimit,
          statusCode,
          context,
          {},
        );

      case 'insufficient_quota':
      case 'billing_not_active':
      case 'payment_required':
        return ErrorClassifier.buildClassifiedError(
          FailoverReason.Billing,
          statusCode,
          context,
          {},
        );

      case 'model_not_found':
      case 'model_not_available':
      case 'invalid_model':
        return ErrorClassifier.buildClassifiedError(
          FailoverReason.ModelNotFound,
          statusCode,
          context,
          {},
        );

      case 'context_length_exceeded':
      case 'max_tokens_exceeded':
        return ErrorClassifier.buildClassifiedError(
          FailoverReason.ContextOverflow,
          statusCode,
          context,
          {},
        );

      default:
        return null;
    }
  }

  /**
   * 阶段4: 消息模式匹配
   * 
   * 当没有状态码或状态码分类未命中时，通过错误消息模式进行分类。
   * 检查顺序很重要，因为某些模式可能存在歧义（如使用限制模式）。
   * 
   * 匹配顺序：
   * 1. 载荷过大模式
   * 2. 使用限制模式（需要歧义消除）
   * 3. 账单耗尽模式
   * 4. 速率限制模式
   * 5. 上下文溢出模式
   * 6. 认证失败模式
   * 7. 模型未找到模式
   * 
   * @param message - 综合错误消息（小写）
   * @param context - 错误上下文
   * @param statusCode - HTTP 状态码（可选）
   * @returns 分类后的 ClassifiedError，或 null
   */
  private static classifyByMessagePatterns(
    message: string,
    context: ErrorContext,
    statusCode: number | undefined,
  ): ClassifiedError | null {
    // 载荷过大模式（当没有状态码时从消息文本中检测）
    if (matchesAnyPattern(message, PAYLOAD_TOO_LARGE_PATTERNS)) {
      return ErrorClassifier.buildClassifiedError(
        FailoverReason.PayloadTooLarge,
        statusCode,
        context,
        {},
      );
    }

    // 使用限制模式需要与 402 相同的歧义消除
    // 某些提供商在没有 HTTP 状态码的情况下也会暴露 "usage limit" 错误
    const hasUsageLimit = matchesAnyPattern(message, USAGE_LIMIT_PATTERNS);
    if (hasUsageLimit) {
      const hasTransientSignal = matchesAnyPattern(message, USAGE_LIMIT_TRANSIENT_SIGNALS);
      if (hasTransientSignal) {
        return ErrorClassifier.buildClassifiedError(
          FailoverReason.RateLimit,
          statusCode,
          context,
          {},
        );
      }
      return ErrorClassifier.buildClassifiedError(
        FailoverReason.Billing,
        statusCode,
        context,
        {},
      );
    }

    // 账单耗尽模式
    if (matchesAnyPattern(message, BILLING_PATTERNS)) {
      return ErrorClassifier.buildClassifiedError(
        FailoverReason.Billing,
        statusCode,
        context,
        {},
      );
    }

    // 速率限制模式
    if (matchesAnyPattern(message, RATE_LIMIT_PATTERNS)) {
      return ErrorClassifier.buildClassifiedError(
        FailoverReason.RateLimit,
        statusCode,
        context,
        {},
      );
    }

    // 上下文溢出模式
    if (matchesAnyPattern(message, CONTEXT_OVERFLOW_PATTERNS)) {
      return ErrorClassifier.buildClassifiedError(
        FailoverReason.ContextOverflow,
        statusCode,
        context,
        {},
      );
    }

    // 认证失败模式
    // 认证错误不应直接重试 - 凭证已失效，
    // 应触发凭证轮换或提供商降级
    if (matchesAnyPattern(message, AUTH_PATTERNS)) {
      return ErrorClassifier.buildClassifiedError(
        FailoverReason.Auth,
        statusCode,
        context,
        {},
      );
    }

    // 模型未找到模式
    if (matchesAnyPattern(message, MODEL_NOT_FOUND_PATTERNS)) {
      return ErrorClassifier.buildClassifiedError(
        FailoverReason.ModelNotFound,
        statusCode,
        context,
        {},
      );
    }

    return null;
  }

  /**
   * 阶段5: 传输错误启发式
   * 
   * 检测传输层错误，如超时和连接问题。
   * 
   * 处理逻辑：
   * 1. 服务器断开连接 + 大会话 -> 上下文溢出（优先级更高）
   * 2. 服务器断开连接 -> 超时
   * 3. 传输错误类型匹配 -> 超时
   * 4. 原生超时/连接错误 -> 超时
   * 
   * 注意：服务器断开连接 + 大会话更可能是上下文溢出而非瞬态传输问题，
   * 这个顺序很重要，否则 RemoteProtocolError 总是映射为超时。
   * 
   * @param error - 原始错误对象
   * @param message - 综合错误消息（小写）
   * @param context - 错误上下文
   * @param statusCode - HTTP 状态码（可选）
   * @returns 分类后的 ClassifiedError，或 null
   */
  private static classifyTransportError(
    error: unknown,
    message: string,
    context: ErrorContext,
    statusCode: number | undefined,
  ): ClassifiedError | null {
    // 服务器断开连接检测
    const isDisconnect = matchesAnyPattern(message, SERVER_DISCONNECT_PATTERNS);

    if (isDisconnect && statusCode == null) {
      // 大会话中的断开连接更可能是上下文溢出
      if (ErrorClassifier.isLargeSession(context)) {
        return ErrorClassifier.buildClassifiedError(
          FailoverReason.ContextOverflow,
          statusCode,
          context,
          {},
        );
      }
      // 普通断开连接视为超时
      return ErrorClassifier.buildClassifiedError(
        FailoverReason.Timeout,
        statusCode,
        context,
        {},
      );
    }

    // 传输错误类型检查
    const errorType = ErrorClassifier.extractErrorTypeName(error);
    if (errorType && TRANSPORT_ERROR_TYPES.has(errorType)) {
      return ErrorClassifier.buildClassifiedError(
        FailoverReason.Timeout,
        statusCode,
        context,
        {},
      );
    }

    // 超时/连接/中止错误检查（兼容浏览器环境）
    if (error instanceof Error) {
      const name = error.name || '';
      const msg = error.message || '';
      if (
        name === 'TimeoutError'
        || name === 'ConnectionError'
        || msg.toLowerCase().includes('timeout')
        || msg.toLowerCase().includes('network')
        || msg.toLowerCase().includes('fetch')
        || (error instanceof DOMException && error.name === 'AbortError')
      ) {
        return ErrorClassifier.buildClassifiedError(
          FailoverReason.Timeout,
          statusCode,
          context,
          {},
        );
      }
    }

    return null;
  }

  /**
   * 阶段6: 兜底 - 未知错误
   * 
   * 当所有分类阶段都未匹配时，返回未知错误类型。
   * 未知错误默认可重试（带退避）。
   * 
   * @returns FailoverReason.Unknown
   */
  private static fallback(): FailoverReason {
    return FailoverReason.Unknown;
  }

  /**
   * 确定分类结果的恢复标志
   * 
   * 根据错误原因从标志映射表中查找对应的恢复策略：
   * - retryable: 是否可以直接重试
   * - shouldCompress: 是否应触发上下文压缩
   * - shouldRotateCredential: 是否应轮换密钥
   * - shouldFallback: 是否应降级到其他模型
   * 
   * @param reason - 错误原因
   * @returns 恢复策略标志对象
   */
  private static determineFlags(reason: FailoverReason): {
    retryable: boolean;
    shouldCompress: boolean;
    shouldRotateCredential: boolean;
    shouldFallback: boolean;
  } {
    return FLAG_MAP[reason];
  }

  /**
   * 从错误响应体中提取错误码
   * 
   * 优先从 body.error.code 或 body.error.type 提取，
   * 其次从顶层 body.code 或 body.error_code 提取。
   * 
   * @param body - 错误响应体
   * @returns 错误码字符串，无法提取时返回空字符串
   */
  private static extractErrorCode(body: Record<string, unknown>): string {
    if (!body || Object.keys(body).length === 0) {
      return '';
    }

    // 从 body.error 对象中提取
    const errorObj = body.error;
    if (errorObj != null && typeof errorObj === 'object') {
      const errorDict = errorObj as Record<string, unknown>;
      const code = errorDict.code ?? errorDict.type;
      if (typeof code === 'string' && code.trim()) {
        return code.trim();
      }
    }

    // 从顶层提取
    const topLevelCode = body.code ?? body.error_code;
    if (topLevelCode != null) {
      return String(topLevelCode).trim();
    }

    return '';
  }

  /**
   * 构建综合错误消息用于模式匹配
   * 
   * 单个 str(error) 可能不包含响应体中的消息
   * （例如 OpenAI SDK 的 APIStatusError.__str__ 只返回第一个参数）。
   * 需要附加响应体消息，以便即使只在结构化响应体中存在的模式
   * （如 402 歧义消除中的 "try again"）也能被检测到。
   * 
   * 同时提取 metadata.raw - OpenRouter 将上游提供商错误包装在
   * {"error": {"message": "Provider returned error", "metadata": {"raw": "..."}}}
   * 中，真实错误消息只在内层 JSON 中。
   * 
   * @param error - 原始错误对象
   * @param body - 错误响应体
   * @returns 综合错误消息（小写）
   */
  private static buildComprehensiveMessage(
    error: unknown,
    body: Record<string, unknown>,
  ): string {
    const rawMsg = extractErrorMessage(error).toLowerCase();

    let bodyMsg = '';
    let metadataMsg = '';

    if (body && Object.keys(body).length > 0) {
      // 从 body.error.message 提取
      const errorObj = body.error;
      if (errorObj != null && typeof errorObj === 'object') {
        const errorDict = errorObj as Record<string, unknown>;
        const msg = errorDict.message;
        if (typeof msg === 'string' && msg.length > 0) {
          bodyMsg = msg.toLowerCase();
        }

        // 解析 metadata.raw 用于包装的提供商错误
        const metadata = errorDict.metadata;
        if (metadata != null && typeof metadata === 'object') {
          const metadataDict = metadata as Record<string, unknown>;
          const rawJson = metadataDict.raw;
          if (typeof rawJson === 'string' && rawJson.trim()) {
            try {
              const inner = JSON.parse(rawJson);
              if (inner != null && typeof inner === 'object') {
                const innerDict = inner as Record<string, unknown>;
                const innerError = innerDict.error;
                if (innerError != null && typeof innerError === 'object') {
                  const innerErrorDict = innerError as Record<string, unknown>;
                  const innerMsg = innerErrorDict.message;
                  if (typeof innerMsg === 'string' && innerMsg.length > 0) {
                    metadataMsg = innerMsg.toLowerCase();
                  }
                }
              }
            } catch {
              // JSON 解析失败，忽略
            }
          }
        }
      }

      // 从 body.message 提取（扁平响应体）
      if (!bodyMsg) {
        const directMsg = body.message;
        if (typeof directMsg === 'string' && directMsg.length > 0) {
          bodyMsg = directMsg.toLowerCase();
        }
      }
    }

    // 组合所有消息源
    const parts: string[] = [rawMsg];
    if (bodyMsg && !rawMsg.includes(bodyMsg)) {
      parts.push(bodyMsg);
    }
    if (metadataMsg && !rawMsg.includes(metadataMsg) && !bodyMsg.includes(metadataMsg)) {
      parts.push(metadataMsg);
    }

    return parts.join(' ');
  }

  /**
   * 提取最具信息量的错误消息
   * 
   * 优先使用结构化响应体中的消息，
   * 回退到 str(error)。
   * 
   * @param error - 原始错误对象
   * @param body - 错误响应体
   * @returns 错误消息字符串
   */
  private static extractBestMessage(
    error: unknown,
    body: Record<string, unknown>,
  ): string {
    // 优先使用结构化响应体
    if (body && Object.keys(body).length > 0) {
      const errorObj = body.error;
      if (errorObj != null && typeof errorObj === 'object') {
        const errorDict = errorObj as Record<string, unknown>;
        const msg = errorDict.message;
        if (typeof msg === 'string' && msg.trim()) {
          return msg.trim().slice(0, 500);
        }
      }
      const directMsg = body.message;
      if (typeof directMsg === 'string' && directMsg.trim()) {
        return directMsg.trim().slice(0, 500);
      }
    }

    // 回退到 str(error)
    const msg = extractErrorMessage(error);
    return msg.slice(0, 500);
  }

  /**
   * 从错误响应体中提取错误消息
   * 
   * @param body - 错误响应体
   * @returns 错误消息字符串（小写）
   */
  private static extractErrorBodyMessage(body: Record<string, unknown>): string {
    if (!body || Object.keys(body).length === 0) {
      return '';
    }

    // 从 body.error.message 提取
    const errorObj = body.error;
    if (errorObj != null && typeof errorObj === 'object') {
      const errorDict = errorObj as Record<string, unknown>;
      const msg = errorDict.message;
      if (typeof msg === 'string') {
        return msg.trim().toLowerCase();
      }
    }

    // 从 body.message 提取
    const directMsg = body.message;
    if (typeof directMsg === 'string') {
      return directMsg.trim().toLowerCase();
    }

    return '';
  }

  /**
   * 判断当前会话是否为"大会话"
   * 
   * 用于在通用 400 错误和服务器断开连接场景中
   * 推断是否为上下文溢出问题。
   * 
   * @param context - 错误上下文
   * @returns 是否为大会话
   */
  private static isLargeSession(context: ErrorContext): boolean {
    const { approxTokens, contextLength, numMessages } = context;
    return (
      approxTokens > contextLength * 0.4
      || approxTokens > 80_000
      || (numMessages != null && numMessages > 80)
    );
  }

  /**
   * 从错误对象中提取错误类型名称
   * 
   * @param error - 原始错误对象
   * @returns 错误类型名称，无法提取时返回 null
   */
  private static extractErrorTypeName(error: unknown): string | null {
    if (error == null || typeof error !== 'object') {
      return null;
    }

    const err = error as Record<string, unknown>;

    // 尝试 name 属性
    const name = err.name;
    if (typeof name === 'string' && name.length > 0) {
      return name;
    }

    // 尝试 constructor.name
    if (typeof err.constructor === 'function') {
      const constructorName = err.constructor.name;
      if (constructorName && constructorName !== 'Object') {
        return constructorName;
      }
    }

    // 尝试 _type 属性（某些 SDK 使用）
    const type = err._type ?? err.type;
    if (typeof type === 'string' && type.length > 0) {
      return type;
    }

    return null;
  }

  /**
   * 构建分类后的错误对象
   * 
   * 根据错误原因、状态码和上下文信息构建完整的 ClassifiedError 对象，
   * 自动从标志映射表中确定恢复策略标志。
   * 
   * @param reason - 错误原因
   * @param statusCode - HTTP 状态码（可选）
   * @param context - 错误上下文
   * @param body - 错误响应体（用于提取消息）
   * @returns 分类后的错误对象
   */
  private static buildClassifiedError(
    reason: FailoverReason,
    statusCode: number | undefined,
    context: ErrorContext,
    body: Record<string, unknown>,
  ): ClassifiedError {
    const flags = ErrorClassifier.determineFlags(reason);
    return {
      reason,
      statusCode,
      provider: context.provider,
      model: context.model,
      message: ErrorClassifier.extractBestMessage(
        // 注意：这里我们没有原始的 error 对象，所以使用 body 来提取消息
        body,
        body,
      ),
      errorContext: { context },
      ...flags,
    };
  }
}

/**
 * 错误分类器单例实例
 * 
 * 虽然 classify 是静态方法，但导出单例实例以保持一致的 API 风格，
 * 并支持未来的实例化扩展（如自定义模式注册）。
 */
export const errorClassifier = new ErrorClassifier();
