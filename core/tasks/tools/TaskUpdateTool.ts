/**
 * TaskUpdateTool.ts - 任务更新工具
 *
 * 实现 SOP 任务管理系统的任务更新 Tool 接口。
 * 支持更新任务状态、owner、依赖关系等。
 *
 * 功能：
 * - 验证任务存在性
 * - 调用 TaskStore 更新任务
 * - 状态变为 completed 时触发 TaskCompleted Hook
 * - 所有任务完成时（>=3个）触发验证提醒
 *
 * @module core/tasks/tools
 */

import { z } from 'zod';
import { Tool, ToolCategory, ToolContext, ToolResult } from '../../ai/Tool';
import { TaskStore, taskStore } from '../TaskStore';
import { TaskUpdateInput, Task, TaskContext as CoreTaskContext } from '../types';
import { HookEngine } from '../../hooks/HookEngine';
import { HookInput, HookContext } from '../../hooks/types';

// 任务更新输入 Schema
const TaskUpdateInputSchema = z.object({
  /** 任务ID */
  taskId: z.string().describe('任务ID'),
  /** 任务状态 */
  status: z.enum(['pending', 'in_progress', 'completed']).optional(),
  /** owner agent ID */
  owner: z.string().optional(),
  /** 进行时形式（用于spinner显示） */
  activeForm: z.string().optional(),
  /** 添加阻塞依赖 */
  addBlockedBy: z.array(z.string()).optional(),
  /** 移除阻塞依赖 */
  removeBlockedBy: z.array(z.string()).optional(),
  /** 添加阻塞其他任务 */
  addBlocks: z.array(z.string()).optional(),
  /** 移除阻塞其他任务 */
  removeBlocks: z.array(z.string()).optional(),
});

/**
 * 任务更新结果
 */
export interface TaskUpdateResult {
  /** 更新后的任务 */
  task: Task;
  /** 是否需要验证提醒 */
  verificationNudgeNeeded?: boolean;
}

/**
 * TaskUpdateTool - 任务更新工具类
 *
 * 实现 Tool 接口，用于 AI Agent 更新 SOP 任务。
 */
export class TaskUpdateTool implements Tool<typeof TaskUpdateInputSchema, TaskUpdateResult> {
  /** 工具名称 */
  name: string = 'TaskUpdate';

  /** 工具描述 */
  description: string = '更新任务状态、owner、依赖等';

  /** 输入参数 Schema */
  inputSchema: typeof TaskUpdateInputSchema = TaskUpdateInputSchema;

  /** 工具分类 */
  category: ToolCategory = ToolCategory.Task;

  /** 工具安全属性 */
  security = {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: false
  };

  /** 任务存储实例 */
  private store: TaskStore;

  /** Hook 引擎实例 */
  private hookEngine: HookEngine;

  /**
   * 构造函数
   *
   * @param store - 任务存储实例（可选，默认使用单例）
   * @param hookEngine - Hook 引擎实例（可选，默认使用单例）
   */
  constructor(store?: TaskStore, hookEngine?: HookEngine) {
    this.store = store || taskStore;
    this.hookEngine = hookEngine || HookEngine.getInstance();
  }

  /**
   * 验证输入参数
   *
   * 检查任务 ID 是否有效。
   *
   * @param input - 经过 Zod Schema 解析后的输入数据
   * @returns 验证结果
   */
  async validateInput(input: z.infer<typeof TaskUpdateInputSchema>): Promise<{ valid: boolean; error?: string }> {
    if (!input.taskId || input.taskId.trim() === '') {
      return {
        valid: false,
        error: '任务ID不能为空'
      };
    }

    // 检查是否有任何更新字段
    const hasUpdateFields =
      input.status !== undefined ||
      input.owner !== undefined ||
      input.activeForm !== undefined ||
      (input.addBlockedBy && input.addBlockedBy.length > 0) ||
      (input.removeBlockedBy && input.removeBlockedBy.length > 0) ||
      (input.addBlocks && input.addBlocks.length > 0) ||
      (input.removeBlocks && input.removeBlocks.length > 0);

    if (!hasUpdateFields) {
      return {
        valid: false,
        error: '至少需要提供一个要更新的字段'
      };
    }

    return { valid: true };
  }

  /**
   * 执行任务更新
   *
   * 主要流程：
   * 1. 验证输入参数
   * 2. 验证任务存在
   * 3. 调用 TaskStore 更新任务
   * 4. 如果状态变为 completed，触发 TaskCompleted Hook
   * 5. 检查是否需要验证提醒
   *
   * @param input - 经过 Zod 验证后的输入数据
   * @param context - 工具执行上下文
   * @returns Promise<ToolResult<TaskUpdateResult>> 执行结果
   */
  async execute(
    input: z.infer<typeof TaskUpdateInputSchema>,
    context: ToolContext
  ): Promise<ToolResult<TaskUpdateResult>> {
    const startTime = Date.now();

    try {
      // 验证输入
      const validation = await this.validateInput(input);
      if (!validation.valid) {
        return {
          success: false,
          error: validation.error,
          duration: Date.now() - startTime
        };
      }

      // 构建任务上下文
      const taskContext: CoreTaskContext = {
        taskListId: 'default',
        agentId: context.userId
      };

      // 验证任务存在
      const existingTask = await this.store.getTask(input.taskId, taskContext);
      if (!existingTask) {
        return {
          success: false,
          error: `任务不存在: ${input.taskId}`,
          duration: Date.now() - startTime
        };
      }

      // 记录原始状态
      const originalStatus = existingTask.status;
      const isStatusChangingToCompleted = input.status === 'completed' && originalStatus !== 'completed';

      // 构建更新输入
      const updateInput: TaskUpdateInput = {
        taskId: input.taskId
      };

      if (input.status !== undefined) {
        updateInput.status = input.status;
      }
      if (input.owner !== undefined) {
        updateInput.owner = input.owner;
      }
      if (input.activeForm !== undefined) {
        updateInput.activeForm = input.activeForm;
      }
      if (input.addBlockedBy) {
        updateInput.addBlockedBy = input.addBlockedBy;
      }
      if (input.removeBlockedBy) {
        updateInput.removeBlockedBy = input.removeBlockedBy;
      }
      if (input.addBlocks) {
        updateInput.addBlocks = input.addBlocks;
      }
      if (input.removeBlocks) {
        updateInput.removeBlocks = input.removeBlocks;
      }

      // 执行更新
      const updatedTask = await this.store.updateTask(updateInput, taskContext);

      // 如果状态变为 completed，触发 TaskCompleted Hook
      if (isStatusChangingToCompleted) {
        await this.triggerTaskCompletedHook(updatedTask, context);
      }

      // 检查是否需要验证提醒
      const verificationNudgeNeeded = await this.checkVerificationNudge(
        input.taskId,
        taskContext
      );

      const result: TaskUpdateResult = {
        task: updatedTask,
        verificationNudgeNeeded
      };

      return {
        success: true,
        data: result,
        newMessages: [
          `任务 "${updatedTask.subject}" 已更新`,
          isStatusChangingToCompleted ? '任务已完成' : undefined,
          verificationNudgeNeeded ? '所有任务已完成，请进行验证' : undefined
        ].filter(Boolean) as string[]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        duration: Date.now() - startTime
      };
    }
  }

  /**
   * 触发 TaskCompleted Hook
   *
   * 当任务状态变为 completed 时调用。
   *
   * @param task - 已完成的任务
   * @param context - 工具执行上下文
   * @private
   */
  private async triggerTaskCompletedHook(task: Task, context: ToolContext): Promise<void> {
    const hookInput: HookInput = {
      event: 'TaskCompleted',
      timestamp: Date.now(),
      sessionId: context.sessionId,
      userId: context.userId,
      toolName: this.name,
      toolInput: { taskId: task.id },
      toolResult: { task },
      metadata: {
        taskSubject: task.subject,
        completedAt: task.updatedAt
      }
    };

    const hookContext: HookContext = {
      sessionId: context.sessionId || '',
      userId: context.userId
    };

    try {
      await this.hookEngine.executeHooks('TaskCompleted', hookInput, hookContext);
    } catch (error) {
      // Hook 执行失败不影响主流程，仅记录日志
      console.error(`[TaskUpdateTool] TaskCompleted Hook 执行失败:`, error);
    }
  }

  /**
   * 检查是否需要验证提醒
   *
   * 当满足以下条件时返回 true：
   * - 所有任务都已完成
   * - 总任务数 >= 3
   * - 没有名为 "verification" 或类似名称的验证任务
   *
   * @param completedTaskId - 刚完成的任务ID
   * @param taskContext - 任务上下文
   * @returns 是否需要验证提醒
   * @private
   */
  private async checkVerificationNudge(
    completedTaskId: string,
    taskContext: CoreTaskContext
  ): Promise<boolean> {
    try {
      // 获取所有非删除状态的任务
      const allTasks = await this.store.listTasks(taskContext);

      // 过滤出已完成的任务
      const completedTasks = allTasks.filter(t => t.status === 'completed');
      const totalTasks = allTasks.filter(t => t.status !== 'deleted').length;

      // 检查是否所有任务都已完成
      const allTasksCompleted = totalTasks >= 3 && completedTasks.length === totalTasks;

      // 检查是否已有验证任务
      const hasVerificationTask = allTasks.some(t =>
        t.subject.toLowerCase().includes('verification') ||
        t.subject.toLowerCase().includes('验证') ||
        t.subject.toLowerCase().includes('review') ||
        t.subject.toLowerCase().includes('检查')
      );

      if (allTasksCompleted && totalTasks >= 3 && !hasVerificationTask) {
        return true;
      }

      return false;
    } catch (error) {
      // 出错时返回 false，不影响主流程
      console.error(`[TaskUpdateTool] 检查验证提醒失败:`, error);
      return false;
    }
  }

  /**
   * 判断是否为只读操作
   *
   * @returns false - 更新操作不是只读的
   */
  isReadOnly(): boolean {
    return false;
  }

  /**
   * 判断是否支持并发执行
   *
   * @returns false - 更新操作不支持并发
   */
  isConcurrencySafe(): boolean {
    return false;
  }
}

/**
 * 默认导出的 TaskUpdateTool 实例
 * 用于直接注册到工具注册中心
 */
export const taskUpdateTool: Tool<typeof TaskUpdateInputSchema, TaskUpdateResult> = new TaskUpdateTool();
