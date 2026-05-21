/**
 * HealthTools.ts - 健康模块工具
 * 
 * 定义健康管理的 4 个核心 AI 工具：
 * - logWorkout: 记录运动（类型、时长、消耗卡路里）
 * - getHealthStats: 获取健康统计（运动频率、体重趋势）
 * - logWeight: 记录体重
 * - getWorkoutPlan: 获取健身计划
 * 
 * 所有工具通过调用 HealthDataService 和 storageService 来实现功能。
 */

import { z } from 'zod';
import { Tool, ToolCategory, ToolContext, ToolResult } from '../Tool';
import { getData, saveData } from '../../../services/storageService';
import { HealthDataService } from '../../../services/healthDataService';
import { WorkoutLog, WeightRecord, WorkoutPlan, MealLog } from '../../../types';

/**
 * 记录运动的输入参数 Schema
 */
const LogWorkoutInputSchema = z.object({
  /** 运动类型（如：跑步、游泳、力量训练等） */
  workoutType: z.string().min(1, '运动类型不能为空'),
  /** 运动时长（分钟） */
  duration: z.number().positive('运动时长必须大于 0'),
  /** 消耗卡路里（可选） */
  caloriesBurned: z.number().min(0).optional().default(0),
  /** 运动日期（时间戳，默认为当前时间） */
  date: z.number().optional(),
  /** 运动感受 */
  feeling: z.enum(['great', 'good', 'average', 'tired']).optional().default('good'),
  /** 运动备注（可选） */
  notes: z.string().max(1000).optional().default(''),
  /** 关联的健身计划 ID（可选） */
  planId: z.string().optional()
});

/**
 * 记录运动工具
 * 在系统中添加一条新的运动记录
 */
export const logWorkoutTool: Tool<typeof LogWorkoutInputSchema, WorkoutLog> = {
  name: 'logWorkout',
  description: '记录一次运动。需要提供运动类型和时长，可选提供消耗卡路里、运动感受、备注和关联的健身计划。',
  inputSchema: LogWorkoutInputSchema,
  category: ToolCategory.Health,
  security: {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<WorkoutLog>> => {
    try {
      const workoutLogs = await getData<WorkoutLog[]>('workoutLogs', []);
      
      const newWorkoutLog: WorkoutLog = {
        id: generateId(),
        date: input.date || Date.now(),
        planId: input.planId || '',
        exercises: [],
        duration: input.duration,
        notes: input.notes,
        feeling: input.feeling
      };

      workoutLogs.push(newWorkoutLog);
      await saveData('workoutLogs', workoutLogs);

      return {
        success: true,
        data: newWorkoutLog,
        newMessages: [`运动记录已添加：${input.workoutType}，时长 ${input.duration} 分钟${input.caloriesBurned! > 0 ? `，消耗 ${input.caloriesBurned} 卡路里` : ''}`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['运动记录添加失败，请稍后重试']
      };
    }
  }
};

/**
 * 获取健康统计的输入参数 Schema
 */
const GetHealthStatsInputSchema = z.object({
  /** 统计时间范围（天数） */
  days: z.number().min(1).max(365).optional().default(30),
  /** 是否包含体重趋势 */
  includeWeightTrend: z.boolean().optional().default(true),
  /** 是否包含运动统计 */
  includeWorkoutStats: z.boolean().optional().default(true),
  /** 是否包含饮食统计 */
  includeNutritionStats: z.boolean().optional().default(false)
});

/**
 * 获取健康统计工具
 * 返回运动频率、体重趋势等健康数据分析
 */
export const getHealthStatsTool: Tool<typeof GetHealthStatsInputSchema, any> = {
  name: 'getHealthStats',
  description: '获取健康统计数据。包括运动频率、体重趋势、饮食营养等信息。可自定义统计时间范围和包含的数据类型。',
  inputSchema: GetHealthStatsInputSchema,
  category: ToolCategory.Health,
  security: {
    isReadOnly: true,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<any>> => {
    try {
      const healthService = HealthDataService.getInstance();
      const result: any = {
        days: input.days,
        generatedAt: new Date().toISOString()
      };

      // 体重趋势
      if (input.includeWeightTrend) {
        const weightTrend = await healthService.calculateWeightTrend(input.days);
        const weightRecords = await healthService.loadWeightRecords();
        
        result.weightTrend = weightTrend;
        result.currentWeight = weightRecords.length > 0 
          ? weightRecords[weightRecords.length - 1].weight 
          : null;
        result.weightChange = weightRecords.length >= 2
          ? weightRecords[weightRecords.length - 1].weight - weightRecords[0].weight
          : null;
      }

      // 运动统计
      if (input.includeWorkoutStats) {
        const workoutLogs = await healthService.loadWorkoutLogs();
        const now = Date.now();
        const startDate = now - input.days * 24 * 60 * 60 * 1000;
        
        const recentWorkouts = workoutLogs.filter(log => log.date >= startDate);
        const totalDuration = recentWorkouts.reduce((sum, log) => sum + log.duration, 0);
        const workoutCount = recentWorkouts.length;
        const avgDuration = workoutCount > 0 ? totalDuration / workoutCount : 0;

        // 按运动类型统计
        const workoutTypeMap = new Map<string, number>();
        recentWorkouts.forEach(log => {
          // 这里使用 planId 或 notes 来区分运动类型
          const type = log.planId || 'unknown';
          workoutTypeMap.set(type, (workoutTypeMap.get(type) || 0) + 1);
        });

        result.workoutStats = {
          totalWorkouts: workoutCount,
          totalDuration,
          averageDuration: Math.round(avgDuration),
          frequencyPerWeek: Math.round((workoutCount / (input.days / 7)) * 100) / 100,
          byType: Object.fromEntries(workoutTypeMap)
        };
      }

      // 饮食营养统计
      if (input.includeNutritionStats) {
        const nutritionBalance = await healthService.calculateNutritionBalance();
        const caloriesTrend = await healthService.calculateDailyCaloriesTrend(Math.min(input.days, 30));
        
        result.nutritionStats = {
          ...nutritionBalance,
          caloriesTrend
        };
      }

      return {
        success: true,
        data: result,
        newMessages: [`健康统计数据已生成（过去 ${input.days} 天）`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['健康统计查询失败，请稍后重试']
      };
    }
  }
};

/**
 * 记录体重的输入参数 Schema
 */
const LogWeightInputSchema = z.object({
  /** 体重值（公斤） */
  weight: z.number().positive('体重必须大于 0').min(20).max(300),
  /** 记录日期（时间戳，默认为当前时间） */
  date: z.number().optional(),
  /** 备注（可选） */
  notes: z.string().max(500).optional().default('')
});

/**
 * 记录体重工具
 * 在系统中添加一条新的体重记录
 */
export const logWeightTool: Tool<typeof LogWeightInputSchema, WeightRecord> = {
  name: 'logWeight',
  description: '记录体重。需要提供体重值（公斤），可选指定日期和备注。',
  inputSchema: LogWeightInputSchema,
  category: ToolCategory.Health,
  security: {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<WeightRecord>> => {
    try {
      const weightRecords = await getData<WeightRecord[]>('weightRecords', []);
      
      const newWeightRecord: WeightRecord = {
        id: generateId(),
        date: input.date || Date.now(),
        weight: input.weight,
        notes: input.notes
      };

      weightRecords.push(newWeightRecord);
      await saveData('weightRecords', weightRecords);

      return {
        success: true,
        data: newWeightRecord,
        newMessages: [`体重记录已添加：${input.weight} 公斤`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['体重记录添加失败，请稍后重试']
      };
    }
  }
};

/**
 * 获取健身计划的输入参数 Schema
 */
const GetWorkoutPlanInputSchema = z.object({
  /** 计划 ID（可选，不指定则返回所有计划） */
  planId: z.string().optional(),
  /** 按运动类型过滤 */
  type: z.enum(['chest', 'back', 'shoulders', 'legs', 'arms', 'abs']).optional()
});

/**
 * 获取健身计划工具
 * 返回用户的健身计划列表或指定计划详情
 */
export const getWorkoutPlanTool: Tool<typeof GetWorkoutPlanInputSchema, WorkoutPlan | WorkoutPlan[]> = {
  name: 'getWorkoutPlan',
  description: '获取健身计划。可以查询所有健身计划或按 ID 查询单个计划，也可以按运动类型过滤。',
  inputSchema: GetWorkoutPlanInputSchema,
  category: ToolCategory.Health,
  security: {
    isReadOnly: true,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<WorkoutPlan | WorkoutPlan[]>> => {
    try {
      let workoutPlans = await getData<WorkoutPlan[]>('workoutPlans', []);

      // 按 ID 查询单个计划
      if (input.planId) {
        const plan = workoutPlans.find(p => p.id === input.planId);
        if (!plan) {
          return {
            success: false,
            error: `未找到 ID 为 "${input.planId}" 的健身计划`,
            newMessages: [`未找到指定的健身计划 "${input.planId}"`]
          };
        }
        return {
          success: true,
          data: plan,
          newMessages: [`已获取健身计划：${plan.name}`]
        };
      }

      // 按运动类型过滤
      if (input.type) {
        workoutPlans = workoutPlans.filter(p => p.type === input.type);
      }

      return {
        success: true,
        data: workoutPlans,
        newMessages: [`共找到 ${workoutPlans.length} 个健身计划`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['健身计划查询失败，请稍后重试']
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
 * 健康模块工具数组
 * 用于批量注册到工具注册中心
 */
export const healthTools: Tool[] = [
  logWorkoutTool,
  getHealthStatsTool,
  logWeightTool,
  getWorkoutPlanTool
];
