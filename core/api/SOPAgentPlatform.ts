/**
 * SOP 智能体平台接口
 * 核心差异化: SOP不是通用智能体,而是场景化智能体平台
 *
 * vs OpenAI CLAW:
 * - CLAW: 通用对话智能体,无场景数据
 * - SOP: 场景化智能体平台,提供丰富的生活场景数据和能力
 *
 * vs AutoGPT:
 * - AutoGPT: 自主智能体,但缺乏实际应用场景
 * - SOP: 提供真实的生活管理场景,让智能体真正有用
 */

import { EventEmitter } from '../../utils/EventEmitter.js';

// ============================================================================
// 核心类型定义
// ============================================================================

/**
 * 智能体能力定义
 */
export interface AgentCapability {
  name: string;
  description: string;
  inputSchema: any;  // JSON Schema
  outputSchema: any; // JSON Schema
}

/**
 * 智能体请求
 */
export interface AgentRequest {
  agentId: string;
  action: string;
  params: any;
  context?: AgentContext;
}

/**
 * 智能体上下文
 */
export interface AgentContext {
  userId?: string;
  sessionId?: string;
  scene?: string;  // 当前场景
  history?: any[]; // 历史记录
  preferences?: any; // 用户偏好
}

/**
 * 智能体响应
 */
export interface AgentResponse {
  success: boolean;
  data?: any;
  error?: string;
  metadata?: {
    executionTime: number;
    tokensUsed?: number;
    model?: string;
  };
}

/**
 * 场景数据接口
 */
export interface SceneData {
  type: string;
  data: any;
  timestamp: number;
  metadata?: any;
}

// ============================================================================
// SOP 智能体平台核心类
// ============================================================================

/**
 * SOP智能体平台
 *
 * 核心价值:
 * 1. 提供丰富的生活场景数据(任务、日历、习惯、财务等)
 * 2. 提供场景化能力(创建任务、安排日程、记录习惯等)
 * 3. 让其他智能体可以调用这些数据和能力
 * 4. 实现智能体间的协作
 */
export class SOPAgentPlatform extends EventEmitter {
  private static instance: SOPAgentPlatform;
  private capabilities: Map<string, AgentCapability> = new Map();
  private sceneDataProviders: Map<string, () => Promise<SceneData>> = new Map();
  private registeredAgents: Map<string, any> = new Map();

  private constructor() {
    super();
    this.initCapabilities();
    this.initSceneDataProviders();
  }

  static getInstance(): SOPAgentPlatform {
    if (!SOPAgentPlatform.instance) {
      SOPAgentPlatform.instance = new SOPAgentPlatform();
    }
    return SOPAgentPlatform.instance;
  }

  // ==========================================================================
  // 核心差异化: 场景化能力
  // ==========================================================================

  /**
   * 初始化SOP的核心能力
   * 这些是通用智能体没有的
   */
  private initCapabilities(): void {
    // 任务管理能力
    this.registerCapability({
      name: 'task.create',
      description: '创建新任务',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          dueDate: { type: 'string' },
          priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
          tags: { type: 'array', items: { type: 'string' } }
        },
        required: ['title']
      },
      outputSchema: {
        type: 'object',
        properties: {
          taskId: { type: 'string' },
          success: { type: 'boolean' }
        }
      }
    });

    this.registerCapability({
      name: 'task.list',
      description: '获取任务列表',
      inputSchema: {
        type: 'object',
        properties: {
          status: { type: 'string' },
          priority: { type: 'string' },
          limit: { type: 'number' }
        }
      },
      outputSchema: {
        type: 'object',
        properties: {
          tasks: { type: 'array' },
          total: { type: 'number' }
        }
      }
    });

    this.registerCapability({
      name: 'task.complete',
      description: '完成任务',
      inputSchema: {
        type: 'object',
        properties: {
          taskId: { type: 'string' }
        },
        required: ['taskId']
      },
      outputSchema: {
        type: 'object',
        properties: {
          success: { type: 'boolean' }
        }
      }
    });

    // 日历管理能力
    this.registerCapability({
      name: 'calendar.create',
      description: '创建日历事件',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          startTime: { type: 'string' },
          endTime: { type: 'string' },
          location: { type: 'string' },
          attendees: { type: 'array', items: { type: 'string' } }
        },
        required: ['title', 'startTime']
      },
      outputSchema: {
        type: 'object',
        properties: {
          eventId: { type: 'string' },
          success: { type: 'boolean' }
        }
      }
    });

    this.registerCapability({
      name: 'calendar.query',
      description: '查询日历事件',
      inputSchema: {
        type: 'object',
        properties: {
          startDate: { type: 'string' },
          endDate: { type: 'string' }
        }
      },
      outputSchema: {
        type: 'object',
        properties: {
          events: { type: 'array' }
        }
      }
    });

    // 习惯管理能力
    this.registerCapability({
      name: 'habit.record',
      description: '记录习惯完成',
      inputSchema: {
        type: 'object',
        properties: {
          habitId: { type: 'string' },
          date: { type: 'string' },
          note: { type: 'string' }
        },
        required: ['habitId']
      },
      outputSchema: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          streak: { type: 'number' }
        }
      }
    });

    this.registerCapability({
      name: 'habit.stats',
      description: '获取习惯统计',
      inputSchema: {
        type: 'object',
        properties: {
          habitId: { type: 'string' },
          period: { type: 'string', enum: ['week', 'month', 'year'] }
        }
      },
      outputSchema: {
        type: 'object',
        properties: {
          completionRate: { type: 'number' },
          streak: { type: 'number' },
          history: { type: 'array' }
        }
      }
    });

    // 财务管理能力
    this.registerCapability({
      name: 'finance.record',
      description: '记录财务交易',
      inputSchema: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['income', 'expense'] },
          amount: { type: 'number' },
          category: { type: 'string' },
          description: { type: 'string' },
          date: { type: 'string' }
        },
        required: ['type', 'amount', 'category']
      },
      outputSchema: {
        type: 'object',
        properties: {
          transactionId: { type: 'string' },
          success: { type: 'boolean' }
        }
      }
    });

    this.registerCapability({
      name: 'finance.analyze',
      description: '分析财务数据',
      inputSchema: {
        type: 'object',
        properties: {
          period: { type: 'string' },
          groupBy: { type: 'string' }
        }
      },
      outputSchema: {
        type: 'object',
        properties: {
          totalIncome: { type: 'number' },
          totalExpense: { type: 'number' },
          categories: { type: 'object' }
        }
      }
    });

    // 情绪记录能力
    this.registerCapability({
      name: 'emotion.record',
      description: '记录情绪状态',
      inputSchema: {
        type: 'object',
        properties: {
          emotion: { type: 'string' },
          intensity: { type: 'number', minimum: 1, maximum: 10 },
          note: { type: 'string' },
          triggers: { type: 'array', items: { type: 'string' } }
        },
        required: ['emotion']
      },
      outputSchema: {
        type: 'object',
        properties: {
          success: { type: 'boolean' }
        }
      }
    });

    // 跨场景分析能力
    this.registerCapability({
      name: 'analysis.crossScene',
      description: '跨场景综合分析',
      inputSchema: {
        type: 'object',
        properties: {
          scenes: { type: 'array', items: { type: 'string' } },
          period: { type: 'string' }
        }
      },
      outputSchema: {
        type: 'object',
        properties: {
          insights: { type: 'array' },
          correlations: { type: 'array' },
          recommendations: { type: 'array' }
        }
      }
    });

    console.log(`✅ [SOP平台] 已注册 ${this.capabilities.size} 个核心能力`);
  }

  /**
   * 初始化场景数据提供者
   * 这是SOP的核心差异化: 提供真实的生活场景数据
   */
  private initSceneDataProviders(): void {
    // 任务数据
    this.sceneDataProviders.set('tasks', async () => ({
      type: 'tasks',
      data: await this.getTasksData(),
      timestamp: Date.now()
    }));

    // 日历数据
    this.sceneDataProviders.set('calendar', async () => ({
      type: 'calendar',
      data: await this.getCalendarData(),
      timestamp: Date.now()
    }));

    // 习惯数据
    this.sceneDataProviders.set('habits', async () => ({
      type: 'habits',
      data: await this.getHabitsData(),
      timestamp: Date.now()
    }));

    // 财务数据
    this.sceneDataProviders.set('finance', async () => ({
      type: 'finance',
      data: await this.getFinanceData(),
      timestamp: Date.now()
    }));

    // 情绪数据
    this.sceneDataProviders.set('emotions', async () => ({
      type: 'emotions',
      data: await this.getEmotionsData(),
      timestamp: Date.now()
    }));

    console.log(`✅ [SOP平台] 已注册 ${this.sceneDataProviders.size} 个场景数据提供者`);
  }

  // ==========================================================================
  // 公共API: 智能体调用接口
  // ==========================================================================

  /**
   * 注册能力
   */
  registerCapability(capability: AgentCapability): void {
    this.capabilities.set(capability.name, capability);
    this.emit('capabilityRegistered', capability);
  }

  /**
   * 获取所有可用能力
   * 其他智能体可以查询SOP提供的能力
   */
  getCapabilities(): AgentCapability[] {
    return Array.from(this.capabilities.values());
  }

  /**
   * 执行能力
   * 这是其他智能体调用SOP的主要接口
   */
  async executeCapability(request: AgentRequest): Promise<AgentResponse> {
    const startTime = Date.now();

    try {
      // 验证能力是否存在
      const capability = this.capabilities.get(request.action);
      if (!capability) {
        return {
          success: false,
          error: `能力 ${request.action} 不存在`,
          metadata: { executionTime: Date.now() - startTime }
        };
      }

      // 执行能力
      const result = await this.executeAction(request.action, request.params, request.context);

      return {
        success: true,
        data: result,
        metadata: {
          executionTime: Date.now() - startTime
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '执行失败',
        metadata: { executionTime: Date.now() - startTime }
      };
    }
  }

  /**
   * 获取场景数据
   * 其他智能体可以获取SOP的场景数据
   */
  async getSceneData(scene: string): Promise<SceneData> {
    const provider = this.sceneDataProviders.get(scene);
    if (!provider) {
      throw new Error(`场景 ${scene} 不存在`);
    }
    return provider();
  }

  /**
   * 获取所有场景数据
   * 提供完整的生活场景数据给智能体
   */
  async getAllSceneData(): Promise<Record<string, SceneData>> {
    const data: Record<string, SceneData> = {};

    for (const [scene, provider] of this.sceneDataProviders) {
      data[scene] = await provider();
    }

    return data;
  }

  /**
   * 注册外部智能体
   * 允许其他智能体接入SOP平台
   */
  registerAgent(agentId: string, agent: any): void {
    this.registeredAgents.set(agentId, agent);
    this.emit('agentRegistered', { agentId, agent });
    console.log(`🤖 [SOP平台] 智能体 ${agentId} 已注册`);
  }

  /**
   * 智能体间协作
   * 允许智能体之间协作完成任务
   */
  async collaborate(
    initiatorAgentId: string,
    targetAgentId: string,
    task: any
  ): Promise<any> {
    const initiator = this.registeredAgents.get(initiatorAgentId);
    const target = this.registeredAgents.get(targetAgentId);

    if (!initiator || !target) {
      throw new Error('智能体未注册');
    }

    // 执行协作任务
    console.log(`🤝 [SOP平台] 智能体协作: ${initiatorAgentId} → ${targetAgentId}`);

    // TODO: 实现具体的协作逻辑
    return { success: true };
  }

  // ==========================================================================
  // 私有方法: 实际执行逻辑
  // ==========================================================================

  private async executeAction(action: string, params: any, context?: AgentContext): Promise<any> {
    // 根据action执行对应的操作
    switch (action) {
      case 'task.create':
        return this.createTask(params);
      case 'task.list':
        return this.listTasks(params);
      case 'task.complete':
        return this.completeTask(params);
      case 'calendar.create':
        return this.createCalendarEvent(params);
      case 'calendar.query':
        return this.queryCalendar(params);
      case 'habit.record':
        return this.recordHabit(params);
      case 'habit.stats':
        return this.getHabitStats(params);
      case 'finance.record':
        return this.recordFinance(params);
      case 'finance.analyze':
        return this.analyzeFinance(params);
      case 'emotion.record':
        return this.recordEmotion(params);
      case 'analysis.crossScene':
        return this.crossSceneAnalysis(params);
      default:
        throw new Error(`未实现的操作: ${action}`);
    }
  }

  // 实际操作方法(占位,需要连接真实数据源)
  private async createTask(params: any): Promise<any> {
    console.log('📝 [SOP平台] 创建任务:', params);
    // TODO: 连接真实的任务管理服务
    return { taskId: `task-${Date.now()}`, success: true };
  }

  private async listTasks(params: any): Promise<any> {
    console.log('📋 [SOP平台] 获取任务列表:', params);
    // TODO: 从真实数据源获取
    return { tasks: [], total: 0 };
  }

  private async completeTask(params: any): Promise<any> {
    console.log('✅ [SOP平台] 完成任务:', params);
    return { success: true };
  }

  private async createCalendarEvent(params: any): Promise<any> {
    console.log('📅 [SOP平台] 创建日历事件:', params);
    return { eventId: `event-${Date.now()}`, success: true };
  }

  private async queryCalendar(params: any): Promise<any> {
    console.log('📆 [SOP平台] 查询日历:', params);
    return { events: [] };
  }

  private async recordHabit(params: any): Promise<any> {
    console.log('🎯 [SOP平台] 记录习惯:', params);
    return { success: true, streak: 1 };
  }

  private async getHabitStats(params: any): Promise<any> {
    console.log('📊 [SOP平台] 获取习惯统计:', params);
    return { completionRate: 0.8, streak: 7, history: [] };
  }

  private async recordFinance(params: any): Promise<any> {
    console.log('💰 [SOP平台] 记录财务:', params);
    return { transactionId: `txn-${Date.now()}`, success: true };
  }

  private async analyzeFinance(params: any): Promise<any> {
    console.log('📈 [SOP平台] 分析财务:', params);
    return { totalIncome: 0, totalExpense: 0, categories: {} };
  }

  private async recordEmotion(params: any): Promise<any> {
    console.log('😊 [SOP平台] 记录情绪:', params);
    return { success: true };
  }

  private async crossSceneAnalysis(params: any): Promise<any> {
    console.log('🔍 [SOP平台] 跨场景分析:', params);
    return { insights: [], correlations: [], recommendations: [] };
  }

  // 数据获取方法(占位)
  private async getTasksData(): Promise<any> {
    return { tasks: [] };
  }

  private async getCalendarData(): Promise<any> {
    return { events: [] };
  }

  private async getHabitsData(): Promise<any> {
    return { habits: [] };
  }

  private async getFinanceData(): Promise<any> {
    return { transactions: [] };
  }

  private async getEmotionsData(): Promise<any> {
    return { emotions: [] };
  }
}

// 导出单例
export const sopAgentPlatform = new SOPAgentPlatform();
