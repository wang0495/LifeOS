/**
 * CalendarTools.ts - 日历模块工具
 * 
 * 定义日历管理的 2 个核心 AI 工具：
 * - createEvent: 创建日历事件
 * - getDaySchedule: 获取某日日程
 * 
 * 所有工具通过调用 UnifiedDataService 来实现实际功能。
 */

import { z } from 'zod';
import { Tool, ToolCategory, ToolContext, ToolResult } from '../Tool';
import { UnifiedDataService } from '../../unified/UnifiedDataService';
import { CalendarEvent } from '../../unified/UnifiedDataModel';

/**
 * 创建日历事件的输入参数 Schema
 */
const CreateEventInputSchema = z.object({
  /** 事件标题 */
  title: z.string().min(1, '事件标题不能为空').max(200, '事件标题过长'),
  /** 事件描述（可选） */
  description: z.string().max(2000).optional(),
  /** 事件类别 */
  category: z.string().default('general'),
  /** 开始时间（ISO 8601 格式） */
  startDate: z.string().datetime('开始时间格式无效'),
  /** 结束时间（ISO 8601 格式） */
  endDate: z.string().datetime('结束时间格式无效'),
  /** 是否全天事件 */
  allDay: z.boolean().optional().default(false),
  /** 事件颜色 */
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().default('#3b82f6'),
  /** 事件地点（可选） */
  location: z.string().max(200).optional(),
  /** 参与者列表（可选） */
  attendees: z.array(z.string()).optional().default([]),
  /** 提前提醒时间（分钟） */
  reminderMinutes: z.number().min(0).optional(),
  /** 关联的任务 ID（可选） */
  relatedTaskId: z.string().nullable().optional(),
  /** 标签列表 */
  tags: z.array(z.string()).optional().default([])
});

/**
 * 创建日历事件工具
 * 在日历系统中创建一个新的日程事件
 */
export const createEventTool: Tool<typeof CreateEventInputSchema, CalendarEvent> = {
  name: 'createEvent',
  description: '创建一个新的日历事件。需要提供事件标题、开始时间和结束时间，可选提供描述、地点、提醒时间等。',
  inputSchema: CreateEventInputSchema,
  category: ToolCategory.Calendar,
  security: {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<CalendarEvent>> => {
    try {
      const dataService = UnifiedDataService.getInstance();

      const newEvent = dataService.createEvent({
        title: input.title,
        description: input.description || '',
        category: input.category,
        startDate: input.startDate,
        endDate: input.endDate,
        allDay: input.allDay,
        color: input.color,
        location: input.location,
        attendees: input.attendees,
        reminderMinutes: input.reminderMinutes,
        relatedTaskId: input.relatedTaskId || undefined,
        tags: input.tags,
        userId: context.userId
      });

      return {
        success: true,
        data: newEvent,
        newMessages: [`日历事件"${input.title}"已成功创建`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['日历事件创建失败，请稍后重试']
      };
    }
  }
};

/**
 * 获取某日日程的输入参数 Schema
 */
const GetDayScheduleInputSchema = z.object({
  /** 目标日期（ISO 8601 格式，如 2024-01-15） */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式无效，应为 YYYY-MM-DD'),
  /** 是否包含关联的任务信息 */
  includeRelatedTasks: z.boolean().optional().default(false)
});

/**
 * 获取某日日程工具
 * 返回指定日期的所有日历事件和任务
 */
export const getDayScheduleTool: Tool<typeof GetDayScheduleInputSchema, { events: CalendarEvent[]; date: string }> = {
  name: 'getDaySchedule',
  description: '获取指定日期的日程安排。返回该日期所有的日历事件。需要提供日期（格式：YYYY-MM-DD）。',
  inputSchema: GetDayScheduleInputSchema,
  category: ToolCategory.Calendar,
  security: {
    isReadOnly: true,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<{ events: CalendarEvent[]; date: string }>> => {
    try {
      const dataService = UnifiedDataService.getInstance();
      const events = dataService.getCalendarEvents();

      // 解析目标日期
      const targetDate = new Date(input.date);
      targetDate.setHours(0, 0, 0, 0);
      const nextDay = new Date(targetDate);
      nextDay.setDate(nextDay.getDate() + 1);

      // 过滤出该日期的事件
      const dayEvents = events.filter(event => {
        const eventStart = new Date(event.startDate);
        const eventEnd = new Date(event.endDate);
        
        // 事件在该日期范围内（包括跨天事件）
        return eventStart < nextDay && eventEnd >= targetDate;
      });

      // 按开始时间排序
      dayEvents.sort((a, b) => 
        new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
      );

      return {
        success: true,
        data: {
          events: dayEvents,
          date: input.date
        },
        newMessages: [`${input.date} 共有 ${dayEvents.length} 个日程安排`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['日程查询失败，请稍后重试']
      };
    }
  }
};

/**
 * 日历模块工具数组
 * 用于批量注册到工具注册中心
 */
export const calendarTools: Tool[] = [
  createEventTool,
  getDayScheduleTool
];
