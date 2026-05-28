/**
 * TaskTools.ts - 任务模块工具
 * 
 * 定义任务管理的 5 个核心 AI 工具：
 * - createTask: 创建任务
 * - updateTask: 更新任务
 * - listTasks: 查询任务列表
 * - completeTask: 完成任务
 * - deleteTask: 删除任务
 * 
 * 所有工具通过调用 UnifiedDataService 来实现实际功能。
 */

import { z } from 'zod';
import { Tool, ToolCategory, ToolContext, ToolResult } from '../Tool';
import { UnifiedDataService } from '../../unified/UnifiedDataService';
import { Task, TaskPriority, TaskStatus } from '../../unified/UnifiedDataModel';

/**
 * 创建任务的输入参数 Schema
 */
const CreateTaskInputSchema = z.object({
  /** 任务标题 */
  title: z.string().min(1, '任务标题不能为空').max(200, '任务标题过长'),
  /** 任务描述（可选） */
  description: z.string().max(2000).optional(),
  /** 任务类别 */
  category: z.string().default('general'),
  /** 截止日期（ISO 8601 格式） */
  dueDate: z.string().datetime().optional().nullable(),
  /** 任务优先级 */
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  /** 预估时间（分钟） */
  estimatedTime: z.number().min(0).optional().default(0),
  /** 父任务 ID（用于创建子任务） */
  parentId: z.string().nullable().optional(),
  /** 标签列表 */
  tags: z.array(z.string()).optional().default([]),
  /** 是否同步到日历 */
  isCalendarEvent: z.boolean().optional().default(false)
});

/**
 * 创建任务工具
 * 在系统中创建一个新的任务
 */
export const createTaskTool: Tool<typeof CreateTaskInputSchema, Task> = {
  name: 'createTask',
  description: '创建一个新的任务。需要提供任务标题，可选提供描述、截止日期、优先级等信息。',
  inputSchema: CreateTaskInputSchema,
  category: ToolCategory.Task,
  security: {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<Task>> => {
    try {
      const dataService = UnifiedDataService.getInstance();
      
      const newTask = dataService.createTask({
        title: input.title,
        description: input.description || '',
        category: input.category,
        priority: input.priority as TaskPriority,
        status: 'pending' as TaskStatus,
        dueDate: input.dueDate ? input.dueDate : null,
        estimatedTime: input.estimatedTime,
        actualTime: 0,
        completedAt: null,
        tags: input.tags,
        userId: context.userId,
        parentId: input.parentId || null,
        isExpanded: true,
        level: 0,
        progress: 0,
        subtasks: [],
        pomodoros: 0,
        reminders: [],
        repeat: null,
        isCalendarEvent: input.isCalendarEvent
      } as Omit<Task, 'id' | 'createdAt' | 'updatedAt'>);

      return {
        success: true,
        data: newTask,
        newMessages: [`任务"${input.title}"已成功创建`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['任务创建失败，请稍后重试']
      };
    }
  }
};

/**
 * 更新任务的输入参数 Schema
 */
const UpdateTaskInputSchema = z.object({
  /** 要更新的任务 ID */
  taskId: z.string().min(1, '任务 ID 不能为空'),
  /** 新的任务标题 */
  title: z.string().min(1).max(200).optional(),
  /** 新的任务描述 */
  description: z.string().max(2000).optional(),
  /** 新的任务类别 */
  category: z.string().optional(),
  /** 新的截止日期 */
  dueDate: z.string().datetime().nullable().optional(),
  /** 新的优先级 */
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  /** 新的任务状态 */
  status: z.enum(['pending', 'in_progress', 'completed', 'cancelled']).optional(),
  /** 新的预估时间（分钟） */
  estimatedTime: z.number().min(0).optional(),
  /** 新的标签列表 */
  tags: z.array(z.string()).optional(),
  /** 是否同步到日历 */
  isCalendarEvent: z.boolean().optional()
});

/**
 * 更新任务工具
 * 更新系统中已有的任务信息
 */
export const updateTaskTool: Tool<typeof UpdateTaskInputSchema, Task | null> = {
  name: 'updateTask',
  description: '更新一个已有的任务。需要提供任务 ID，以及要更新的字段。只传入需要修改的字段即可。',
  inputSchema: UpdateTaskInputSchema,
  category: ToolCategory.Task,
  security: {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<Task | null>> => {
    try {
      const dataService = UnifiedDataService.getInstance();
      
      // 构建更新对象，只包含用户提供的字段
      const updates: Partial<Task> = {};
      if (input.title !== undefined) updates.title = input.title;
      if (input.description !== undefined) updates.description = input.description;
      if (input.category !== undefined) updates.category = input.category;
      if (input.dueDate !== undefined) updates.dueDate = input.dueDate;
      if (input.priority !== undefined) updates.priority = input.priority as TaskPriority;
      if (input.status !== undefined) updates.status = input.status as TaskStatus;
      if (input.estimatedTime !== undefined) updates.estimatedTime = input.estimatedTime;
      if (input.tags !== undefined) updates.tags = input.tags;
      if (input.isCalendarEvent !== undefined) updates.isCalendarEvent = input.isCalendarEvent;

      const updatedTask = dataService.updateTask(input.taskId, updates);

      if (!updatedTask) {
        return {
          success: false,
          error: `未找到 ID 为 "${input.taskId}" 的任务`,
          newMessages: [`未找到任务 "${input.taskId}"`]
        };
      }

      return {
        success: true,
        data: updatedTask,
        newMessages: [`任务"${updatedTask.title}"已成功更新`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['任务更新失败，请稍后重试']
      };
    }
  }
};

/**
 * 查询任务列表的输入参数 Schema
 */
const ListTasksInputSchema = z.object({
  /** 按状态过滤 */
  status: z.enum(['pending', 'in_progress', 'completed', 'cancelled']).optional(),
  /** 按优先级过滤 */
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  /** 按类别过滤 */
  category: z.string().optional(),
  /** 按标签过滤 */
  tag: z.string().optional(),
  /** 是否只查询今日任务 */
  todayOnly: z.boolean().optional().default(false),
  /** 是否包含已完成的过期任务 */
  includeCompleted: z.boolean().optional().default(false),
  /** 分页：每页数量 */
  limit: z.number().min(1).max(100).optional().default(50),
  /** 分页：偏移量 */
  offset: z.number().min(0).optional().default(0)
});

/**
 * 查询任务列表工具
 * 根据条件过滤并返回任务列表
 */
export const listTasksTool: Tool<typeof ListTasksInputSchema, Task[]> = {
  name: 'listTasks',
  description: '查询任务列表。支持按状态、优先级等条件过滤。当用户提到任务相关操作时，先调用此工具获取任务列表和 ID。',
  inputSchema: ListTasksInputSchema,
  category: ToolCategory.Task,
  security: {
    isReadOnly: true,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<Task[]>> => {
    try {
      const dataService = UnifiedDataService.getInstance();
      let tasks = dataService.getTasks();

      // 按状态过滤
      if (input.status) {
        tasks = tasks.filter(task => task.status === input.status);
      }

      // 按优先级过滤
      if (input.priority) {
        tasks = tasks.filter(task => task.priority === input.priority);
      }

      // 按类别过滤
      if (input.category) {
        tasks = tasks.filter(task => task.category === input.category);
      }

      // 按标签过滤
      if (input.tag) {
        tasks = tasks.filter(task => task.tags?.includes(input.tag));
      }

      // 只查询今日任务
      if (input.todayOnly) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        tasks = tasks.filter(task => {
          if (!task.dueDate) return false;
          const dueDate = new Date(task.dueDate);
          return dueDate >= today && dueDate < tomorrow;
        });
      }

      // 不包含已完成任务
      if (!input.includeCompleted) {
        tasks = tasks.filter(task => task.status !== 'completed');
      }

      // 分页
      const paginatedTasks = tasks.slice(input.offset, input.offset + input.limit);

      return {
        success: true,
        data: paginatedTasks,
        newMessages: [`共找到 ${tasks.length} 个任务，返回 ${paginatedTasks.length} 个`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['任务查询失败，请稍后重试']
      };
    }
  }
};

/**
 * 完成任务的输入参数 Schema
 */
const CompleteTaskInputSchema = z.object({
  /** 要完成的任务 ID */
  taskId: z.string().min(1, '任务 ID 不能为空'),
  /** 完成备注（可选） */
  notes: z.string().max(500).optional()
});

/**
 * 完成任务工具
 * 将指定任务标记为已完成
 */
export const completeTaskTool: Tool<typeof CompleteTaskInputSchema, Task | null> = {
  name: 'completeTask',
  description: '将一个任务标记为已完成。需要提供任务 ID，可选提供完成备注。',
  inputSchema: CompleteTaskInputSchema,
  category: ToolCategory.Task,
  security: {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<Task | null>> => {
    try {
      const dataService = UnifiedDataService.getInstance();
      
      const task = dataService.getTaskById(input.taskId);
      if (!task) {
        return {
          success: false,
          error: `未找到 ID 为 "${input.taskId}" 的任务`,
          newMessages: [`未找到任务 "${input.taskId}"`]
        };
      }

      const updatedTask = dataService.updateTask(input.taskId, {
        status: 'completed',
        completedAt: new Date().toISOString(),
        progress: 100,
        description: input.notes
          ? `${task.description || ''}\n\n[完成备注] ${input.notes}`.trim()
          : task.description
      });

      return {
        success: true,
        data: updatedTask,
        newMessages: [`任务"${task.title}"已标记为完成`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['任务完成操作失败，请稍后重试']
      };
    }
  }
};

/**
 * 删除任务的输入参数 Schema
 */
const DeleteTaskInputSchema = z.object({
  /** 要删除的任务 ID */
  taskId: z.string().min(1, '任务 ID 不能为空'),
  /** 是否同时删除关联的日历事件 */
  deleteRelatedEvents: z.boolean().optional().default(true)
});

/**
 * 删除任务工具
 * 从系统中永久删除指定任务
 */
export const deleteTaskTool: Tool<typeof DeleteTaskInputSchema, { deleted: boolean; taskId: string }> = {
  name: 'deleteTask',
  description: '删除一个任务。先用 listTasks 获取任务 ID，再用此工具删除。需要提供任务 ID（字符串）。',
  inputSchema: DeleteTaskInputSchema,
  category: ToolCategory.Task,
  security: {
    isReadOnly: false,
    isDestructive: true,
    isConcurrencySafe: false
  },
  execute: async (input, context): Promise<ToolResult<{ deleted: boolean; taskId: string }>> => {
    try {
      const dataService = UnifiedDataService.getInstance();
      
      const task = dataService.getTaskById(input.taskId);
      if (!task) {
        return {
          success: false,
          error: `未找到 ID 为 "${input.taskId}" 的任务`,
          newMessages: [`未找到任务 "${input.taskId}"`]
        };
      }

      const deleted = dataService.deleteTask(input.taskId);

      if (deleted) {
        return {
          success: true,
          data: { deleted: true, taskId: input.taskId },
          newMessages: [`任务"${task.title}"已永久删除`]
        };
      } else {
        return {
          success: false,
          error: '任务删除失败',
          newMessages: ['任务删除失败，请稍后重试']
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['任务删除操作失败，请稍后重试']
      };
    }
  }
};

/**
 * 任务模块工具数组
 * 用于批量注册到工具注册中心
 */
export const taskTools: Tool[] = [
  createTaskTool,
  updateTaskTool,
  listTasksTool,
  completeTaskTool,
  deleteTaskTool
];
