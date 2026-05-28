/**
 * TaskCalendarLinkWorkflow.ts - 任务日历联动工作流
 *
 * 当用户创建带截止时间的任务时，自动在日历中创建对应的日历事件，
 * 并设置智能提醒。确保任务和日历之间的数据一致性。
 *
 * 联动规则：
 *   - 任务创建（有 dueDate）→ 创建日历事件 + 智能提醒
 *   - 任务完成 → 自动取消关联提醒（将关联的 reminder 标记为 completed）
 *   - 任务删除 → 自动删除关联提醒
 */

import {
  Workflow,
  Action,
  TriggerType,
  ActionType,
  WorkflowExecutionContext,
  ActionExecutionResult
} from '../WorkflowEngine';
import { eventBus } from '../../EventBus';
import { UnifiedDataService } from '../../unified/UnifiedDataService';

// ============================================================================
// 类型定义
// ============================================================================

interface TaskEventData {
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

/**
 * 从 triggerData 中提取实际事件数据
 * WorkflowEngine 传入格式: { trigger: 'event', eventName: string, data: eventData }
 */
function extractEventData<T>(context: WorkflowExecutionContext): T | undefined {
  const triggerData = context.triggerData as { data?: T } | undefined;
  return triggerData?.data;
}

// ============================================================================
// 智能提醒计算
// ============================================================================

function calculateSmartReminderTime(priority: string, estimatedTime: number | null): number {
  const baseReminders: Record<string, number> = {
    urgent: 30,
    high: 60,
    medium: 120,
    low: 240
  };

  let reminderMinutes = baseReminders[priority] ?? 60;

  if (estimatedTime && estimatedTime > 60) {
    reminderMinutes = Math.max(reminderMinutes, Math.floor(estimatedTime / 2));
  }

  return reminderMinutes;
}

function getTaskColor(priority: string): string {
  const colors: Record<string, string> = {
    urgent: '#ef4444',
    high: '#f97316',
    medium: '#eab308',
    low: '#6b7280'
  };
  return colors[priority] ?? '#6b7280';
}

// ============================================================================
// 工作流 1：任务创建 → 创建日历事件
// ============================================================================

function createValidateTaskAction(): Action {
  return {
    id: 'validate_task',
    type: ActionType.ToolCall,
    description: '验证任务数据，检查是否有截止时间',
    execute: async (context: WorkflowExecutionContext): Promise<ActionExecutionResult> => {
      const taskData = extractEventData<TaskEventData>(context);

      if (!taskData) {
        return { success: false, error: '未找到任务创建事件数据' };
      }

      if (!taskData.dueDate) {
        return { success: false, error: `任务 "${taskData.title}" 没有截止时间，无需创建日历事件` };
      }

      const dueDate = new Date(taskData.dueDate);
      if (dueDate <= new Date()) {
        return { success: false, error: `任务 "${taskData.title}" 的截止时间已过` };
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

function createCalendarEventAction(): Action {
  return {
    id: 'create_calendar_event',
    type: ActionType.ToolCall,
    description: '根据任务截止时间创建日历事件',
    dependsOn: ['validate_task'],
    execute: async (context: WorkflowExecutionContext): Promise<ActionExecutionResult> => {
      const validateResult = context.previousResults.get('validate_task');
      if (!validateResult?.success || !validateResult.data) {
        return { success: false, error: '前置验证动作失败，无法创建日历事件' };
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
        const endDate = taskData.estimatedTime && taskData.estimatedTime > 0
          ? new Date(dueDate.getTime() + taskData.estimatedTime * 60 * 1000)
          : new Date(dueDate.getTime() + 60 * 60 * 1000);

        const reminderMinutes = calculateSmartReminderTime(taskData.priority, taskData.estimatedTime);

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
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    }
  };
}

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
        return { success: false, error: '前置动作执行失败' };
      }

      const taskData = validateResult.data as { title: string; priority: string };
      const calendarData = calendarResult.data as { eventId: string; reminderMinutes: number };

      const priorityLabel: Record<string, string> = {
        urgent: '紧急', high: '高', medium: '中', low: '低'
      };

      eventBus.emit('workflow:notification', {
        workflowId: context.workflowId,
        type: 'task_calendar_link',
        title: '任务日历联动',
        content: `任务 "${taskData.title}" 已同步到日历。优先级：${priorityLabel[taskData.priority] ?? taskData.priority}，智能提醒：截止前 ${calendarData.reminderMinutes} 分钟`,
        timestamp: new Date().toISOString()
      });

      return { success: true, data: { type: 'notification_sent' } };
    }
  };
}

// ============================================================================
// 工作流 2：任务完成 → 取消关联提醒
// ============================================================================

function createCancelRemindersOnCompleteAction(): Action {
  return {
    id: 'cancel_related_reminders',
    type: ActionType.ToolCall,
    description: '取消关联到此任务的提醒',
    execute: async (context: WorkflowExecutionContext): Promise<ActionExecutionResult> => {
      const taskData = extractEventData<TaskEventData>(context);
      if (!taskData) {
        return { success: false, error: '未找到任务数据' };
      }

      try {
        const dataService = UnifiedDataService.getInstance();
        const allTasks = dataService.getTasks();
        const taskId = taskData.id;

        // 查找关联的提醒（tags 中包含 reminder-task:<taskId> 的任务）
        const relatedReminders = allTasks.filter(t =>
          t.tags?.includes(`reminder-task:${taskId}`) && t.status !== 'completed'
        );

        let cancelledCount = 0;
        for (const reminder of relatedReminders) {
          dataService.updateTask(reminder.id, { status: 'completed' as any });
          cancelledCount++;
        }

        console.log(`[TaskCalendarLink] 任务完成，取消了 ${cancelledCount} 个关联提醒`);
        return { success: true, data: { cancelledCount } };
      } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    }
  };
}

// ============================================================================
// 工作流 3：任务删除 → 删除关联提醒
// ============================================================================

function createDeleteRemindersOnTaskDeleteAction(): Action {
  return {
    id: 'delete_related_reminders',
    type: ActionType.ToolCall,
    description: '删除关联到此任务的提醒',
    execute: async (context: WorkflowExecutionContext): Promise<ActionExecutionResult> => {
      // taskDeleted 事件的 data 是 { id: string }
      const eventData = extractEventData<{ id: string }>(context);
      if (!eventData?.id) {
        return { success: false, error: '未找到任务删除事件数据' };
      }

      try {
        const dataService = UnifiedDataService.getInstance();
        const allTasks = dataService.getTasks();
        const taskId = eventData.id;

        // 查找关联的提醒
        const relatedReminders = allTasks.filter(t =>
          t.tags?.includes(`reminder-task:${taskId}`)
        );

        let deletedCount = 0;
        for (const reminder of relatedReminders) {
          dataService.deleteTask(reminder.id);
          deletedCount++;
        }

        console.log(`[TaskCalendarLink] 任务删除，清理了 ${deletedCount} 个关联提醒`);
        return { success: true, data: { deletedCount } };
      } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    }
  };
}

// ============================================================================
// 工作流工厂函数
// ============================================================================

/**
 * 创建任务日历联动工作流（任务创建 → 日历事件）
 */
export function createTaskCalendarLinkWorkflow(): Workflow {
  return {
    id: 'task-calendar-link',
    name: '任务日历联动',
    description: '当创建带截止时间的任务时，自动在日历中创建对应事件并设置智能提醒',
    trigger: {
      type: TriggerType.Event,
      eventName: 'taskCreated',
      filter: (eventData: unknown) => {
        const data = eventData as TaskEventData | undefined;
        return !!(data && data.dueDate);
      }
    },
    conditions: [],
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

/**
 * 创建任务完成联动工作流（任务完成 → 取消关联提醒）
 */
export function createTaskCompleteCleanupWorkflow(): Workflow {
  return {
    id: 'task-complete-cleanup',
    name: '任务完成清理',
    description: '当任务完成时，自动取消关联的提醒',
    trigger: {
      type: TriggerType.Event,
      eventName: 'taskUpdated',
      filter: (eventData: unknown) => {
        const data = eventData as TaskEventData | undefined;
        return !!(data && data.status === 'completed');
      }
    },
    conditions: [],
    actions: [createCancelRemindersOnCompleteAction()],
    enabled: true,
    createdAt: new Date(),
    executionCount: 0,
    failureCount: 0
  };
}

/**
 * 创建任务删除联动工作流（任务删除 → 删除关联提醒）
 */
export function createTaskDeleteCleanupWorkflow(): Workflow {
  return {
    id: 'task-delete-cleanup',
    name: '任务删除清理',
    description: '当任务删除时，自动删除关联的提醒',
    trigger: {
      type: TriggerType.Event,
      eventName: 'taskDeleted',
      filter: () => true
    },
    conditions: [],
    actions: [createDeleteRemindersOnTaskDeleteAction()],
    enabled: true,
    createdAt: new Date(),
    executionCount: 0,
    failureCount: 0
  };
}
