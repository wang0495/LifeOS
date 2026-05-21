/**
 * ReminderTools.ts - 提醒模块工具
 * 
 * 定义提醒管理的 1 个核心 AI 工具：
 * - setReminder: 设置提醒
 * 
 * 工具通过调用 UnifiedDataService 的任务提醒功能来实现提醒设置。
 */

import { z } from 'zod';
import { Tool, ToolCategory, ToolContext, ToolResult } from '../Tool';
import { UnifiedDataService } from '../../unified/UnifiedDataService';
import { Task } from '../../unified/UnifiedDataModel';

/**
 * 设置提醒的输入参数 Schema
 */
const SetReminderInputSchema = z.object({
  /** 提醒标题 */
  title: z.string().min(1, '提醒标题不能为空').max(200, '提醒标题过长'),
  /** 提醒描述（可选） */
  description: z.string().max(1000).optional(),
  /** 提醒触发时间（ISO 8601 格式） */
  triggerTime: z.string().datetime('提醒时间格式无效'),
  /** 提醒类型 */
  reminderType: z.enum(['once', 'daily', 'weekly', 'monthly']).default('once'),
  /** 关联的任务 ID（可选，如果关联到现有任务） */
  taskId: z.string().nullable().optional(),
  /** 提醒类别 */
  category: z.string().default('reminder'),
  /** 标签列表 */
  tags: z.array(z.string()).optional().default([]),
  /** 提醒优先级 */
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  /** 是否启用通知 */
  notificationsEnabled: z.boolean().optional().default(true)
});

/**
 * 设置提醒工具
 * 创建一个提醒任务，可以是一次性或重复提醒
 */
export const setReminderTool: Tool<typeof SetReminderInputSchema, Task> = {
  name: 'setReminder',
  description: '设置一个提醒。需要提供提醒标题和触发时间，可选设置重复类型（一次性、每天、每周、每月）、关联任务等。',
  inputSchema: SetReminderInputSchema,
  category: ToolCategory.Reminder,
  security: {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<Task>> => {
    try {
      const dataService = UnifiedDataService.getInstance();
      
      // 构建提醒标签
      const reminderTags = [
        ...input.tags,
        'reminder',
        `reminder-type:${input.reminderType}`
      ];

      // 如果关联到任务，添加关联标签
      if (input.taskId) {
        reminderTags.push(`reminder-task:${input.taskId}`);
      }

      const newReminder = dataService.createTask({
        title: input.title,
        description: input.description || '',
        category: input.category,
        priority: input.priority,
        status: 'pending',
        dueDate: input.triggerTime,
        estimatedTime: 0,
        actualTime: 0,
        completedAt: null,
        tags: reminderTags,
        userId: context.userId,
        parentId: null,
        isExpanded: true,
        level: 0,
        progress: 0,
        subtasks: [],
        pomodoros: 0,
        reminders: input.notificationsEnabled ? [{
          id: Date.now().toString(),
          minutes: 0, // 准时提醒
          enabled: true
        }] : [],
        repeat: input.reminderType === 'once' ? null : input.reminderType,
        isCalendarEvent: true
      } as Omit<Task, 'id' | 'createdAt' | 'updatedAt'>);

      return {
        success: true,
        data: newReminder,
        newMessages: [`提醒"${input.title}"已设置，触发时间：${new Date(input.triggerTime).toLocaleString('zh-CN')}`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['提醒设置失败，请稍后重试']
      };
    }
  }
};

/**
 * 提醒模块工具数组
 * 用于批量注册到工具注册中心
 */
export const reminderTools: Tool[] = [
  setReminderTool
];
