/**
 * TaskCalendarLinkWorkflow.ts - 任务日历联动工作流
 *
 * 当用户创建带截止时间的任务时，自动在日历中创建对应的日历事件，
 * 并设置智能提醒。确保任务和日历之间的数据一致性。
 *
 * 触发时机：任务创建事件（taskCreated）
 * 条件：任务有截止时间（dueDate）
 * 动作：
 *   1. 在截止时间前创建日历事件
 *   2. 设置智能提醒（根据任务优先级调整提醒时间）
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
// 类型定义
// ============================================================================

/**
 * 任务创建事件的数据结构
 */
interface TaskCreatedEventData {
  id: string;
  title: string;
  description?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: string;
  category: string;
  dueDate: string | null;
  estimatedTime: number | null;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

// ============================================================================
// 智能提醒计算
// ============================================================================

/**
 * 根据任务优先级计算智能提醒时间
 *
 * @param priority - 任务优先级
 * @param estimatedTime - 预估时间（分钟）
 * @returns 提醒时间（截止时间前的分钟数）
 */
function calculateSmartReminderTime(
  priority: string,
  estimatedTime: number | null
): number {
  // 基础提醒时间（分钟）
  const baseReminders: Record<string, number> = {
    urgent: 30,   // 紧急任务：截止前 30 分钟提醒
    high: 60,     // 高优先级：截止前 1 小时提醒
    medium: 120,  // 中优先级：截止前 2 小时提醒
    low: 240      // 低优先级：截止前 4 小时提醒
  };

  let reminderMinutes = baseReminders[priority] ?? 60;

  // 如果任务预估时间较长，提前更多时间提醒
  if (estimatedTime && estimatedTime > 60) {
    // 预估时间超过 1 小时的任务，提醒时间 = 预估时间的一半
    reminderMinutes = Math.max(reminderMinutes, Math.floor(estimatedTime / 2));
  }

  return reminderMinutes;
}

/**
 * 根据任务优先级获取日历事件颜色
 *
 * @param priority - 任务优先级
 * @returns 颜色十六进制值
 */
function getTaskColor(priority: string): string {
  const colors: Record<string, string> = {
    urgent: '#ef4444', // red-500
    high: '#f97316',   // orange-500
    medium: '#eab308', // yellow-500
    low: '#6b7280'     // gray-500
  };
  return colors[priority] ?? '#6b7280';
}

// ============================================================================
// 工作流组件
// ============================================================================

/**
 * 条件：任务有截止时间
 */
function createTaskHasDueDateCondition(): Condition {
  return {
    name: '任务有截止时间',
    type: 'custom',
    check: async () => {
      // 这个条件在动作执行时检查，这里默认返回 true
      // 实际的条件检查在动作中完成
      return true;
    }
  };
}

/**
 * 动作 1：验证任务数据并提取截止时间
 */
function createValidateTaskAction(): Action {
  return {
    id: 'validate_task',
    type: ActionType.ToolCall,
    description: '验证任务数据，检查是否有截止时间',
    execute: async (context: WorkflowExecutionContext): Promise<ActionExecutionResult> => {
      const triggerData = context.triggerData as { data?: TaskCreatedEventData } | undefined;
      const taskData = triggerData?.data;

      if (!taskData) {
        return {
          success: false,
          error: '未找到任务创建事件数据'
        };
      }

      if (!taskData.dueDate) {
        return {
          success: false,
          error: `任务 "${taskData.title}" 没有截止时间，无需创建日历事件`
        };
      }

      // 验证截止时间是否是未来的时间
      const dueDate = new Date(taskData.dueDate);
      const now = new Date();
      if (dueDate <= now) {
        return {
          success: false,
          error: `任务 "${taskData.title}" 的截止时间已过 (${taskData.dueDate})`
        };
      }

      return {
        success: true,
        data: {
          taskId: taskData.id,
          title: taskData.title,
          description: taskData.description,
          priority: taskData.priority,
          category: taskData.category,
          dueDate: taskData.dueDate,
          estimatedTime: taskData.estimatedTime,
          tags: taskData.tags
        }
      };
    }
  };
}

/**
 * 动作 2：创建日历事件
 */
function createCalendarEventAction(): Action {
  return {
    id: 'create_calendar_event',
    type: ActionType.ToolCall,
    description: '根据任务截止时间创建日历事件',
    dependsOn: ['validate_task'],
    execute: async (context: WorkflowExecutionContext): Promise<ActionExecutionResult> => {
      const validateResult = context.previousResults.get('validate_task');
      if (!validateResult?.success || !validateResult.data) {
        return {
          success: false,
          error: '前置验证动作失败，无法创建日历事件'
        };
      }

      const taskData = validateResult.data as {
        taskId: string;
        title: string;
        description?: string;
        priority: string;
        category: string;
        dueDate: string;
        estimatedTime: number | null;
        tags?: string[];
      };

      try {
        const { CalendarService } = await import('../../../features/calendar/CalendarService');
        const calendarService = CalendarService.getInstance();

        const dueDate = new Date(taskData.dueDate);

        // 计算日历事件的结束时间
        let endDate: Date;
        let allDay = false;

        if (taskData.estimatedTime && taskData.estimatedTime > 0) {
          // 如果有预估时间，使用预估时间计算结束时间
          endDate = new Date(dueDate.getTime() + taskData.estimatedTime * 60 * 1000);
        } else {
          // 没有预估时间，默认持续 1 小时
          endDate = new Date(dueDate.getTime() + 60 * 60 * 1000);
        }

        // 计算智能提醒时间
        const reminderMinutes = calculateSmartReminderTime(taskData.priority, taskData.estimatedTime);

        // 构建日历事件（使用 features/calendar/types.ts 中的 CalendarEvent 类型）
        const calendarEvent = await calendarService.createEvent({
          title: `[任务] ${taskData.title}`,
          description: taskData.description
            ? `任务描述：${taskData.description}\n任务ID：${taskData.taskId}\n优先级：${taskData.priority}\n提醒时间：截止前 ${reminderMinutes} 分钟`
            : `任务ID：${taskData.taskId}\n优先级：${taskData.priority}\n提醒时间：截止前 ${reminderMinutes} 分钟`,
          startDate: dueDate,
          endDate: endDate,
          allDay: false,
          color: getTaskColor(taskData.priority),
          category: taskData.category,
          location: undefined,
          attendees: [],
          reminderMinutes: reminderMinutes,
          recurrence: undefined,
          userId: taskData.taskId
        });

        return {
          success: true,
          data: {
            type: 'calendar_event_created',
            eventId: calendarEvent.id,
            taskId: taskData.taskId,
            reminderMinutes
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

/**
 * 动作 3：发布任务-日历联动通知
 */
function createLinkNotificationAction(): Action {
  return {
    id: 'link_notification',
    type: ActionType.Notification,
    description: '通知用户任务已自动同步到日历',
    dependsOn: ['create_calendar_event'],
    execute: async (context: WorkflowExecutionContext): Promise<ActionExecutionResult> => {
      const validateResult = context.previousResults.get('validate_task');
      const calendarResult = context.previousResults.get('create_calendar_event');

      if (!validateResult?.success || !calendarResult?.success) {
        return {
          success: false,
          error: '前置动作执行失败，无法发送通知'
        };
      }

      const taskData = validateResult.data as { title: string; priority: string };
      const calendarData = calendarResult.data as { eventId: string; reminderMinutes: number };

      const priorityLabel: Record<string, string> = {
        urgent: '紧急',
        high: '高',
        medium: '中',
        low: '低'
      };

      const title = '📅 任务日历联动';
      const content =
        `任务 "${taskData.title}" 已自动同步到日历。\n\n` +
        `优先级：${priorityLabel[taskData.priority] ?? taskData.priority}\n` +
        `智能提醒：截止前 ${calendarData.reminderMinutes} 分钟\n` +
        `日历事件ID：${calendarData.eventId}`;

      // 发布通知事件
      eventBus.emit('workflow:notification', {
        workflowId: context.workflowId,
        type: 'task_calendar_link',
        title,
        content,
        summary: {
          taskId: calendarData.eventId,
          reminderMinutes: calendarData.reminderMinutes,
          priority: taskData.priority
        },
        timestamp: new Date().toISOString()
      });

      return {
        success: true,
        data: { type: 'notification_sent', title, content }
      };
    }
  };
}

// ============================================================================
// 工作流工厂函数
// ============================================================================

/**
 * 创建任务日历联动工作流实例
 *
 * @returns 任务日历联动工作流定义
 */
export function createTaskCalendarLinkWorkflow(): Workflow {
  return {
    id: 'task-calendar-link',
    name: '任务日历联动',
    description:
      '当创建带截止时间的任务时，自动在日历中创建对应事件并设置智能提醒',
    trigger: {
      type: TriggerType.Event,
      eventName: 'taskCreated',
      filter: (eventData: unknown) => {
        // 只处理有截止时间的任务创建事件
        const data = eventData as TaskCreatedEventData | undefined;
        return !!(data && data.dueDate);
      }
    },
    conditions: [createTaskHasDueDateCondition()],
    actions: [
      createValidateTaskAction(),
      createCalendarEventAction(),
      createLinkNotificationAction()
    ],
    enabled: true,
    createdAt: new Date(),
    executionCount: 0,
    failureCount: 0
  };
}
