/**
 * TaskGetTool.ts - 获取单个任务详情工具
 *
 * SOP任务管理系统的TaskGetTool实现，用于获取单个任务的完整信息。
 *
 * @module core/tasks/tools/TaskGetTool
 */

import { z } from 'zod';
import { taskStore } from '../TaskStore';
import { TaskContext } from '../types';

/**
 * 任务查询输入Schema
 * - taskId: 任务ID（必填）
 */
const TaskGetInputSchema = z.object({
  /** 任务ID */
  taskId: z.string().min(1, '任务ID不能为空')
});

/**
 * 验证输入参数
 * - 检查taskId不能为空
 *
 * @param input - 待验证的输入对象
 * @returns 验证结果，包含是否有效和错误信息
 */
async function validateInput(input: z.infer<typeof TaskGetInputSchema>): Promise<{
  valid: boolean;
  error?: string;
}> {
  // 检查taskId不能为空
  if (!input.taskId || input.taskId.trim().length === 0) {
    return { valid: false, error: '任务ID不能为空' };
  }

  return { valid: true };
}

/**
 * TaskGetTool - 获取单个任务详情工具
 *
 * 提供获取单个任务完整信息的功能，支持：
 * - 输入验证（taskId不能为空）
 * - 调用TaskStore.getTask()获取任务
 * - 任务不存在时返回友好错误
 * - 返回任务详情
 */
export const TaskGetTool = {
  /** 工具名称 */
  name: 'TaskGet',

  /** 工具描述 */
  description: '获取单个任务的完整信息',

  /** 输入Schema */
  inputSchema: TaskGetInputSchema,

  /**
   * 验证输入参数
   * @param input - 待验证的输入对象
   * @returns 验证结果
   */
  validateInput: async (input: z.infer<typeof TaskGetInputSchema>) => {
    return validateInput(input);
  },

  /**
   * 执行获取任务详情
   * 1. 验证输入参数
   * 2. 调用TaskStore.getTask()获取任务
   * 3. 任务不存在返回错误
   * 4. 返回任务详情
   *
   * @param input - 任务查询输入
   * @param context - 执行上下文（包含agentId、taskListId等信息）
   * @returns 任务详情或错误
   */
  execute: async (
    input: z.infer<typeof TaskGetInputSchema>,
    context: { userId?: string; agentId?: string; taskListId?: string }
  ) => {
    // 验证输入
    const validation = await validateInput(input);
    if (!validation.valid) {
      return {
        success: false,
        error: validation.error,
        data: null
      };
    }

    try {
      // 构建任务上下文
      const taskContext: TaskContext = {
        taskListId: context.taskListId || 'default',
        agentId: context.agentId
      };

      // 调用TaskStore获取任务
      const task = await taskStore.getTask(input.taskId, taskContext);

      // 任务不存在
      if (!task) {
        return {
          success: false,
          error: `未找到ID为"${input.taskId}"的任务`,
          data: null
        };
      }

      // 返回任务详情
      return {
        success: true,
        data: task,
        newMessages: [`成功获取任务"${task.subject}"的详情`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        data: null
      };
    }
  },

  /**
   * 安全属性：是否为只读操作
   * @returns 始终返回true，获取任务是只读操作
   */
  isReadOnly: () => true,

  /**
   * 安全属性：是否为并发安全操作
   * @returns 始终返回true，获取任务不涉及状态修改
   */
  isConcurrencySafe: () => true
};

export default TaskGetTool;
