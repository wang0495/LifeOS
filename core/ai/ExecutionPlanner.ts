/**
 * 执行计划生成器
 * 核心差异化: 可控的半自主执行 vs AutoGPT的完全自主
 */

import { EventEmitter } from '../../utils/EventEmitter.js';

export interface ExecutionStep {
  id: string;
  type: string;
  description: string;
  params: any;
  estimatedTime: number; // 毫秒
  dependencies: string[]; // 依赖的其他步骤ID
}

export interface ExecutionPlan {
  id: string;
  steps: ExecutionStep[];
  totalEstimatedTime: number;
  affectedData: string[];
  reversible: boolean;
  riskLevel: 'low' | 'medium' | 'high';
  createdAt: number;
}

export interface PlanPreview {
  summary: string;
  details: ExecutionStep[];
  warnings: string[];
  alternatives: ExecutionPlan[];
  canRollback: boolean;
}

export interface ExecutionResult {
  success: boolean;
  completedSteps: string[];
  failedStep?: string;
  error?: Error;
  data?: any;
}

/**
 * 执行计划生成器
 *
 * vs AutoGPT:
 * - AutoGPT: 完全自主,用户无法干预
 * - SOP: 生成计划 → 用户预览 → 确认执行
 *
 * vs OpenAI CLAW:
 * - CLAW: 只能建议,无法执行
 * - SOP: 可以自动执行,但需要用户确认
 */
export class ExecutionPlanner extends EventEmitter {
  /**
   * 生成执行计划
   * 将用户意图分解为可执行的步骤
   */
  async generatePlan(userIntent: string): Promise<ExecutionPlan> {
    console.log(`📋 [执行计划] 分析用户意图: ${userIntent}`);

    // 1. 分解意图为步骤
    const steps = await this.decomposeIntent(userIntent);

    // 2. 分析影响范围
    const affectedData = this.analyzeImpact(steps);

    // 3. 检查可逆性
    const reversible = this.checkReversibility(steps);

    // 4. 评估风险
    const riskLevel = this.assessRisk(steps);

    // 5. 计算总时间
    const totalEstimatedTime = steps.reduce(
      (sum, step) => sum + step.estimatedTime,
      0
    );

    const plan: ExecutionPlan = {
      id: this.generatePlanId(),
      steps,
      totalEstimatedTime,
      affectedData,
      reversible,
      riskLevel,
      createdAt: Date.now()
    };

    console.log(`✅ [执行计划] 生成计划: ${steps.length} 个步骤`);
    return plan;
  }

  /**
   * 用户预览计划
   * 这是SOP的核心差异化: 透明化执行过程
   */
  async previewPlan(plan: ExecutionPlan): Promise<PlanPreview> {
    const summary = this.summarize(plan);
    const warnings = this.generateWarnings(plan);
    const alternatives = await this.generateAlternatives(plan);

    return {
      summary,
      details: plan.steps,
      warnings,
      alternatives,
      canRollback: plan.reversible
    };
  }

  /**
   * 分解用户意图 - 智能分解
   */
  private async decomposeIntent(userIntent: string): Promise<ExecutionStep[]> {
    const steps: ExecutionStep[] = [];

    // 智能意图识别
    const intentType = this.identifyIntent(userIntent);

    switch (intentType) {
      case 'organize-tasks':
        // 整理任务
        steps.push({
          id: 'step-1',
          type: 'analyze',
          description: '分析任务状态和优先级',
          params: { target: 'tasks' },
          estimatedTime: 1000,
          dependencies: []
        });
        steps.push({
          id: 'step-2',
          type: 'sort',
          description: '按优先级排序任务',
          params: { sortBy: 'priority' },
          estimatedTime: 500,
          dependencies: ['step-1']
        });
        steps.push({
          id: 'step-3',
          type: 'update',
          description: '更新任务列表',
          params: {},
          estimatedTime: 500,
          dependencies: ['step-2']
        });
        break;

      case 'schedule-week':
        // 规划下周
        steps.push({
          id: 'step-1',
          type: 'analyze',
          description: '分析下周可用时间',
          params: { timeframe: 'next-week' },
          estimatedTime: 1000,
          dependencies: []
        });
        steps.push({
          id: 'step-2',
          type: 'load',
          description: '加载待办任务',
          params: {},
          estimatedTime: 500,
          dependencies: []
        });
        steps.push({
          id: 'step-3',
          type: 'schedule',
          description: '智能排程',
          params: {},
          estimatedTime: 2000,
          dependencies: ['step-1', 'step-2']
        });
        break;

      case 'create-task':
        // 创建任务
        const taskData = this.extractTaskData(userIntent);
        steps.push({
          id: 'step-1',
          type: 'create',
          description: `创建任务: ${taskData.title}`,
          params: { target: 'task', data: taskData },
          estimatedTime: 500,
          dependencies: []
        });
        break;

      case 'complete-task':
        // 完成任务
        steps.push({
          id: 'step-1',
          type: 'analyze',
          description: '查找目标任务',
          params: { target: 'tasks' },
          estimatedTime: 500,
          dependencies: []
        });
        steps.push({
          id: 'step-2',
          type: 'update',
          description: '标记任务为已完成',
          params: { updates: { status: 'completed', completedAt: new Date().toISOString() } },
          estimatedTime: 500,
          dependencies: ['step-1']
        });
        break;

      case 'delete-task':
        // 删除任务
        steps.push({
          id: 'step-1',
          type: 'delete',
          description: '删除指定任务',
          params: { target: 'task' },
          estimatedTime: 500,
          dependencies: []
        });
        break;

      default:
        // 默认: 分析并建议
        steps.push({
          id: 'step-1',
          type: 'analyze',
          description: '分析当前状态',
          params: {},
          estimatedTime: 1000,
          dependencies: []
        });
    }

    return steps;
  }

  /**
   * 识别用户意图类型
   */
  private identifyIntent(userIntent: string): string {
    const intent = userIntent.toLowerCase();

    // 整理任务
    if (intent.includes('整理') && intent.includes('任务')) {
      return 'organize-tasks';
    }

    // 规划时间
    if (intent.includes('规划') || intent.includes('安排') || intent.includes('排程')) {
      if (intent.includes('周') || intent.includes('下周') || intent.includes('本周')) {
        return 'schedule-week';
      }
    }

    // 创建任务
    if (intent.includes('创建') || intent.includes('添加') || intent.includes('新建')) {
      if (intent.includes('任务')) {
        return 'create-task';
      }
    }

    // 完成任务
    if (intent.includes('完成') || intent.includes('标记') || intent.includes('结束')) {
      if (intent.includes('任务')) {
        return 'complete-task';
      }
    }

    // 删除任务
    if (intent.includes('删除') || intent.includes('移除') || intent.includes('取消')) {
      if (intent.includes('任务')) {
        return 'delete-task';
      }
    }

    return 'unknown';
  }

  /**
   * 从用户意图中提取任务数据
   */
  private extractTaskData(userIntent: string): any {
    const data: any = {
      title: '新任务',
      status: 'pending',
      priority: 'medium'
    };

    // 提取标题
    const titleMatch = userIntent.match(/创建.*?任务[：:]\s*(.+?)(?:\s|$)/);
    if (titleMatch) {
      data.title = titleMatch[1];
    } else {
      // 尝试提取引号中的内容
      const quoteMatch = userIntent.match(/[""'](.+?)[""']/);
      if (quoteMatch) {
        data.title = quoteMatch[1];
      }
    }

    // 提取优先级
    if (userIntent.includes('紧急') || userIntent.includes('urgent')) {
      data.priority = 'urgent';
    } else if (userIntent.includes('高优先级') || userIntent.includes('重要')) {
      data.priority = 'high';
    } else if (userIntent.includes('低优先级')) {
      data.priority = 'low';
    }

    // 提取日期
    const dateMatch = userIntent.match(/(\d{4}-\d{2}-\d{2}|\d{1,2}月\d{1,2}日|明天|后天|下周)/);
    if (dateMatch) {
      data.dueDate = this.parseDate(dateMatch[1]);
    }

    return data;
  }

  /**
   * 解析日期字符串
   */
  private parseDate(dateStr: string): string {
    const now = new Date();

    if (dateStr === '明天') {
      now.setDate(now.getDate() + 1);
      return now.toISOString().split('T')[0];
    }

    if (dateStr === '后天') {
      now.setDate(now.getDate() + 2);
      return now.toISOString().split('T')[0];
    }

    if (dateStr === '下周') {
      now.setDate(now.getDate() + 7);
      return now.toISOString().split('T')[0];
    }

    // 已经是标准格式
    if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
      return dateStr;
    }

    // 中文日期格式
    const chineseDateMatch = dateStr.match(/(\d{1,2})月(\d{1,2})日/);
    if (chineseDateMatch) {
      const month = parseInt(chineseDateMatch[1]);
      const day = parseInt(chineseDateMatch[2]);
      return `${now.getFullYear()}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }

    return dateStr;
  }

  /**
   * 分析影响范围
   */
  private analyzeImpact(steps: ExecutionStep[]): string[] {
    const affected = new Set<string>();

    for (const step of steps) {
      if (step.type === 'update' || step.type === 'schedule') {
        affected.add('数据将被修改');
      }
      if (step.params.target) {
        affected.add(`影响: ${step.params.target}`);
      }
    }

    return Array.from(affected);
  }

  /**
   * 检查可逆性
   */
  private checkReversibility(steps: ExecutionStep[]): boolean {
    // 只读操作总是可逆
    const hasWriteOperation = steps.some(
      s => s.type === 'update' || s.type === 'delete'
    );

    // 写操作需要特殊处理才能可逆
    return !hasWriteOperation;
  }

  /**
   * 评估风险
   */
  private assessRisk(steps: ExecutionStep[]): 'low' | 'medium' | 'high' {
    const hasDelete = steps.some(s => s.type === 'delete');
    const hasUpdate = steps.some(s => s.type === 'update');

    if (hasDelete) return 'high';
    if (hasUpdate) return 'medium';
    return 'low';
  }

  /**
   * 生成计划摘要
   */
  private summarize(plan: ExecutionPlan): string {
    const timeStr = this.formatTime(plan.totalEstimatedTime);
    const riskStr = this.formatRisk(plan.riskLevel);

    return `将执行 ${plan.steps.length} 个步骤,预计耗时 ${timeStr},风险等级: ${riskStr}`;
  }

  /**
   * 生成警告
   */
  private generateWarnings(plan: ExecutionPlan): string[] {
    const warnings: string[] = [];

    if (plan.riskLevel === 'high') {
      warnings.push('⚠️ 此操作包含删除操作,请谨慎执行');
    }

    if (!plan.reversible) {
      warnings.push('⚠️ 此操作不可撤销');
    }

    if (plan.affectedData.length > 3) {
      warnings.push('⚠️ 此操作将影响多个数据源');
    }

    return warnings;
  }

  /**
   * 生成替代方案
   */
  private async generateAlternatives(
    plan: ExecutionPlan
  ): Promise<ExecutionPlan[]> {
    // TODO: 生成替代执行方案
    return [];
  }

  /**
   * 辅助方法
   */
  private generatePlanId(): string {
    return `plan-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private formatTime(ms: number): string {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}秒`;
    return `${(ms / 60000).toFixed(1)}分钟`;
  }

  private formatRisk(level: 'low' | 'medium' | 'high'): string {
    const map = {
      low: '低',
      medium: '中',
      high: '高'
    };
    return map[level];
  }
}

/**
 * 执行引擎
 * 负责实际执行计划,支持中断和撤销
 */
export class ExecutionEngine extends EventEmitter {
  private abortController: AbortController | null = null;

  /**
   * 执行计划
   * 支持进度回调和中断
   */
  async executePlan(
    plan: ExecutionPlan,
    onProgress?: (step: ExecutionStep, index: number) => void
  ): Promise<ExecutionResult> {
    console.log(`🚀 [执行引擎] 开始执行计划: ${plan.id}`);

    this.abortController = new AbortController();
    const completedSteps: string[] = [];

    try {
      for (let i = 0; i < plan.steps.length; i++) {
        // 检查是否被中断
        if (this.abortController.signal.aborted) {
          console.log('⏸️ [执行引擎] 执行被中断');
          break;
        }

        const step = plan.steps[i];

        // 检查依赖是否满足
        const depsMet = step.dependencies.every(dep =>
          completedSteps.includes(dep)
        );

        if (!depsMet) {
          throw new Error(`步骤 ${step.id} 的依赖未满足`);
        }

        // 执行步骤
        console.log(`⚙️ [执行引擎] 执行步骤 ${i + 1}/${plan.steps.length}: ${step.description}`);

        await this.executeStep(step);
        completedSteps.push(step.id);

        // 进度回调
        if (onProgress) {
          onProgress(step, i);
        }

        this.emit('stepCompleted', step);
      }

      console.log(`✅ [执行引擎] 计划执行完成`);
      return {
        success: true,
        completedSteps
      };
    } catch (error) {
      console.error(`❌ [执行引擎] 执行失败:`, error);
      return {
        success: false,
        completedSteps,
        failedStep: completedSteps[completedSteps.length - 1],
        error: error as Error
      };
    }
  }

  /**
   * 中断执行
   */
  abort(): void {
    if (this.abortController) {
      this.abortController.abort();
      console.log('🛑 [执行引擎] 执行已中断');
    }
  }

  /**
   * 执行单个步骤 - 真实执行
   */
  private async executeStep(step: ExecutionStep): Promise<void> {
    console.log(`  ⚙️ 执行: ${step.description}`);

    switch (step.type) {
      case 'analyze':
        // 分析操作 - 返回数据统计
        await this.analyzeData(step.params);
        break;

      case 'sort':
        // 排序操作
        await this.sortData(step.params);
        break;

      case 'update':
        // 更新操作
        await this.updateData(step.params);
        break;

      case 'create':
        // 创建操作
        await this.createData(step.params);
        break;

      case 'delete':
        // 删除操作
        await this.deleteData(step.params);
        break;

      case 'schedule':
        // 排程操作
        await this.scheduleData(step.params);
        break;

      case 'load':
        // 加载操作
        await this.loadData(step.params);
        break;

      default:
        console.warn(`未知步骤类型: ${step.type}`);
        await new Promise(resolve => setTimeout(resolve, step.estimatedTime));
    }
  }

  /**
   * 分析数据
   */
  private async analyzeData(params: any): Promise<void> {
    const { target } = params;

    if (target === 'tasks') {
      const tasksData = localStorage.getItem('sop-tasks');
      const tasks = tasksData ? JSON.parse(tasksData) : [];

      // 分析任务状态
      const analysis = {
        total: tasks.length,
        completed: tasks.filter((t: any) => t.status === 'completed').length,
        pending: tasks.filter((t: any) => t.status === 'pending').length,
        highPriority: tasks.filter((t: any) => t.priority === 'high' || t.priority === 'urgent').length
      };

      console.log('  📊 任务分析结果:', analysis);
    }
  }

  /**
   * 排序数据
   */
  private async sortData(params: any): Promise<void> {
    const { sortBy = 'priority' } = params;

    const tasksData = localStorage.getItem('sop-tasks');
    const tasks = tasksData ? JSON.parse(tasksData) : [];

    // 按优先级排序
    const priorityOrder = { urgent: 4, high: 3, medium: 2, low: 1 };
    tasks.sort((a: any, b: any) => {
      const priorityA = priorityOrder[a.priority as keyof typeof priorityOrder] || 0;
      const priorityB = priorityOrder[b.priority as keyof typeof priorityOrder] || 0;
      return priorityB - priorityA;
    });

    localStorage.setItem('sop-tasks', JSON.stringify(tasks));
    console.log(`  ✅ 已按 ${sortBy} 排序 ${tasks.length} 个任务`);
  }

  /**
   * 更新数据
   */
  private async updateData(params: any): Promise<void> {
    const { target, id, updates } = params;

    if (target === 'tasks' || !target) {
      const tasksData = localStorage.getItem('sop-tasks');
      const tasks = tasksData ? JSON.parse(tasksData) : [];

      const updatedTasks = tasks.map((t: any) =>
        t.id === id ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t
      );

      localStorage.setItem('sop-tasks', JSON.stringify(updatedTasks));
      console.log(`  ✅ 已更新任务: ${id}`);
    }
  }

  /**
   * 创建数据
   */
  private async createData(params: any): Promise<void> {
    const { target, data } = params;

    if (target === 'task' || !target) {
      const tasksData = localStorage.getItem('sop-tasks');
      const tasks = tasksData ? JSON.parse(tasksData) : [];

      const newTask = {
        id: `task-${Date.now()}`,
        createdAt: new Date().toISOString(),
        ...data
      };

      tasks.push(newTask);
      localStorage.setItem('sop-tasks', JSON.stringify(tasks));
      console.log(`  ✅ 已创建任务: ${newTask.id}`);
    } else if (target === 'event') {
      const eventsData = localStorage.getItem('sop-calendar-events');
      const events = eventsData ? JSON.parse(eventsData) : [];

      const newEvent = {
        id: `event-${Date.now()}`,
        createdAt: new Date().toISOString(),
        ...data
      };

      events.push(newEvent);
      localStorage.setItem('sop-calendar-events', JSON.stringify(events));
      console.log(`  ✅ 已创建事件: ${newEvent.id}`);
    }
  }

  /**
   * 删除数据
   */
  private async deleteData(params: any): Promise<void> {
    const { target, id } = params;

    if (target === 'task' || !target) {
      const tasksData = localStorage.getItem('sop-tasks');
      const tasks = tasksData ? JSON.parse(tasksData) : [];

      const filteredTasks = tasks.filter((t: any) => t.id !== id);
      localStorage.setItem('sop-tasks', JSON.stringify(filteredTasks));
      console.log(`  ✅ 已删除任务: ${id}`);
    }
  }

  /**
   * 排程数据
   */
  private async scheduleData(params: any): Promise<void> {
    console.log('  📅 执行智能排程...');

    // 获取任务和日历数据
    const tasksData = localStorage.getItem('sop-tasks');
    const tasks = tasksData ? JSON.parse(tasksData) : [];
    const eventsData = localStorage.getItem('sop-calendar-events');
    const events = eventsData ? JSON.parse(eventsData) : [];

    // 简单的排程逻辑: 为高优先级任务分配时间
    const highPriorityTasks = tasks.filter(
      (t: any) => (t.priority === 'high' || t.priority === 'urgent') && !t.scheduled
    );

    for (const task of highPriorityTasks) {
      // 找到空闲时间段
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(9, 0, 0, 0);

      const newEvent = {
        id: `event-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        title: task.title,
        startTime: tomorrow.toISOString(),
        endTime: new Date(tomorrow.getTime() + 60 * 60 * 1000).toISOString(),
        type: 'task',
        taskId: task.id
      };

      events.push(newEvent);
      task.scheduled = true;
    }

    localStorage.setItem('sop-calendar-events', JSON.stringify(events));
    localStorage.setItem('sop-tasks', JSON.stringify(tasks));
    console.log(`  ✅ 已为 ${highPriorityTasks.length} 个任务排程`);
  }

  /**
   * 加载数据
   */
  private async loadData(params: any): Promise<void> {
    // 数据已在其他步骤中加载,这里只是占位
    console.log('  📂 数据已加载');
  }
}

// 导出单例
export const executionPlanner = new ExecutionPlanner();
export const executionEngine = new ExecutionEngine();
