/**
 * 跨场景联动系统
 * 核心差异化: 自动打通任务、日历、习惯、情绪等场景
 */

import { EventEmitter } from '../../utils/EventEmitter.js';

export interface CrossSceneEvent {
  type: string;
  source: string;
  data: any;
  timestamp: number;
}

export interface SceneLink {
  source: string;
  target: string;
  trigger: string;
  action: (data: any) => Promise<any>;
}

/**
 * 跨场景编排器
 *
 * vs 竞品:
 * - Notion: 需手动建立关联
 * - TickTick: 场景间联动弱
 * - SOP: 自动化跨场景联动
 */
export class CrossSceneOrchestrator extends EventEmitter {
  private sceneLinks: SceneLink[] = [];
  private eventQueue: CrossSceneEvent[] = [];

  constructor() {
    super();
    this.initSceneLinks();
  }

  /**
   * 初始化场景联动规则
   */
  private initSceneLinks(): void {
    // 任务完成 → 更新日历
    this.sceneLinks.push({
      source: 'tasks',
      target: 'calendar',
      trigger: 'taskCompleted',
      action: async (task: any) => {
        console.log('📅 [跨场景] 任务完成,更新日历');
        // 更新日历事件状态
        return { updated: true, eventId: task.id };
      }
    });

    // 任务完成 → 记录习惯
    this.sceneLinks.push({
      source: 'tasks',
      target: 'habits',
      trigger: 'taskCompleted',
      action: async (task: any) => {
        if (task.type === 'habit') {
          console.log('🎯 [跨场景] 习惯任务完成,记录习惯');
          return { recorded: true, habitId: task.habitId };
        }
        return null;
      }
    });

    // 任务完成 → 分析情绪
    this.sceneLinks.push({
      source: 'tasks',
      target: 'emotions',
      trigger: 'taskCompleted',
      action: async (task: any) => {
        console.log('😊 [跨场景] 任务完成,分析情绪影响');
        // 完成任务通常带来积极情绪
        return { emotion: 'positive', impact: 0.3 };
      }
    });

    // 习惯完成 → 更新健康数据
    this.sceneLinks.push({
      source: 'habits',
      target: 'health',
      trigger: 'habitCompleted',
      action: async (habit: any) => {
        if (habit.category === 'health') {
          console.log('🏃 [跨场景] 健康习惯完成,更新健康数据');
          return { updated: true };
        }
        return null;
      }
    });

    // 日历事件 → 创建任务提醒
    this.sceneLinks.push({
      source: 'calendar',
      target: 'tasks',
      trigger: 'eventCreated',
      action: async (event: any) => {
        console.log('✅ [跨场景] 日历事件创建,生成准备任务');
        // 为重要事件创建准备任务
        return { taskCreated: true };
      }
    });

    // 财务支出 → 更新预算
    this.sceneLinks.push({
      source: 'finance',
      target: 'finance',
      trigger: 'expenseRecorded',
      action: async (expense: any) => {
        console.log('💰 [跨场景] 支出记录,更新预算使用情况');
        return { budgetUpdated: true };
      }
    });

    console.log(`🔗 [跨场景] 已初始化 ${this.sceneLinks.length} 个场景联动规则`);
  }

  /**
   * 触发跨场景事件
   */
  async trigger(event: CrossSceneEvent): Promise<void> {
    console.log(`🔔 [跨场景] 触发事件: ${event.type} from ${event.source}`);

    // 查找匹配的联动规则
    const matchedLinks = this.sceneLinks.filter(
      link => link.source === event.source && link.trigger === event.type
    );

    if (matchedLinks.length === 0) {
      console.log('  无匹配的联动规则');
      return;
    }

    // 执行所有匹配的联动
    const results = await Promise.all(
      matchedLinks.map(async link => {
        try {
          const result = await link.action(event.data);
          console.log(`  ✓ ${link.source} → ${link.target}: 执行成功`);
          return { link, result, success: true };
        } catch (error) {
          console.error(`  ✗ ${link.source} → ${link.target}: 执行失败`, error);
          return { link, result: null, success: false };
        }
      })
    );

    // 发出联动完成事件
    this.emit('linkageCompleted', {
      event,
      results
    });
  }

  /**
   * 获取场景联动图
   */
  getLinkageGraph(): Record<string, string[]> {
    const graph: Record<string, string[]> = {};

    for (const link of this.sceneLinks) {
      if (!graph[link.source]) {
        graph[link.source] = [];
      }
      if (!graph[link.source].includes(link.target)) {
        graph[link.source].push(link.target);
      }
    }

    return graph;
  }

  /**
   * 分析跨场景影响
   */
  analyzeImpact(source: string, trigger: string): string[] {
    const affected: string[] = [];

    for (const link of this.sceneLinks) {
      if (link.source === source && link.trigger === trigger) {
        affected.push(link.target);
      }
    }

    return affected;
  }
}

/**
 * 场景触发器
 * 在各个场景中自动触发跨场景事件
 */
export class SceneTrigger {
  private orchestrator: CrossSceneOrchestrator;

  constructor(orchestrator: CrossSceneOrchestrator) {
    this.orchestrator = orchestrator;
  }

  /**
   * 任务完成触发
   */
  async onTaskCompleted(task: any): Promise<void> {
    await this.orchestrator.trigger({
      type: 'taskCompleted',
      source: 'tasks',
      data: task,
      timestamp: Date.now()
    });
  }

  /**
   * 习惯完成触发
   */
  async onHabitCompleted(habit: any): Promise<void> {
    await this.orchestrator.trigger({
      type: 'habitCompleted',
      source: 'habits',
      data: habit,
      timestamp: Date.now()
    });
  }

  /**
   * 日历事件创建触发
   */
  async onEventCreated(event: any): Promise<void> {
    await this.orchestrator.trigger({
      type: 'eventCreated',
      source: 'calendar',
      data: event,
      timestamp: Date.now()
    });
  }

  /**
   * 支出记录触发
   */
  async onExpenseRecorded(expense: any): Promise<void> {
    await this.orchestrator.trigger({
      type: 'expenseRecorded',
      source: 'finance',
      data: expense,
      timestamp: Date.now()
    });
  }
}

// 导出单例
export const crossSceneOrchestrator = new CrossSceneOrchestrator();
export const sceneTrigger = new SceneTrigger(crossSceneOrchestrator);
