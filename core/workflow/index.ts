/**
 * core/workflow/index.ts - 工作流引擎模块入口
 *
 * 导出工作流引擎核心类和所有内置工作流定义。
 */

// 核心引擎
export { WorkflowEngine } from './WorkflowEngine';

// 类型定义
export {
  TriggerType,
  ActionType,
  type Workflow,
  type Trigger,
  type ScheduleTrigger,
  type EventTrigger,
  type AITrigger,
  type Condition,
  type Action,
  type ActionExecutionResult,
  type WorkflowExecutionContext,
  type WorkflowExecutionRecord,
  type WorkflowExecutionHistoryEntry
} from './WorkflowEngine';

// 动作工厂函数
export {
  createToolCallAction,
  createNotificationAction,
  createAICallAction,
  createParallelAction
} from './WorkflowEngine';

// 内置工作流
export { createMorningBriefingWorkflow } from './workflows/MorningBriefingWorkflow';
export { createTaskCalendarLinkWorkflow, createTaskCompleteCleanupWorkflow, createTaskDeleteCleanupWorkflow } from './workflows/TaskCalendarLinkWorkflow';
export { createEmotionReminderWorkflow } from './workflows/EmotionReminderWorkflow';
