/**
 * 场景感知AI系统
 * 核心差异化: AI自动理解当前场景,无需用户每次描述上下文
 */

import { EventEmitter } from '../../utils/EventEmitter.js';

export type Scene =
  | 'tasks'
  | 'calendar'
  | 'habits'
  | 'finance'
  | 'learning'
  | 'health'
  | 'social'
  | 'diary'
  | 'home';

export interface SceneContext {
  scene: Scene;
  data: any;
  recentActions: UserAction[];
  userPreferences: UserPreferences;
  timestamp: number;
}

export interface UserAction {
  type: string;
  data: any;
  timestamp: number;
}

export interface UserPreferences {
  workHours: { start: number; end: number };
  priorityWeights: Record<string, number>;
  aiSuggestionFrequency: 'low' | 'medium' | 'high';
  autoExecutionLevel: 0 | 1 | 2 | 3; // 渐进式自主级别
}

export interface AIResponse {
  content: string;
  visualization?: any;
  suggestions?: AISuggestion[];
  actions?: AIAction[];
}

export interface AISuggestion {
  id: string;
  title: string;
  description: string;
  impact: 'low' | 'medium' | 'high';
  reversible: boolean;
  execute: () => Promise<void>;
}

export interface AIAction {
  type: string;
  params: any;
  autoExecute: boolean;
}

/**
 * 场景感知AI - 核心差异化功能
 *
 * vs OpenAI CLAW:
 * - CLAW: 用户每次都要描述上下文
 * - SOP: AI自动感知场景和上下文
 *
 * vs AutoGPT:
 * - AutoGPT: 完全自主,不可控
 * - SOP: 场景感知+用户可控
 */
export class SceneAwareAI extends EventEmitter {
  private sceneMapper: Map<string, Scene>;
  private contextCache: Map<Scene, SceneContext>;
  private actionHistory: UserAction[];
  private preferences: UserPreferences;

  constructor() {
    super();
    this.sceneMapper = this.initSceneMapper();
    this.contextCache = new Map();
    this.actionHistory = [];
    this.preferences = this.getDefaultPreferences();
  }

  /**
   * 初始化场景映射
   * 根据URL路径自动识别场景
   */
  private initSceneMapper(): Map<string, Scene> {
    return new Map([
      ['/', 'home'],
      ['/home', 'home'],
      ['/tasks', 'tasks'],
      ['/calendar', 'calendar'],
      ['/habits', 'habits'],
      ['/habit-management', 'habits'],
      ['/finance-hub', 'finance'],
      ['/courses', 'learning'],
      ['/fitness-center', 'health'],
      ['/social', 'social'],
      ['/diary', 'diary']
    ]);
  }

  /**
   * 自动检测当前场景
   * 这是SOP的核心差异化: AI自动知道用户在哪个场景
   */
  detectCurrentScene(): Scene {
    const url = window.location.pathname;
    const scene = this.sceneMapper.get(url) || 'home';

    console.log(`🎯 [场景感知] 当前场景: ${scene}`);
    return scene;
  }

  /**
   * 获取场景上下文
   * 自动加载场景数据,无需用户描述
   */
  async getSceneContext(scene: Scene): Promise<SceneContext> {
    // 检查缓存
    const cached = this.contextCache.get(scene);
    if (cached && Date.now() - cached.timestamp < 60000) {
      return cached;
    }

    // 加载场景数据
    const data = await this.loadSceneData(scene);
    const recentActions = this.getRecentActions(scene);

    const context: SceneContext = {
      scene,
      data,
      recentActions,
      userPreferences: this.preferences,
      timestamp: Date.now()
    };

    // 缓存上下文
    this.contextCache.set(scene, context);

    console.log(`📊 [场景上下文] 已加载 ${scene} 场景数据`);
    return context;
  }

  /**
   * 加载场景数据
   * 根据不同场景加载对应数据
   */
  private async loadSceneData(scene: Scene): Promise<any> {
    switch (scene) {
      case 'tasks':
        return this.loadTasksData();
      case 'calendar':
        return this.loadCalendarData();
      case 'habits':
        return this.loadHabitsData();
      case 'finance':
        return this.loadFinanceData();
      case 'learning':
        return this.loadLearningData();
      case 'health':
        return this.loadHealthData();
      case 'social':
        return this.loadSocialData();
      case 'diary':
        return this.loadDiaryData();
      default:
        return null;
    }
  }

  /**
   * 场景化AI响应
   * 核心差异化: AI自动包含场景上下文
   */
  async respond(userInput: string): Promise<AIResponse> {
    // 1. 自动检测场景
    const scene = this.detectCurrentScene();

    // 2. 获取场景上下文
    const context = await this.getSceneContext(scene);

    // 3. 生成场景化响应
    console.log(`🤖 [AI响应] 在 ${scene} 场景中处理: ${userInput}`);

    // 4. 根据场景生成不同的响应
    const response = await this.generateSceneResponse(userInput, context);

    // 5. 记录用户行为
    this.recordAction({
      type: 'ai-interaction',
      data: { scene, input: userInput },
      timestamp: Date.now()
    });

    return response;
  }

  /**
   * 生成场景化响应
   */
  private async generateSceneResponse(
    userInput: string,
    context: SceneContext
  ): Promise<AIResponse> {
    // 基础响应
    const response: AIResponse = {
      content: '',
      suggestions: []
    };

    // 根据场景生成不同的建议
    switch (context.scene) {
      case 'tasks':
        return this.generateTasksResponse(userInput, context);
      case 'calendar':
        return this.generateCalendarResponse(userInput, context);
      case 'habits':
        return this.generateHabitsResponse(userInput, context);
      case 'finance':
        return this.generateFinanceResponse(userInput, context);
      default:
        return this.generateGenericResponse(userInput, context);
    }
  }

  /**
   * 任务场景响应
   */
  private async generateTasksResponse(
    userInput: string,
    context: SceneContext
  ): Promise<AIResponse> {
    const tasks = context.data?.tasks || [];

    // 智能建议示例
    const suggestions: AISuggestion[] = [];

    // 检测即将到期的任务
    const urgentTasks = tasks.filter((t: any) => {
      if (!t.dueDate) return false;
      const due = new Date(t.dueDate).getTime();
      const now = Date.now();
      return due - now < 24 * 60 * 60 * 1000 && t.status !== 'completed';
    });

    if (urgentTasks.length > 0) {
      suggestions.push({
        id: 'urgent-tasks',
        title: `处理 ${urgentTasks.length} 个紧急任务`,
        description: '检测到即将到期的任务,建议优先处理',
        impact: 'high',
        reversible: true,
        execute: async () => {
          // 执行逻辑: 调整任务优先级
          console.log('执行: 调整紧急任务优先级');
        }
      });
    }

    return {
      content: `当前有 ${tasks.length} 个任务,其中 ${urgentTasks.length} 个即将到期。`,
      suggestions,
      visualization: {
        type: 'task-stats',
        data: { total: tasks.length, urgent: urgentTasks.length }
      }
    };
  }

  /**
   * 日历场景响应
   */
  private async generateCalendarResponse(
    userInput: string,
    context: SceneContext
  ): Promise<AIResponse> {
    return {
      content: '日历场景AI响应',
      suggestions: []
    };
  }

  /**
   * 习惯场景响应
   */
  private async generateHabitsResponse(
    userInput: string,
    context: SceneContext
  ): Promise<AIResponse> {
    return {
      content: '习惯场景AI响应',
      suggestions: []
    };
  }

  /**
   * 财务场景响应
   */
  private async generateFinanceResponse(
    userInput: string,
    context: SceneContext
  ): Promise<AIResponse> {
    return {
      content: '财务场景AI响应',
      suggestions: []
    };
  }

  /**
   * 通用响应
   */
  private async generateGenericResponse(
    userInput: string,
    context: SceneContext
  ): Promise<AIResponse> {
    return {
      content: `我理解你在 ${context.scene} 场景中的需求。`,
      suggestions: []
    };
  }

  /**
   * 记录用户行为
   * 用于持续优化AI建议
   */
  recordAction(action: UserAction): void {
    this.actionHistory.push(action);

    // 保持最近1000条记录
    if (this.actionHistory.length > 1000) {
      this.actionHistory = this.actionHistory.slice(-1000);
    }

    this.emit('actionRecorded', action);
  }

  /**
   * 获取最近行为
   */
  private getRecentActions(scene: Scene): UserAction[] {
    return this.actionHistory
      .filter(a => a.data?.scene === scene)
      .slice(-10);
  }

  /**
   * 默认用户偏好
   */
  private getDefaultPreferences(): UserPreferences {
    return {
      workHours: { start: 9, end: 18 },
      priorityWeights: {
        urgent: 1.0,
        high: 0.8,
        medium: 0.5,
        low: 0.2
      },
      aiSuggestionFrequency: 'medium',
      autoExecutionLevel: 2 // 默认: AI建议,用户确认后执行
    };
  }

  /**
   * 数据加载方法 - 连接真实数据源
   */
  private async loadTasksData(): Promise<any> {
    try {
      // 从localStorage加载任务数据
      const tasksData = localStorage.getItem('sop-tasks');
      const tasks = tasksData ? JSON.parse(tasksData) : [];

      // 计算统计信息
      const stats = {
        total: tasks.length,
        completed: tasks.filter((t: any) => t.status === 'completed').length,
        pending: tasks.filter((t: any) => t.status === 'pending').length,
        inProgress: tasks.filter((t: any) => t.status === 'in-progress').length,
        overdue: tasks.filter((t: any) => {
          if (!t.dueDate || t.status === 'completed') return false;
          return new Date(t.dueDate) < new Date();
        }).length
      };

      console.log(`📊 [场景数据] 加载任务数据: ${tasks.length} 个任务`);
      return { tasks, stats };
    } catch (error) {
      console.error('加载任务数据失败:', error);
      return { tasks: [], stats: { total: 0, completed: 0, pending: 0, inProgress: 0, overdue: 0 } };
    }
  }

  private async loadCalendarData(): Promise<any> {
    try {
      const eventsData = localStorage.getItem('sop-calendar-events');
      const events = eventsData ? JSON.parse(eventsData) : [];

      // 获取今日和即将到来的事件
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const nextWeek = new Date(today);
      nextWeek.setDate(nextWeek.getDate() + 7);

      const todayEvents = events.filter((e: any) => {
        const eventDate = new Date(e.startTime);
        return eventDate >= today && eventDate < nextWeek;
      });

      console.log(`📊 [场景数据] 加载日历数据: ${events.length} 个事件`);
      return { events, todayEvents, upcoming: todayEvents };
    } catch (error) {
      console.error('加载日历数据失败:', error);
      return { events: [], todayEvents: [], upcoming: [] };
    }
  }

  private async loadHabitsData(): Promise<any> {
    try {
      const habitsData = localStorage.getItem('sop-habits');
      const habits = habitsData ? JSON.parse(habitsData) : [];

      // 计算习惯完成情况
      const today = new Date().toISOString().split('T')[0];
      const completedToday = habits.filter((h: any) =>
        h.completedDates && h.completedDates.includes(today)
      ).length;

      console.log(`📊 [场景数据] 加载习惯数据: ${habits.length} 个习惯`);
      return { habits, completedToday, total: habits.length };
    } catch (error) {
      console.error('加载习惯数据失败:', error);
      return { habits: [], completedToday: 0, total: 0 };
    }
  }

  private async loadFinanceData(): Promise<any> {
    try {
      const financeData = localStorage.getItem('sop-finance');
      const finance = financeData ? JSON.parse(financeData) : { transactions: [], budget: {} };

      // 计算本月收支
      const now = new Date();
      const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      const monthTransactions = finance.transactions.filter((t: any) =>
        t.date && t.date.startsWith(thisMonth)
      );

      const totalIncome = monthTransactions
        .filter((t: any) => t.type === 'income')
        .reduce((sum: number, t: any) => sum + (t.amount || 0), 0);

      const totalExpense = monthTransactions
        .filter((t: any) => t.type === 'expense')
        .reduce((sum: number, t: any) => sum + (t.amount || 0), 0);

      console.log(`📊 [场景数据] 加载财务数据: ${finance.transactions.length} 条交易`);
      return {
        transactions: finance.transactions,
        budget: finance.budget,
        thisMonth: { totalIncome, totalExpense, balance: totalIncome - totalExpense }
      };
    } catch (error) {
      console.error('加载财务数据失败:', error);
      return { transactions: [], budget: {}, thisMonth: { totalIncome: 0, totalExpense: 0, balance: 0 } };
    }
  }

  private async loadLearningData(): Promise<any> {
    try {
      const coursesData = localStorage.getItem('sop-courses');
      const courses = coursesData ? JSON.parse(coursesData) : [];

      console.log(`📊 [场景数据] 加载学习数据: ${courses.length} 个课程`);
      return { courses };
    } catch (error) {
      console.error('加载学习数据失败:', error);
      return { courses: [] };
    }
  }

  private async loadHealthData(): Promise<any> {
    try {
      const healthData = localStorage.getItem('sop-health');
      const health = healthData ? JSON.parse(healthData) : { records: [], goals: {} };

      console.log(`📊 [场景数据] 加载健康数据: ${health.records.length} 条记录`);
      return health;
    } catch (error) {
      console.error('加载健康数据失败:', error);
      return { records: [], goals: {} };
    }
  }

  private async loadSocialData(): Promise<any> {
    try {
      const socialData = localStorage.getItem('sop-social');
      const social = socialData ? JSON.parse(socialData) : { contacts: [], interactions: [] };

      console.log(`📊 [场景数据] 加载社交数据: ${social.contacts.length} 个联系人`);
      return social;
    } catch (error) {
      console.error('加载社交数据失败:', error);
      return { contacts: [], interactions: [] };
    }
  }

  private async loadDiaryData(): Promise<any> {
    try {
      const diaryData = localStorage.getItem('sop-diary');
      const entries = diaryData ? JSON.parse(diaryData) : [];

      console.log(`📊 [场景数据] 加载日记数据: ${entries.length} 篇日记`);
      return { entries };
    } catch (error) {
      console.error('加载日记数据失败:', error);
      return { entries: [] };
    }
  }
}

// 导出单例
export const sceneAwareAI = new SceneAwareAI();
