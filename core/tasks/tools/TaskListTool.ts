/**
 * TaskListTool.ts - 列出任务列表工具
 *
 * SOP任务管理系统的TaskListTool实现，用于列出所有任务摘要。
 *
 * @module core/tasks/tools/TaskListTool
 */

import { z } from 'zod';
import { taskStore } from '../TaskStore';
import { TaskContext, TaskFilter } from '../types';

/**
 * 任务列表查询输入Schema
 * - status: 按状态过滤（可选）
 * - owner: 按owner过滤（可选）
 */
const TaskListInputSchema = z.object({
  /** 按状态过滤（支持单个或多个状态） */
  status: z.enum(['pending', 'in_progress', 'completed']).optional(),
  /** 按owner过滤 */
  owner: z.string().optional()
});

/**
 * 验证输入参数
 * - 目前无特殊验证需求，参数都是可选的
 *
 * @param input - 待验证的输入对象
 * @returns 验证结果，包含是否有效和错误信息
 */
async function validateInput(input: z.infer<typeof TaskListInputSchema>): Promise<{
  valid: boolean;
  error?: string;
}> {
  // 目前无特殊验证需求
  return { valid: true };
}

/**
 * TaskListTool - 列出任务列表工具
 *
 * 提供列出任务摘要的功能，支持：
 * - 输入验证
 * - 调用TaskStore.listTasks()获取任务列表
 * - 按status过滤
 * - 按owner过滤
 * - 返回格式化任务列表
 */
export const TaskListTool = {
  /** 工具名称 */
  name: 'TaskList',

  /** 工具描述 */
  description: '列出所有任务摘要',

  /** 输入Schema */
  inputSchema: TaskListInputSchema,

  /**
   * 验证输入参数
   * @param input - 待验证的输入对象
   * @returns 验证结果
   */
  validateInput: async (input: z.infer<typeof TaskListInputSchema>) => {
    return validateInput(input);
  },

  /**
   * 执行列出任务列表
   * 1. 验证输入参数
   * 2. 调用TaskStore.listTasks()获取任务列表
   * 3. 应用过滤条件（status、owner）
   * 4. 返回格式化任务列表
   *
   * @param input - 任务列表查询输入
   * @param context - 执行上下文（包含agentId、taskListId等信息）
   * @returns 任务列表或错误
   */
  execute: async (
    input: z.infer<typeof TaskListInputSchema>,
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

      // 构建过滤条件
      const filter: TaskFilter = {};
      if (input.status) {
        filter.status = input.status;
      }
      if (input.owner) {
        filter.owner = input.owner;
      }

      // 调用TaskStore获取任务列表
      const tasks = await taskStore.listTasks(taskContext, filter);

      // 格式化任务列表（只返回摘要信息）
      const taskSummaries = tasks.map(task => ({
        id: task.id,
        subject: task.subject,
        status: task.status,
        owner: task.owner,
        blockedBy: task.blockedBy,
        blocks: task.blocks,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt
      }));

      // 返回格式化任务列表
      return {
        success: true,
        data: taskSummaries,
        newMessages: [`共找到${tasks.length}个任务`]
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
   * @returns 始终返回true，列出任务是只读操作
   */
  isReadOnly: () => true,

  /**
   * 安全属性：是否为并发安全操作
   * @returns 始终返回true，列出任务不涉及状态修改
   */
  isConcurrencySafe: () => true
};

export default TaskListTool;
