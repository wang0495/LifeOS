/**
 * MorningBriefingWorkflow.ts - 晨间简报工作流
 *
 * 每个工作日早上 8:00 自动执行，为用户生成包含以下内容的晨间简报：
 * 1. 今日日历事件概览
 * 2. 今日待完成任务
 * 3. 习惯打卡状态
 * 4. AI 生成的个性化晨间简报
 * 5. 通知展示
 */

import {
  Workflow,
  Action,
  Condition,
  TriggerType,
  ActionType,
  WorkflowExecutionContext,
  ActionExecutionResult
} from '../WorkflowEngine';
import { eventBus } from '../../EventBus';

// ============================================================================
// 数据查询辅助函数
// ============================================================================

/**
 * 查询今日日历事件
 */
async function queryTodayCalendarEvents(): Promise<{ date: string; events: unknown[] }> {
  try {
    const { CalendarService } = await import('../../../features/calendar/CalendarService');
    const calendarService = CalendarService.getInstance();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const events = calendarService.getEventsForDateRange(today, tomorrow);

    return {
      date: today.toISOString().split('T')[0],
      events: events.map(event => ({
        id: event.id,
        title: event.title,
        startDate: event.startDate,
        endDate: event.endDate,
        description: event.description
      }))
    };
  } catch (error) {
    console.error('[MorningBriefingWorkflow] 查询日历事件失败:', error);
    return { date: new Date().toISOString().split('T')[0], events: [] };
  }
}

/**
 * 查询今日待完成任务
 */
async function queryTodayPendingTasks(): Promise<{ date: string; tasks: unknown[] }> {
  try {
    const { UnifiedDataService } = await import('../../unified/UnifiedDataService');
    const unifiedDataService = UnifiedDataService.getInstance();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const tasks = unifiedDataService.getTasks();
    const todayTasks = tasks
      .filter(task => {
        if (!task.dueDate) return false;
        const dueDate = new Date(task.dueDate);
        return dueDate >= today && dueDate < tomorrow && task.status !== 'completed';
      })
      .map(task => ({
        id: task.id,
        title: task.title,
        priority: task.priority,
        status: task.status,
        category: task.category,
        dueDate: task.dueDate
      }));

    return {
      date: today.toISOString().split('T')[0],
      tasks: todayTasks
    };
  } catch (error) {
    console.error('[MorningBriefingWorkflow] 查询任务失败:', error);
    return { date: new Date().toISOString().split('T')[0], tasks: [] };
  }
}

/**
 * 查询今日习惯打卡状态
 */
async function queryTodayHabitStatus(): Promise<{ date: string; completions: unknown[] }> {
  try {
    const { habitService } = await import('../../../services/habitService');
    const todayStr = new Date().toISOString().split('T')[0];
    const dailyHabit = await habitService.getDailyHabitByDate(todayStr);

    return {
      date: todayStr,
      completions: dailyHabit?.habits || []
    };
  } catch (error) {
    console.error('[MorningBriefingWorkflow] 查询习惯打卡失败:', error);
    return { date: new Date().toISOString().split('T')[0], completions: [] };
  }
}

// ============================================================================
// 晨间简报工作流定义
// ============================================================================

/**
 * 条件：今天有日历事件或任务
 */
function createTodayHasEventsOrTasksCondition(): Condition {
  return {
    name: '今天有日历事件或任务',
    type: 'calendar_has_events',
    check: async () => {
      try {
        const calendarResult = await queryTodayCalendarEvents();
        const tasksResult = await queryTodayPendingTasks();

        const hasEvents = calendarResult.events.length > 0;
        const hasTasks = tasksResult.tasks.length > 0;

        console.log(
          `[MorningBriefingWorkflow] 条件检查: 日历事件=${calendarResult.events.length}个, ` +
            `待完成任务=${tasksResult.tasks.length}个`
        );

        return hasEvents || hasTasks;
      } catch (error) {
        console.error('[MorningBriefingWorkflow] 条件检查失败:', error);
        // 出错时默认满足条件，确保简报正常生成
        return true;
      }
    }
  };
}

/**
 * 动作 1：查询今日日历
 */
function createQueryCalendarAction(): Action {
  return {
    id: 'query_calendar',
    type: ActionType.ToolCall,
    description: '查询今日日历事件',
    execute: async (): Promise<ActionExecutionResult> => {
      try {
        const result = await queryTodayCalendarEvents();
        return {
          success: true,
          data: { type: 'calendar', ...result }
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error)
        };
      }
    }
  };
}

/**
 * 动作 2：查询今日任务
 */
function createQueryTasksAction(): Action {
  return {
    id: 'query_tasks',
    type: ActionType.ToolCall,
    description: '查询今日待完成任务',
    dependsOn: ['query_calendar'],
    execute: async (): Promise<ActionExecutionResult> => {
      try {
        const result = await queryTodayPendingTasks();
        return {
          success: true,
          data: { type: 'tasks', ...result }
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error)
        };
      }
    }
  };
}

/**
 * 动作 3：查询习惯打卡状态
 */
function createQueryHabitAction(): Action {
  return {
    id: 'query_habits',
    type: ActionType.ToolCall,
    description: '查询今日习惯打卡状态',
    dependsOn: ['query_tasks'],
    execute: async (): Promise<ActionExecutionResult> => {
      try {
        const result = await queryTodayHabitStatus();
        return {
          success: true,
          data: { type: 'habits', ...result }
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error)
        };
      }
    }
  };
}

/**
 * 动作 4：调用 AI 生成晨间简报
 */
function createGenerateBriefingAction(): Action {
  return {
    id: 'generate_briefing',
    type: ActionType.AICall,
    description: '调用 AI 生成晨间简报',
    dependsOn: ['query_calendar', 'query_tasks', 'query_habits'],
    execute: async (context: WorkflowExecutionContext): Promise<ActionExecutionResult> => {
      try {
        // 从上下文中收集前面动作的结果
        const calendarResult = context.previousResults.get('query_calendar');
        const tasksResult = context.previousResults.get('query_tasks');
        const habitsResult = context.previousResults.get('query_habits');

        // 构建 AI prompt
        const calendarData = calendarResult?.success ? calendarResult.data : null;
        const tasksData = tasksResult?.success ? tasksResult.data : null;
        const habitsData = habitsResult?.success ? habitsResult.data : null;

        const prompt = `
你是一个智能个人助理，请根据以下用户数据生成一份简洁、有条理的晨间简报。

## 日期
${new Date().toLocaleDateString('zh-CN', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          weekday: 'long'
        })}

## 今日日历事件
${calendarData ? JSON.stringify(calendarData, null, 2) : '无日历事件'}

## 今日待完成任务
${tasksData ? JSON.stringify(tasksData, null, 2) : '无待完成任务'}

## 今日习惯打卡状态
${habitsData ? JSON.stringify(habitsData, null, 2) : '无习惯打卡记录'}

## 要求
请用简洁的中文生成晨间简报，包含以下部分：
1. 🌅 今日概览（一句话总结）
2. 📅 今日日程（列出重要事件）
3. ✅ 待办提醒（列出需要完成的任务）
4. 💪 习惯打卡（提醒打卡状态）
5. 💡 AI 建议（基于数据的个性化建议）

请直接返回简报内容，不要包含多余的说明。
`;

        // 动态导入 AI 服务
        const { callQwenModel } = await import('../../../services/AIService');
        const response = await callQwenModel(prompt, 'personal-assistant');

        return {
          success: true,
          data: { type: 'briefing', content: response }
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error)
        };
      }
    }
  };
}

/**
 * 动作 5：展示通知给用户
 */
function createShowNotificationAction(): Action {
  return {
    id: 'show_notification',
    type: ActionType.Notification,
    description: '向用户展示晨间简报通知',
    dependsOn: ['generate_briefing'],
    execute: async (context: WorkflowExecutionContext): Promise<ActionExecutionResult> => {
      try {
        const briefingResult = context.previousResults.get('generate_briefing');
        const calendarResult = context.previousResults.get('query_calendar');
        const tasksResult = context.previousResults.get('query_tasks');

        // 解析 AI 简报内容
        let briefingContent = '暂无简报内容';
        if (briefingResult?.success && briefingResult.data) {
          const data = briefingResult.data as { content?: string };
          briefingContent = data.content || briefingContent;

          // 尝试从 JSON 响应中提取内容
          try {
            const parsed = JSON.parse(briefingContent);
            briefingContent = parsed.content || parsed.briefing || briefingContent;
          } catch {
            // 如果不是 JSON 格式，直接使用原文
          }
        }

        // 构建通知标题
        const calendarCount = (calendarResult?.data as { events?: unknown[] })?.events?.length || 0;
        const taskCount = (tasksResult?.data as { tasks?: unknown[] })?.tasks?.length || 0;
        const title = `🌅 晨间简报 - ${new Date().toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}`;

        // 发布通知事件
        eventBus.emit('workflow:notification', {
          workflowId: context.workflowId,
          type: 'morning_briefing',
          title,
          content: briefingContent,
          summary: {
            calendarEvents: calendarCount,
            pendingTasks: taskCount,
            date: new Date().toISOString()
          },
          timestamp: new Date().toISOString()
        });

        return {
          success: true,
          data: {
            type: 'notification',
            title,
            content: briefingContent,
            summary: { calendarEvents: calendarCount, pendingTasks: taskCount }
          }
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error)
        };
      }
    }
  };
}

// ============================================================================
// 工作流工厂函数
// ============================================================================

/**
 * 创建晨间简报工作流实例
 *
 * @returns 晨间简报工作流定义
 */
export function createMorningBriefingWorkflow(): Workflow {
  return {
    id: 'morning-briefing',
    name: '晨间简报',
    description:
      '每个工作日早上 8:00 自动生成晨间简报，包含日历事件、待完成任务、习惯打卡状态和 AI 个性化建议',
    trigger: {
      type: TriggerType.Schedule,
      cronExpression: '0 8 * * 1-5' // 工作日（周一到周五）早上 8:00
    },
    conditions: [createTodayHasEventsOrTasksCondition()],
    actions: [
      createQueryCalendarAction(),
      createQueryTasksAction(),
      createQueryHabitAction(),
      createGenerateBriefingAction(),
      createShowNotificationAction()
    ],
    enabled: true,
    createdAt: new Date(),
    executionCount: 0,
    failureCount: 0
  };
}
