/**
 * SOP任务管理系统 - 任务存储模块
 * 基于文件系统的任务存储实现，支持高水位标记ID生成和依赖双向维护
 * @module core/tasks/TaskStore
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import {
  Task,
  TaskCreateInput,
  TaskUpdateInput,
  TaskFilter,
  TaskContext,
  TaskListId,
  TaskStatus
} from './types';

// 常量定义
const TASK_FILE_EXTENSION = '.json';
const LOCK_FILE_NAME = '.lock';
const HIGH_WATERMARK_FILE_NAME = '.highwatermark';
const DEFAULT_TASK_LIST_ID = 'default';

/**
 * 任务存储错误类
 */
export class TaskStoreError extends Error {
  constructor(
    message: string,
    public code: 'LOCK_ERROR' | 'NOT_FOUND' | 'VALIDATION_ERROR' | 'IO_ERROR' | 'CONFLICT',
    cause?: Error
  ) {
    super(message);
    this.name = 'TaskStoreError';
    if (cause) {
      (this as any).cause = cause;
    }
  }
}

/**
 * 任务存储类
 * 提供基于文件系统的任务CRUD操作，支持：
 * - 高水位标记ID生成，防止ID重用
 * - 目录级锁机制，支持多Agent并发
 * - 依赖关系双向维护（blocks/blockedBy）
 */
export class TaskStore {
  /**
   * 获取任务存储根目录
   * @param taskListId - 任务列表ID
   * @returns 任务存储目录的绝对路径
   */
  private getTaskDir(taskListId: string): string {
    // 支持自定义任务列表目录，默认使用 ~/.sop/tasks/{taskListId}/
    const homeDir = os.homedir();
    return path.join(homeDir, '.sop', 'tasks', taskListId);
  }

  /**
   * 获取锁文件路径
   * @param taskDir - 任务目录路径
   * @returns 锁文件路径
   */
  private getLockFilePath(taskDir: string): string {
    return path.join(taskDir, LOCK_FILE_NAME);
  }

  /**
   * 获取高水位标记文件路径
   * @param taskDir - 任务目录路径
   * @returns 高水位标记文件路径
   */
  private getHighWaterMarkPath(taskDir: string): string {
    return path.join(taskDir, HIGH_WATERMARK_FILE_NAME);
  }

  /**
   * 获取任务文件路径
   * @param taskDir - 任务目录路径
   * @param taskId - 任务ID
   * @returns 任务文件路径
   */
  private getTaskFilePath(taskDir: string, taskId: string): string {
    return path.join(taskDir, `${taskId}${TASK_FILE_EXTENSION}`);
  }

  /**
   * 确保任务目录存在
   * @param taskDir - 任务目录路径
   * @private
   */
  private async ensureTaskDir(taskDir: string): Promise<void> {
    try {
      await fs.mkdir(taskDir, { recursive: true });
    } catch (error) {
      throw new TaskStoreError(
        `无法创建任务目录: ${taskDir}`,
        'IO_ERROR',
        error as Error
      );
    }
  }

  /**
   * 获取目录级锁
   * 使用简单文件锁实现，支持锁超时
   * @param lockFilePath - 锁文件路径
   * @param timeout - 锁超时时间（毫秒）
   * @returns 释放锁的函数
   * @private
   */
  private async acquireLock(lockFilePath: string, timeout: number = 5000): Promise<() => Promise<void>> {
    const startTime = Date.now();
    const lockValue = `${process.pid}-${Date.now()}`;

    while (Date.now() - startTime < timeout) {
      try {
        // 尝试创建锁文件（原子操作）
        await fs.writeFile(lockFilePath, lockValue, { flag: 'wx' });
        return async () => {
          try {
            await fs.unlink(lockFilePath);
          } catch {
            // 忽略锁文件删除错误
          }
        };
      } catch (error: any) {
        if (error.code === 'EEXIST') {
          // 锁文件存在，检查是否过期
          try {
            const content = await fs.readFile(lockFilePath, 'utf-8');
            const [, timestamp] = content.split('-');
            const lockAge = Date.now() - parseInt(timestamp, 10);

            // 如果锁超过30秒，认为已过期，强制删除
            if (lockAge > 30000) {
              await fs.unlink(lockFilePath);
              continue;
            }
          } catch {
            // 锁文件读取失败，尝试删除
            try {
              await fs.unlink(lockFilePath);
              continue;
            } catch {
              // 忽略错误，继续等待
            }
          }

          // 等待一小段时间后重试
          await new Promise(resolve => setTimeout(resolve, 50));
          continue;
        }
        throw new TaskStoreError(
          `获取锁失败: ${lockFilePath}`,
          'LOCK_ERROR',
          error
        );
      }
    }

    throw new TaskStoreError(
      `获取锁超时: ${lockFilePath}`,
      'LOCK_ERROR'
    );
  }

  /**
   * 读取高水位标记
   * @param taskDir - 任务目录路径
   * @returns 当前高水位标记值
   * @private
   */
  private async readHighWaterMark(taskDir: string): Promise<number> {
    const hwmPath = this.getHighWaterMarkPath(taskDir);
    try {
      const content = await fs.readFile(hwmPath, 'utf-8');
      return parseInt(content.trim(), 10) || 0;
    } catch {
      // 文件不存在，返回0
      return 0;
    }
  }

  /**
   * 写入高水位标记
   * @param taskDir - 任务目录路径
   * @param mark - 新的高水位标记值
   * @private
   */
  private async writeHighWaterMark(taskDir: string, mark: number): Promise<void> {
    const hwmPath = this.getHighWaterMarkPath(taskDir);
    try {
      await fs.writeFile(hwmPath, mark.toString(), { flag: 'w' });
    } catch (error) {
      throw new TaskStoreError(
        `写入高水位标记失败: ${hwmPath}`,
        'IO_ERROR',
        error as Error
      );
    }
  }

  /**
   * 获取目录中所有任务文件的最大ID
   * @param taskDir - 任务目录路径
   * @returns 最大任务ID
   * @private
   */
  private async getMaxTaskId(taskDir: string): Promise<number> {
    try {
      const files = await fs.readdir(taskDir);
      let maxId = 0;

      for (const file of files) {
        // 跳过特殊文件
        if (file.startsWith('.')) continue;

        // 检查是否是JSON文件
        if (!file.endsWith(TASK_FILE_EXTENSION)) continue;

        // 提取ID
        const idStr = file.replace(TASK_FILE_EXTENSION, '');
        const id = parseInt(idStr, 10);
        if (!isNaN(id) && id > maxId) {
          maxId = id;
        }
      }

      return maxId;
    } catch {
      return 0;
    }
  }

  /**
   * 生成新的任务ID
   * 使用高水位标记和文件最大ID的较大值+1
   * @param taskDir - 任务目录路径
   * @returns 新任务ID
   * @private
   */
  private async generateTaskId(taskDir: string): Promise<string> {
    // 并行获取高水位标记和最大文件ID
    const [highWaterMark, maxFileId] = await Promise.all([
      this.readHighWaterMark(taskDir),
      this.getMaxTaskId(taskDir)
    ]);

    // 取较大值+1作为新ID
    const newId = Math.max(highWaterMark, maxFileId) + 1;
    return newId.toString();
  }

  /**
   * 读取任务文件
   * @param taskDir - 任务目录路径
   * @param taskId - 任务ID
   * @returns 任务对象
   * @private
   */
  private async readTaskFile(taskDir: string, taskId: string): Promise<Task | null> {
    const filePath = this.getTaskFilePath(taskDir, taskId);
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      return JSON.parse(content) as Task;
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        return null;
      }
      throw new TaskStoreError(
        `读取任务文件失败: ${filePath}`,
        'IO_ERROR',
        error
      );
    }
  }

  /**
   * 写入任务文件
   * @param taskDir - 任务目录路径
   * @param task - 任务对象
   * @private
   */
  private async writeTaskFile(taskDir: string, task: Task): Promise<void> {
    const filePath = this.getTaskFilePath(taskDir, task.id);
    try {
      await fs.writeFile(filePath, JSON.stringify(task, null, 2), { flag: 'w' });
    } catch (error) {
      throw new TaskStoreError(
        `写入任务文件失败: ${filePath}`,
        'IO_ERROR',
        error as Error
      );
    }
  }

  /**
   * 删除任务文件
   * @param taskDir - 任务目录路径
   * @param taskId - 任务ID
   * @private
   */
  private async deleteTaskFile(taskDir: string, taskId: string): Promise<void> {
    const filePath = this.getTaskFilePath(taskDir, taskId);
    try {
      await fs.unlink(filePath);
    } catch (error: any) {
      if (error.code !== 'ENOENT') {
        throw new TaskStoreError(
          `删除任务文件失败: ${filePath}`,
          'IO_ERROR',
          error
        );
      }
    }
  }

  /**
   * 更新高水位标记（如果需要）
   * 当删除任务的ID大于当前高水位标记时更新
   * @param taskDir - 任务目录路径
   * @param deletedTaskId - 已删除的任务ID
   * @private
   */
  private async updateHighWaterMarkIfNeeded(taskDir: string, deletedTaskId: string): Promise<void> {
    const deletedNumId = parseInt(deletedTaskId, 10);
    if (isNaN(deletedNumId)) return;

    const currentMark = await this.readHighWaterMark(taskDir);
    if (deletedNumId >= currentMark) {
      // 重新计算最大任务ID并更新高水位
      const maxId = await this.getMaxTaskId(taskDir);
      await this.writeHighWaterMark(taskDir, maxId);
    }
  }

  /**
   * 更新依赖关系（双向维护）
   * 当更新任务的blockedBy时，同步更新被阻塞任务的blocks
   * 当更新任务的blocks时，同步更新被阻塞任务的blockedBy
   * @param taskDir - 任务目录路径
   * @param task - 被更新的任务
   * @param originalBlockedBy - 原始的blockedBy列表
   * @param originalBlocks - 原始的blocks列表
   * @private
   */
  private async updateDependencies(
    taskDir: string,
    task: Task,
    originalBlockedBy: string[],
    originalBlocks: string[]
  ): Promise<void> {
    // 计算blockedBy的变化
    const addedBlockedBy = task.blockedBy.filter(id => !originalBlockedBy.includes(id));
    const removedBlockedBy = originalBlockedBy.filter(id => !task.blockedBy.includes(id));

    // 计算blocks的变化
    const addedBlocks = task.blocks.filter(id => !originalBlocks.includes(id));
    const removedBlocks = originalBlocks.filter(id => !task.blocks.includes(id));

    // 同步更新被阻塞任务的blocks
    for (const blockerId of addedBlockedBy) {
      const blocker = await this.readTaskFile(taskDir, blockerId);
      if (blocker && !blocker.blocks.includes(task.id)) {
        blocker.blocks.push(task.id);
        blocker.updatedAt = Date.now();
        await this.writeTaskFile(taskDir, blocker);
      }
    }

    for (const blockerId of removedBlockedBy) {
      const blocker = await this.readTaskFile(taskDir, blockerId);
      if (blocker) {
        blocker.blocks = blocker.blocks.filter(id => id !== task.id);
        blocker.updatedAt = Date.now();
        await this.writeTaskFile(taskDir, blocker);
      }
    }

    // 同步更新阻塞任务的blockedBy
    for (const blockedId of addedBlocks) {
      const blocked = await this.readTaskFile(taskDir, blockedId);
      if (blocked && !blocked.blockedBy.includes(task.id)) {
        blocked.blockedBy.push(task.id);
        blocked.updatedAt = Date.now();
        await this.writeTaskFile(taskDir, blocked);
      }
    }

    for (const blockedId of removedBlocks) {
      const blocked = await this.readTaskFile(taskDir, blockedId);
      if (blocked) {
        blocked.blockedBy = blocked.blockedBy.filter(id => id !== task.id);
        blocked.updatedAt = Date.now();
        await this.writeTaskFile(taskDir, blocked);
      }
    }
  }

  /**
   * 创建任务
   * @param input - 任务创建输入
   * @param context - 任务上下文
   * @returns 创建的任务对象
   * @throws {TaskStoreError} 如果创建失败
   */
  async createTask(input: TaskCreateInput, context: TaskContext): Promise<Task> {
    const taskListId = context.taskListId || DEFAULT_TASK_LIST_ID;
    const taskDir = this.getTaskDir(taskListId);
    const lockFilePath = this.getLockFilePath(taskDir);

    // 确保目录存在
    await this.ensureTaskDir(taskDir);

    // 获取锁
    const releaseLock = await this.acquireLock(lockFilePath);

    try {
      // 生成新ID
      const taskId = await this.generateTaskId(taskDir);
      const now = Date.now();

      // 创建任务对象
      const task: Task = {
        id: taskId,
        subject: input.subject,
        description: input.description,
        activeForm: input.activeForm,
        status: 'pending',
        owner: context.agentId,
        blocks: [],
        blockedBy: [],
        metadata: input.metadata || {},
        createdAt: now,
        updatedAt: now
      };

      // 写入任务文件
      await this.writeTaskFile(taskDir, task);

      // 更新高水位标记
      await this.writeHighWaterMark(taskDir, parseInt(taskId, 10));

      return task;
    } finally {
      // 释放锁
      await releaseLock();
    }
  }

  /**
   * 获取单个任务
   * @param taskId - 任务ID
   * @param context - 任务上下文
   * @returns 任务对象，如果不存在则返回null
   */
  async getTask(taskId: string, context: TaskContext): Promise<Task | null> {
    const taskListId = context.taskListId || DEFAULT_TASK_LIST_ID;
    const taskDir = this.getTaskDir(taskListId);

    return this.readTaskFile(taskDir, taskId);
  }

  /**
   * 列出所有任务
   * @param context - 任务上下文
   * @param filter - 可选的过滤条件
   * @returns 任务列表
   */
  async listTasks(context: TaskContext, filter?: TaskFilter): Promise<Task[]> {
    const taskListId = context.taskListId || DEFAULT_TASK_LIST_ID;
    const taskDir = this.getTaskDir(taskListId);

    try {
      const files = await fs.readdir(taskDir);
      const tasks: Task[] = [];

      for (const file of files) {
        // 跳过特殊文件
        if (file.startsWith('.')) continue;

        // 检查是否是JSON文件
        if (!file.endsWith(TASK_FILE_EXTENSION)) continue;

        // 读取任务
        const idStr = file.replace(TASK_FILE_EXTENSION, '');
        const task = await this.readTaskFile(taskDir, idStr);

        if (task) {
          // 跳过已删除的任务
          if (task.status === 'deleted') continue;

          // 应用过滤器
          if (filter) {
            if (filter.status) {
              const statusFilter = Array.isArray(filter.status) ? filter.status : [filter.status];
              if (!statusFilter.includes(task.status)) continue;
            }

            if (filter.owner && task.owner !== filter.owner) continue;

            if (filter.blockedBy && !task.blockedBy.includes(filter.blockedBy)) continue;

            if (filter.blocks && !task.blocks.includes(filter.blocks)) continue;
          }

          tasks.push(task);
        }
      }

      // 按ID排序（数字排序）
      tasks.sort((a, b) => parseInt(a.id, 10) - parseInt(b.id, 10));

      return tasks;
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        return [];
      }
      throw new TaskStoreError(
        `列出任务失败`,
        'IO_ERROR',
        error
      );
    }
  }

  /**
   * 更新任务
   * @param input - 任务更新输入
   * @param context - 任务上下文
   * @returns 更新后的任务对象
   * @throws {TaskStoreError} 如果任务不存在或更新失败
   */
  async updateTask(input: TaskUpdateInput, context: TaskContext): Promise<Task> {
    const taskListId = context.taskListId || DEFAULT_TASK_LIST_ID;
    const taskDir = this.getTaskDir(taskListId);
    const lockFilePath = this.getLockFilePath(taskDir);

    // 获取锁
    const releaseLock = await this.acquireLock(lockFilePath);

    try {
      // 读取现有任务
      const task = await this.readTaskFile(taskDir, input.taskId);
      if (!task) {
        throw new TaskStoreError(
          `任务不存在: ${input.taskId}`,
          'NOT_FOUND'
        );
      }

      // 保存原始依赖关系
      const originalBlockedBy = [...task.blockedBy];
      const originalBlocks = [...task.blocks];

      // 更新任务属性
      if (input.subject !== undefined) task.subject = input.subject;
      if (input.description !== undefined) task.description = input.description;
      if (input.status !== undefined) task.status = input.status;
      if (input.owner !== undefined) task.owner = input.owner;
      if (input.activeForm !== undefined) task.activeForm = input.activeForm;
      if (input.metadata !== undefined) {
        task.metadata = { ...task.metadata, ...input.metadata };
      }

      // 处理依赖关系更新
      if (input.addBlockedBy && input.addBlockedBy.length > 0) {
        for (const blockerId of input.addBlockedBy) {
          if (!task.blockedBy.includes(blockerId)) {
            task.blockedBy.push(blockerId);
          }
        }
      }

      if (input.removeBlockedBy && input.removeBlockedBy.length > 0) {
        task.blockedBy = task.blockedBy.filter(id => !input.removeBlockedBy!.includes(id));
      }

      if (input.addBlocks && input.addBlocks.length > 0) {
        for (const blockedId of input.addBlocks) {
          if (!task.blocks.includes(blockedId)) {
            task.blocks.push(blockedId);
          }
        }
      }

      if (input.removeBlocks && input.removeBlocks.length > 0) {
        task.blocks = task.blocks.filter(id => !input.removeBlocks!.includes(id));
      }

      // 更新时间戳
      task.updatedAt = Date.now();

      // 原子写入任务文件
      await this.writeTaskFile(taskDir, task);

      // 双向更新依赖关系
      await this.updateDependencies(taskDir, task, originalBlockedBy, originalBlocks);

      return task;
    } finally {
      // 释放锁
      await releaseLock();
    }
  }

  /**
   * 删除任务
   * 同时清理其他任务中对它的引用
   * @param taskId - 任务ID
   * @param context - 任务上下文
   * @throws {TaskStoreError} 如果任务不存在或删除失败
   */
  async deleteTask(taskId: string, context: TaskContext): Promise<void> {
    const taskListId = context.taskListId || DEFAULT_TASK_LIST_ID;
    const taskDir = this.getTaskDir(taskListId);
    const lockFilePath = this.getLockFilePath(taskDir);

    // 获取锁
    const releaseLock = await this.acquireLock(lockFilePath);

    try {
      // 读取要删除的任务
      const task = await this.readTaskFile(taskDir, taskId);
      if (!task) {
        throw new TaskStoreError(
          `任务不存在: ${taskId}`,
          'NOT_FOUND'
        );
      }

      // 从被阻塞任务的blockedBy中移除此任务
      for (const blockedId of task.blocks) {
        const blockedTask = await this.readTaskFile(taskDir, blockedId);
        if (blockedTask) {
          blockedTask.blockedBy = blockedTask.blockedBy.filter(id => id !== taskId);
          blockedTask.updatedAt = Date.now();
          await this.writeTaskFile(taskDir, blockedTask);
        }
      }

      // 从阻塞任务的blocks中移除此任务
      for (const blockerId of task.blockedBy) {
        const blockerTask = await this.readTaskFile(taskDir, blockerId);
        if (blockerTask) {
          blockerTask.blocks = blockerTask.blocks.filter(id => id !== taskId);
          blockerTask.updatedAt = Date.now();
          await this.writeTaskFile(taskDir, blockerTask);
        }
      }

      // 删除任务文件
      await this.deleteTaskFile(taskDir, taskId);

      // 更新高水位标记（如果需要）
      await this.updateHighWaterMarkIfNeeded(taskDir, taskId);
    } finally {
      // 释放锁
      await releaseLock();
    }
  }

  /**
   * 检查任务是否被阻塞
   * @param taskId - 任务ID
   * @param context - 任务上下文
   * @returns 如果任务被阻塞返回true
   */
  async isTaskBlocked(taskId: string, context: TaskContext): Promise<boolean> {
    const task = await this.getTask(taskId, context);
    if (!task) return false;

    // 检查是否有未完成的阻塞任务
    for (const blockerId of task.blockedBy) {
      const blocker = await this.getTask(blockerId, context);
      if (blocker && blocker.status !== 'completed' && blocker.status !== 'deleted') {
        return true;
      }
    }

    return false;
  }

  /**
   * 获取任务的依赖链
   * @param taskId - 任务ID
   * @param context - 任务上下文
   * @returns 依赖链中的任务列表
   */
  async getDependencyChain(taskId: string, context: TaskContext): Promise<Task[]> {
    const task = await this.getTask(taskId, context);
    if (!task) return [];

    const chain: Task[] = [];
    const visited = new Set<string>();

    const collectDependencies = async (id: string) => {
      if (visited.has(id)) return;
      visited.add(id);

      const t = await this.getTask(id, context);
      if (!t) return;

      // 递归收集阻塞依赖
      for (const blockerId of t.blockedBy) {
        await collectDependencies(blockerId);
      }

      chain.push(t);
    };

    await collectDependencies(taskId);
    return chain;
  }
}

// 导出单例
export const taskStore = new TaskStore();
