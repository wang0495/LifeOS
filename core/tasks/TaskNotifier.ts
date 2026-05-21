/**
 * TaskNotifier.ts
 * 三层变更检测机制的任务通知器
 *
 * 检测层次：
 * 1. fs.watch - 监听文件系统变更（外部进程修改）
 * 2. 进程内信号 - notify 方法直接调用回调（零延迟）
 * 3. 轮询兜底 - 5秒间隔检查（防止 watch 失效）
 */

import * as fs from 'fs';
import * as path from 'path';
import { UnifiedDataService } from '../unified/UnifiedDataService';

// ============================================================
// 类型定义
// ============================================================

/**
 * 任务变更通知类型
 */
export type TaskNotificationType =
  | 'created'
  | 'updated'
  | 'deleted'
  | 'status_changed'
  | 'sync';

/**
 * 任务变更通知
 */
export interface TaskNotification {
  type: TaskNotificationType;
  taskId?: string;
  taskListId: string;
  timestamp: number;
  data?: Record<string, unknown>;
}

/**
 * 任务变更回调函数类型
 */
export type TaskChangeCallback = (notification: TaskNotification) => void;

// ============================================================
// 去抖工具函数
// ============================================================

/**
 * 去抖函数
 * @param fn 要去抖的函数
 * @param delay 延迟时间（毫秒）
 * @returns 去抖后的函数
 */
function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout | null = null;

  return (...args: Parameters<T>) => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
    timeoutId = setTimeout(() => {
      fn(...args);
      timeoutId = null;
    }, delay);
  };
}

// ============================================================
// TaskNotifier 类
// ============================================================

/**
 * 任务变更通知器
 * 实现三层变更检测机制：
 * 1. fs.watch - 文件系统监听
 * 2. notify - 进程内事件通知
 * 3. 轮询 - 兜底机制
 */
class TaskNotifier {
  /** 文件系统监视器 */
  private watcher: fs.FSWatcher | null = null;

  /** 变更回调函数集合 */
  private callbacks: Set<TaskChangeCallback> = new Set();

  /** 轮询定时器 */
  private pollTimer: NodeJS.Timeout | null = null;

  /** 上次轮询检查时间戳 */
  private lastPollCheck: number = 0;

  /** 当前监视的任务列表ID */
  private currentTaskListId: string | null = null;

  /** 去抖后的文件检查函数 */
  private debouncedFetch = debounce(() => {
    this.checkForChanges();
  }, 50);

  /**
   * 获取任务目录路径
   * @param taskListId 任务列表ID
   * @returns 任务目录的绝对路径
   */
  private getTaskDir(taskListId: string): string {
    // 从统一数据服务获取数据目录
    const unifiedDataService = UnifiedDataService.getInstance();
    const dataDir = (unifiedDataService as unknown as { dataDir: string }).dataDir || 'data';
    return path.resolve(process.cwd(), dataDir, 'tasks', taskListId);
  }

  /**
   * 检查是否存在未完成的任务
   * 用于决定是否启动轮询
   * @returns 是否存在未完成任务
   */
  private hasIncompleteTasks(): boolean {
    try {
      const unifiedDataService = UnifiedDataService.getInstance();
      const tasks = unifiedDataService.getTasks();
      return tasks.some(
        (task) => task.status === 'pending' || task.status === 'in_progress'
      );
    } catch {
      return false;
    }
  }

  /**
   * 启动文件系统监视
   * @param taskListId 任务列表ID
   */
  watch(taskListId: string): void {
    // 如果已有监视器，先停止
    if (this.watcher) {
      this.unwatch();
    }

    const taskDir = this.getTaskDir(taskListId);

    // 确保目录存在
    if (!fs.existsSync(taskDir)) {
      try {
        fs.mkdirSync(taskDir, { recursive: true });
      } catch (error) {
        console.error(`[TaskNotifier] 创建任务目录失败: ${taskDir}`, error);
        return;
      }
    }

    this.currentTaskListId = taskListId;

    try {
      // 使用 fs.watch 监听目录变更
      this.watcher = fs.watch(taskDir, { persistent: false }, (eventType) => {
        if (eventType === 'rename' || eventType === 'change') {
          // 文件变更时触发去抖检查
          this.debouncedFetch();
        }
      });

      // 不阻止进程退出
      this.watcher.unref();

      // 监听错误事件
      this.watcher.on('error', (error) => {
        console.error('[TaskNotifier] 文件监视器错误:', error);
      });

      console.log(`[TaskNotifier] 开始监视任务目录: ${taskDir}`);

      // 启动轮询兜底
      this.startPolling();
    } catch (error) {
      console.error('[TaskNotifier] 启动文件监视失败:', error);
    }
  }

  /**
   * 停止文件系统监视
   */
  unwatch(): void {
    // 关闭文件监视器
    if (this.watcher) {
      this.watcher.close();
      this.watcher = null;
    }

    // 停止轮询
    this.stopPolling();

    this.currentTaskListId = null;

    console.log('[TaskNotifier] 已停止任务目录监视');
  }

  /**
   * 订阅任务变更
   * @param callback 变更回调函数
   * @returns 取消订阅的函数
   */
  subscribe(callback: TaskChangeCallback): () => void {
    this.callbacks.add(callback);
    console.log(`[TaskNotifier] 新订阅者注册，当前订阅数: ${this.callbacks.size}`);

    // 返回取消订阅的函数
    return () => {
      this.callbacks.delete(callback);
      console.log(
        `[TaskNotifier] 订阅者取消注册，当前订阅数: ${this.callbacks.size}`
      );
    };
  }

  /**
   * 通知任务变更（供 TaskStore 调用）
   * 直接调用所有回调，零延迟
   * @param notification 任务通知
   */
  notify(notification: TaskNotification): void {
    // 设置时间戳
    const notificationWithTimestamp: TaskNotification = {
      ...notification,
      timestamp: Date.now(),
    };

    console.log(
      `[TaskNotifier] 收到变更通知: ${notificationWithTimestamp.type}`,
      notificationWithTimestamp.taskId || ''
    );

    // 直接调用所有回调，零延迟
    this.callbacks.forEach((cb) => {
      try {
        cb(notificationWithTimestamp);
      } catch (error) {
        console.error('[TaskNotifier] 回调执行错误:', error);
      }
    });

    // 如果有未完成任务，确保轮询正在运行
    if (this.hasIncompleteTasks()) {
      this.startPolling();
    }
  }

  /**
   * 启动轮询兜底机制
   * 仅在存在未完成任务时启用
   */
  private startPolling(): void {
    // 如果已有定时器，不重复启动
    if (this.pollTimer !== null) {
      return;
    }

    // 如果没有未完成任务，不启动轮询
    if (!this.hasIncompleteTasks()) {
      console.log('[TaskNotifier] 无未完成任务，轮询未启动');
      return;
    }

    console.log('[TaskNotifier] 启动轮询兜底机制（5秒间隔）');

    this.pollTimer = setTimeout(() => {
      this.checkForChanges();
    }, 5000);

    // 不阻止进程退出
    this.pollTimer.unref();
  }

  /**
   * 停止轮询
   */
  private stopPolling(): void {
    if (this.pollTimer !== null) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
      console.log('[TaskNotifier] 轮询已停止');
    }
  }

  /**
   * 检查文件变更
   * 由文件系统监视器和轮询调用
   */
  private checkForChanges(): void {
    if (!this.currentTaskListId) {
      return;
    }

    const now = Date.now();

    // 避免重复检查（时间间隔小于1秒）
    if (now - this.lastPollCheck < 1000) {
      return;
    }

    this.lastPollCheck = now;

    try {
      const taskDir = this.getTaskDir(this.currentTaskListId);

      // 检查目录是否存在
      if (!fs.existsSync(taskDir)) {
        return;
      }

      // 读取目录中的所有文件
      const files = fs.readdirSync(taskDir);

      // 检查是否有 JSON 文件变更
      const taskFiles = files.filter((f) => f.endsWith('.json'));

      if (taskFiles.length > 0) {
        console.log(
          `[TaskNotifier] 检测到任务文件变更: ${taskFiles.length} 个文件`
        );

        // 通知所有订阅者
        const notification: TaskNotification = {
          type: 'sync',
          taskListId: this.currentTaskListId,
          timestamp: now,
          data: { fileCount: taskFiles.length },
        };

        this.callbacks.forEach((cb) => {
          try {
            cb(notification);
          } catch (error) {
            console.error('[TaskNotifier] 轮询回调执行错误:', error);
          }
        });
      }

      // 如果没有未完成任务，停止轮询
      if (!this.hasIncompleteTasks()) {
        this.stopPolling();
      }
    } catch (error) {
      console.error('[TaskNotifier] 检查文件变更失败:', error);
    }
  }
}

// ============================================================
// Singleton Store
// ============================================================

/** 全局单例通知器实例 */
let _store: TaskNotifier | null = null;

/**
 * 获取任务通知器单例实例
 * @returns TaskNotifier 实例
 */
function getNotifier(): TaskNotifier {
  if (_store === null) {
    _store = new TaskNotifier();
  }
  return _store;
}

// ============================================================
// 导出
// ============================================================

export {
  TaskNotifier,
  getNotifier,
  debounce,
  TaskNotification,
  TaskNotificationType,
  TaskChangeCallback,
};
