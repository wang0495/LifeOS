/**
 * SOP任务管理系统核心类型定义
 * @module core/tasks/types
 */

/**
 * 任务状态枚举
 */
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'deleted';

/**
 * 任务主接口
 */
export interface Task {
  /** 任务唯一标识符 */
  id: string;
  /** 任务标题（命令式） */
  subject: string;
  /** 详细描述 */
  description?: string;
  /** 任务状态 */
  status: TaskStatus;
  /** owner agent ID */
  owner?: string;
  /** 进行时形式（用于spinner显示） */
  activeForm?: string;
  /** 此任务阻塞的任务ID列表 */
  blocks: string[];
  /** 阻塞此任务的任务ID列表 */
  blockedBy: string[];
  /** 可扩展元数据 */
  metadata: Record<string, unknown>;
  /** 创建时间戳 */
  createdAt: number;
  /** 更新时间戳 */
  updatedAt: number;
}

/**
 * 任务创建输入
 */
export interface TaskCreateInput {
  /** 任务标题（命令式） */
  subject: string;
  /** 详细描述 */
  description?: string;
  /** 进行时形式（用于spinner显示） */
  activeForm?: string;
  /** 可扩展元数据 */
  metadata?: Record<string, unknown>;
}

/**
 * 任务更新输入
 */
export interface TaskUpdateInput {
  /** 任务ID */
  taskId: string;
  /** 任务标题（命令式） */
  subject?: string;
  /** 详细描述 */
  description?: string;
  /** 任务状态 */
  status?: TaskStatus;
  /** owner agent ID */
  owner?: string;
  /** 进行时形式（用于spinner显示） */
  activeForm?: string;
  /** 添加阻塞依赖 */
  addBlockedBy?: string[];
  /** 移除阻塞依赖 */
  removeBlockedBy?: string[];
  /** 添加阻塞其他任务 */
  addBlocks?: string[];
  /** 移除阻塞其他任务 */
  removeBlocks?: string[];
  /** 可扩展元数据 */
  metadata?: Record<string, unknown>;
}

/**
 * 任务过滤器
 */
export interface TaskFilter {
  /** 状态过滤（支持单个或多个状态） */
  status?: TaskStatus | TaskStatus[];
  /** owner过滤 */
  owner?: string;
  /** 被某任务阻塞过滤 */
  blockedBy?: string;
  /** 阻塞某任务过滤 */
  blocks?: string;
}

/**
 * 任务列表ID类型
 */
export type TaskListId = string;

/**
 * 任务上下文
 */
export interface TaskContext {
  /** 任务列表ID */
  taskListId: TaskListId;
  /** agent ID */
  agentId?: string;
}

/**
 * 任务事件类型
 */
export type TaskEventType = 'created' | 'updated' | 'deleted' | 'completed';

/**
 * 任务通知事件
 */
export interface TaskNotification {
  /** 事件类型 */
  type: TaskEventType;
  /** 任务ID */
  taskId: string;
  /** 任务列表ID */
  taskListId: TaskListId;
  /** 时间戳 */
  timestamp: number;
}
