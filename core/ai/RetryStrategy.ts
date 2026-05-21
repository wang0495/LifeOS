/**
 * SOP API错误分类系统 - 负载感知重试策略
 * 
 * 本模块实现了基于错误分类的智能重试策略，包括：
 * - 根据错误类型决定重试动作
 * - 指数退避算法计算重试延迟
 * - 带抖动的退避算法避免雷群效应
 * - 不同错误类型的最大重试次数限制
 */

import { ClassifiedError, RetryAction, FailoverReason } from './error/types';

/** 重试配置常量 */
export const RETRY_CONFIG = {
  /** 基础延迟（毫秒） */
  BASE_DELAY: 1000,
  /** 最大延迟（毫秒） */
  MAX_DELAY: 30000,
  /** 默认最大重试次数 */
  MAX_RETRIES: 3,
  /** 速率限制最大重试次数 */
  RATE_LIMIT_MAX_RETRIES: 5,
  /** 服务器错误最大重试次数 */
  SERVER_ERROR_MAX_RETRIES: 2,
  /** 上下文溢出最大重试次数 */
  CONTEXT_OVERFLOW_MAX_RETRIES: 1,
  /** 抖动因子范围 */
  JITTER_RANGE: [0.5, 1.5],
} as const;

/**
 * 错误类型到重试动作的映射表
 * 定义每种错误原因对应的重试策略
 */
const ERROR_RETRY_ACTION_MAP: Record<FailoverReason, RetryAction> = {
  [FailoverReason.Auth]: RetryAction.Abort,
  [FailoverReason.AuthPermanent]: RetryAction.Abort,
  [FailoverReason.Billing]: RetryAction.Abort,
  [FailoverReason.RateLimit]: RetryAction.RetryWithBackoff,
  [FailoverReason.Overloaded]: RetryAction.RetryWithBackoff,
  [FailoverReason.ServerError]: RetryAction.Retry,
  [FailoverReason.Timeout]: RetryAction.RetryWithBackoff,
  [FailoverReason.ContextOverflow]: RetryAction.CompressThenRetry,
  [FailoverReason.PayloadTooLarge]: RetryAction.CompressThenRetry,
  [FailoverReason.ModelNotFound]: RetryAction.FallbackThenRetry,
  [FailoverReason.FormatError]: RetryAction.Abort,
  [FailoverReason.ThinkingSignature]: RetryAction.Retry,
  [FailoverReason.LongContextTier]: RetryAction.CompressThenRetry,
  [FailoverReason.Unknown]: RetryAction.RetryWithBackoff,
};

/**
 * 错误原因到最大重试次数的映射表
 * 不同错误类型具有不同的重试容忍度
 */
const ERROR_MAX_RETRIES_MAP: Record<FailoverReason, number> = {
  [FailoverReason.Auth]: 0,
  [FailoverReason.AuthPermanent]: 0,
  [FailoverReason.Billing]: 0,
  [FailoverReason.RateLimit]: RETRY_CONFIG.RATE_LIMIT_MAX_RETRIES,
  [FailoverReason.Overloaded]: RETRY_CONFIG.SERVER_ERROR_MAX_RETRIES,
  [FailoverReason.ServerError]: RETRY_CONFIG.SERVER_ERROR_MAX_RETRIES,
  [FailoverReason.Timeout]: RETRY_CONFIG.MAX_RETRIES,
  [FailoverReason.ContextOverflow]: RETRY_CONFIG.CONTEXT_OVERFLOW_MAX_RETRIES,
  [FailoverReason.PayloadTooLarge]: RETRY_CONFIG.CONTEXT_OVERFLOW_MAX_RETRIES,
  [FailoverReason.ModelNotFound]: RETRY_CONFIG.MAX_RETRIES,
  [FailoverReason.FormatError]: 0,
  [FailoverReason.ThinkingSignature]: RETRY_CONFIG.MAX_RETRIES,
  [FailoverReason.LongContextTier]: RETRY_CONFIG.CONTEXT_OVERFLOW_MAX_RETRIES,
  [FailoverReason.Unknown]: RETRY_CONFIG.MAX_RETRIES,
};

/**
 * 负载感知重试策略类
 * 
 * 根据SOP API错误分类系统的分类结果，智能决定重试行为，
 * 包括重试动作类型、退避延迟计算和最大重试次数限制。
 */
export class RetryStrategy {
  /**
   * 根据错误分类决定重试动作
   * 
   * 基于错误的根本原因（FailoverReason）返回相应的重试策略：
   * - Abort：认证、账单、格式错误等不可恢复错误
   * - Retry：服务器错误、签名验证等可立即重试的错误
   * - RetryWithBackoff：速率限制、过载、超时等需要退避的错误
   * - CompressThenRetry：上下文溢出、载荷过大等需要压缩的错误
   * - FallbackThenRetry：模型不存在等需要降级模型的错误
   * 
   * @param classifiedError 分类后的错误对象
   * @returns 对应的重试动作枚举值
   */
  static determineRetryAction(classifiedError: ClassifiedError): RetryAction {
    const action = ERROR_RETRY_ACTION_MAP[classifiedError.reason];
    
    // 防御性编程：如果出现未映射的错误原因，默认使用退避重试
    if (action === undefined) {
      return RetryAction.RetryWithBackoff;
    }
    
    return action;
  }

  /**
   * 计算指数退避延迟
   * 
   * 使用指数退避算法计算重试延迟时间，公式为：
   * delay = min(baseDelay * 2^attempt, maxDelay)
   * 
   * 指数退避可以有效避免在系统恢复初期产生过大的请求压力，
   * 适用于速率限制、服务器过载等场景。
   * 
   * @param attempt 当前重试次数（从0开始计数）
   * @param baseDelay 基础延迟时间，单位为毫秒，默认为1000ms
   * @param maxDelay 最大延迟时间上限，单位为毫秒，默认为30000ms
   * @returns 计算后的退避延迟时间（毫秒）
   * 
   * @example
   * // 第0次重试: 1000ms
   * // 第1次重试: 2000ms
   * // 第2次重试: 4000ms
   * // 第3次重试: 8000ms (上限30000ms)
   */
  static calculateBackoffDelay(
    attempt: number,
    baseDelay: number = RETRY_CONFIG.BASE_DELAY,
    maxDelay: number = RETRY_CONFIG.MAX_DELAY
  ): number {
    // 确保重试次数非负
    if (attempt < 0) {
      return 0;
    }

    // 指数退避计算：baseDelay * 2^attempt
    const exponentialDelay = baseDelay * Math.pow(2, attempt);
    
    // 限制在最大延迟范围内
    return Math.min(exponentialDelay, maxDelay);
  }

  /**
   * 计算带抖动的指数退避延迟
   * 
   * 在指数退避的基础上引入随机抖动因子，公式为：
   * delay = min(baseDelay * 2^attempt * jitter, maxDelay)
   * 其中 jitter ∈ [JITTER_RANGE[0], JITTER_RANGE[1]]
   * 
   * 抖动（Jitter）的作用：
   * - 避免多个客户端同时重试导致的"雷群效应"（Thundering Herd）
   * - 分散请求压力，提高系统恢复速度
   * - 在高并发场景下尤为重要
   * 
   * @param attempt 当前重试次数（从0开始计数）
   * @param baseDelay 基础延迟时间，单位为毫秒，默认为1000ms
   * @param maxDelay 最大延迟时间上限，单位为毫秒，默认为30000ms
   * @returns 计算后的带抖动退避延迟时间（毫秒）
   * 
   * @example
   * // 第0次重试: 500ms ~ 1500ms (1000 * 2^0 * [0.5, 1.5])
   * // 第1次重试: 1000ms ~ 3000ms (1000 * 2^1 * [0.5, 1.5])
   * // 第2次重试: 2000ms ~ 6000ms (1000 * 2^2 * [0.5, 1.5])
   */
  static calculateBackoffWithJitter(
    attempt: number,
    baseDelay: number = RETRY_CONFIG.BASE_DELAY,
    maxDelay: number = RETRY_CONFIG.MAX_DELAY
  ): number {
    // 确保重试次数非负
    if (attempt < 0) {
      return 0;
    }

    // 生成 [JITTER_RANGE[0], JITTER_RANGE[1]] 范围内的随机抖动因子
    const [minJitter, maxJitter] = RETRY_CONFIG.JITTER_RANGE;
    const jitter = minJitter + Math.random() * (maxJitter - minJitter);
    
    // 指数退避计算并应用抖动
    const exponentialDelay = baseDelay * Math.pow(2, attempt) * jitter;
    
    // 限制在最大延迟范围内
    return Math.min(exponentialDelay, maxDelay);
  }

  /**
   * 获取指定错误原因的最大重试次数
   * 
   * 不同类型的错误具有不同的重试容忍度：
   * - 认证/账单错误：0次（不可重试）
   * - 上下文溢出：1次（需要压缩后重试）
   * - 服务器错误：2次（服务器可能短暂不可用）
   * - 速率限制：5次（需要较长时间退避）
   * - 其他错误：3次（默认值）
   * 
   * @param reason 错误原因字符串（FailoverReason枚举值）
   * @returns 该错误类型允许的最大重试次数
   * 
   * @example
   * RetryStrategy.getMaxRetries('rate_limit'); // 返回 5
   * RetryStrategy.getMaxRetries('server_error'); // 返回 2
   * RetryStrategy.getMaxRetries('auth'); // 返回 0
   */
  static getMaxRetries(reason: string): number {
    // 尝试将字符串转换为枚举值进行查找
    const failoverReason = reason as FailoverReason;
    const maxRetries = ERROR_MAX_RETRIES_MAP[failoverReason];
    
    // 如果找不到对应的配置，返回默认最大重试次数
    if (maxRetries === undefined) {
      return RETRY_CONFIG.MAX_RETRIES;
    }
    
    return maxRetries;
  }
}
