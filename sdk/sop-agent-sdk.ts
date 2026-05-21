/**
 * SOP 智能体SDK
 * 让其他智能体可以轻松接入和使用SOP平台
 */

import { SOPAgentPlatform, AgentRequest, AgentResponse, SceneData } from '../core/api/SOPAgentPlatform';

/**
 * SOP客户端配置
 */
export interface SOPClientConfig {
  apiKey?: string;  // API密钥(可选,用于认证)
  baseUrl?: string; // API地址(可选,用于远程调用)
  timeout?: number; // 超时时间
}

/**
 * SOP智能体客户端
 *
 * 使用示例:
 * ```typescript
 * const client = new SOPAgentClient();
 *
 * // 创建任务
 * const result = await client.task.create({
 *   title: '完成报告',
 *   priority: 'high'
 * });
 *
 * // 获取场景数据
 * const tasks = await client.getSceneData('tasks');
 * ```
 */
export class SOPAgentClient {
  private platform: SOPAgentPlatform;
  private config: SOPClientConfig;

  constructor(config?: SOPClientConfig) {
    this.platform = SOPAgentPlatform.getInstance();
    this.config = config || {};
  }

  // ==========================================================================
  // 任务管理API
  // ==========================================================================

  get task() {
    return {
      /**
       * 创建任务
       */
      create: async (params: {
        title: string;
        description?: string;
        dueDate?: string;
        priority?: 'low' | 'medium' | 'high' | 'urgent';
        tags?: string[];
      }): Promise<AgentResponse> => {
        return this.execute('task.create', params);
      },

      /**
       * 获取任务列表
       */
      list: async (params?: {
        status?: string;
        priority?: string;
        limit?: number;
      }): Promise<AgentResponse> => {
        return this.execute('task.list', params || {});
      },

      /**
       * 完成任务
       */
      complete: async (taskId: string): Promise<AgentResponse> => {
        return this.execute('task.complete', { taskId });
      }
    };
  }

  // ==========================================================================
  // 日历管理API
  // ==========================================================================

  get calendar() {
    return {
      /**
       * 创建日程
       */
      create: async (params: {
        title: string;
        startTime: string;
        endTime: string;
        description?: string;
        location?: string;
      }): Promise<AgentResponse> => {
        return this.execute('calendar.create', params);
      },

      /**
       * 查询日程
       */
      query: async (params?: {
        startDate?: string;
        endDate?: string;
        limit?: number;
      }): Promise<AgentResponse> => {
        return this.execute('calendar.query', params || {});
      }
    };
  }

  // ==========================================================================
  // 习惯追踪API
  // ==========================================================================

  get habit() {
    return {
      /**
       * 记录习惯
       */
      record: async (params: {
        habitId: string;
        date: string;
        completed: boolean;
        note?: string;
      }): Promise<AgentResponse> => {
        return this.execute('habit.record', params);
      },

      /**
       * 获取习惯统计
       */
      stats: async (habitId?: string): Promise<AgentResponse> => {
        return this.execute('habit.stats', { habitId });
      }
    };
  }

  // ==========================================================================
  // 财务管理API
  // ==========================================================================

  get finance() {
    return {
      /**
       * 记录交易
       */
      record: async (params: {
        type: 'income' | 'expense';
        amount: number;
        category: string;
        description?: string;
        date?: string;
      }): Promise<AgentResponse> => {
        return this.execute('finance.record', params);
      },

      /**
       * 财务分析
       */
      analyze: async (params?: {
        startDate?: string;
        endDate?: string;
        groupBy?: 'day' | 'week' | 'month';
      }): Promise<AgentResponse> => {
        return this.execute('finance.analyze', params || {});
      }
    };
  }

  // ==========================================================================
  // 情绪记录API
  // ==========================================================================

  get emotion() {
    return {
      /**
       * 记录情绪
       */
      record: async (params: {
        mood: number;
        emotions?: string[];
        note?: string;
        date?: string;
      }): Promise<AgentResponse> => {
        return this.execute('emotion.record', params);
      }
    };
  }

  // ==========================================================================
  // 场景数据API
  // ==========================================================================

  /**
   * 获取场景数据
   */
  async getSceneData(scene: string): Promise<SceneData> {
    return this.platform.getSceneData(scene);
  }

  /**
   * 跨场景分析
   */
  async crossSceneAnalysis(params: {
    scenes: string[];
    analysisType: string;
  }): Promise<AgentResponse> {
    return this.execute('analysis.crossScene', params);
  }

  // ==========================================================================
  // 核心方法
  // ==========================================================================

  /**
   * 执行能力
   */
  private async execute(action: string, params: any): Promise<AgentResponse> {
    const request: AgentRequest = {
      action,
      params,
      context: {
        timestamp: new Date().toISOString(),
        source: 'sdk'
      }
    };

    return this.platform.executeCapability(request);
  }
}

// 默认导出
export default SOPAgentClient;
