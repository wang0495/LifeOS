/**
 * 页面AI集成服务 - 为各个页面提供AI功能
 */

import { callQwenModel, AI_ASSISTANTS } from '../services/AIService';
import { algorithmBasedReminderGenerator } from './AlgorithmBasedReminderGenerator';

// 定义事件类型
type EventType = 'remindersUpdated' | 'qaUpdated' | 'cacheCleared';

// 事件监听器类型
type EventListener = (data?: any) => void;

// 调试日志函数
const logDebug = (type: 'request' | 'response' | 'error', data: unknown, endpoint?: string, method?: string, status?: number) => {
  // 尝试使用全局调试函数，如果不存在则使用console
  if (typeof window !== 'undefined' && window.logAIDebug) {
    window.logAIDebug(type, data, endpoint, method, status);
  } else {
    console.log(`PageAI Debug [${type}]:`, data);
  }
};

// 页面类型定义
export type PageType = 
  | 'tasks' 
  | 'dashboard' 
  | 'emotions' 
  | 'pomodoro' 
  | 'social' 
  | 'lifeMap' 
  | 'futureLetter' 
  | 'aiAssistant'
  | 'integrated' // 整合视图页面
  | 'learningPartner' // 学习伴侣页面
  | 'reading' // 阅读管理页面
  | 'reading-management' // 阅读管理页面
  | 'habit' // 习惯管理页面
  | 'habit-management' // 习惯管理页面
  | 'habit-tracking' // 习惯跟踪页面
  | 'habit-goal' // 习惯目标页面
  | 'habit-goals' // 习惯目标页面
  | 'course' // 课程管理页面
  | 'course-management' // 课程管理页面
  | 'unified-course-management' // 统一课程管理页面
  | 'creative-project' // 创意项目页面
  | 'creative-projects' // 创意项目页面
  | 'creative-idea' // 创意想法页面
  | 'inbox' // 收件箱页面
  | 'inbox-free' // 自由收件箱页面
  | 'recipe' // 食谱页面
  | 'yo-recipe' // YO食谱页面
  | 'fitness' // 健身页面
  | 'fitness-center' // 健身中心页面
  | 'diary' // 日记页面
  | 'multi-year-diary' // 多年年记页面
  | 'today-task' // 今日任务页面
  | 'setting-planner' // 设置规划页面
  | 'wishlist' // 购物清单页面
  | 'finance' // 财务页面
  | 'finance-hub' // 财务中心页面
  | 'asset-management' // 资产管理页面
  | 'financial-management' // 财务管理页面
  | 'workers-task-list' // 工作任务列表页面
  | 'happy-things' // 开心事页面
  | 'calendar' // 日历页面

// 页面数据接口
export interface PageData {
  pageType: PageType;
  data: any;
  userContext?: {
    currentMood?: string;
    recentActivities?: string[];
    goals?: string[];
    preferences?: Record<string, any>;
  };
}

// AI提醒接口
export interface AIReminder {
  id: string;
  type: 'insight' | 'suggestion' | 'warning' | 'encouragement';
  title: string;
  content: string;
  priority: 'low' | 'medium' | 'high';
  actionable: boolean;
  actions?: string[];
  timestamp: string;
  pageType: PageType;
}

// AI问答接口
export interface AIQA {
  id: string;
  question: string;
  answer: string;
  context: any;
  timestamp: string;
  pageType: PageType;
  relatedData?: any;
}

/**
 * 页面AI集成服务类
 */
export class PageAIIntegrationService {
  private static instance: PageAIIntegrationService;
  private reminders: Map<PageType, AIReminder[]> = new Map();
  private qaHistory: Map<PageType, AIQA[]> = new Map();
  
  // 缓存相关配置和属性
  private cache: Map<PageType, { reminders: AIReminder[]; timestamp: number }> = new Map();
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 缓存有效期：5分钟
  private isGenerating: Map<PageType, boolean> = new Map(); // 防止并发请求
  private lastRequestTime: Map<PageType, number> = new Map(); // 记录最后请求时间，用于防抖
  
  // 事件监听器映射
  private eventListeners: Map<EventType, EventListener[]> = new Map();

  private constructor() {
    // 初始化各页面的提醒和问答历史
    this.initializePageData();
    // 初始化事件监听器映射
    this.eventListeners.set('remindersUpdated', []);
    this.eventListeners.set('qaUpdated', []);
    this.eventListeners.set('cacheCleared', []);
  }

  /**
   * 获取单例实例
   */
  public static getInstance(): PageAIIntegrationService {
    if (!PageAIIntegrationService.instance) {
      PageAIIntegrationService.instance = new PageAIIntegrationService();
    }
    return PageAIIntegrationService.instance;
  }

  /**
   * 初始化页面数据
   */
  private initializePageData(): void {
    const pageTypes: PageType[] = ['tasks', 'dashboard', 'emotions', 'pomodoro', 'social', 'lifeMap', 'futureLetter', 'aiAssistant', 'learningPartner'];
    
    pageTypes.forEach(pageType => {
      this.reminders.set(pageType, []);
      this.qaHistory.set(pageType, []);
    });
  }

  /**
   * 基于页面数据生成AI提醒
   */
  public async generatePageReminders(pageData: PageData): Promise<AIReminder[]> {
    const { pageType, data, userContext } = pageData;
    const now = Date.now();
    
    // 防抖检查：如果距离上次请求不到30秒，返回现有提醒或缓存
    const lastRequest = this.lastRequestTime.get(pageType) || 0;
    if (now - lastRequest < 30000) {
      console.log(`[AI优化] ${pageType}页面提醒请求过于频繁，使用缓存或现有数据`);
      
      // 检查缓存
      const cached = this.cache.get(pageType);
      if (cached) {
        return cached.reminders;
      }
      
      // 返回现有提醒
      const existing = this.reminders.get(pageType) || [];
      if (existing.length > 0) {
        return existing;
      }
      // 如果没有现有数据，继续生成
    }
    
    // 更新最后请求时间
    this.lastRequestTime.set(pageType, now);
    
    // 检查缓存是否有效
    const cached = this.cache.get(pageType);
    if (cached && (now - cached.timestamp) < this.CACHE_DURATION) {
      console.log(`[AI优化] 使用缓存的${pageType}页面提醒`);
      return cached.reminders;
    }
    
    // 防止并发请求
    if (this.isGenerating.get(pageType)) {
      console.log(`[AI优化] ${pageType}页面提醒正在生成中，返回现有数据`);
      return this.reminders.get(pageType) || [];
    }
    
    try {
      // 标记为正在生成
      this.isGenerating.set(pageType, true);
      
      // 根据页面类型选择合适的AI助手
      const assistantId = this.getAssistantForPage(pageType);
      
      // 构建提示词
      const prompt = this.buildReminderPrompt(pageType, data, userContext);
      
      // 记录请求调试信息
      if (window.logAIDebug) {
        window.logAIDebug('request', {
          pageType,
          assistant: assistantId,
          prompt,
          data,
          userContext
        }, 'generateReminder', 'POST');
      }
      
      // 调用AI模型
      const response = await callQwenModel(prompt, assistantId);
      
      // 记录响应调试信息
      if (window.logAIDebug) {
        window.logAIDebug('response', {
          response,
          pageType,
          assistant: assistantId
        }, 'generateReminder', 'POST', 200); // 直接使用200状态码，因为response是字符串
      }
      
      // 解析AI响应为提醒对象
      const reminders = this.parseReminderResponse(response, pageType);
      
      // 记录解析后的提醒
      logDebug('response', { parsedReminders: reminders }, 'PageAIIntegrationService.generatePageReminders');
      
      // 保存提醒
      this.reminders.set(pageType, reminders);
      
      // 更新缓存
      this.cache.set(pageType, { reminders, timestamp: now });
      
      // 触发提醒更新事件
      this.emitEvent('remindersUpdated', { pageType, reminders });
      
      return reminders;
    } catch (error) {
      // 记录错误调试信息
      logDebug('error', {
        message: error instanceof Error ? error.message : '未知错误',
        stack: error instanceof Error ? error.stack : undefined,
        pageType
      }, 'PageAIIntegrationService.generatePageReminders');
      
      console.error(`生成${pageType}页面AI提醒时出错:`, error);
      console.log('使用算法生成器生成提醒...');
      
      // 使用算法生成器生成提醒
      const reminders = algorithmBasedReminderGenerator.generateReminders(pageType, data);
      
      // 更新缓存（即使是算法生成的结果）
      this.cache.set(pageType, { reminders, timestamp: now });
      this.reminders.set(pageType, reminders);
      
      // 触发提醒更新事件
      this.emitEvent('remindersUpdated', { pageType, reminders });
      
      return reminders;
    } finally {
      // 清除正在生成标记
      this.isGenerating.set(pageType, false);
    }
  }

  /**
   * 基于页面数据回答用户问题
   */
  public async answerPageQuestion(
    pageData: PageData, 
    question: string
  ): Promise<AIQA> {
    const { pageType, data, userContext } = pageData;
    
    try {
      // 根据页面类型选择合适的AI助手
      const assistantId = this.getAssistantForPage(pageType);
      
      // 构建提示词
      const prompt = this.buildQAPrompt(pageType, data, userContext, question);
      
      // 调用AI模型
      const response = await callQwenModel(prompt, assistantId);
      
      // 创建问答对象
      const qa: AIQA = {
        id: `qa-${Date.now()}`,
        question,
        answer: response,
        context: data,
        timestamp: new Date().toISOString(),
        pageType,
        relatedData: this.extractRelatedData(data, question)
      };
      
      // 保存问答历史
      const history = this.qaHistory.get(pageType) || [];
      history.push(qa);
      this.qaHistory.set(pageType, history);
      
      return qa;
    } catch (error) {
      console.error(`回答${pageType}页面问题时出错:`, error);
      return {
        id: `qa-error-${Date.now()}`,
        question,
        answer: '抱歉，我现在无法回答您的问题。请稍后再试。',
        context: data,
        timestamp: new Date().toISOString(),
        pageType
      };
    }
  }

  /**
   * 获取页面提醒
   */
  public getPageReminders(pageType: PageType): AIReminder[] {
    return this.reminders.get(pageType) || [];
  }

  /**
   * 获取页面问答历史
   */
  public getPageQAHistory(pageType: PageType): AIQA[] {
    return this.qaHistory.get(pageType) || [];
  }
  
  /**
   * 清除特定页面类型的缓存
   */
  public invalidateCache(pageType?: PageType): void {
    if (pageType) {
      console.log(`[AI优化] 清除${pageType}页面的提醒缓存`);
      this.cache.delete(pageType);
      this.lastRequestTime.delete(pageType);
    } else {
      console.log(`[AI优化] 清除所有页面的提醒缓存`);
      this.cache.clear();
      this.lastRequestTime.clear();
    }
  }
  
  /**
   * 清除所有缓存和状态
   */
  public clearAll(): void {
    this.cache.clear();
    this.reminders.clear();
    this.qaHistory.clear();
    this.isGenerating.clear();
    this.lastRequestTime.clear();
    this.emitEvent('cacheCleared');
  }

  /**
   * 添加事件监听器
   */
  public on(event: EventType, listener: EventListener): void {
    const listeners = this.eventListeners.get(event) || [];
    listeners.push(listener);
    this.eventListeners.set(event, listeners);
  }

  /**
   * 移除事件监听器
   */
  public off(event: EventType, listener: EventListener): void {
    const listeners = this.eventListeners.get(event) || [];
    const filteredListeners = listeners.filter(l => l !== listener);
    this.eventListeners.set(event, filteredListeners);
  }

  /**
   * 触发事件
   */
  private emitEvent(event: EventType, data?: any): void {
    const listeners = this.eventListeners.get(event) || [];
    listeners.forEach(listener => {
      try {
        listener(data);
      } catch (error) {
        console.error(`Error in event listener for ${event}:`, error);
      }
    });
  }

  /**
   * 根据页面类型获取合适的AI助手
   */
  private getAssistantForPage(pageType: PageType): string {
    switch (pageType) {
      case 'tasks':
      case 'learningPartner':
        return 'productivity-coach';
      case 'emotions':
        return 'emotion-companion';
      case 'pomodoro':
        return 'productivity-coach';
      case 'social':
        return 'emotion-companion';
      case 'lifeMap':
      case 'futureLetter':
        return 'creative-partner';
      case 'dashboard':
        return 'data-analyst';
      case 'aiAssistant':
        return 'productivity-coach';
      // 阅读相关页面
      case 'reading':
      case 'reading-management':
        return 'productivity-coach';
      // 习惯相关页面
      case 'habit':
      case 'habit-management':
      case 'habit-tracking':
      case 'habit-goal':
      case 'habit-goals':
        return 'productivity-coach';
      // 课程相关页面
      case 'course':
      case 'course-management':
      case 'unified-course-management':
        return 'productivity-coach';
      // 创意相关页面
      case 'creative-project':
      case 'creative-projects':
      case 'creative-idea':
        return 'creative-partner';
      // 收件箱相关页面
      case 'inbox':
      case 'inbox-free':
        return 'productivity-coach';
      // 食谱相关页面
      case 'recipe':
      case 'yo-recipe':
        return 'creative-partner';
      // 健身相关页面
      case 'fitness':
      case 'fitness-center':
        return 'emotion-companion';
      // 日记相关页面
      case 'diary':
      case 'multi-year-diary':
        return 'emotion-companion';
      // 今日任务页面
      case 'today-task':
        return 'productivity-coach';
      // 设置规划页面
      case 'setting-planner':
        return 'productivity-coach';
      // 购物清单页面
      case 'wishlist':
        return 'productivity-coach';
      // 财务相关页面
      case 'finance':
      case 'finance-hub':
      case 'asset-management':
      case 'financial-management':
        return 'data-analyst';
      // 工作任务列表页面
      case 'workers-task-list':
        return 'productivity-coach';
      // 开心事页面
      case 'happy-things':
        return 'emotion-companion';
      // 整合视图页面
      case 'integrated':
        return 'data-analyst';
      default:
        return 'productivity-coach';
    }
  }

  /**
   * 格式化数据，使提供给AI的数据更具体、结构化
   */
  private formatDataForAI(pageType: PageType, data: any): string {
    let formattedData = '';
    
    switch (pageType) {
      case 'pomodoro':
        formattedData = this.formatPomodoroData(data);
        break;
      case 'tasks':
        formattedData = this.formatTasksData(data);
        break;
      case 'emotions':
        formattedData = this.formatMoodData(data);
        break;
      case 'social':
        formattedData = this.formatSocialData(data);
        break;
      case 'lifeMap':
        formattedData = this.formatLifeMapData(data);
        break;
      case 'futureLetter':
        formattedData = this.formatFutureLetterData(data);
        break;
      case 'dashboard':
        formattedData = this.formatDashboardData(data);
        break;
      case 'learningPartner':
        formattedData = this.formatLearningPartnerData(data);
        break;
      case 'aiAssistant':
        formattedData = this.formatAIAssistantData(data);
        break;
      case 'integrated':
        formattedData = this.formatIntegratedData(data);
        break;
      // 阅读相关页面
      case 'reading':
      case 'reading-management':
        formattedData = this.formatReadingData(data);
        break;
      // 习惯相关页面
      case 'habit':
      case 'habit-management':
      case 'habit-tracking':
      case 'habit-goal':
      case 'habit-goals':
        formattedData = this.formatHabitData(data);
        break;
      // 课程相关页面
      case 'course':
      case 'course-management':
      case 'unified-course-management':
        formattedData = this.formatCourseData(data);
        break;
      // 创意相关页面
      case 'creative-project':
      case 'creative-projects':
      case 'creative-idea':
        formattedData = this.formatCreativeData(data);
        break;
      // 收件箱相关页面
      case 'inbox':
      case 'inbox-free':
        formattedData = this.formatInboxData(data);
        break;
      // 食谱相关页面
      case 'recipe':
      case 'yo-recipe':
        formattedData = this.formatRecipeData(data);
        break;
      // 健身相关页面
      case 'fitness':
      case 'fitness-center':
        formattedData = this.formatFitnessData(data);
        break;
      // 日记相关页面
      case 'diary':
      case 'multi-year-diary':
        formattedData = this.formatDiaryData(data);
        break;
      // 今日任务页面
      case 'today-task':
        formattedData = this.formatTodayTaskData(data);
        break;
      // 设置规划页面
      case 'setting-planner':
        formattedData = this.formatSettingPlannerData(data);
        break;
      // 购物清单页面
      case 'wishlist':
        formattedData = this.formatWishlistData(data);
        break;
      // 财务相关页面
      case 'finance':
      case 'finance-hub':
      case 'asset-management':
      case 'financial-management':
        formattedData = this.formatFinanceData(data);
        break;
      // 工作任务列表页面
      case 'workers-task-list':
        formattedData = this.formatWorkersTaskListData(data);
        break;
      // 开心事页面
      case 'happy-things':
        formattedData = this.formatHappyThingsData(data);
        break;
      // 日历页面
      case 'calendar':
        formattedData = this.formatCalendarData(data);
        break;
      default:
        // 对于未实现专门格式化方法的页面类型，只返回基本的统计数据
        formattedData = this.formatDefaultData(data);
    }
    
    return formattedData;
  }

  /**
   * 格式化番茄钟数据
   */
  private formatPomodoroData(data: any): string {
    const { pomodoroStats, todaySessions, currentSession } = data || {};
    
    let formatted = '番茄钟专注数据：\n';
    
    if (pomodoroStats) {
      formatted += `- 今日已完成专注时段：${pomodoroStats.todayCompleted || 0}个\n`;
      formatted += `- 本周已完成专注时段：${pomodoroStats.weekCompleted || 0}个\n`;
      formatted += `- 本月已完成专注时段：${pomodoroStats.monthCompleted || 0}个\n`;
      formatted += `- 总专注时长：${pomodoroStats.totalFocusTime || 0}分钟\n`;
      formatted += `- 平均专注时长：${pomodoroStats.averageSessionLength || 0}分钟\n`;
    }
    
    if (todaySessions && todaySessions.length > 0) {
      formatted += '\n今日专注时段详情：\n';
      todaySessions.forEach((session: any, index: number) => {
        formatted += `  ${index + 1}. ${session.startTime || '未知时间'} - ${session.duration || 0}分钟 - ${session.task || '无关联任务'}\n`;
      });
    }
    
    if (currentSession) {
      formatted += `\n当前专注状态：${currentSession.isActive ? '进行中' : '未开始'}\n`;
      if (currentSession.isActive) {
        formatted += `- 当前任务：${currentSession.task || '无'}\n`;
        formatted += `- 已用时：${currentSession.elapsedTime || 0}分钟\n`;
        formatted += `- 预计总时长：${currentSession.duration || 0}分钟\n`;
      }
    }
    
    return formatted;
  }

  /**
   * 格式化任务数据
   */
  private formatTasksData(data: any): string {
    const { tasks, stats, todayTasks, highPriorityTasks, completedTasks } = data || {};
    
    let formatted = '任务管理数据：\n';
    
    // 优先使用stats中的统计数据
    if (stats) {
      formatted += `- 总任务数：${stats.total || 0}个\n`;
      formatted += `- 已完成任务数：${stats.completed || 0}个\n`;
      formatted += `- 待处理任务数：${stats.pending || 0}个\n`;
      formatted += `- 进行中任务数：${stats.inProgress || 0}个\n`;
      formatted += `- 任务完成率：${stats.completionRate || 0}%\n`;
    } else {
      // 兼容旧的数据结构
      const allTasks = Array.isArray(tasks) ? tasks : [];
      formatted += `- 总任务数：${allTasks.length || 0}个\n`;
      formatted += `- 今日任务数：${Array.isArray(todayTasks) ? todayTasks.length : 0}个\n`;
      formatted += `- 高优先级任务数：${Array.isArray(highPriorityTasks) ? highPriorityTasks.length : 0}个\n`;
      formatted += `- 已完成任务数：${Array.isArray(completedTasks) ? completedTasks.length : 0}个\n`;
    }
    
    // 处理高优先级任务
    let highPriorityTasksList = highPriorityTasks;
    if (!Array.isArray(highPriorityTasksList) && Array.isArray(tasks)) {
      highPriorityTasksList = tasks.filter(task => task && task.priority === 3);
    }
    
    if (Array.isArray(highPriorityTasksList) && highPriorityTasksList.length > 0) {
      formatted += '\n高优先级任务：\n';
      highPriorityTasksList.slice(0, 3).forEach((task: any, index: number) => {
        formatted += `  ${index + 1}. ${task.title || '无标题'} - ${task.status || '未知状态'} - ${task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '无截止日期'}\n`;
      });
    }
    
    // 处理今日任务
    let todayTasksList = todayTasks;
    if (!Array.isArray(todayTasksList) && Array.isArray(tasks)) {
      const today = new Date();
      todayTasksList = tasks.filter(task => {
        if (!task.dueDate) return false;
        const taskDate = new Date(task.dueDate);
        return taskDate.toDateString() === today.toDateString();
      });
    }
    
    if (Array.isArray(todayTasksList) && todayTasksList.length > 0) {
      formatted += '\n今日任务：\n';
      todayTasksList.slice(0, 3).forEach((task: any, index: number) => {
        formatted += `  ${index + 1}. ${task.title || '无标题'} - ${task.status || '未知状态'} - ${task.priority || '无优先级'}\n`;
      });
    }
    
    return formatted;
  }

  /**
   * 格式化情绪数据
   */
  private formatMoodData(data: any): string {
    const { 
      moodEntries, recentMoods, moodTrend, moodPatterns, 
      totalRecords, recentEmotions, emotionDistribution, averageIntensity 
    } = data || {};
    
    let formatted = '情绪监测数据：\n';
    
    // 情绪记录总数
    const recordCount = totalRecords !== undefined ? totalRecords : (moodEntries ? moodEntries.length : 0);
    formatted += `- 情绪记录总数：${recordCount || 0}条\n`;
    
    // 平均情绪强度
    if (averageIntensity !== undefined) {
      formatted += `- 平均情绪强度：${averageIntensity.toFixed(1)}/10\n`;
    }
    
    // 最近情绪记录
    const recentMoodsData = Array.isArray(recentEmotions) ? recentEmotions : Array.isArray(recentMoods) ? recentMoods : [];
    if (recentMoodsData.length > 0) {
      formatted += `- 最近情绪记录：${recentMoodsData.length}条\n`;
      recentMoodsData.slice(0, 3).forEach((entry: any, index: number) => {
        const moodDate = entry.date || entry.createdAt || '未知日期';
        const mood = entry.emotion || entry.mood || '未知情绪';
        const intensity = entry.intensity !== undefined ? `强度：${entry.intensity}/10` : '';
        const note = entry.note || entry.description || '';
        formatted += `  ${index + 1}. ${new Date(moodDate).toLocaleDateString('zh-CN')} - ${mood} ${intensity} ${note}\n`;
      });
    }
    
    // 情绪分布
    if (emotionDistribution) {
      formatted += '\n情绪分布：\n';
      const sortedEmotions = Object.entries(emotionDistribution)
        .sort(([, a], [, b]) => {
          // 确保a和b是数字类型
          const numA = typeof a === 'number' ? a : 0;
          const numB = typeof b === 'number' ? b : 0;
          return numB - numA;
        });
      sortedEmotions.forEach(([emotion, count]) => {
        formatted += `  - ${emotion}：${count}次\n`;
      });
    } else if (moodPatterns && moodPatterns.mostCommon) {
      formatted += `- 最常见情绪：${moodPatterns.mostCommon || '未知'}\n`;
    }
    
    // 情绪趋势
    if (moodTrend) {
      formatted += `- 情绪趋势：${moodTrend.trend || '未知'} (${moodTrend.description || '无描述'})\n`;
    }
    
    // 情绪模式
    if (moodPatterns && moodPatterns.pattern) {
      formatted += `- 情绪模式：${moodPatterns.pattern || '未知'}\n`;
    }
    
    return formatted;
  }

  /**
   * 格式化社交数据
   */
  private formatSocialData(data: any): string {
    const { contacts, connections, interactions, recentInteractions, socialStats } = data || {};
    
    let formatted = '社交网络数据：\n';
    
    // 优先使用socialStats中的统计数据
    if (socialStats) {
      formatted += `- 联系人总数：${socialStats.totalConnections || 0}人\n`;
      formatted += `- 互动记录总数：${socialStats.totalInteractions || 0}条\n`;
      formatted += `- 未读消息：${socialStats.unreadMessages || 0}条\n`;
      formatted += `- 消息总数：${socialStats.totalMessages || 0}条\n`;
    } else {
      // 兼容旧的数据结构
      const allContacts = Array.isArray(connections) ? connections : Array.isArray(contacts) ? contacts : [];
      const allInteractions = Array.isArray(interactions) ? interactions : allContacts.flatMap(conn => conn.interactions || []);
      const allRecentInteractions = Array.isArray(recentInteractions) ? recentInteractions : allInteractions.slice(-10).reverse();
      
      formatted += `- 联系人总数：${allContacts.length || 0}人\n`;
      formatted += `- 互动记录总数：${allInteractions.length || 0}条\n`;
      
      if (allRecentInteractions.length > 0) {
        formatted += '\n最近互动：\n';
        allRecentInteractions.slice(0, 3).forEach((interaction: any, index: number) => {
          formatted += `  ${index + 1}. ${interaction.contact || interaction.contactName || '未知联系人'} - ${interaction.type || '未知类型'} - ${interaction.date || '未知日期'}\n`;
        });
      }
    }
    
    return formatted;
  }

  /**
   * 格式化人生地图数据
   */
  private formatLifeMapData(data: any): string {
    const { 
      events, 
      milestones, 
      goals, 
      memories, 
      recentEvents, 
      upcomingEvents,
      reflections,
      lifeMapStats
    } = data || {};
    
    let formatted = '人生地图数据：\n';
    
    // 优先使用lifeMapStats中的统计数据
    if (lifeMapStats) {
      formatted += `- 里程碑总数：${lifeMapStats.totalMilestones || 0}个\n`;
      formatted += `- 已完成里程碑：${lifeMapStats.completedMilestones || 0}个\n`;
      formatted += `- 即将到来的里程碑：${lifeMapStats.upcomingMilestones || 0}个\n`;
      formatted += `- 目标总数：${lifeMapStats.totalGoals || 0}个\n`;
      formatted += `- 进行中目标：${lifeMapStats.activeGoals || 0}个\n`;
      formatted += `- 已完成目标：${lifeMapStats.completedGoals || 0}个\n`;
    } else {
      // 兼容旧的数据结构
      formatted += `- 人生事件总数：${Array.isArray(events) ? events.length : 0}个\n`;
      formatted += `- 里程碑总数：${Array.isArray(milestones) ? milestones.length : 0}个\n`;
      formatted += `- 目标总数：${Array.isArray(goals) ? goals.length : 0}个\n`;
      formatted += `- 记忆总数：${Array.isArray(memories) ? memories.length : 0}条\n`;
      
      if (Array.isArray(goals)) {
        // 按状态分类目标
        const activeGoals = goals.filter((g: any) => g && g.status === 'active');
        const completedGoals = goals.filter((g: any) => g && g.status === 'completed');
        const pausedGoals = goals.filter((g: any) => g && g.status === 'paused');
        
        formatted += `  - 进行中目标：${activeGoals.length}个\n`;
        formatted += `  - 已完成目标：${completedGoals.length}个\n`;
        formatted += `  - 暂停目标：${pausedGoals.length}个\n`;
      }
    }
    
    // 处理反思数据
    if (Array.isArray(reflections) && reflections.length > 0) {
      formatted += `\n最近反思：${reflections.length}条\n`;
      reflections.slice(0, 3).forEach((reflection: any, index: number) => {
        formatted += `  ${index + 1}. ${reflection.date || '未知日期'} - ${reflection.content || '无内容'}\n`;
      });
    }
    
    // 处理lifeMapStats中的最近反思
    if (lifeMapStats && Array.isArray(lifeMapStats.recentReflections)) {
      formatted += `\n最近反思：${lifeMapStats.recentReflections.length}条\n`;
      lifeMapStats.recentReflections.forEach((reflection: any, index: number) => {
        formatted += `  ${index + 1}. ${reflection.date || '未知日期'} - ${reflection.content || '无内容'}\n`;
      });
    }
    
    // 处理最近事件
    if (Array.isArray(recentEvents) && recentEvents.length > 0) {
      formatted += '\n最近事件：\n';
      recentEvents.slice(0, 3).forEach((event: any, index: number) => {
        formatted += `  ${index + 1}. ${event.title || '无标题'} - ${event.date || '未知日期'} - ${event.type || '未知类型'}\n`;
        if (event.emotion) {
          formatted += `     情感标注：${event.emotion}\n`;
        }
        if (event.lesson) {
          formatted += `     教训/收获：${event.lesson}\n`;
        }
      });
    }
    
    // 处理即将到来的事件
    if (Array.isArray(upcomingEvents) && upcomingEvents.length > 0) {
      formatted += '\n即将到来的事件：\n';
      upcomingEvents.slice(0, 3).forEach((event: any, index: number) => {
        formatted += `  ${index + 1}. ${event.title || '无标题'} - ${event.date || '未知日期'} - ${event.type || '未知类型'}\n`;
      });
    }
    
    return formatted;
  }

  /**
   * 格式化未来信件数据
   */
  private formatFutureLetterData(data: any): string {
    const { 
      letters, sentLetters, draftLetters, 
      totalLetters, scheduledLetters, openedLetters, overdueLetters, 
      stats 
    } = data || {};
    
    let formatted = '未来信件数据：\n';
    
    // 优先使用stats对象中的数据
    if (stats && typeof stats === 'object') {
      formatted += `- 信件总数：${stats.totalLetters || 0}封\n`;
      formatted += `- 已安排信件：${stats.scheduledLetters || 0}封\n`;
      formatted += `- 已打开信件：${stats.openedLetters || 0}封\n`;
      formatted += `- 逾期信件：${stats.overdueLetters || 0}封\n`;
      
      if (stats.sentLetters !== undefined) {
        formatted += `- 已发送信件：${stats.sentLetters || 0}封\n`;
      }
      if (stats.draftLetters !== undefined) {
        formatted += `- 草稿信件：${stats.draftLetters || 0}封\n`;
      }
      if (stats.averageTimeSpan !== undefined) {
        formatted += `- 平均信件时间跨度：${stats.averageTimeSpan.toFixed(1)}天\n`;
      }
    }
    // 其次使用直接传递的统计数据
    else if (typeof totalLetters === 'number') {
      formatted += `- 信件总数：${totalLetters || 0}封\n`;
      formatted += `- 已安排信件：${scheduledLetters || 0}封\n`;
      formatted += `- 已打开信件：${openedLetters || 0}封\n`;
      formatted += `- 逾期信件：${overdueLetters || 0}封\n`;
    }
    // 最后使用旧的数据结构（兼容处理）
    else {
      const allLetters = Array.isArray(letters) ? letters : [];
      formatted += `- 信件总数：${allLetters.length || 0}封\n`;
      
      // 计算已发送、草稿、已安排等信件数量
      const sentCount = Array.isArray(sentLetters) ? sentLetters.length : 0;
      const draftCount = Array.isArray(draftLetters) ? draftLetters.length : 0;
      const scheduledCount = allLetters.filter(l => l && !l.isRead && new Date(l.targetDate) > new Date()).length;
      const openedCount = allLetters.filter(l => l && l.isRead).length;
      const overdueCount = allLetters.filter(l => l && !l.isRead && new Date(l.targetDate) <= new Date()).length;
      
      formatted += `- 已发送信件：${sentCount || 0}封\n`;
      formatted += `- 草稿信件：${draftCount || 0}封\n`;
      formatted += `- 已安排信件：${scheduledCount || 0}封\n`;
      formatted += `- 已打开信件：${openedCount || 0}封\n`;
      formatted += `- 逾期信件：${overdueCount || 0}封\n`;
    }
    
    return formatted;
  }

  /**
   * 格式化仪表板数据
   */
  private formatDashboardData(data: any): string {
    const { overview, stats, recentActivities, taskStats, lifeMapStats } = data || {};
    
    let formatted = '仪表板数据：\n';
    
    if (overview) {
      formatted += `- 用户活跃度：${overview.activity || '未知'}\n`;
      formatted += `- 最近登录：${overview.lastLogin || '未知'}\n`;
    }
    
    if (stats) {
      formatted += `- 任务完成率：${stats.taskCompletionRate || 0}%\n`;
      formatted += `- 专注时长：${stats.focusTime || 0}分钟\n`;
      formatted += `- 情绪记录数：${stats.moodEntries || 0}条\n`;
    }
    
    if (taskStats) {
      formatted += `- 总任务数：${taskStats.total || 0}个\n`;
      formatted += `- 已完成任务：${taskStats.completed || 0}个\n`;
      formatted += `- 待处理任务：${taskStats.pending || 0}个\n`;
    }
    
    if (lifeMapStats) {
      formatted += `- 总里程碑数：${lifeMapStats.totalMilestones || 0}个\n`;
      formatted += `- 已完成里程碑：${lifeMapStats.completedMilestones || 0}个\n`;
      formatted += `- 活跃目标数：${lifeMapStats.activeGoals || 0}个\n`;
    }
    
    if (recentActivities && recentActivities.length > 0) {
      formatted += '\n最近活动：\n';
      // 检查recentActivities是否为字符串数组或对象数组
      recentActivities.slice(0, 3).forEach((activity: any, index: number) => {
        if (typeof activity === 'string') {
          // 如果是字符串数组，直接输出
          formatted += `  ${index + 1}. ${activity}\n`;
        } else {
          // 如果是对象数组，输出type和date
          formatted += `  ${index + 1}. ${activity.type || '未知类型'} - ${activity.date || '未知日期'}\n`;
        }
      });
    }
    
    return formatted;
  }

  /**
   * 格式化学习伴侣数据
   */
  private formatLearningPartnerData(data: any): string {
    const { tasks, resources, taskStats } = data || {};
    
    let formatted = '学习伴侣数据：\n';
    
    if (taskStats) {
      formatted += `- 总任务数：${taskStats.total || 0}个\n`;
      formatted += `- 完成率：${taskStats.completionRate || 0}%\n`;
      formatted += `- 进行中任务数：${taskStats.inProgress || 0}个\n`;
      formatted += `- 待办任务数：${taskStats.wantToDo || 0}个\n`;
      formatted += `- 已完成任务数：${taskStats.completed || 0}个\n`;
    }
    
    const learningTasks = Array.isArray(tasks) ? tasks : [];
    if (learningTasks.length > 0) {
      formatted += `\n学习任务：\n`;
      const highPriorityTasks = learningTasks.filter((t: any) => t && t.priority === 3);
      if (highPriorityTasks.length > 0) {
        formatted += `- 高优先级任务：${highPriorityTasks.length}个\n`;
        highPriorityTasks.slice(0, 3).forEach((task: any, index: number) => {
          formatted += `  ${index + 1}. ${task.title || '无标题'} - ${task.status || '未知状态'} - ${task.deadline ? new Date(task.deadline).toLocaleDateString() : '无截止日期'}\n`;
        });
      }
      
      const overdueTasks = learningTasks.filter((t: any) => t && t.deadline && t.deadline < Date.now() && t.status !== 'completed');
      if (overdueTasks.length > 0) {
        formatted += `- 逾期任务：${overdueTasks.length}个\n`;
      }
    }
    
    const learningResources = Array.isArray(resources) ? resources : [];
    if (learningResources.length > 0) {
      formatted += `\n学习资源：\n`;
      formatted += `- 资源总数：${learningResources.length}个\n`;
      const inProgressResources = learningResources.filter((r: any) => r && r.status === 'in-progress');
      if (inProgressResources.length > 0) {
        formatted += `- 学习中资源：${inProgressResources.length}个\n`;
      }
    }
    
    return formatted;
  }
  
  /**
   * 格式化AI助手数据
   */
  private formatAIAssistantData(data: any): string {
    const { conversationHistory, recentMessages, stats } = data || {};
    
    let formatted = 'AI助手数据：\n';
    
    // 优先使用stats中的统计数据
    if (stats) {
      formatted += `- 对话总数：${stats.totalConversations || 0}条\n`;
      formatted += `- 最近消息数：${stats.recentMessageCount || 0}条\n`;
    } else {
      // 兼容旧的数据结构
      const allMessages = Array.isArray(recentMessages) ? recentMessages : Array.isArray(conversationHistory) ? conversationHistory : [];
      formatted += `- 对话总数：${Array.isArray(conversationHistory) ? conversationHistory.length : 0}条\n`;
      formatted += `- 最近消息数：${allMessages.length || 0}条\n`;
    }
    
    // 处理最近的消息
    if (recentMessages && Array.isArray(recentMessages) && recentMessages.length > 0) {
      formatted += '\n最近的消息：\n';
      recentMessages.slice(0, 3).forEach((message: any, index: number) => {
        formatted += `  ${index + 1}. ${message.content || '无内容'} - ${message.timestamp || '未知时间'}\n`;
      });
    }
    
    return formatted;
  }
  
  /**
   * 格式化整合视图数据
   */
  private formatIntegratedData(data: any): string {
    const { overview, stats, taskStats, lifeMapStats } = data || {};
    
    let formatted = '整合视图数据：\n';
    
    // 基本概览
    if (overview) {
      formatted += `- 活动状态：${overview.activity || '未知'}\n`;
      formatted += `- 最后登录：${overview.lastLogin || '未知时间'}\n`;
    }
    
    // 统计数据
    if (stats) {
      formatted += `- 任务完成率：${stats.taskCompletionRate || 0}%\n`;
      formatted += `- 专注时间：${stats.focusTime || 0}分钟\n`;
      formatted += `- 情绪记录：${stats.moodEntries || 0}条\n`;
    }
    
    // 任务统计
    if (taskStats) {
      formatted += `- 任务总数：${taskStats.total || 0}个\n`;
      formatted += `- 已完成任务：${taskStats.completed || 0}个\n`;
      formatted += `- 待办任务：${taskStats.pending || 0}个\n`;
    }
    
    // 人生地图统计
    if (lifeMapStats) {
      formatted += `- 里程碑总数：${lifeMapStats.totalMilestones || 0}个\n`;
      formatted += `- 已完成里程碑：${lifeMapStats.completedMilestones || 0}个\n`;
      formatted += `- 进行中目标：${lifeMapStats.activeGoals || 0}个\n`;
    }
    
    return formatted;
  }
  
  /**
   * 格式化默认数据
   */
  private formatDefaultData(data: any): string {
    const { overview, stats, taskStats } = data || {};
    
    let formatted = '页面数据：\n';
    
    // 基本概览
    if (overview) {
      formatted += `- 活动状态：${overview.activity || '未知'}\n`;
      formatted += `- 最后登录：${overview.lastLogin || '未知时间'}\n`;
    }
    
    // 统计数据
    if (stats) {
      formatted += `- 任务完成率：${stats.taskCompletionRate || 0}%\n`;
      formatted += `- 专注时间：${stats.focusTime || 0}分钟\n`;
      formatted += `- 情绪记录：${stats.moodEntries || 0}条\n`;
    }
    
    // 任务统计
    if (taskStats) {
      formatted += `- 任务总数：${taskStats.total || 0}个\n`;
      formatted += `- 已完成任务：${taskStats.completed || 0}个\n`;
      formatted += `- 待办任务：${taskStats.pending || 0}个\n`;
    }
    
    return formatted;
  }
  
  // 格式化阅读数据
  private formatReadingData(data: any): string {
    const { books, stats } = data || {};
    
    let formatted = '阅读管理数据：\n';
    
    if (stats) {
      formatted += `- 总书籍数：${stats.total || 0}本\n`;
      formatted += `- 已读完书籍数：${stats.completed || 0}本\n`;
      formatted += `- 在读书籍数：${stats.reading || 0}本\n`;
      formatted += `- 想读书籍数：${stats.wantToRead || 0}本\n`;
    } else if (Array.isArray(books)) {
      // 当没有stats对象时，根据books数组计算各种状态的书籍数
      const total = books.length;
      const completed = books.filter(book => book.status === 'completed').length;
      const reading = books.filter(book => book.status === 'reading').length;
      const wantToRead = books.filter(book => book.status === 'not-started').length;
      
      formatted += `- 总书籍数：${total}本\n`;
      formatted += `- 已读完书籍数：${completed}本\n`;
      formatted += `- 在读书籍数：${reading}本\n`;
      formatted += `- 想读书籍数：${wantToRead}本\n`;
    } else {
      formatted += `- 总书籍数：0本\n`;
      formatted += `- 已读完书籍数：0本\n`;
      formatted += `- 在读书籍数：0本\n`;
      formatted += `- 想读书籍数：0本\n`;
    }
    
    return formatted;
  }
  
  // 格式化习惯数据
  private formatHabitData(data: any): string {
    const { habits, stats } = data || {};
    
    let formatted = '习惯管理数据：\n';
    
    if (stats) {
      formatted += `- 总习惯数：${stats.total || 0}个\n`;
      formatted += `- 已完成习惯数：${stats.completed || 0}个\n`;
      formatted += `- 进行中习惯数：${stats.inProgress || 0}个\n`;
      formatted += `- 习惯完成率：${stats.completionRate || 0}%\n`;
    } else {
      formatted += `- 总习惯数：${Array.isArray(habits) ? habits.length : 0}个\n`;
    }
    
    return formatted;
  }
  
  // 格式化课程数据
  private formatCourseData(data: any): string {
    const { courses, stats } = data || {};
    
    let formatted = '课程管理数据：\n';
    
    if (stats) {
      formatted += `- 总课程数：${stats.total || 0}门\n`;
      formatted += `- 已完成课程数：${stats.completed || 0}门\n`;
      formatted += `- 进行中课程数：${stats.inProgress || 0}门\n`;
      formatted += `- 课程完成率：${stats.completionRate || 0}%\n`;
    } else {
      formatted += `- 总课程数：${Array.isArray(courses) ? courses.length : 0}门\n`;
    }
    
    return formatted;
  }
  
  // 格式化创意数据
  private formatCreativeData(data: any): string {
    const { projects, ideas, stats } = data || {};
    
    let formatted = '创意管理数据：\n';
    
    if (stats) {
      formatted += `- 总项目数：${stats.totalProjects || 0}个\n`;
      formatted += `- 总想法数：${stats.totalIdeas || 0}个\n`;
      formatted += `- 已验证想法数：${stats.verifiedIdeas || 0}个\n`;
    } else {
      formatted += `- 总项目数：${Array.isArray(projects) ? projects.length : 0}个\n`;
      formatted += `- 总想法数：${Array.isArray(ideas) ? ideas.length : 0}个\n`;
    }
    
    return formatted;
  }
  
  // 格式化收件箱数据
  private formatInboxData(data: any): string {
    const { items, stats } = data || {};
    
    let formatted = '收件箱数据：\n';
    
    if (stats) {
      formatted += `- 总条目数：${stats.total || 0}条\n`;
      formatted += `- 已处理条目数：${stats.processed || 0}条\n`;
      formatted += `- 未处理条目数：${stats.unprocessed || 0}条\n`;
      formatted += `- 处理率：${stats.processingRate || 0}%\n`;
    } else {
      formatted += `- 总条目数：${Array.isArray(items) ? items.length : 0}条\n`;
    }
    
    return formatted;
  }
  
  // 格式化食谱数据
  private formatRecipeData(data: any): string {
    const { recipes, stats } = data || {};
    
    let formatted = '食谱管理数据：\n';
    
    if (stats) {
      formatted += `- 总食谱数：${stats.total || 0}道\n`;
      formatted += `- 已收藏食谱数：${stats.favorited || 0}道\n`;
      formatted += `- 已尝试食谱数：${stats.tried || 0}道\n`;
    } else {
      formatted += `- 总食谱数：${Array.isArray(recipes) ? recipes.length : 0}道\n`;
    }
    
    return formatted;
  }
  
  // 格式化健身数据
  private formatFitnessData(data: any): string {
    const { workouts, stats } = data || {};
    
    let formatted = '健身管理数据：\n';
    
    if (stats) {
      formatted += `- 总锻炼次数：${stats.totalWorkouts || 0}次\n`;
      formatted += `- 总锻炼时长：${stats.totalDuration || 0}分钟\n`;
      formatted += `- 本周锻炼次数：${stats.weeklyWorkouts || 0}次\n`;
      formatted += `- 本月锻炼次数：${stats.monthlyWorkouts || 0}次\n`;
    } else {
      formatted += `- 总锻炼次数：${Array.isArray(workouts) ? workouts.length : 0}次\n`;
    }
    
    return formatted;
  }
  
  // 格式化日记数据
  private formatDiaryData(data: any): string {
    const { entries, stats, emotionStats, currentYear, currentMonth } = data || {};
    
    let formatted = '日记数据：\n';
    
    if (stats) {
      formatted += `- 总日记条目数：${stats.totalEntries || 0}条\n`;
      formatted += `- 今年日记条目数：${stats.yearEntries || 0}条\n`;
      formatted += `- 本月日记条目数：${stats.monthEntries || 0}条\n`;
      formatted += `- 日记连续天数：${stats.streakDays || 0}天\n`;
    } else {
      const entriesArray = Array.isArray(entries) ? entries : [];
      formatted += `- 总日记条目数：${entriesArray.length || 0}条\n`;
      
      // 计算今年和本月的日记数
      if (currentYear) {
        const yearEntries = entriesArray.filter(e => e?.fullDate?.startsWith(`${currentYear}年`)).length;
        formatted += `- 今年日记条目数：${yearEntries || 0}条\n`;
      }
      
      if (currentYear && currentMonth !== undefined) {
        const monthEntries = entriesArray.filter(e => {
          if (!e?.fullDate) return false;
          const [year, monthPart] = e.fullDate.split('年');
          const month = parseInt(monthPart.split('月')[0]);
          return year === `${currentYear}` && month === currentMonth + 1;
        }).length;
        formatted += `- 本月日记条目数：${monthEntries || 0}条\n`;
      }
    }
    
    // 添加情绪统计数据
    if (emotionStats) {
      formatted += '- 情绪记录：\n';
      formatted += `  - 情绪记录总数：${emotionStats.totalEmotionEntries || 0}条\n`;
      formatted += `  - 平均情绪强度：${emotionStats.averageIntensity || 0}\n`;
      formatted += `  - 日记完成率：${emotionStats.completionRate || 0}%\n`;
    }
    
    return formatted;
  }
  
  // 格式化今日任务数据
  private formatTodayTaskData(data: any): string {
    const { tasks, stats } = data || {};
    
    let formatted = '今日任务数据：\n';
    
    if (stats) {
      formatted += `- 今日任务总数：${stats.total || 0}个\n`;
      formatted += `- 已完成任务数：${stats.completed || 0}个\n`;
      formatted += `- 待处理任务数：${stats.pending || 0}个\n`;
      formatted += `- 任务完成率：${stats.completionRate || 0}%\n`;
    } else {
      formatted += `- 今日任务总数：${Array.isArray(tasks) ? tasks.length : 0}个\n`;
    }
    
    return formatted;
  }
  
  // 格式化设置规划数据
  private formatSettingPlannerData(data: any): string {
    const { settings, plans, stats } = data || {};
    
    let formatted = '设置规划数据：\n';
    
    if (stats) {
      formatted += `- 总设置项数：${stats.totalSettings || 0}项\n`;
      formatted += `- 总规划数：${stats.totalPlans || 0}个\n`;
      formatted += `- 已完成规划数：${stats.completedPlans || 0}个\n`;
    } else {
      formatted += `- 总设置项数：${Array.isArray(settings) ? settings.length : 0}项\n`;
      formatted += `- 总规划数：${Array.isArray(plans) ? plans.length : 0}个\n`;
    }
    
    return formatted;
  }
  
  // 格式化购物清单数据
  private formatWishlistData(data: any): string {
    const { items, stats } = data || {};
    
    let formatted = '购物清单数据：\n';
    
    if (stats) {
      formatted += `- 总物品数：${stats.totalItems || 0}件\n`;
      formatted += `- 已购买物品数：${stats.purchasedItems || 0}件\n`;
      formatted += `- 待购买物品数：${stats.pendingItems || 0}件\n`;
      formatted += `- 总预算：${stats.totalBudget || 0}元\n`;
    } else {
      formatted += `- 总物品数：${Array.isArray(items) ? items.length : 0}件\n`;
    }
    
    return formatted;
  }
  
  // 格式化财务数据
  private formatFinanceData(data: any): string {
    const { transactions, accounts, stats } = data || {};
    
    let formatted = '财务数据：\n';
    
    if (stats) {
      formatted += `- 总收入：${stats.totalIncome || 0}元\n`;
      formatted += `- 总支出：${stats.totalExpense || 0}元\n`;
      formatted += `- 结余：${stats.balance || 0}元\n`;
      formatted += `- 账户总数：${stats.totalAccounts || 0}个\n`;
    } else {
      formatted += `- 交易总数：${Array.isArray(transactions) ? transactions.length : 0}笔\n`;
      formatted += `- 账户总数：${Array.isArray(accounts) ? accounts.length : 0}个\n`;
    }
    
    return formatted;
  }
  
  // 格式化工作任务列表数据
  private formatWorkersTaskListData(data: any): string {
    const { tasks, stats } = data || {};
    
    let formatted = '工作任务列表数据：\n';
    
    if (stats) {
      formatted += `- 总任务数：${stats.totalTasks || 0}个\n`;
      formatted += `- 已完成任务数：${stats.completedTasks || 0}个\n`;
      formatted += `- 待处理任务数：${stats.pendingTasks || 0}个\n`;
      formatted += `- 任务完成率：${stats.completionRate || 0}%\n`;
    } else {
      formatted += `- 总任务数：${Array.isArray(tasks) ? tasks.length : 0}个\n`;
    }
    
    return formatted;
  }
  
  // 格式化开心事数据
  private formatHappyThingsData(data: any): string {
    const { happyThings, stats } = data || {};
    
    let formatted = '开心事数据：\n';
    
    if (stats) {
      formatted += `- 总开心事数：${stats.totalHappyThings || 0}件\n`;
      formatted += `- 本周开心事数：${stats.weeklyHappyThings || 0}件\n`;
      formatted += `- 本月开心事数：${stats.monthlyHappyThings || 0}件\n`;
    } else {
      formatted += `- 总开心事数：${Array.isArray(happyThings) ? happyThings.length : 0}件\n`;
    }
    
    return formatted;
  }
  
  // 格式化日历数据
  private formatCalendarData(data: any): string {
    const { events, tasks, festivals, dateRange, viewType } = data || {};
    
    let formatted = '日历数据：\n';
    
    // 视图类型信息
    if (viewType) {
      formatted += `- 视图类型：${viewType === 'day' ? '日视图' : viewType === 'week' ? '周视图' : '月视图'}\n`;
    }
    
    // 日期范围信息
    if (dateRange && dateRange.startDate && dateRange.endDate) {
      const startDate = new Date(dateRange.startDate);
      const endDate = new Date(dateRange.endDate);
      formatted += `- 日期范围：${startDate.toLocaleDateString('zh-CN')} 至 ${endDate.toLocaleDateString('zh-CN')}\n`;
    }
    
    // 事件信息
    const allEvents = Array.isArray(events) ? events : [];
    formatted += `- 事件总数：${allEvents.length || 0}个\n`;
    
    if (allEvents.length > 0) {
      // 按日期分组事件
      const eventsByDate = allEvents.reduce((acc: any, event: any) => {
        const date = new Date(event.startDate).toDateString();
        if (!acc[date]) {
          acc[date] = [];
        }
        acc[date].push(event);
        return acc;
      }, {});
      
      formatted += '\n事件详情：\n';
      Object.entries(eventsByDate).forEach(([dateStr, dateEvents]: [string, any[]]) => {
        const date = new Date(dateStr).toLocaleDateString('zh-CN');
        formatted += `  ${date}：${dateEvents.length}个事件\n`;
        dateEvents.slice(0, 2).forEach((event: any) => {
          formatted += `    - ${event.title}（${event.allDay ? '全天' : `${new Date(event.startDate).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`}）\n`;
        });
        if (dateEvents.length > 2) {
          formatted += `    - ... 还有${dateEvents.length - 2}个事件\n`;
        }
      });
    }
    
    // 任务信息
    const allTasks = Array.isArray(tasks) ? tasks : [];
    formatted += `- 任务总数：${allTasks.length || 0}个\n`;
    
    if (allTasks.length > 0) {
      // 按优先级分组任务
      const highPriorityTasks = allTasks.filter((task: any) => task.priority === 'urgent' || task.priority === 'high' || task.priority === 3);
      const mediumPriorityTasks = allTasks.filter((task: any) => task.priority === 'medium' || task.priority === 2);
      const lowPriorityTasks = allTasks.filter((task: any) => task.priority === 'low' || task.priority === 1);
      
      formatted += '\n任务详情：\n';
      if (highPriorityTasks.length > 0) {
        formatted += `  高优先级任务：${highPriorityTasks.length}个\n`;
        highPriorityTasks.slice(0, 2).forEach((task: any) => {
          formatted += `    - ${task.title || '无标题任务'}（截止：${task.dueDate ? new Date(task.dueDate).toLocaleDateString('zh-CN') : '无'}）\n`;
        });
      }
      if (mediumPriorityTasks.length > 0) {
        formatted += `  中优先级任务：${mediumPriorityTasks.length}个\n`;
      }
      if (lowPriorityTasks.length > 0) {
        formatted += `  低优先级任务：${lowPriorityTasks.length}个\n`;
      }
      if (allTasks.length > 4) {
        formatted += `  - ... 还有${allTasks.length - 4}个任务\n`;
      }
    }
    
    // 节日信息
    const allFestivals = Array.isArray(festivals) ? festivals : [];
    formatted += `- 附近节日总数：${allFestivals.length || 0}个\n`;
    
    if (allFestivals.length > 0) {
      // 按日期排序节日
      const sortedFestivals = [...allFestivals].sort((a, b) => {
        return new Date(a.date).getTime() - new Date(b.date).getTime();
      });
      
      formatted += '\n附近节日详情：\n';
      sortedFestivals.forEach((festival: any) => {
        const festivalDate = new Date(festival.date);
        const importance = festival.importance === 'high' ? '重要' : festival.importance === 'medium' ? '一般' : '次要';
        formatted += `  - ${festival.name}（${festivalDate.toLocaleDateString('zh-CN')}，${importance}节日）\n`;
      });
    }
    
    return formatted;
  }

  /**
   * 构建生成提醒的提示词
   */
  private buildReminderPrompt(
    pageType: PageType, 
    data: any, 
    userContext?: any
  ): string {
    // 根据页面类型提取和格式化数据，使提供给AI的数据更具体、结构化
    const formattedData = this.formatDataForAI(pageType, data);
    
    // 获取页面类型名称
    const pageTypeName = this.getPageTypeName(pageType);
    
    // 构建更有针对性的提示词，明确要求AI只使用当前页面的数据
    let prompt = `嘿，我正在查看用户的${pageTypeName}页面数据，想请你帮忙生成1个贴心又实用的智能提醒。`;
    
    if (userContext) {
      prompt += `\n\n关于用户的一些情况：${JSON.stringify(userContext)}`;
    }
    
    prompt += `\n\n当前${pageTypeName}页面结构化数据：\n${formattedData}`;
    
    prompt += `

请严格按照以下要求生成提醒：
1. 只使用上面提供的${pageTypeName}页面数据，不要使用任何其他数据
2. 提醒内容必须与${pageTypeName}页面的功能和数据相关
3. 用"你"而不是"用户"称呼
4. 语言要亲切自然，像朋友在说话一样
5. 可以适当加入一些表情符号或轻松的语气词
6. 只返回一个最重要、最相关的提醒，不要返回多个
7. 基于提供的具体数据生成有针对性的提醒，而不是泛泛而谈
8. 提醒必须有实际的参考价值，能够帮助用户改进或了解当前页面的数据

请以JSON格式返回提醒对象，包含以下字段:
- type: 提醒类型 ('insight', 'suggestion', 'warning', 'encouragement')
- title: 用亲切自然的语言写提醒标题
- content: 提醒内容，口语化、温暖的表达方式
- priority: 优先级 ('low', 'medium', 'high')
- actionable: 是否可操作
- actions: 可操作项列表(如果actionable为true)

举个例子：
如果是任务页面，不要说"用户应该完成任务"，而要说"我看到你还有几个任务没完成，要不要先处理那个紧急的？"
如果是学习页面，不要说"用户应该学习"，而要说"你最近学习进度不错，要不要继续保持这个节奏？"`;
    
    return prompt;
  }

  /**
   * 构建回答问题的提示词
   */
  private buildQAPrompt(
    pageType: PageType, 
    data: any, 
    userContext: any,
    question: string
  ): string {
    let prompt = `基于以下${this.getPageTypeName(pageType)}数据，回答用户的问题。`;
    
    if (userContext) {
      prompt += `\n用户背景: ${JSON.stringify(userContext)}`;
    }
    
    prompt += `\n页面数据: ${JSON.stringify(data)}`;
    prompt += `\n用户问题: ${question}`;
    
    prompt += `
    
请提供准确、有用的回答，并尽可能引用页面数据中的具体信息来支持你的回答。如果问题与页面数据无关，请礼貌地说明并提供一般性建议。`;
    
    return prompt;
  }

  /**
   * 解析AI响应为提醒对象
   */
  private parseReminderResponse(response: string, pageType: PageType): AIReminder[] {
    try {
      // 尝试直接解析JSON响应
      try {
        const remindersData = JSON.parse(response);
        
        // 处理单个提醒对象的情况
        if (!Array.isArray(remindersData) && typeof remindersData === 'object') {
          const reminder = remindersData;
          return [{
            id: `reminder-${pageType}-${Date.now()}`,
            type: reminder.type || 'suggestion',
            title: reminder.title || '智能提醒',
            content: reminder.content || '',
            priority: reminder.priority || 'medium',
            actionable: reminder.actionable || false,
            actions: reminder.actions || [],
            timestamp: new Date().toISOString(),
            pageType
          }];
        }
        
        if (Array.isArray(remindersData)) {
          // 只返回第一个提醒卡片
          const firstReminder = remindersData[0];
          if (firstReminder) {
            return [{
              id: `reminder-${pageType}-${Date.now()}`,
              type: firstReminder.type || 'suggestion',
              title: firstReminder.title || '智能提醒',
              content: firstReminder.content || '',
              priority: firstReminder.priority || 'medium',
              actionable: firstReminder.actionable || false,
              actions: firstReminder.actions || [],
              timestamp: new Date().toISOString(),
              pageType
            }];
          }
        }
      } catch (jsonError) {
        console.warn('无法直接解析AI提醒响应为JSON，尝试提取JSON部分:', jsonError);
      }
      
      // 尝试从响应中提取JSON部分（处理AI返回的包含```json标记的情况）
      const jsonMatch = response.match(/```json\s*([\s\S]*?)\s*```/);
      if (jsonMatch && jsonMatch[1]) {
        try {
          const remindersData = JSON.parse(jsonMatch[1]);
          
          // 处理单个提醒对象的情况
          if (!Array.isArray(remindersData) && typeof remindersData === 'object') {
            const reminder = remindersData;
            return [{
              id: `reminder-${pageType}-${Date.now()}`,
              type: reminder.type || 'suggestion',
              title: reminder.title || '智能提醒',
              content: reminder.content || '',
              priority: reminder.priority || 'medium',
              actionable: reminder.actionable || false,
              actions: reminder.actions || [],
              timestamp: new Date().toISOString(),
              pageType
            }];
          }
          
          if (Array.isArray(remindersData)) {
            // 只返回第一个提醒卡片
            const firstReminder = remindersData[0];
            if (firstReminder) {
              return [{
                id: `reminder-${pageType}-${Date.now()}`,
                type: firstReminder.type || 'suggestion',
                title: firstReminder.title || '智能提醒',
                content: firstReminder.content || '',
                priority: firstReminder.priority || 'medium',
                actionable: firstReminder.actionable || false,
                actions: firstReminder.actions || [],
                timestamp: new Date().toISOString(),
                pageType
              }];
            }
          }
        } catch (extractedJsonError) {
          console.warn('无法解析提取的JSON部分:', extractedJsonError);
        }
      }
      
      // 尝试查找JSON对象（不包含在代码块中的情况）
      const jsonObjectMatch = response.match(/\{[\s\S]*?\}/);
      if (jsonObjectMatch) {
        try {
          const reminder = JSON.parse(jsonObjectMatch[0]);
          return [{
            id: `reminder-${pageType}-${Date.now()}`,
            type: reminder.type || 'suggestion',
            title: reminder.title || '智能提醒',
            content: reminder.content || '',
            priority: reminder.priority || 'medium',
            actionable: reminder.actionable || false,
            actions: reminder.actions || [],
            timestamp: new Date().toISOString(),
            pageType
          }];
        } catch (jsonObjectError) {
          console.warn('无法解析JSON对象:', jsonObjectError);
        }
      }
      
      // 如果JSON解析失败，尝试从文本中提取提醒信息
      console.warn('JSON解析失败，尝试从文本中提取提醒信息');
      
      // 按行分割响应，尝试识别提醒内容
      const lines = response.split('\n').filter(line => line.trim());
      const reminders: AIReminder[] = [];
      
      // 查找可能的提醒模式
      let currentReminder: Partial<AIReminder> | null = null;
      
      for (const line of lines) {
        const trimmedLine = line.trim();
        
        // 跳过代码块标记
        if (trimmedLine.startsWith('```')) continue;
        
        // 尝试识别标题行（通常包含"提醒"、"建议"等关键词）
        if (trimmedLine.includes('标题') || trimmedLine.includes('提醒') || trimmedLine.includes('建议')) {
          // 如果已有当前提醒，先保存
          if (currentReminder && currentReminder.title) {
            reminders.push(this.createReminderFromPartial(currentReminder, pageType, reminders.length));
          }
          
          // 开始新提醒
          currentReminder = {
            title: trimmedLine.replace(/^["']|["']$/g, '').replace(/^(标题|提醒|建议)[:：]\s*/, ''),
            type: 'suggestion',
            priority: 'medium',
            actionable: false
          };
        }
        // 尝试识别内容行
        else if (currentReminder && trimmedLine.includes('内容')) {
          currentReminder.content = trimmedLine.replace(/^["']|["']$/g, '').replace(/^(内容)[:：]\s*/, '');
        }
        // 尝试识别类型行
        else if (currentReminder && (trimmedLine.includes('type') || trimmedLine.includes('类型'))) {
          const typeMatch = trimmedLine.match(/(type|类型)[:：]\s*["']?(\w+)["']?/);
          if (typeMatch && ['insight', 'suggestion', 'warning', 'encouragement'].includes(typeMatch[2])) {
            currentReminder.type = typeMatch[2] as 'insight' | 'suggestion' | 'warning' | 'encouragement';
          }
        }
        // 尝试识别优先级行
        else if (currentReminder && (trimmedLine.includes('priority') || trimmedLine.includes('优先级'))) {
          const priorityMatch = trimmedLine.match(/(priority|优先级)[:：]\s*["']?(\w+)["']?/);
          if (priorityMatch && ['low', 'medium', 'high'].includes(priorityMatch[2])) {
            currentReminder.priority = priorityMatch[2] as 'low' | 'medium' | 'high';
          }
        }
        // 如果当前行看起来像是一个完整的提醒（包含引号），尝试解析
        else if (trimmedLine.includes('"title"') || trimmedLine.includes("'title'")) {
          // 如果已有当前提醒，先保存
          if (currentReminder && currentReminder.title) {
            reminders.push(this.createReminderFromPartial(currentReminder, pageType, reminders.length));
          }
          
          // 尝试解析这一行中的JSON对象
          try {
            const objMatch = trimmedLine.match(/\{[^}]*\}/);
            if (objMatch) {
              const obj = JSON.parse(objMatch[0]);
              currentReminder = obj;
            }
          } catch (e) {
            // 忽略解析错误，继续处理下一行
          }
        }
        // 如果没有当前提醒，且当前行不为空，尝试创建一个简单的提醒
        else if (!currentReminder && trimmedLine.length > 10) {
          currentReminder = {
            title: trimmedLine.substring(0, 30),
            content: trimmedLine,
            type: 'suggestion',
            priority: 'medium',
            actionable: false
          };
        }
      }
      
      // 保存最后一个提醒
      if (currentReminder && currentReminder.title) {
        reminders.push(this.createReminderFromPartial(currentReminder, pageType, reminders.length));
      }
      
      // 如果成功提取了至少一个提醒，返回它们
      if (reminders.length > 0) {
        console.log(`成功从文本中提取了 ${reminders.length} 个提醒`);
        return reminders;
      }
      
      // 如果所有方法都失败，使用整个响应作为单个提醒的内容
      console.warn('无法从响应中提取结构化提醒，将整个响应作为单个提醒');
      return [{
        id: `reminder-${pageType}-${Date.now()}-0`,
        type: 'suggestion',
        title: 'AI智能提醒',
        content: response.length > 200 ? response.substring(0, 200) + '...' : response,
        priority: 'medium',
        actionable: false,
        timestamp: new Date().toISOString(),
        pageType
      }];
    } catch (error) {
      console.error('解析AI提醒响应时出错:', error);
    }
    
    // 如果所有方法都失败，返回默认提醒
    return this.getDefaultReminders(pageType);
  }
  
  /**
   * 从部分提醒对象创建完整的提醒对象
   */
  private createReminderFromPartial(
    partial: Partial<AIReminder>, 
    pageType: PageType, 
    index: number
  ): AIReminder {
    return {
      id: `reminder-${pageType}-${Date.now()}-${index}`,
      type: partial.type || 'suggestion',
      title: partial.title || '智能提醒',
      content: partial.content || '',
      priority: partial.priority || 'medium',
      actionable: partial.actionable || false,
      actions: partial.actions || [],
      timestamp: new Date().toISOString(),
      pageType
    };
  }

  /**
   * 获取默认提醒
   */
  private getDefaultReminders(pageType: PageType): AIReminder[] {
    const timestamp = new Date().toISOString();
    
    switch (pageType) {
      case 'tasks':
        return [
          {
            id: `reminder-tasks-${Date.now()}-1`,
            type: 'suggestion',
            title: '先处理重要的任务吧！',
            content: '我发现你还有几个任务没完成，要不要先处理那个紧急的？这样你会感觉更轻松一些～',
            priority: 'medium',
            actionable: true,
            actions: ['查看高优先级任务', '调整任务时间'],
            timestamp,
            pageType
          }
        ];
      
      case 'emotions':
        return [
          {
            id: `reminder-emotions-${Date.now()}-1`,
            type: 'insight',
            title: '今天心情怎么样？',
            content: '记录一下现在的心情吧，这样以后回头看会很有意思的！我发现坚持记录情绪的人，对自己了解会更深哦～',
            priority: 'medium',
            actionable: true,
            actions: ['记录当前情绪', '查看情绪趋势'],
            timestamp,
            pageType
          }
        ];
      
      case 'pomodoro':
        return [
          {
            id: `reminder-pomodoro-${Date.now()}-1`,
            type: 'suggestion',
            title: '来个番茄钟吧！',
            content: '要不要试试番茄工作法？25分钟专注工作，5分钟休息，这样效率会更高哦！我已经帮你准备好了～',
            priority: 'medium',
            actionable: true,
            actions: ['开始番茄钟', '查看工作统计'],
            timestamp,
            pageType
          }
        ];
      
      default:
        return [
          {
            id: `reminder-${pageType}-${Date.now()}-1`,
            type: 'suggestion',
            title: '发现新功能！',
            content: '我注意到你可能还没试过这个功能，要不要探索一下？说不定会有惊喜呢！',
            priority: 'medium',
            actionable: false,
            timestamp,
            pageType
          }
        ];
    }
  }

  /**
   * 提取与问题相关的数据
   */
  private extractRelatedData(data: any, question: string): any {
    // 简单实现：返回所有数据
    // 在实际应用中，可以根据问题关键词提取更相关的数据
    return data;
  }

  /**
   * 获取页面类型名称
   */
  private getPageTypeName(pageType: PageType): string {
    switch (pageType) {
      case 'tasks':
        return '任务管理';
      case 'dashboard':
        return '系统概览';
      case 'emotions':
        return '情绪监测';
      case 'pomodoro':
        return '番茄钟';
      case 'social':
        return '社交网络';
      case 'lifeMap':
        return '人生地图';
      case 'futureLetter':
        return '未来信件';
      case 'aiAssistant':
        return 'AI助手';
      case 'learningPartner':
        return '学习伴侣';
      // 阅读相关页面
      case 'reading':
      case 'reading-management':
        return '阅读管理';
      // 习惯相关页面
      case 'habit':
      case 'habit-management':
      case 'habit-tracking':
      case 'habit-goal':
      case 'habit-goals':
        return '习惯管理';
      // 课程相关页面
      case 'course':
      case 'course-management':
      case 'unified-course-management':
        return '课程管理';
      // 创意相关页面
      case 'creative-project':
      case 'creative-projects':
      case 'creative-idea':
        return '创意管理';
      // 收件箱相关页面
      case 'inbox':
      case 'inbox-free':
        return '收件箱';
      // 食谱相关页面
      case 'recipe':
      case 'yo-recipe':
        return '食谱管理';
      // 健身相关页面
      case 'fitness':
      case 'fitness-center':
        return '健身管理';
      // 日记相关页面
      case 'diary':
      case 'multi-year-diary':
        return '日记管理';
      // 今日任务页面
      case 'today-task':
        return '今日任务';
      // 设置规划页面
      case 'setting-planner':
        return '设置规划';
      // 购物清单页面
      case 'wishlist':
        return '购物清单';
      // 财务相关页面
      case 'finance':
      case 'finance-hub':
      case 'asset-management':
      case 'financial-management':
        return '财务管理';
      // 工作任务列表页面
      case 'workers-task-list':
        return '工作任务列表';
      // 开心事页面
      case 'happy-things':
        return '开心事';
      // 整合视图页面
      case 'integrated':
        return '整合视图';
      default:
        return '未知页面';
    }
  }
}

// 导出单例实例
export const pageAIIntegrationService = PageAIIntegrationService.getInstance();