/**
 * SOP任务管理系统 - 任务锁机制模块
 * 提供任务级锁和目录级锁，支持原子任务认领和忙碌检测
 * @module core/tasks/TaskLock
 */

import { Task, TaskListId, TaskContext, TaskFilter } from './types';
import { taskStore } from './TaskStore';

/**
 * 锁级别类型
 * - task: 任务级锁，用于单任务更新
 * - directory: 目录级锁，用于ID分配和原子认领
 */
export type LockLevel = 'task' | 'directory';

/**
 * 锁选项配置
 * 控制锁获取的重试策略
 */
export const LOCK_OPTIONS = {
  retries: {
    /** 最多重试次数 */
    retries: 30,
    /** 最短重试间隔（毫秒） */
    minTimeout: 5,
    /** 最长重试间隔（毫秒） */
    maxTimeout: 100,
  },
} as const;

/**
 * 任务认领结果
 */
export interface ClaimResult {
  /** 是否成功认领 */
  success: boolean;
  /** 失败原因（如果未成功） */
  reason?: string;
}

/**
 * 锁接口
 * 提供锁释放函数
 */
export interface Lock {
  /**
   * 释放锁
   */
  release: () => void;
}

/**
 * 锁管理器错误类
 */
export class TaskLockError extends Error {
  constructor(
    message: string,
    public code: 'LOCK_TIMEOUT' | 'ALREADY_LOCKED' | 'INVALID_STATE' | 'NOT_FOUND',
    cause?: Error
  ) {
    super(message);
    this.name = 'TaskLockError';
    this.cause = cause;
  }
}

/**
 * 异步锁条目
 */
interface LockEntry {
  /** 锁的释放函数 */
  release: () => void;
  /** 锁获取时间戳 */
  timestamp: number;
}

/**
 * 任务锁管理器
 * 提供两级锁机制：
 * - 任务级锁：用于单任务更新操作
 * - 目录级锁：用于ID分配和原子任务认领
 *
 * 支持忙碌检测，防止Agent重复认领已有未完成任务
 */
export class TaskLock {
  /** 任务级锁映射表 */
  private taskLocks: Map<string, LockEntry> = new Map();
  /** 目录级锁映射表 */
  private directoryLocks: Map<string, LockEntry> = new Map();
  /** 锁超时时间（毫秒），默认30秒 */
  private lockTimeout: number;

  constructor(options?: { lockTimeout?: number }) {
    this.lockTimeout = options?.lockTimeout ?? 30000;
  }

  /**
   * 指数退避计算
   * 根据重试次数计算等待时间
   * @param retryCount - 当前重试次数
   * @returns 等待时间（毫秒）
   */
  private calculateBackoff(retryCount: number): number {
    const { minTimeout, maxTimeout } = LOCK_OPTIONS.retries;
    const exponentialDelay = Math.min(minTimeout * Math.pow(2, retryCount), maxTimeout);
    // 添加随机抖动以避免雷鸣羊群效应
    const jitter = Math.random() * 10;
    return exponentialDelay + jitter;
  }

  /**
   * 等待锁释放
   * 使用指数退避策略等待锁可用
   * @param key - 锁键
   * @param locksMap - 锁映射表
   * @param isLocked - 锁是否仍被占用
   * @returns 释放函数
   */
  private async waitForLock(
    key: string,
    locksMap: Map<string, LockEntry>,
    isLocked: () => boolean
  ): Promise<() => void> {
    let retryCount = 0;

    while (isLocked()) {
      if (retryCount >= LOCK_OPTIONS.retries.retries) {
        throw new TaskLockError(
          `获取锁超时: ${key}`,
          'LOCK_TIMEOUT'
        );
      }

      // 使用指数退避等待
      await new Promise(resolve => setTimeout(resolve, this.calculateBackoff(retryCount)));
      retryCount++;
    }

    // 返回锁的释放函数
    return () => {
      const entry = locksMap.get(key);
      if (entry) {
        entry.release();
        locksMap.delete(key);
      }
    };
  }

  /**
   * 尝试获取锁
   * @param key - 锁键
   * @param locksMap - 锁映射表
   * @param isLocked - 锁是否仍被占用
   * @returns 释放函数，如果获取失败返回null
   */
  private tryAcquire(
    key: string,
    locksMap: Map<string, LockEntry>,
    isLocked: () => boolean
  ): (() => void) | null {
    if (isLocked()) {
      return null;
    }

    const release = () => {
      const entry = locksMap.get(key);
      if (entry) {
        locksMap.delete(key);
      }
    };

    locksMap.set(key, {
      release,
      timestamp: Date.now(),
    });

    return release;
  }

  /**
   * 获取任务级锁
   * 用于单任务更新操作，确保同一任务不会被并发修改
   *
   * @param taskId - 任务ID
   * @param taskListId - 任务列表ID
   * @returns 释放锁的函数
   * @throws {TaskLockError} 如果获取锁超时
   *
   * @example
   * ```typescript
   * const release = await taskLock.lockTask('task-123', 'default');
   * try {
   *   await taskStore.updateTask({ taskId: 'task-123', status: 'completed' }, context);
   * } finally {
   *   release();
   * }
   * ```
   */
  async lockTask(taskId: string, taskListId: string): Promise<() => void> {
    const key = `${taskListId}:${taskId}`;

    // 尝试立即获取锁
    const release = this.tryAcquire(key, this.taskLocks, () => this.taskLocks.has(key));
    if (release) {
      return release;
    }

    // 等待锁释放
    return this.waitForLock(
      key,
      this.taskLocks,
      () => this.taskLocks.has(key)
    );
  }

  /**
   * 获取目录级锁
   * 用于ID分配和原子认领操作，确保同一任务列表的并发安全
   *
   * @param taskListId - 任务列表ID
   * @returns 释放锁的函数
   * @throws {TaskLockError} 如果获取锁超时
   *
   * @example
   * ```typescript
   * const release = await taskLock.lockDirectory('default');
   * try {
   *   const id = await generateTaskId();
   *   await claimTask(id);
   * } finally {
   *   release();
   * }
   * ```
   */
  async lockDirectory(taskListId: string): Promise<() => void> {
    // 尝试立即获取锁
    const release = this.tryAcquire(
      taskListId,
      this.directoryLocks,
      () => this.directoryLocks.has(taskListId)
    );
    if (release) {
      return release;
    }

    // 等待锁释放
    return this.waitForLock(
      taskListId,
      this.directoryLocks,
      () => this.directoryLocks.has(taskListId)
    );
  }

  /**
   * 检查Agent是否有未完成的任务
   * 用于忙碌检测，防止Agent重复认领
   *
   * @param claimantAgentId - 认领者Agent ID
   * @param taskListId - 任务列表ID
   * @returns 是否有未完成的任务
   */
  async isAgentBusy(claimantAgentId: string, taskListId: string): Promise<boolean> {
    const context: TaskContext = { taskListId };
    const filter: TaskFilter = {
      owner: claimantAgentId,
      status: ['pending', 'in_progress'],
    };

    const tasks = await taskStore.listTasks(context, filter);
    return tasks.length > 0;
  }

  /**
   * 原子认领任务（带忙碌检测）
   * 在认领前检查Agent是否已有未完成任务，避免重复认领
   * 使用目录级锁确保认领操作的原子性
   *
   * @param taskId - 任务ID
   * @param claimantAgentId - 认领者Agent ID
   * @param taskListId - 任务列表ID
   * @returns 认领结果
   *
   * 流程：
   * 1. 获取目录级锁（防止TOCTOU竞态条件）
   * 2. 检查任务是否已被认领
   * 3. 检查Agent是否有未完成的任务（忙碌检测）
   * 4. 如果空闲，认领任务
   * 5. 释放目录级锁
   *
   * @example
   * ```typescript
   * const result = await taskLock.claimTaskWithBusyCheck('task-123', 'agent-1', 'default');
   * if (result.success) {
   *   console.log('任务认领成功');
   * } else {
   *   console.log('认领失败:', result.reason);
   * }
   * ```
   */
  async claimTaskWithBusyCheck(
    taskId: string,
    claimantAgentId: string,
    taskListId: string
  ): Promise<ClaimResult> {
    const context: TaskContext = { taskListId };

    // 获取目录级锁，防止TOCTOU竞态条件
    const releaseDirectoryLock = await this.lockDirectory(taskListId);

    try {
      // 检查任务是否已被认领
      const task = await taskStore.getTask(taskId, context);
      if (!task) {
        return {
          success: false,
          reason: '任务不存在',
        };
      }

      if (task.owner !== undefined && task.owner !== null && task.owner !== '') {
        return {
          success: false,
          reason: `任务已被Agent ${task.owner} 认领`,
        };
      }

      // 忙碌检测：检查Agent是否还有未完成的任务
      const isBusy = await this.isAgentBusy(claimantAgentId, taskListId);
      if (isBusy) {
        return {
          success: false,
          reason: `Agent ${claimantAgentId} 仍有未完成的任务，请完成后再认领新任务`,
        };
      }

      // 认领任务
      await taskStore.updateTask(
        {
          taskId,
          owner: claimantAgentId,
          status: 'in_progress',
        },
        context
      );

      return { success: true };
    } catch (error) {
      if (error instanceof TaskLockError) {
        return {
          success: false,
          reason: error.message,
        };
      }
      throw error;
    } finally {
      // 确保释放目录级锁
      releaseDirectoryLock();
    }
  }

  /**
   * 释放任务级锁
   * @param taskId - 任务ID
   * @param taskListId - 任务列表ID
   */
  releaseTask(taskId: string, taskListId: string): void {
    const key = `${taskListId}:${taskId}`;
    const entry = this.taskLocks.get(key);
    if (entry) {
      entry.release();
      this.taskLocks.delete(key);
    }
  }

  /**
   * 释放目录级锁
   * @param taskListId - 任务列表ID
   */
  releaseDirectory(taskListId: string): void {
    const entry = this.directoryLocks.get(taskListId);
    if (entry) {
      entry.release();
      this.directoryLocks.delete(taskListId);
    }
  }

  /**
   * 检查任务锁是否被持有
   * @param taskId - 任务ID
   * @param taskListId - 任务列表ID
   * @returns 是否被锁定
   */
  isTaskLocked(taskId: string, taskListId: string): boolean {
    const key = `${taskListId}:${taskId}`;
    return this.taskLocks.has(key);
  }

  /**
   * 检查目录锁是否被持有
   * @param taskListId - 任务列表ID
   * @returns 是否被锁定
   */
  isDirectoryLocked(taskListId: string): boolean {
    return this.directoryLocks.has(taskListId);
  }

  /**
   * 获取当前持有的所有锁（用于调试）
   * @returns 当前锁信息
   */
  getLockStatus(): {
    taskLocks: Array<{ key: string; age: number }>;
    directoryLocks: Array<{ key: string; age: number }>;
  } {
    const now = Date.now();
    return {
      taskLocks: Array.from(this.taskLocks.entries()).map(([key, entry]) => ({
        key,
        age: now - entry.timestamp,
      })),
      directoryLocks: Array.from(this.directoryLocks.entries()).map(([key, entry]) => ({
        key,
        age: now - entry.timestamp,
      })),
    };
  }

  /**
   * 清理过期锁
   * 移除超过超时时间的锁
   */
  cleanupExpiredLocks(): void {
    const now = Date.now();

    // 清理过期任务锁
    for (const [key, entry] of this.taskLocks.entries()) {
      if (now - entry.timestamp > this.lockTimeout) {
        entry.release();
        this.taskLocks.delete(key);
      }
    }

    // 清理过期目录锁
    for (const [key, entry] of this.directoryLocks.entries()) {
      if (now - entry.timestamp > this.lockTimeout) {
        entry.release();
        this.directoryLocks.delete(key);
      }
    }
  }
}

/**
 * 任务锁单例
 * 全局共享的锁管理器实例
 */
export const taskLock = new TaskLock();
