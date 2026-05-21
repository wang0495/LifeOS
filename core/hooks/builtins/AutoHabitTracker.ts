/**
 * AutoHabitTracker.ts - 任务完成自动更新习惯打卡
 *
 * 功能说明：
 * - 监听 TaskCompleted 事件
 * - 当任务完成时，检查任务是否关联了习惯
 * - 如果有关联，自动调用习惯打卡接口完成打卡
 *
 * 使用场景：
 * - 用户完成了一个与习惯相关的任务（如"晨跑30分钟"）
 * - 系统自动为对应习惯打卡，无需用户手动操作
 *
 * @module core/hooks/builtins
 */

import { HookEngine } from '../HookEngine';
import { HookInput, HookContext, HookResult } from '../types';
import { habitService } from '../../../services/habitService';

/**
 * 任务完成事件的数据结构
 * 当 TaskCompleted 事件触发时，toolResult 包含此结构
 */
interface TaskCompletedData {
  /** 任务 ID */
  taskId: string;
  /** 任务标题 */
  taskTitle?: string;
  /** 关联的习惯 ID（可选） */
  habitId?: string;
  /** 习惯名称（可选，用于日志） */
  habitName?: string;
  /** 完成时间戳 */
  completedAt?: number;
}

/**
 * 用户习惯关联配置
 * 定义任务类别与习惯之间的映射关系
 */
interface HabitMapping {
  /** 任务类别标签 */
  taskCategory: string;
  /** 对应的习惯 ID */
  habitId: string;
  /** 打卡备注模板 */
  notesTemplate?: (taskTitle: string) => string;
}

/**
 * 从用户配置中获取习惯映射列表
 * 用户可以在设置中配置哪些任务类别自动关联哪些习惯
 *
 * @returns 习惯映射配置数组
 */
async function getHabitMappings(): Promise<HabitMapping[]> {
  try {
    // 从用户配置中读取习惯映射关系
    // 配置格式示例：
    // {
    //   "habitMappings": [
    //     { "taskCategory": "健康", "habitId": "habit-001" },
    //     { "taskCategory": "运动", "habitId": "habit-002" }
    //   ]
    // }
    const userConfig = await import('../../../services/storageService').then(m => m.getData('userHookConfig', null));
    return userConfig?.habitMappings || [];
  } catch (error) {
    console.error('[AutoHabitTracker] 获取习惯映射配置失败:', error);
    return [];
  }
}

/**
 * 根据任务信息获取关联的习惯 ID
 *
 * @param taskData - 任务完成数据
 * @returns 关联的习惯 ID，如果无关联则返回 null
 */
async function findAssociatedHabitId(taskData: TaskCompletedData): Promise<string | null> {
  // 1. 优先使用任务数据中直接关联的习惯 ID
  if (taskData.habitId) {
    return taskData.habitId;
  }

  // 2. 如果没有直接关联，尝试通过任务类别查找映射
  if (taskData.taskTitle) {
    const mappings = await getHabitMappings();

    // 根据任务标题/类别匹配习惯映射
    for (const mapping of mappings) {
      if (taskData.taskTitle.includes(mapping.taskCategory)) {
        return mapping.habitId;
      }
    }
  }

  return null;
}

/**
 * 自动打卡处理函数
 * 检查任务是否关联习惯，如果关联则自动完成打卡
 *
 * @param input - Hook 输入数据
 * @param context - Hook 执行上下文
 * @returns Hook 执行结果
 */
async function handleAutoHabitTrack(
  input: HookInput,
  context: HookContext
): Promise<HookResult> {
  const startTime = Date.now();

  try {
    // 1. 从 toolResult 中提取任务完成数据
    const taskData = input.toolResult as TaskCompletedData | undefined;

    // 如果没有任务数据，直接返回成功（不阻塞流程）
    if (!taskData) {
      return {
        id: 'auto-habit-tracker',
        success: true,
        output: null,
        executionTime: Date.now() - startTime
      };
    }

    // 2. 查找关联的习惯 ID
    const habitId = await findAssociatedHabitId(taskData);

    if (!habitId) {
      // 没有关联习惯，正常返回
      return {
        id: 'auto-habit-tracker',
        success: true,
        output: { tracked: false, reason: 'no_associated_habit' },
        executionTime: Date.now() - startTime
      };
    }

    // 3. 获取习惯信息用于日志
    const habits = await habitService.getHabits();
    const habit = habits.find(h => h.id === habitId);
    const habitName = habit?.name || taskData.habitName || '未知习惯';

    // 4. 生成打卡备注
    const notes = `[自动打卡] 任务"${taskData.taskTitle || taskData.taskId}"已完成`;

    // 5. 执行自动打卡
    // 获取今天的日期
    const today = new Date().toISOString().split('T')[0];

    // 调用 habitService 的打卡方法
    await habitService.updateHabitCompletion(today, habitId, true);

    console.log(`[AutoHabitTracker] 已为习惯"${habitName}"自动打卡，关联任务：${taskData.taskTitle}`);

    return {
      id: 'auto-habit-tracker',
      success: true,
      output: {
        tracked: true,
        habitId,
        habitName,
        taskId: taskData.taskId,
        date: today,
        notes
      },
      executionTime: Date.now() - startTime
    };
  } catch (error) {
    console.error('[AutoHabitTracker] 自动打卡失败:', error);

    return {
      id: 'auto-habit-tracker',
      success: false,
      error: error instanceof Error ? error.message : String(error),
      executionTime: Date.now() - startTime
    };
  }
}

/**
 * 注册任务完成自动更新习惯打卡的 Hook
 *
 * 调用此函数将注册一个监听 TaskCompleted 事件的回调 Hook。
 * 当任何任务完成时，该 Hook 会自动检查并更新关联的习惯打卡状态。
 *
 * @example
 * // 在应用初始化时调用
 * import { registerAutoHabitTrackerHook } from './builtins/AutoHabitTracker';
 * registerAutoHabitTrackerHook();
 */
export function registerAutoHabitTrackerHook(): void {
  const engine = HookEngine.getInstance();

  // 注册回调 Hook，监听 TaskCompleted 事件
  // 使用 'taskId' 作为 matcher，即匹配所有任务完成事件
  engine.registerCallbackHook(
    'TaskCompleted',  // 事件类型：任务完成
    'taskId',         // 匹配器：匹配包含 taskId 的事件（实际为匹配所有）
    handleAutoHabitTrack
  );

  console.log('[AutoHabitTracker] 任务完成自动打卡 Hook 已注册');
}

// 默认导出注册函数
export default registerAutoHabitTrackerHook;
