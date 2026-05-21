/**
 * TaskCreateTool.ts - 创建任务工具
 *
 * SOP任务管理系统的TaskCreateTool实现，用于创建新任务。
 *
 * @module core/tasks/tools/TaskCreateTool
 */

import { z } from 'zod';
import { taskStore } from '../TaskStore';
import { TaskContext } from '../types';
import { HookEngine } from '../../hooks/HookEngine';
import { HookEventType } from '../../hooks/types';

/**
 * 任务创建输入Schema
 * - subject: 任务标题（命令式，如"制定饮食计划"）
 * - description: 详细描述（可选）
 * - activeForm: 进行时形式，用于spinner显示（可选）
 * - metadata: 可扩展元数据（可选）
 */
const TaskCreateInputSchema = z.object({
  /** 任务标题（命令式，如"制定饮食计划"） */
  subject: z.string().min(1, '任务标题不能为空'),
  /** 详细描述 */
  description: z.string().optional(),
  /** 进行时形式（用于spinner显示） */
  activeForm: z.string().optional(),
  /** 可扩展元数据 */
  metadata: z.record(z.string(), z.unknown()).optional()
});

/**
 * 验证输入参数
 * - 检查subject不能为空
 * - 检查subject应该命令式（"制定"而非"制定中"）
 *
 * @param input - 待验证的输入对象
 * @returns 验证结果，包含是否有效和错误信息
 */
async function validateInput(input: z.infer<typeof TaskCreateInputSchema>): Promise<{
  valid: boolean;
  error?: string;
}> {
  // 检查subject不能为空
  if (!input.subject || input.subject.trim().length === 0) {
    return { valid: false, error: '任务标题不能为空' };
  }

  // 检查subject是否命令式（不应以"中"结尾表示进行时）
  const trimmedSubject = input.subject.trim();
  if (trimmedSubject.endsWith('中')) {
    return { valid: false, error: '任务标题应为命令式，请使用"制定"而非"制定中"' };
  }

  // 检查subject是否包含进行时标记
  const progressivePatterns = ['正在', '进行中', '处理中'];
  for (const pattern of progressivePatterns) {
    if (trimmedSubject.includes(pattern)) {
      return { valid: false, error: `任务标题不应包含"${pattern}"，请使用命令式语气` };
    }
  }

  return { valid: true };
}

/**
 * TaskCreateTool - 创建新任务工具
 *
 * 提供创建新任务的功能，支持：
 * - 输入验证（标题不能为空，应为命令式）
 * - 调用TaskStore创建任务
 * - 触发TaskCreated Hook
 * - 返回任务信息
 */
export const TaskCreateTool = {
  /** 工具名称 */
  name: 'TaskCreate',

  /** 工具描述 */
  description: '创建新任务',

  /** 输入Schema */
  inputSchema: TaskCreateInputSchema,

  /**
   * 验证输入参数
   * @param input - 待验证的输入对象
   * @returns 验证结果
   */
  validateInput: async (input: z.infer<typeof TaskCreateInputSchema>) => {
    return validateInput(input);
  },

  /**
   * 执行创建任务
   * 1. 验证输入参数
   * 2. 调用TaskStore.createTask()创建任务
   * 3. 触发TaskCreated Hook
   * 4. 返回任务信息
   *
   * @param input - 任务创建输入
   * @param context - 执行上下文（包含agentId等信息）
   * @returns 创建的任务信息或错误
   */
  execute: async (
    input: z.infer<typeof TaskCreateInputSchema>,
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

      // 调用TaskStore创建任务
      const newTask = await taskStore.createTask(
        {
          subject: input.subject.trim(),
          description: input.description?.trim(),
          activeForm: input.activeForm?.trim(),
          metadata: input.metadata
        },
        taskContext
      );

      // 触发TaskCreated Hook
      const hookEngine = HookEngine.getInstance();
      const hookResults = await hookEngine.executeHooks(
        'TaskCreated' as HookEventType,
        {
          event: 'TaskCreated' as HookEventType,
          timestamp: Date.now(),
          toolName: 'TaskCreate',
          toolInput: input,
          toolResult: newTask,
          metadata: {
            taskId: newTask.id,
            taskListId: taskContext.taskListId
          }
        },
        {
          sessionId: context.userId || 'anonymous',
          userId: context.userId
        }
      );

      // 返回创建的任务信息
      return {
        success: true,
        data: newTask,
        hooks: hookResults,
        newMessages: [`任务"${newTask.subject}"已成功创建，ID: ${newTask.id}`]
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
   * @returns 始终返回false，创建任务是写入操作
   */
  isReadOnly: () => false,

  /**
   * 安全属性：是否为并发安全操作
   * @returns 始终返回false，创建任务需要锁机制
   */
  isConcurrencySafe: () => false
};

export default TaskCreateTool;
