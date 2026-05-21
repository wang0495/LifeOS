/**
 * WorkflowEngine.ts - 工作流引擎核心
 *
 * SOP 项目的工作流自动化引擎，支持多种触发方式和跨模块操作。
 * 提供工作流的注册、调度、执行和管理功能。
 *
 * 核心特性：
 * - 定时触发：基于 cron 表达式或 Date 对象
 * - 事件触发：与 EventBus 事件总线集成
 * - AI 判断触发：调用 AI 评估条件是否满足
 * - 跨模块操作：通过 ToolRegistry 调用各种工具
 * - 通知展示：向用户展示工作流执行结果
 */

import { eventBus } from '../EventBus';
import { ToolRegistry } from '../ai/ToolRegistry';
import { ToolCallResult } from '../ai/Tool';

// ============================================================================
// 类型定义
// ============================================================================

/**
 * 触发器类型
 */
export enum TriggerType {
  /** 定时触发：使用 cron 表达式或 Date 对象 */
  Schedule = 'schedule',
  /** 事件触发：订阅 EventBus 事件 */
  Event = 'event',
  /** AI 判断触发：调用 AI 评估是否满足条件 */
  AI = 'ai'
}

/**
 * 动作类型
 */
export enum ActionType {
  /** 创建任务 */
  CreateTask = 'create_task',
  /** 发送提醒 */
  SendReminder = 'send_reminder',
  /** 跨模块操作（调用 ToolRegistry） */
  ToolCall = 'tool_call',
  /** AI 调用（生成简报、分析等） */
  AICall = 'ai_call',
  /** 通知展示 */
  Notification = 'notification',
  /** 条件分支 */
  Conditional = 'conditional',
  /** 并行执行多个动作 */
  Parallel = 'parallel'
}

/**
 * 定时触发配置
 */
export interface ScheduleTrigger {
  type: TriggerType.Schedule;
  /** cron 表达式，例如 "0 8 * * 1-5"（工作日 8:00） */
  cronExpression: string;
  /** 可选：具体的执行时间点（用于一次性触发） */
  runAt?: Date;
}

/**
 * 事件触发配置
 */
export interface EventTrigger {
  type: TriggerType.Event;
  /** 要订阅的 EventBus 事件名称 */
  eventName: string;
  /** 可选：事件过滤器函数 */
  filter?: (eventData: unknown) => boolean;
}

/**
 * AI 判断触发配置
 */
export interface AITrigger {
  type: TriggerType.AI;
  /** 评估间隔（毫秒），默认 5 分钟 */
  evaluationInterval?: number;
  /** AI 评估的 prompt 模板 */
  evaluationPrompt: string;
  /** 触发阈值：AI 返回的评分超过此值时触发 */
  threshold?: number;
}

/**
 * 触发器联合类型
 */
export type Trigger = ScheduleTrigger | EventTrigger | AITrigger;

/**
 * 条件检查配置
 */
export interface Condition {
  /** 条件名称 */
  name: string;
  /** 条件类型 */
  type: 'calendar_has_events' | 'has_pending_tasks' | 'emotion_below_threshold' | 'custom';
  /** 条件检查函数，返回 true 表示条件满足 */
  check: () => Promise<boolean>;
}

/**
 * 动作配置
 */
export interface Action {
  /** 动作 ID */
  id: string;
  /** 动作类型 */
  type: ActionType;
  /** 动作描述 */
  description: string;
  /** 动作执行函数 */
  execute: (context: WorkflowExecutionContext) => Promise<ActionExecutionResult>;
  /** 依赖的前置动作 ID 列表 */
  dependsOn?: string[];
  /** 执行失败时是否继续 */
  continueOnError?: boolean;
}

/**
 * 动作执行结果
 */
export interface ActionExecutionResult {
  /** 是否成功 */
  success: boolean;
  /** 结果数据 */
  data?: unknown;
  /** 错误信息 */
  error?: string;
  /** 执行耗时（毫秒） */
  duration?: number;
}

/**
 * 工作流执行上下文
 */
export interface WorkflowExecutionContext {
  /** 工作流 ID */
  workflowId: string;
  /** 触发器数据（事件数据或触发时间等） */
  triggerData?: unknown;
  /** 前面动作的执行结果 */
  previousResults: Map<string, ActionExecutionResult>;
  /** 工具注册中心 */
  toolRegistry: ToolRegistry;
  /** 事件总线 */
  eventBus: typeof eventBus;
  /** 执行日志 */
  logs: string[];
}

/**
 * 工作流定义
 */
export interface Workflow {
  /** 工作流唯一标识 */
  id: string;
  /** 工作流名称 */
  name: string;
  /** 工作流描述 */
  description?: string;
  /** 触发器配置 */
  trigger: Trigger;
  /** 条件检查列表（所有条件都满足才执行） */
  conditions?: Condition[];
  /** 动作列表 */
  actions: Action[];
  /** 是否启用 */
  enabled: boolean;
  /** 创建时间 */
  createdAt: Date;
  /** 最后执行时间 */
  lastExecutedAt?: Date;
  /** 执行次数 */
  executionCount: number;
  /** 执行失败次数 */
  failureCount: number;
}

/**
 * 工作流执行记录
 */
export interface WorkflowExecutionRecord {
  /** 记录 ID */
  id: string;
  /** 工作流 ID */
  workflowId: string;
  /** 执行开始时间 */
  startedAt: Date;
  /** 执行结束时间 */
  endedAt?: Date;
  /** 执行状态 */
  status: 'running' | 'success' | 'failed' | 'skipped';
  /** 触发原因 */
  triggerReason: string;
  /** 动作执行结果 */
  actionResults: Map<string, ActionExecutionResult>;
  /** 错误信息 */
  error?: string;
  /** 执行日志 */
  logs: string[];
}

/**
 * 工作流执行历史（简化版，用于持久化）
 */
export interface WorkflowExecutionHistoryEntry {
  id: string;
  workflowId: string;
  startedAt: string;
  endedAt?: string;
  status: 'running' | 'success' | 'failed' | 'skipped';
  triggerReason: string;
  error?: string;
  logs: string[];
}

// ============================================================================
// 简单 cron 表达式解析器
// ============================================================================

/**
 * 解析 cron 表达式并判断当前时间是否匹配
 *
 * 支持标准 5 位 cron 格式：分 时 日 月 星期
 * 例如："0 8 * * 1-5" 表示工作日 8:00
 */
function matchesCronExpression(cronExpression: string, date: Date = new Date()): boolean {
  const parts = cronExpression.trim().split(/\s+/);
  if (parts.length !== 5) {
    console.warn(`[WorkflowEngine] 无效的 cron 表达式: ${cronExpression}，应为 5 位格式`);
    return false;
  }

  const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;

  // 检查分钟
  if (!matchesCronField(minute, date.getMinutes())) {
    return false;
  }

  // 检查小时
  if (!matchesCronField(hour, date.getHours())) {
    return false;
  }

  // 检查日期
  if (!matchesCronField(dayOfMonth, date.getDate())) {
    return false;
  }

  // 检查月份（cron 月份从 1 开始，JS 从 0 开始）
  if (!matchesCronField(month, date.getMonth() + 1)) {
    return false;
  }

  // 检查星期（cron 星期 0=周日, 1-6=周一到周六, 7=周日；JS 0=周日, 1-6=周一到周六）
  const jsDayOfWeek = date.getDay();
  if (!matchesCronField(dayOfWeek, jsDayOfWeek)) {
    return false;
  }

  return true;
}

/**
 * 匹配单个 cron 字段
 *
 * 支持：
 * - *：任意值
 * - 数字：精确匹配
 * - 范围：1-5
 * - 逗号分隔：1,3,5
 * - 步长：例如每 5 个单位（写法为 star/5）
 */
function matchesCronField(field: string, value: number): boolean {
  // 通配符
  if (field === '*') {
    return true;
  }

  // 逗号分隔的多个值
  if (field.includes(',')) {
    return field.split(',').some(f => matchesCronField(f.trim(), value));
  }

  // 步长表达式
  if (field.includes('/')) {
    const [range, stepStr] = field.split('/');
    const step = parseInt(stepStr, 10);
    if (isNaN(step) || step <= 0) {
      return false;
    }

    // */n 表示从 0 开始每 n 个单位
    if (range === '*') {
      return value % step === 0;
    }

    // n-m/step 表示在范围 n-m 内每 step 个单位
    const [start, end] = range.split('-').map(s => parseInt(s, 10));
    if (!isNaN(start) && !isNaN(end) && value >= start && value <= end) {
      return (value - start) % step === 0;
    }
    return false;
  }

  // 范围表达式
  if (field.includes('-')) {
    const [startStr, endStr] = field.split('-');
    const start = parseInt(startStr, 10);
    const end = parseInt(endStr, 10);
    if (isNaN(start) || isNaN(end)) {
      return false;
    }
    return value >= start && value <= end;
  }

  // 精确匹配
  const exactValue = parseInt(field, 10);
  if (isNaN(exactValue)) {
    return false;
  }
  return value === exactValue;
}

// ============================================================================
// 工作流引擎
// ============================================================================

/**
 * 工作流引擎类
 *
 * 负责管理工作流的注册、调度和执行。
 * 支持三种触发方式：定时、事件和 AI 判断。
 */
export class WorkflowEngine {
  /** 单例实例 */
  private static instance: WorkflowEngine;

  /** 已注册的工作流映射 */
  private workflows: Map<string, Workflow> = new Map();

  /** 事件触发器的取消订阅函数 */
  private eventSubscriptions: Map<string, (() => void)[]> = new Map();

  /** 定时器 ID 映射 */
  private scheduleTimers: Map<string, ReturnType<typeof setInterval>> = new Map();

  /** AI 评估定时器 ID 映射 */
  private aiEvalTimers: Map<string, ReturnType<typeof setInterval>> = new Map();

  /** 执行历史记录 */
  private executionHistory: WorkflowExecutionHistoryEntry[] = [];

  /** 最大执行历史记录数 */
  private maxHistorySize = 100;

  /** 工具注册中心实例 */
  private toolRegistry: ToolRegistry;

  /** 轮询检查间隔（毫秒） */
  private pollInterval = 60000; // 1 分钟

  /** 主轮询定时器 */
  private mainPollTimer: ReturnType<typeof setInterval> | null = null;

  /** 是否已初始化 */
  private initialized = false;

  /** 私有构造函数 */
  private constructor() {
    this.toolRegistry = ToolRegistry.getInstance();
  }

  /**
   * 获取工作流引擎单例实例
   */
  static getInstance(): WorkflowEngine {
    if (!WorkflowEngine.instance) {
      WorkflowEngine.instance = new WorkflowEngine();
    }
    return WorkflowEngine.instance;
  }

  /**
   * 初始化工作流引擎
   *
   * 启动所有工作流的触发器监听。
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      console.warn('[WorkflowEngine] 引擎已初始化，跳过');
      return;
    }

    console.log('[WorkflowEngine] 初始化工作流引擎...');

    // 注册所有已启用工作流的触发器
    for (const workflow of this.workflows.values()) {
      if (workflow.enabled) {
        await this.setupTrigger(workflow);
      }
    }

    // 启动主轮询定时器（用于检查定时触发器）
    this.startMainPollTimer();

    this.initialized = true;
    console.log('[WorkflowEngine] 工作流引擎初始化完成');

    // 发布引擎初始化完成事件
    eventBus.emit('workflow:engine:initialized');
  }

  /**
   * 注册工作流
   *
   * @param workflow - 工作流定义
   */
  registerWorkflow(workflow: Workflow): void {
    if (this.workflows.has(workflow.id)) {
      console.warn(`[WorkflowEngine] 工作流 "${workflow.id}" 已存在，将更新`);
      // 先移除旧的触发器
      this.removeTrigger(this.workflows.get(workflow.id)!);
    }

    // 设置默认值
    const normalizedWorkflow: Workflow = {
      ...workflow,
      enabled: workflow.enabled ?? true,
      createdAt: workflow.createdAt || new Date(),
      executionCount: workflow.executionCount || 0,
      failureCount: workflow.failureCount || 0
    };

    this.workflows.set(normalizedWorkflow.id, normalizedWorkflow);
    console.log(`[WorkflowEngine] 工作流 "${normalizedWorkflow.name}" 已注册`);

    // 如果引擎已初始化且工作流已启用，立即设置触发器
    if (this.initialized && normalizedWorkflow.enabled) {
      this.setupTrigger(normalizedWorkflow).catch(err => {
        console.error(`[WorkflowEngine] 设置触发器失败:`, err);
      });
    }

    // 发布工作流注册事件
    eventBus.emit('workflow:registered', { workflowId: normalizedWorkflow.id });
  }

  /**
   * 执行指定工作流
   *
   * @param workflowId - 工作流 ID
   * @param triggerData - 触发数据（可选）
   */
  async executeWorkflow(workflowId: string, triggerData?: unknown): Promise<void> {
    const workflow = this.workflows.get(workflowId);
    if (!workflow) {
      console.error(`[WorkflowEngine] 工作流 "${workflowId}" 不存在`);
      return;
    }

    if (!workflow.enabled) {
      console.log(`[WorkflowEngine] 工作流 "${workflowId}" 已禁用，跳过执行`);
      return;
    }

    console.log(`[WorkflowEngine] 执行工作流: ${workflow.name} (${workflowId})`);

    // 创建执行记录
    const executionRecord: WorkflowExecutionRecord = {
      id: `exec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      workflowId,
      startedAt: new Date(),
      status: 'running',
      triggerReason: triggerData ? JSON.stringify(triggerData).substring(0, 200) : 'manual',
      actionResults: new Map(),
      logs: []
    };

    const addLog = (message: string) => {
      const logEntry = `[${new Date().toISOString()}] ${message}`;
      executionRecord.logs.push(logEntry);
      console.log(`[WorkflowEngine:${workflowId}] ${message}`);
    };

    addLog(`开始执行工作流: ${workflow.name}`);

    try {
      // 检查条件
      if (workflow.conditions && workflow.conditions.length > 0) {
        addLog('检查执行条件...');
        const allConditionsMet = await this.checkConditions(workflow.conditions, addLog);

        if (!allConditionsMet) {
          executionRecord.status = 'skipped';
          executionRecord.endedAt = new Date();
          addLog('条件不满足，跳过执行');
          this.saveExecutionHistory(executionRecord);
          eventBus.emit('workflow:skipped', {
            workflowId,
            workflowName: workflow.name,
            reason: 'conditions_not_met'
          });
          return;
        }

        addLog('所有条件已满足');
      }

      // 按依赖顺序执行动作
      const sortedActions = this.topologicalSort(workflow.actions);
      const context: WorkflowExecutionContext = {
        workflowId,
        triggerData,
        previousResults: new Map(),
        toolRegistry: this.toolRegistry,
        eventBus,
        logs: executionRecord.logs
      };

      for (const action of sortedActions) {
        addLog(`执行动作: ${action.description} (${action.id})`);
        const result = await this.executeAction(action, context, addLog);
        executionRecord.actionResults.set(action.id, result);

        if (!result.success && !action.continueOnError) {
          executionRecord.status = 'failed';
          executionRecord.error = `动作 "${action.id}" 执行失败: ${result.error}`;
          executionRecord.endedAt = new Date();
          addLog(`工作流执行失败: ${executionRecord.error}`);
          this.saveExecutionHistory(executionRecord);

          // 更新工作流失败计数
          workflow.failureCount++;

          // 发布执行失败事件
          eventBus.emit('workflow:failed', {
            workflowId,
            workflowName: workflow.name,
            actionId: action.id,
            error: result.error
          });
          return;
        }
      }

      // 执行成功
      executionRecord.status = 'success';
      executionRecord.endedAt = new Date();
      addLog('工作流执行完成');

      // 更新工作流统计
      workflow.lastExecutedAt = new Date();
      workflow.executionCount++;

      // 保存执行历史
      this.saveExecutionHistory(executionRecord);

      // 发布执行成功事件
      eventBus.emit('workflow:completed', {
        workflowId,
        workflowName: workflow.name,
        duration: executionRecord.endedAt.getTime() - executionRecord.startedAt.getTime()
      });
    } catch (error) {
      executionRecord.status = 'failed';
      executionRecord.error = error instanceof Error ? error.message : String(error);
      executionRecord.endedAt = new Date();
      workflow.failureCount++;

      this.saveExecutionHistory(executionRecord);
      console.error(`[WorkflowEngine] 工作流执行异常:`, error);

      eventBus.emit('workflow:failed', {
        workflowId,
        workflowName: workflow.name,
        error: executionRecord.error
      });
    }
  }

  /**
   * 执行所有已启用的工作流
   */
  async executeAllWorkflows(): Promise<void> {
    console.log('[WorkflowEngine] 执行所有已启用的工作流...');
    const enabledWorkflows = this.getEnabledWorkflows();

    // 并行执行所有工作流
    const promises = enabledWorkflows.map(wf =>
      this.executeWorkflow(wf.id, { trigger: 'execute_all' }).catch(err => {
        console.error(`[WorkflowEngine] 工作流 "${wf.id}" 执行异常:`, err);
      })
    );

    await Promise.allSettled(promises);
    console.log(`[WorkflowEngine] 所有工作流执行完成 (${enabledWorkflows.length} 个)`);
  }

  /**
   * 启用工作流
   *
   * @param id - 工作流 ID
   */
  enableWorkflow(id: string): void {
    const workflow = this.workflows.get(id);
    if (!workflow) {
      console.error(`[WorkflowEngine] 工作流 "${id}" 不存在`);
      return;
    }

    workflow.enabled = true;
    console.log(`[WorkflowEngine] 工作流 "${workflow.name}" 已启用`);

    // 设置触发器
    if (this.initialized) {
      this.setupTrigger(workflow).catch(err => {
        console.error(`[WorkflowEngine] 设置触发器失败:`, err);
      });
    }

    eventBus.emit('workflow:enabled', { workflowId: id });
  }

  /**
   * 禁用工作流
   *
   * @param id - 工作流 ID
   */
  disableWorkflow(id: string): void {
    const workflow = this.workflows.get(id);
    if (!workflow) {
      console.error(`[WorkflowEngine] 工作流 "${id}" 不存在`);
      return;
    }

    workflow.enabled = false;
    console.log(`[WorkflowEngine] 工作流 "${workflow.name}" 已禁用`);

    // 移除触发器
    this.removeTrigger(workflow);

    eventBus.emit('workflow:disabled', { workflowId: id });
  }

  /**
   * 获取所有工作流
   */
  getWorkflows(): Workflow[] {
    return Array.from(this.workflows.values());
  }

  /**
   * 获取已启用的工作流
   */
  getEnabledWorkflows(): Workflow[] {
    return Array.from(this.workflows.values()).filter(wf => wf.enabled);
  }

  /**
   * 获取工作流执行历史
   *
   * @param workflowId - 可选，过滤特定工作流的历史
   * @param limit - 返回记录数量限制
   */
  getExecutionHistory(workflowId?: string, limit: number = 20): WorkflowExecutionHistoryEntry[] {
    let history = [...this.executionHistory];

    if (workflowId) {
      history = history.filter(entry => entry.workflowId === workflowId);
    }

    return history.slice(-limit);
  }

  /**
   * 清空执行历史
   */
  clearExecutionHistory(): void {
    this.executionHistory = [];
    console.log('[WorkflowEngine] 执行历史已清空');
  }

  /**
   * 销毁引擎，清理所有资源
   */
  destroy(): void {
    console.log('[WorkflowEngine] 销毁引擎，清理资源...');

    // 清除所有定时器
    for (const timer of this.scheduleTimers.values()) {
      clearInterval(timer);
    }
    this.scheduleTimers.clear();

    for (const timer of this.aiEvalTimers.values()) {
      clearInterval(timer);
    }
    this.aiEvalTimers.clear();

    if (this.mainPollTimer) {
      clearInterval(this.mainPollTimer);
      this.mainPollTimer = null;
    }

    // 取消所有事件订阅
    for (const unsubscribers of this.eventSubscriptions.values()) {
      unsubscribers.forEach(unsub => unsub());
    }
    this.eventSubscriptions.clear();

    this.initialized = false;
    console.log('[WorkflowEngine] 引擎已销毁');
  }

  // ============================================================================
  // 私有方法
  // ============================================================================

  /**
   * 设置工作流触发器
   */
  private async setupTrigger(workflow: Workflow): Promise<void> {
    // 先移除旧的触发器
    this.removeTrigger(workflow);

    switch (workflow.trigger.type) {
      case TriggerType.Schedule:
        await this.setupScheduleTrigger(workflow);
        break;
      case TriggerType.Event:
        this.setupEventTrigger(workflow);
        break;
      case TriggerType.AI:
        this.setupAITrigger(workflow);
        break;
    }
  }

  /**
   * 移除工作流触发器
   */
  private removeTrigger(workflow: Workflow): void {
    // 清理事件订阅
    const unsubscribers = this.eventSubscriptions.get(workflow.id);
    if (unsubscribers) {
      unsubscribers.forEach(unsub => unsub());
      this.eventSubscriptions.delete(workflow.id);
    }

    // 清理 AI 评估定时器
    const aiTimer = this.aiEvalTimers.get(workflow.id);
    if (aiTimer) {
      clearInterval(aiTimer);
      this.aiEvalTimers.delete(workflow.id);
    }
  }

  /**
   * 设置定时触发器
   *
   * 使用主轮询定时器检查 cron 表达式匹配。
   */
  private async setupScheduleTrigger(workflow: Workflow): Promise<void> {
    const trigger = workflow.trigger as ScheduleTrigger;

    // 如果指定了 runAt，设置一次性定时器
    if (trigger.runAt) {
      const delay = trigger.runAt.getTime() - Date.now();
      if (delay > 0) {
        const timer = setTimeout(() => {
          this.executeWorkflow(workflow.id, { trigger: 'scheduled_once' }).catch(err => {
            console.error(`[WorkflowEngine] 定时工作流执行失败:`, err);
          });
        }, delay);

        this.scheduleTimers.set(workflow.id, timer as unknown as ReturnType<typeof setInterval>);
        console.log(`[WorkflowEngine] 定时触发器已设置: ${workflow.name} 在 ${trigger.runAt.toISOString()}`);
      }
      return;
    }

    // cron 表达式由主轮询定时器处理
    console.log(`[WorkflowEngine] cron 触发器已注册: ${workflow.name} (${trigger.cronExpression})`);
  }

  /**
   * 设置事件触发器
   */
  private setupEventTrigger(workflow: Workflow): void {
    const trigger = workflow.trigger as EventTrigger;

    const unsubscribe = eventBus.on(trigger.eventName, async (eventData: unknown) => {
      // 如果有过滤器，先检查过滤条件
      if (trigger.filter && !trigger.filter(eventData)) {
        return;
      }

      console.log(`[WorkflowEngine] 事件触发工作流: ${workflow.name} (事件: ${trigger.eventName})`);
      await this.executeWorkflow(workflow.id, { trigger: 'event', eventName: trigger.eventName, data: eventData });
    });

    this.eventSubscriptions.set(workflow.id, [unsubscribe]);
    console.log(`[WorkflowEngine] 事件触发器已设置: ${workflow.name} 监听 ${trigger.eventName}`);
  }

  /**
   * 设置 AI 判断触发器
   */
  private setupAITrigger(workflow: Workflow): void {
    const trigger = workflow.trigger as AITrigger;
    const interval = trigger.evaluationInterval || 5 * 60 * 1000; // 默认 5 分钟

    // 定期执行 AI 评估
    const timer = setInterval(async () => {
      if (!workflow.enabled) return;

      try {
        await this.evaluateAICondition(workflow, trigger);
      } catch (error) {
        console.error(`[WorkflowEngine] AI 评估失败:`, error);
      }
    }, interval);

    this.aiEvalTimers.set(workflow.id, timer);
    console.log(`[WorkflowEngine] AI 触发器已设置: ${workflow.name} (间隔: ${interval}ms)`);
  }

  /**
   * 启动主轮询定时器
   *
   * 每分钟检查所有 cron 表达式，匹配则触发执行。
   */
  private startMainPollTimer(): void {
    this.mainPollTimer = setInterval(() => {
      this.checkScheduleTriggers().catch(err => {
        console.error('[WorkflowEngine] 定时触发检查失败:', err);
      });
    }, this.pollInterval);

    console.log(`[WorkflowEngine] 主轮询定时器已启动 (间隔: ${this.pollInterval}ms)`);
  }

  /**
   * 检查所有定时触发器
   */
  private async checkScheduleTriggers(): Promise<void> {
    const now = new Date();

    for (const workflow of this.getEnabledWorkflows()) {
      if (workflow.trigger.type !== TriggerType.Schedule) {
        continue;
      }

      const scheduleTrigger = workflow.trigger as ScheduleTrigger;

      // 跳过有 runAt 的一次性触发
      if (scheduleTrigger.runAt) {
        continue;
      }

      // 检查 cron 表达式是否匹配当前时间
      if (matchesCronExpression(scheduleTrigger.cronExpression, now)) {
        console.log(`[WorkflowEngine] cron 匹配: ${workflow.name} (${scheduleTrigger.cronExpression})`);
        await this.executeWorkflow(workflow.id, {
          trigger: 'schedule',
          cronExpression: scheduleTrigger.cronExpression,
          matchedAt: now.toISOString()
        });
      }
    }
  }

  /**
   * AI 评估条件是否满足
   */
  private async evaluateAICondition(workflow: Workflow, trigger: AITrigger): Promise<void> {
    // 这里使用一个简单的 AI 评估逻辑
    // 实际项目中应该调用真实的 AI 服务
    console.log(`[WorkflowEngine] AI 评估工作流: ${workflow.name}`);

    // TODO: 调用真实 AI 服务进行评估
    // 这里提供一个占位实现，实际应该：
    // 1. 构造评估 prompt
    // 2. 调用 AI 服务
    // 3. 解析 AI 返回的评分
    // 4. 与阈值比较决定是否触发

    // 模拟：如果工作流有条件检查，执行条件检查作为 AI 评估
    if (workflow.conditions && workflow.conditions.length > 0) {
      const allConditionsMet = await this.checkConditions(workflow.conditions);
      if (allConditionsMet) {
        console.log(`[WorkflowEngine] AI 评估通过，触发工作流: ${workflow.name}`);
        await this.executeWorkflow(workflow.id, { trigger: 'ai_evaluation' });
      }
    }
  }

  /**
   * 检查所有条件是否满足
   */
  private async checkConditions(
    conditions: Condition[],
    log?: (message: string) => void
  ): Promise<boolean> {
    for (const condition of conditions) {
      try {
        const result = await condition.check();
        const msg = `条件 "${condition.name}": ${result ? '满足' : '不满足'}`;
        if (log) log(msg);
        else console.log(`[WorkflowEngine] ${msg}`);

        if (!result) {
          return false;
        }
      } catch (error) {
        const msg = `条件 "${condition.name}" 检查失败: ${error instanceof Error ? error.message : String(error)}`;
        if (log) log(msg);
        else console.error(`[WorkflowEngine] ${msg}`);
        return false;
      }
    }
    return true;
  }

  /**
   * 执行单个动作
   */
  private async executeAction(
    action: Action,
    context: WorkflowExecutionContext,
    log: (message: string) => void
  ): Promise<ActionExecutionResult> {
    const startTime = Date.now();

    try {
      // 检查依赖动作是否已执行
      if (action.dependsOn && action.dependsOn.length > 0) {
        for (const depId of action.dependsOn) {
          const depResult = context.previousResults.get(depId);
          if (!depResult) {
            return {
              success: false,
              error: `依赖动作 "${depId}" 尚未执行`
            };
          }
          if (!depResult.success) {
            return {
              success: false,
              error: `依赖动作 "${depId}" 执行失败`
            };
          }
        }
      }

      const result = await action.execute(context);
      result.duration = Date.now() - startTime;
      context.previousResults.set(action.id, result);
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      const result: ActionExecutionResult = {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        duration
      };
      context.previousResults.set(action.id, result);
      return result;
    }
  }

  /**
   * 拓扑排序动作（根据依赖关系排序）
   */
  private topologicalSort(actions: Action[]): Action[] {
    const sorted: Action[] = [];
    const visited = new Set<string>();
    const visiting = new Set<string>();

    const visit = (action: Action) => {
      if (visited.has(action.id)) return;
      if (visiting.has(action.id)) {
        throw new Error(`动作依赖循环检测: ${action.id}`);
      }

      visiting.add(action.id);

      // 先访问依赖项
      if (action.dependsOn) {
        for (const depId of action.dependsOn) {
          const depAction = actions.find(a => a.id === depId);
          if (depAction) {
            visit(depAction);
          }
        }
      }

      visiting.delete(action.id);
      visited.add(action.id);
      sorted.push(action);
    };

    for (const action of actions) {
      visit(action);
    }

    return sorted;
  }

  /**
   * 保存执行历史
   */
  private saveExecutionHistory(record: WorkflowExecutionRecord): void {
    const entry: WorkflowExecutionHistoryEntry = {
      id: record.id,
      workflowId: record.workflowId,
      startedAt: record.startedAt.toISOString(),
      endedAt: record.endedAt?.toISOString(),
      status: record.status,
      triggerReason: record.triggerReason,
      error: record.error,
      logs: [...record.logs]
    };

    this.executionHistory.push(entry);

    // 限制历史记录大小
    if (this.executionHistory.length > this.maxHistorySize) {
      this.executionHistory = this.executionHistory.slice(-this.maxHistorySize);
    }
  }
}

// ============================================================================
// 动作执行辅助工具
// ============================================================================

/**
 * 创建 ToolCall 动作的工厂函数
 *
 * @param id - 动作 ID
 * @param toolName - 工具名称
 * @param args - 工具参数
 * @param description - 动作描述
 */
export function createToolCallAction(
  id: string,
  toolName: string,
  args: Record<string, unknown>,
  description: string,
  dependsOn?: string[]
): Action {
  return {
    id,
    type: ActionType.ToolCall,
    description,
    dependsOn,
    execute: async (context: WorkflowExecutionContext): Promise<ActionExecutionResult> => {
      const tool = context.toolRegistry.getTool(toolName);
      if (!tool) {
        return {
          success: false,
          error: `工具 "${toolName}" 未注册或已禁用`
        };
      }

      try {
        // 尝试使用 Zod schema 解析参数
        let parsedArgs: unknown;
        try {
          parsedArgs = (tool.inputSchema as any).parse?.(args) ?? args;
        } catch {
          parsedArgs = args;
        }

        const result = await tool.execute(parsedArgs as any, {
          userId: 'workflow-engine',
          sessionId: context.workflowId,
          availableTools: context.toolRegistry.getAllTools()
        });

        return {
          success: result.success,
          data: result.data,
          error: result.error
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
 * 创建通知动作的工厂函数
 *
 * @param id - 动作 ID
 * @param title - 通知标题
 * @param content - 通知内容
 * @param description - 动作描述
 * @param dependsOn - 依赖的前置动作
 */
export function createNotificationAction(
  id: string,
  title: string,
  content: string | ((context: WorkflowExecutionContext) => string),
  description: string,
  dependsOn?: string[]
): Action {
  return {
    id,
    type: ActionType.Notification,
    description,
    dependsOn,
    execute: async (context: WorkflowExecutionContext): Promise<ActionExecutionResult> => {
      const message = typeof content === 'function' ? content(context) : content;

      // 通过 EventBus 发布通知事件
      eventBus.emit('workflow:notification', {
        workflowId: context.workflowId,
        type: 'notification',
        title,
        content: message,
        timestamp: new Date().toISOString()
      });

      return {
        success: true,
        data: { title, content: message }
      };
    }
  };
}

/**
 * 创建 AI 调用动作的工厂函数
 *
 * @param id - 动作 ID
 * @param prompt - AI prompt
 * @param description - 动作描述
 * @param dependsOn - 依赖的前置动作
 */
export function createAICallAction(
  id: string,
  prompt: string | ((context: WorkflowExecutionContext) => string),
  description: string,
  dependsOn?: string[]
): Action {
  return {
    id,
    type: ActionType.AICall,
    description,
    dependsOn,
    execute: async (context: WorkflowExecutionContext): Promise<ActionExecutionResult> => {
      const promptText = typeof prompt === 'function' ? prompt(context) : prompt;

      try {
        // 动态导入 AI 服务
        const { callQwenModel } = await import('../../services/AIService');
        const response = await callQwenModel(promptText, 'personal-assistant');

        return {
          success: true,
          data: { response }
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
 * 创建并行执行多个动作的工厂函数
 *
 * @param id - 动作 ID
 * @param actions - 要并行执行的动作列表
 * @param description - 动作描述
 * @param dependsOn - 依赖的前置动作
 */
export function createParallelAction(
  id: string,
  actions: Action[],
  description: string,
  dependsOn?: string[]
): Action {
  return {
    id,
    type: ActionType.Parallel,
    description,
    dependsOn,
    execute: async (context: WorkflowExecutionContext): Promise<ActionExecutionResult> => {
      const results = await Promise.allSettled(
        actions.map(action => action.execute(context))
      );

      const actionResults: Record<string, ActionExecutionResult> = {};
      let allSuccess = true;

      results.forEach((result, index) => {
        const actionId = actions[index].id;
        if (result.status === 'fulfilled') {
          actionResults[actionId] = result.value;
          if (!result.value.success) {
            allSuccess = false;
          }
        } else {
          actionResults[actionId] = {
            success: false,
            error: result.reason instanceof Error ? result.reason.message : String(result.reason)
          };
          allSuccess = false;
        }
      });

      return {
        success: allSuccess,
        data: actionResults
      };
    }
  };
}
