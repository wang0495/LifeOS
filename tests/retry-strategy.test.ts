import { describe, it, expect } from 'vitest';
import { RetryStrategy, RETRY_CONFIG } from '../core/ai/RetryStrategy';
import { FailoverReason, RetryAction } from '../core/ai/error/types';
import type { ClassifiedError } from '../core/ai/error/types';

function makeError(reason: FailoverReason): ClassifiedError {
  return {
    reason,
    message: 'test',
    errorContext: {},
    retryable: true,
    shouldCompress: false,
    shouldRotateCredential: false,
    shouldFallback: false,
  };
}

describe('RetryStrategy', () => {
  it('速率限制应返回退避重试', () => {
    const result = RetryStrategy.determineRetryAction(makeError(FailoverReason.RateLimit));
    expect(result).toBe(RetryAction.RetryWithBackoff);
  });

  it('认证永久失效应中止', () => {
    const result = RetryStrategy.determineRetryAction(makeError(FailoverReason.AuthPermanent));
    expect(result).toBe(RetryAction.Abort);
  });

  it('上下文溢出应压缩后重试', () => {
    const result = RetryStrategy.determineRetryAction(makeError(FailoverReason.ContextOverflow));
    expect(result).toBe(RetryAction.CompressThenRetry);
  });

  it('指数退避延迟应随尝试次数增长', () => {
    const d1 = RetryStrategy.calculateBackoffDelay(0);
    const d2 = RetryStrategy.calculateBackoffDelay(1);
    const d3 = RetryStrategy.calculateBackoffDelay(2);
    expect(d2).toBeGreaterThan(d1);
    expect(d3).toBeGreaterThan(d2);
  });

  it('退避延迟不应超过最大值', () => {
    const delay = RetryStrategy.calculateBackoffDelay(100);
    expect(delay).toBeLessThanOrEqual(RETRY_CONFIG.MAX_DELAY);
  });

  it('带抖动的退避应在合理范围内', () => {
    const base = RetryStrategy.calculateBackoffDelay(1);
    const jittered = RetryStrategy.calculateBackoffWithJitter(1);
    expect(jittered).toBeGreaterThanOrEqual(base * 0.5);
    expect(jittered).toBeLessThanOrEqual(base * 1.5);
  });

  it('速率限制最大重试次数应高于默认值', () => {
    const rateLimitRetries = RetryStrategy.getMaxRetries(FailoverReason.RateLimit);
    const defaultRetries = RetryStrategy.getMaxRetries(FailoverReason.Unknown);
    expect(rateLimitRetries).toBeGreaterThan(defaultRetries);
  });
});
