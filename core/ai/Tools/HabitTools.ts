/**
 * HabitTools.ts - 习惯模块工具
 * 
 * 定义习惯管理的 4 个核心 AI 工具：
 * - trackHabit: 打卡习惯
 * - getHabitStats: 获取习惯统计（连续天数、完成率）
 * - createHabit: 创建新习惯
 * - getHabits: 获取习惯列表
 * 
 * 所有工具通过调用 habitService 和 storageService 来实现功能。
 */

import { z } from 'zod';
import { Tool, ToolCategory, ToolContext, ToolResult } from '../Tool';
import { getData, saveData } from '../../../services/storageService';
import { habitService } from '../../../services/habitService';
import { Habit, DailyHabit, HabitCompletion, HabitDefinition } from '../../../types';

/**
 * 打卡习惯的输入参数 Schema
 */
const TrackHabitInputSchema = z.object({
  /** 习惯 ID */
  habitId: z.string().min(1, '习惯 ID 不能为空'),
  /** 是否完成 */
  completed: z.boolean().default(true),
  /** 打卡日期（格式：YYYY-MM-DD，默认为今天） */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式无效，应为 YYYY-MM-DD').optional(),
  /** 备注（可选） */
  notes: z.string().max(500).optional().default('')
});

/**
 * 打卡习惯工具
 * 记录指定习惯在某一天的完成情况
 */
export const trackHabitTool: Tool<typeof TrackHabitInputSchema, DailyHabit> = {
  name: 'trackHabit',
  description: '为习惯打卡。需要提供习惯 ID，默认标记为完成。可选指定日期和备注。如果该日期已有打卡记录，则更新状态。',
  inputSchema: TrackHabitInputSchema,
  category: ToolCategory.Habit,
  security: {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<DailyHabit>> => {
    try {
      // 确定日期
      const targetDate = input.date || new Date().toISOString().split('T')[0];
      const dayOfWeek = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][new Date(targetDate).getDay()];
      
      // 获取每日习惯记录
      const dailyHabits = await habitService.getDailyHabits();
      
      // 查找或创建当天的记录
      let dailyHabit = dailyHabits.find(dh => dh.date === targetDate);
      
      if (!dailyHabit) {
        // 创建新的每日记录
        dailyHabit = {
          id: generateId(),
          date: targetDate,
          habits: [],
          percentage: 0,
          dayOfWeek,
          weeklyOverviewId: '',
          monthlyOverviewId: ''
        };
        dailyHabits.push(dailyHabit);
      }
      
      // 更新习惯完成状态
      const completionIndex = dailyHabit.habits.findIndex(hc => hc.habitId === input.habitId);
      const completionData: HabitCompletion = {
        habitId: input.habitId,
        completed: input.completed,
        notes: input.notes || undefined
      };
      
      if (completionIndex >= 0) {
        dailyHabit.habits[completionIndex] = completionData;
      } else {
        dailyHabit.habits.push(completionData);
      }
      
      // 重新计算完成百分比
      dailyHabit.percentage = habitService.calculateCompletionPercentage(dailyHabit.habits);
      
      // 保存更新后的每日习惯记录
      await saveData('dailyHabits', dailyHabits);
      
      const habits = await habitService.getHabits();
      const habit = habits.find(h => h.id === input.habitId);
      const habitName = habit?.name || '未知习惯';
      
      return {
        success: true,
        data: dailyHabit,
        newMessages: [`"${habitName}" ${targetDate} ${input.completed ? '已打卡' : '已取消打卡'}`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['习惯打卡失败，请稍后重试']
      };
    }
  }
};

/**
 * 获取习惯统计的输入参数 Schema
 */
const GetHabitStatsInputSchema = z.object({
  /** 习惯 ID（可选，不指定则返回所有习惯的统计） */
  habitId: z.string().optional(),
  /** 统计时间范围（天数） */
  days: z.number().min(1).max(365).optional().default(30)
});

/**
 * 获取习惯统计工具
 * 返回习惯的连续天数、完成率等统计信息
 */
export const getHabitStatsTool: Tool<typeof GetHabitStatsInputSchema, any> = {
  name: 'getHabitStats',
  description: '获取习惯统计数据。包括连续打卡天数、完成率等信息。可以查询单个习惯或所有习惯的统计。',
  inputSchema: GetHabitStatsInputSchema,
  category: ToolCategory.Habit,
  security: {
    isReadOnly: true,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<any>> => {
    try {
      const habits = await habitService.getHabits();
      const result: any[] = [];
      
      // 确定要统计的习惯列表
      const targetHabits = input.habitId
        ? habits.filter(h => h.id === input.habitId)
        : habits;
      
      if (input.habitId && targetHabits.length === 0) {
        return {
          success: false,
          error: `未找到 ID 为 "${input.habitId}" 的习惯`,
          newMessages: [`未找到指定的习惯 "${input.habitId}"`]
        };
      }
      
      for (const habit of targetHabits) {
        const completionRate = await habitService.calculateHabitCompletionRate(habit.id, input.days);
        const streak = await habitService.calculateHabitStreak(habit.id);
        
        result.push({
          habitId: habit.id,
          habitName: habit.name,
          category: habit.category,
          streak,
          completionRate,
          period: `过去 ${input.days} 天`
        });
      }
      
      return {
        success: true,
        data: input.habitId ? result[0] : result,
        newMessages: input.habitId
          ? `已获取习惯统计（连续 ${result[0]?.streak || 0} 天，完成率 ${result[0]?.completionRate || 0}%）`
          : `已获取 ${result.length} 个习惯的统计数据`
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['习惯统计查询失败，请稍后重试']
      };
    }
  }
};

/**
 * 创建习惯的输入参数 Schema
 */
const CreateHabitInputSchema = z.object({
  /** 习惯名称 */
  name: z.string().min(1, '习惯名称不能为空').max(100, '习惯名称过长'),
  /** 习惯类别（如：健康、学习、工作等） */
  category: z.string().min(1, '类别不能为空'),
  /** 习惯描述（可选） */
  description: z.string().max(500).optional().default('')
});

/**
 * 创建新习惯工具
 * 在系统中创建一个新的习惯
 */
export const createHabitTool: Tool<typeof CreateHabitInputSchema, Habit> = {
  name: 'createHabit',
  description: '创建一个新的习惯。需要提供习惯名称和类别，可选提供描述。',
  inputSchema: CreateHabitInputSchema,
  category: ToolCategory.Habit,
  security: {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<Habit>> => {
    try {
      const newHabit: Habit = {
        id: generateId(),
        name: input.name,
        category: input.category,
        createdAt: Date.now()
      };

      await habitService.saveHabit(newHabit);

      return {
        success: true,
        data: newHabit,
        newMessages: [`习惯 "${input.name}" 已成功创建`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['习惯创建失败，请稍后重试']
      };
    }
  }
};

/**
 * 获取习惯列表的输入参数 Schema
 */
const GetHabitsInputSchema = z.object({
  /** 按类别过滤 */
  category: z.string().optional(),
  /** 是否包含统计信息 */
  includeStats: z.boolean().optional().default(false),
  /** 统计时间范围（天数），仅在 includeStats 为 true 时生效 */
  statsDays: z.number().min(1).max(365).optional().default(30)
});

/**
 * 获取习惯列表工具
 * 返回用户的习惯列表，可选包含统计信息
 */
export const getHabitsTool: Tool<typeof GetHabitsInputSchema, any[]> = {
  name: 'getHabits',
  description: '获取习惯列表。可以按类别过滤，可选包含每个习惯的统计信息（连续天数、完成率）。',
  inputSchema: GetHabitsInputSchema,
  category: ToolCategory.Habit,
  security: {
    isReadOnly: true,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<any[]>> => {
    try {
      let habits = await habitService.getHabits();
      
      // 按类别过滤
      if (input.category) {
        habits = habits.filter(h => h.category === input.category);
      }
      
      // 可选：包含统计信息
      let result: any[] = habits;
      if (input.includeStats) {
        result = await Promise.all(
          habits.map(async (habit) => {
            const completionRate = await habitService.calculateHabitCompletionRate(habit.id, input.statsDays);
            const streak = await habitService.calculateHabitStreak(habit.id);
            return {
              ...habit,
              stats: {
                streak,
                completionRate,
                period: `过去 ${input.statsDays} 天`
              }
            };
          })
        );
      }
      
      return {
        success: true,
        data: result,
        newMessages: [`共找到 ${result.length} 个习惯`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['习惯列表查询失败，请稍后重试']
      };
    }
  }
};

/**
 * 生成唯一 ID 的辅助函数
 */
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

/**
 * 习惯模块工具数组
 * 用于批量注册到工具注册中心
 */
export const habitTools: Tool[] = [
  trackHabitTool,
  getHabitStatsTool,
  createHabitTool,
  getHabitsTool
];
