import { UnifiedDataService } from '../unified/UnifiedDataService';

/**
 * AI数据上下文管理器
 * 负责收集、管理和提供AI调用所需的上下文信息
 */
export class DataContextManager {
  private static instance: DataContextManager;
  private unifiedDataService: UnifiedDataService;
  private contextCache: Map<string, any>;
  private userContext: Map<string, any>;
  private currentScreen: { id: string; data: any; updatedAt: number } | null;

  private constructor() {
    this.unifiedDataService = UnifiedDataService.getInstance();
    this.contextCache = new Map();
    this.userContext = new Map();
    this.currentScreen = null;
  }

  /**
   * 获取单例实例
   */
  static getInstance(): DataContextManager {
    if (!DataContextManager.instance) {
      DataContextManager.instance = new DataContextManager();
    }
    return DataContextManager.instance;
  }

  /**
   * 初始化上下文管理器
   */
  async initialize(): Promise<void> {
    // 初始化统一数据服务
    await this.unifiedDataService.initialize();
    
    // 注册数据变更监听器
    this.unifiedDataService.registerListener('ai-context-manager', (event) => {
      this.handleDataChange(event);
    });
    
    // 加载初始上下文
    await this.loadInitialContext();
  }

  /**
   * 加载初始上下文
   */
  private async loadInitialContext(): Promise<void> {
    // 加载用户数据
    const userData = this.unifiedDataService.getData();
    this.userContext.set('userData', userData);
    
    // 加载统计数据
    this.userContext.set('stats', userData.stats);
    
    // 初始化用户画像
    await this.updateUserProfile();
  }

  /**
   * 更新当前界面信息
   * @param screenId 界面ID
   * @param screenData 界面相关数据
   */
  updateCurrentScreen(screenId: string, screenData: any = {}): void {
    this.currentScreen = {
      id: screenId,
      data: screenData,
      updatedAt: Date.now()
    };
    
    // 清除相关缓存
    this.clearContextCache();
  }

  /**
   * 获取当前界面信息
   */
  getCurrentScreen(): { id: string; data: any; updatedAt: number } | null {
    return this.currentScreen;
  }

  /**
   * 更新用户画像
   */
  async updateUserProfile(): Promise<void> {
    const userData = this.unifiedDataService.getData();
    
    // 构建用户画像
    const userProfile = {
      tasksCompleted: userData.stats.completedTasks,
      totalTasks: userData.stats.totalTasks,
      pomodorosCompleted: userData.stats.completedPomodoros,
      activeCourses: userData.stats.activeCourses,
      // 添加更多用户画像信息
      taskCompletionRate: userData.stats.totalTasks > 0 
        ? userData.stats.completedTasks / userData.stats.totalTasks 
        : 0,
      averagePomodorosPerDay: this.calculateAveragePomodorosPerDay(userData.pomodoroSessions),
      mostFrequentTaskCategory: this.getMostFrequentTaskCategory(userData.tasks)
    };
    
    this.userContext.set('userProfile', userProfile);
    
    // 清除相关缓存
    this.clearContextCache();
  }

  /**
   * 计算用户每天平均番茄钟数量
   */
  private calculateAveragePomodorosPerDay(pomodoroSessions: any[]): number {
    if (pomodoroSessions.length === 0) return 0;
    
    const sessionDates = pomodoroSessions.map(session => 
      new Date(session.startTime).toDateString()
    );
    const uniqueDates = new Set(sessionDates);
    
    return pomodoroSessions.length / uniqueDates.size;
  }

  /**
   * 获取用户最常使用的任务分类
   */
  private getMostFrequentTaskCategory(tasks: any[]): string {
    if (tasks.length === 0) return 'none';
    
    const categoryCount = new Map<string, number>();
    
    tasks.forEach(task => {
      if (task.category) {
        categoryCount.set(task.category, (categoryCount.get(task.category) || 0) + 1);
      }
    });
    
    let mostFrequent = 'none';
    let maxCount = 0;
    
    for (const [category, count] of categoryCount.entries()) {
      if (count > maxCount) {
        maxCount = count;
        mostFrequent = category;
      }
    }
    
    return mostFrequent;
  }

  /**
   * 获取完整的AI上下文
   * @param contextType 上下文类型
   * @param additionalContext 额外的上下文信息
   */
  async getContext(contextType: string = 'general', additionalContext: any = {}): Promise<any> {
    const cacheKey = `${contextType}:${JSON.stringify(additionalContext)}`;
    
    // 检查缓存
    if (this.contextCache.has(cacheKey)) {
      return this.contextCache.get(cacheKey);
    }
    
    // 获取统一数据
    const userData = this.unifiedDataService.getData();
    
    // 构建上下文
    const context = {
      // 用户画像
      userProfile: this.userContext.get('userProfile') || {},
      
      // 当前界面信息
      currentScreen: this.currentScreen,
      
      // 用户数据摘要
      userDataSummary: {
        tasks: userData.tasks.length,
        completedTasks: userData.stats.completedTasks,
        pomodoros: userData.pomodoroSessions.length,
        courses: userData.courses.length,
        events: userData.calendarEvents.length
      },
      
      // 当前时间
      timestamp: Date.now(),
      currentTime: new Date().toISOString(),
      
      // 额外上下文
      ...additionalContext
    };
    
    // 根据上下文类型添加特定信息
    switch (contextType) {
      case 'task':
        context.relevantTasks = this.getRelevantTasks();
        break;
      case 'calendar':
        context.upcomingEvents = this.getUpcomingEvents();
        break;
      case 'pomodoro':
        context.recentPomodoros = this.getRecentPomodoros();
        break;
      case 'course':
        context.activeCourses = this.getActiveCourses();
        break;
    }
    
    // 缓存上下文
    this.contextCache.set(cacheKey, context);
    
    return context;
  }

  /**
   * 获取相关任务
   */
  private getRelevantTasks(): any[] {
    const userData = this.unifiedDataService.getData();
    
    // 返回最近的10个任务
    return [...userData.tasks]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 10);
  }

  /**
   * 获取即将到来的事件
   */
  private getUpcomingEvents(): any[] {
    const userData = this.unifiedDataService.getData();
    const now = new Date();
    
    // 返回未来7天的事件
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    
    return userData.calendarEvents
      .filter(event => {
        const eventDate = new Date(event.startDate);
        return eventDate >= now && eventDate <= nextWeek;
      })
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
  }

  /**
   * 获取最近的番茄钟会话
   */
  private getRecentPomodoros(): any[] {
    const userData = this.unifiedDataService.getData();
    
    // 返回最近的5个番茄钟会话
    return [...userData.pomodoroSessions]
      .sort((a, b) => b.startTime - a.startTime)
      .slice(0, 5);
  }

  /**
   * 获取活跃课程
   */
  private getActiveCourses(): any[] {
    const userData = this.unifiedDataService.getData();
    
    // 返回所有活跃课程
    return userData.courses.filter(course => course.status === 'in-progress');
  }

  /**
   * 处理数据变更事件
   */
  private handleDataChange(event: any): void {
    // 根据事件类型更新上下文
    switch (event.type) {
      case 'taskAdded':
      case 'taskUpdated':
      case 'taskDeleted':
      case 'eventAdded':
      case 'eventUpdated':
      case 'eventDeleted':
      case 'sessionAdded':
      case 'sessionUpdated':
      case 'sessionDeleted':
      case 'courseAdded':
      case 'courseUpdated':
      case 'courseDeleted':
        // 更新用户数据
        const userData = this.unifiedDataService.getData();
        this.userContext.set('userData', userData);
        this.userContext.set('stats', userData.stats);
        
        // 更新用户画像
        this.updateUserProfile();
        
        // 清除缓存
        this.clearContextCache();
        break;
    }
  }

  /**
   * 清除上下文缓存
   */
  private clearContextCache(): void {
    this.contextCache.clear();
  }

  /**
   * 更新特定上下文信息
   */
  updateContext(key: string, value: any): void {
    this.userContext.set(key, value);
    this.clearContextCache();
  }

  /**
   * 获取特定上下文信息
   */
  getContextValue(key: string): any {
    return this.userContext.get(key);
  }

  /**
   * 清理资源
   */
  cleanup(): void {
    // 移除数据变更监听器
    this.unifiedDataService.removeListener('ai-context-manager');
    
    // 清空缓存
    this.contextCache.clear();
    this.userContext.clear();
  }
}