// 仪表板数据服务 - 处理数据分析仪表板的数据获取和处理
import { LocalDataService } from './localDataService';
import { PredictionService } from './predictionService';
import { format, subDays } from 'date-fns';
import { TimeSeriesData, CategoryData } from '@/components/charts/ChartTypes';

// 仪表板数据接口
export interface DashboardData {
  taskStats: {
    total: number;
    completed: number;
    pending: number;
    overdue: number;
    completionRate: number;
    priorityDistribution: CategoryData[];
    completionTrend: TimeSeriesData[];
  };
  emotionStats: {
    averageMood: number;
    moodTrend: 'improving' | 'stable' | 'declining';
    dominantEmotion: string;
    emotionLogCount: number;
    emotionDistribution: CategoryData[];
    moodTrendData: TimeSeriesData[];
  };
  pomodoroStats: {
    totalSessions: number;
    totalFocusTime: number;
    averageSessionLength: number;
    dailyGoalProgress: number;
    focusEfficiency: number;
    sessionTrend: TimeSeriesData[];
    hourlyDistribution: CategoryData[];
  };
  aiStats: {
    totalInteractions: number;
    averageConfidence: number;
    mostUsedFeature: string;
    learningProgress: number;
    interactionTrend: TimeSeriesData[];
    featureUsage: CategoryData[];
  };
  productivity: {
    daily: TimeSeriesData[];
    weekly: number[];
    monthly: number[];
    trend: 'up' | 'down' | 'stable';
    efficiencyScore: number;
    peakHours: CategoryData[];
  };
  habits: {
    streak: number;
    consistency: number;
    improvement: number;
    patterns: string[];
    habitRadar: Array<{ subject: string; value: number; fullMark: number }>;
  };
  journalStats: {
    totalEntries: number;
    recentEntries: number;
    entryTrend: TimeSeriesData[];
  };
  socialStats: {
    totalContacts: number;
    relationshipCount: number;
    interactionTrend: TimeSeriesData[];
    relationshipTypeDistribution: CategoryData[];
  };
  creativeStats: {
    totalIdeas: number;
    ideaTrend: TimeSeriesData[];
  };
  readingStats: {
    totalBooks: number;
    readingProgress: number;
  };
  predictions: {
    tomorrowProductivity: number;
    recommendedFocusTime: string;
    emotionForecast: string;
    taskCompletionProbability: number;
    productivityForecast: TimeSeriesData[];
    confidence: number;
  };
}

export class DashboardDataService {
  private static instance: DashboardDataService;
  private localDataService: LocalDataService;
  private predictionService: PredictionService;
  private cache: Map<string, { data: any; timestamp: number }>;
  private cacheExpiryTime: number = 5 * 60 * 1000; // 5分钟缓存过期时间

  private constructor() {
    this.localDataService = LocalDataService.getInstance();
    this.predictionService = PredictionService.getInstance();
    this.cache = new Map();
  }

  // 检查缓存是否有效
  private isCacheValid(key: string): boolean {
    const cachedItem = this.cache.get(key);
    if (!cachedItem) return false;
    return Date.now() - cachedItem.timestamp < this.cacheExpiryTime;
  }

  // 获取缓存数据
  private getCachedData(key: string): any {
    return this.cache.get(key)?.data;
  }

  // 设置缓存数据
  private setCachedData(key: string, data: any): void {
    this.cache.set(key, { data, timestamp: Date.now() });
  }

  // 清除缓存
  public clearCache(): void {
    this.cache.clear();
  }

  public static getInstance(): DashboardDataService {
    if (!DashboardDataService.instance) {
      DashboardDataService.instance = new DashboardDataService();
    }
    return DashboardDataService.instance;
  }

  // 加载完整的仪表板数据
  async loadDashboardData(): Promise<DashboardData> {
    // 检查缓存是否有效
    const cacheKey = 'dashboardData';
    if (this.isCacheValid(cacheKey)) {
      console.log('=== 从缓存加载仪表板数据 ===');
      return this.getCachedData(cacheKey);
    }

    console.log('=== 开始加载仪表板数据 ===');
    
    // 获取所有基础数据，包括新增模块
    const [
      taskResult, 
      emotionResult, 
      pomodoroResult, 
      aiResult, 
      productivityResult, 
      habitResult,
      journalResult,
      socialResult,
      creativeResult,
      readingResult
    ] = await Promise.all([
      this.localDataService.getTaskData(),
      this.localDataService.getEmotionData(),
      this.localDataService.getPomodoroData(),
      this.localDataService.getAIInteractionData(),
      this.localDataService.getProductivityData(),
      this.localDataService.getHabitData(),
      this.localDataService.getJournalData(),
      this.localDataService.getSocialNetworkData(),
      this.localDataService.getCreativeInspirationData(),
      this.localDataService.getReadingManagementData()
    ]);

    console.log('数据加载结果:', {
      taskResult: taskResult.success ? `成功，${taskResult.data?.length || 0}条数据` : '失败',
      emotionResult: emotionResult.success ? `成功，${emotionResult.data?.length || 0}条数据` : '失败',
      pomodoroResult: pomodoroResult.success ? '成功' : '失败',
      aiResult: aiResult.success ? `成功，${aiResult.data?.length || 0}条数据` : '失败',
      productivityResult: productivityResult.success ? `成功，${productivityResult.data?.length || 0}条数据` : '失败',
      habitResult: habitResult.success ? `成功，${habitResult.data?.length || 0}条数据` : '失败',
      journalResult: journalResult.success ? `成功，${journalResult.data?.length || 0}条数据` : '失败',
      socialResult: socialResult.success ? '成功' : '失败',
      creativeResult: creativeResult.success ? `成功，${creativeResult.data?.length || 0}条数据` : '失败',
      readingResult: readingResult.success ? '成功' : '失败'
    });

    // 处理任务数据
    const tasks = taskResult.success ? taskResult.data : [];
    const taskStats = this.processTaskData(tasks);

    // 处理情绪数据
    const emotions = emotionResult.success ? emotionResult.data : [];
    const emotionStats = this.processEmotionData(emotions);

    // 处理番茄钟数据
    const pomodoroData = pomodoroResult.success ? pomodoroResult.data : {};
    const pomodoroStats = this.processPomodoroData(pomodoroData);

    // 处理AI数据
    const aiInteractions = aiResult.success ? aiResult.data : [];
    const aiStats = this.processAIData(aiInteractions);

    // 处理生产力数据
    const productivityData = productivityResult.success ? productivityResult.data : {};
    const productivity = this.processProductivityData(productivityData);

    // 处理习惯数据
    const habitData = habitResult.success ? habitResult.data : {};
    const habits = this.processHabitData(habitData);

    // 处理日记数据
    const journalData = journalResult.success ? journalResult.data : [];
    const journalStats = this.processJournalData(journalData);

    // 处理社交网络数据
    const socialData = socialResult.success ? socialResult.data : { contacts: [], relationships: [] };
    const socialStats = this.processSocialData(socialData);

    // 处理创意灵感数据
    const creativeData = creativeResult.success ? creativeResult.data : [];
    const creativeStats = this.processCreativeData(creativeData);

    // 处理阅读管理数据
    const readingData = readingResult.success ? readingResult.data : { books: [], readingLists: [] };
    const readingStats = this.processReadingData(readingData);

    // 生成预测数据
    const predictions = this.generatePredictions(
      productivity.daily,
      emotions,
      tasks,
      pomodoroData.sessions || []
    );

    const dashboardData = {
      taskStats,
      emotionStats,
      pomodoroStats,
      aiStats,
      productivity,
      habits,
      journalStats,
      socialStats,
      creativeStats,
      readingStats,
      predictions
    };

    // 设置缓存
    this.setCachedData(cacheKey, dashboardData);

    return dashboardData;
  }

  // 处理日记数据
  private processJournalData(journalEntries: any[]): any {
    const totalEntries = journalEntries.length;
    
    // 最近7天的日记条目趋势
    const entryTrend: TimeSeriesData[] = Array.from({ length: 7 }, (_, i) => {
      const date = format(subDays(new Date(), 6 - i), 'yyyy-MM-dd');
      const dayEntries = journalEntries.filter(entry => {
        const entryDate = entry.createdAt ? format(new Date(entry.createdAt), 'yyyy-MM-dd') : null;
        return entryDate === date;
      });
      
      return {
        date,
        value: dayEntries.length
      };
    });

    return {
      totalEntries,
      recentEntries: journalEntries.slice(-7).length,
      entryTrend
    };
  }

  // 处理社交网络数据
  private processSocialData(socialData: any): any {
    const totalContacts = socialData.contacts ? socialData.contacts.length : 0;
    const relationshipCount = socialData.relationships ? socialData.relationships.length : 0;
    
    // 从关系数据中提取交互历史
    const allInteractions: any[] = [];
    if (socialData.relationships) {
      socialData.relationships.forEach((relationship: any) => {
        if (relationship.interactions && Array.isArray(relationship.interactions)) {
          allInteractions.push(...relationship.interactions);
        }
      });
    }
    
    // 计算交互趋势（最近7天）
    const interactionTrend: TimeSeriesData[] = Array.from({ length: 7 }, (_, i) => {
      const date = format(subDays(new Date(), 6 - i), 'yyyy-MM-dd');
      const dayInteractions = allInteractions.filter(interaction => {
        const interactionDate = interaction.timestamp ? format(new Date(interaction.timestamp), 'yyyy-MM-dd') : null;
        return interactionDate === date;
      });
      
      return {
        date,
        value: dayInteractions.length
      };
    });

    // 计算关系类型分布
    const relationshipTypeCount: Record<string, number> = {};
    if (socialData.relationships) {
      socialData.relationships.forEach((relationship: any) => {
        const type = relationship.type || 'friend';
        relationshipTypeCount[type] = (relationshipTypeCount[type] || 0) + 1;
      });
    }
    
    const relationshipTypeDistribution: CategoryData[] = Object.entries(relationshipTypeCount).map(([name, value]) => ({
      name,
      value: value as number
    }));

    return {
      totalContacts,
      relationshipCount,
      interactionTrend,
      relationshipTypeDistribution
    };
  }

  // 处理创意灵感数据
  private processCreativeData(creativeData: any[]): any {
    const totalIdeas = creativeData.length;
    
    // 最近7天的创意条目趋势
    const ideaTrend: TimeSeriesData[] = Array.from({ length: 7 }, (_, i) => {
      const date = format(subDays(new Date(), 6 - i), 'yyyy-MM-dd');
      const dayIdeas = creativeData.filter(idea => {
        const ideaDate = idea.createdAt ? format(new Date(idea.createdAt), 'yyyy-MM-dd') : null;
        return ideaDate === date;
      });
      
      return {
        date,
        value: dayIdeas.length
      };
    });

    return {
      totalIdeas,
      ideaTrend
    };
  }

  // 处理阅读管理数据
  private processReadingData(readingData: any): any {
    const totalBooks = readingData.books ? readingData.books.length : 0;
    
    // 计算阅读进度（简单实现）
    const readingProgress = readingData.books ? 
      readingData.books.reduce((sum: number, book: any) => sum + (book.progress || 0), 0) / totalBooks : 0;

    return {
      totalBooks,
      readingProgress
    };
  }

  // 以下是为每个图表创建的独立数据获取函数

  // 获取任务完成趋势数据
  async getTaskCompletionTrendData(): Promise<TimeSeriesData[]> {
    const cacheKey = 'taskCompletionTrendData';
    if (this.isCacheValid(cacheKey)) {
      return this.getCachedData(cacheKey);
    }
    
    const taskResult = await this.localDataService.getTaskData();
    const tasks = taskResult.success ? taskResult.data : [];
    const taskStats = this.processTaskData(tasks);
    const result = taskStats.completionTrend;
    this.setCachedData(cacheKey, result);
    return result;
  }

  // 获取任务优先级分布数据
  async getTaskPriorityDistributionData(): Promise<CategoryData[]> {
    const cacheKey = 'taskPriorityDistributionData';
    if (this.isCacheValid(cacheKey)) {
      return this.getCachedData(cacheKey);
    }
    
    const taskResult = await this.localDataService.getTaskData();
    const tasks = taskResult.success ? taskResult.data : [];
    const taskStats = this.processTaskData(tasks);
    const result = taskStats.priorityDistribution;
    this.setCachedData(cacheKey, result);
    return result;
  }

  // 获取情绪趋势数据
  async getEmotionTrendData(): Promise<TimeSeriesData[]> {
    const cacheKey = 'emotionTrendData';
    if (this.isCacheValid(cacheKey)) {
      return this.getCachedData(cacheKey);
    }
    
    const emotionResult = await this.localDataService.getEmotionData();
    const emotions = emotionResult.success ? emotionResult.data : [];
    const emotionStats = this.processEmotionData(emotions);
    const result = emotionStats.moodTrendData;
    this.setCachedData(cacheKey, result);
    return result;
  }

  // 获取情绪分布数据
  async getEmotionDistributionData(): Promise<CategoryData[]> {
    const cacheKey = 'emotionDistributionData';
    if (this.isCacheValid(cacheKey)) {
      return this.getCachedData(cacheKey);
    }
    
    const emotionResult = await this.localDataService.getEmotionData();
    const emotions = emotionResult.success ? emotionResult.data : [];
    const emotionStats = this.processEmotionData(emotions);
    const result = emotionStats.emotionDistribution;
    this.setCachedData(cacheKey, result);
    return result;
  }

  // 获取番茄钟会话趋势数据
  async getPomodoroSessionTrendData(): Promise<TimeSeriesData[]> {
    const cacheKey = 'pomodoroSessionTrendData';
    if (this.isCacheValid(cacheKey)) {
      return this.getCachedData(cacheKey);
    }
    
    const pomodoroResult = await this.localDataService.getPomodoroData();
    const pomodoroData = pomodoroResult.success ? pomodoroResult.data : {};
    const pomodoroStats = this.processPomodoroData(pomodoroData);
    const result = pomodoroStats.sessionTrend;
    this.setCachedData(cacheKey, result);
    return result;
  }

  // 获取番茄钟时段分布数据
  async getPomodoroHourlyDistributionData(): Promise<CategoryData[]> {
    const cacheKey = 'pomodoroHourlyDistributionData';
    if (this.isCacheValid(cacheKey)) {
      return this.getCachedData(cacheKey);
    }
    
    const pomodoroResult = await this.localDataService.getPomodoroData();
    const pomodoroData = pomodoroResult.success ? pomodoroResult.data : {};
    const pomodoroStats = this.processPomodoroData(pomodoroData);
    const result = pomodoroStats.hourlyDistribution;
    this.setCachedData(cacheKey, result);
    return result;
  }

  // 获取AI交互趋势数据
  async getAIInteractionTrendData(): Promise<TimeSeriesData[]> {
    const cacheKey = 'aiInteractionTrendData';
    if (this.isCacheValid(cacheKey)) {
      return this.getCachedData(cacheKey);
    }
    
    const aiResult = await this.localDataService.getAIInteractionData();
    const aiInteractions = aiResult.success ? aiResult.data : [];
    const aiStats = this.processAIData(aiInteractions);
    const result = aiStats.interactionTrend;
    this.setCachedData(cacheKey, result);
    return result;
  }

  // 获取AI功能使用分布数据
  async getAIFeatureUsageData(): Promise<CategoryData[]> {
    const cacheKey = 'aiFeatureUsageData';
    if (this.isCacheValid(cacheKey)) {
      return this.getCachedData(cacheKey);
    }
    
    const aiResult = await this.localDataService.getAIInteractionData();
    const aiInteractions = aiResult.success ? aiResult.data : [];
    const aiStats = this.processAIData(aiInteractions);
    const result = aiStats.featureUsage;
    this.setCachedData(cacheKey, result);
    return result;
  }

  // 获取生产力趋势数据
  async getProductivityTrendData(): Promise<TimeSeriesData[]> {
    const cacheKey = 'productivityTrendData';
    if (this.isCacheValid(cacheKey)) {
      return this.getCachedData(cacheKey);
    }
    
    const productivityResult = await this.localDataService.getProductivityData();
    const productivityData = productivityResult.success ? productivityResult.data : {};
    const productivity = this.processProductivityData(productivityData);
    const result = productivity.daily;
    this.setCachedData(cacheKey, result);
    return result;
  }

  // 获取生产力高效时段分布数据
  async getProductivityPeakHoursData(): Promise<CategoryData[]> {
    const cacheKey = 'productivityPeakHoursData';
    if (this.isCacheValid(cacheKey)) {
      return this.getCachedData(cacheKey);
    }
    
    const productivityResult = await this.localDataService.getProductivityData();
    const productivityData = productivityResult.success ? productivityResult.data : {};
    const productivity = this.processProductivityData(productivityData);
    const result = productivity.peakHours;
    this.setCachedData(cacheKey, result);
    return result;
  }

  // 获取习惯雷达图数据
  async getHabitRadarData(): Promise<Array<{ subject: string; value: number; fullMark: number }>> {
    const cacheKey = 'habitRadarData';
    if (this.isCacheValid(cacheKey)) {
      return this.getCachedData(cacheKey);
    }
    
    const habitResult = await this.localDataService.getHabitData();
    const habitData = habitResult.success ? habitResult.data : {};
    const habits = this.processHabitData(habitData);
    const result = habits.habitRadar;
    this.setCachedData(cacheKey, result);
    return result;
  }

  // 新增：获取日记数据
  async getJournalStatsData(): Promise<any> {
    const cacheKey = 'journalStatsData';
    if (this.isCacheValid(cacheKey)) {
      return this.getCachedData(cacheKey);
    }
    
    const journalResult = await this.localDataService.getJournalData();
    const journalData = journalResult.success ? journalResult.data : [];
    const result = this.processJournalData(journalData);
    this.setCachedData(cacheKey, result);
    return result;
  }

  // 新增：获取社交网络数据
  async getSocialStatsData(): Promise<any> {
    const cacheKey = 'socialStatsData';
    if (this.isCacheValid(cacheKey)) {
      return this.getCachedData(cacheKey);
    }
    
    const socialResult = await this.localDataService.getSocialNetworkData();
    const socialData = socialResult.success ? socialResult.data : { contacts: [], relationships: [] };
    const result = this.processSocialData(socialData);
    this.setCachedData(cacheKey, result);
    return result;
  }

  // 新增：获取创意灵感数据
  async getCreativeStatsData(): Promise<any> {
    const cacheKey = 'creativeStatsData';
    if (this.isCacheValid(cacheKey)) {
      return this.getCachedData(cacheKey);
    }
    
    const creativeResult = await this.localDataService.getCreativeInspirationData();
    const creativeData = creativeResult.success ? creativeResult.data : [];
    const result = this.processCreativeData(creativeData);
    this.setCachedData(cacheKey, result);
    return result;
  }

  // 新增：获取阅读管理数据
  async getReadingStatsData(): Promise<any> {
    const cacheKey = 'readingStatsData';
    if (this.isCacheValid(cacheKey)) {
      return this.getCachedData(cacheKey);
    }
    
    const readingResult = await this.localDataService.getReadingManagementData();
    const readingData = readingResult.success ? readingResult.data : { books: [], readingLists: [] };
    const result = this.processReadingData(readingData);
    this.setCachedData(cacheKey, result);
    return result;
  }

  // 处理任务数据
  private processTaskData(tasks: any[]): any {
    // 确保tasks是数组
    const validTasks = Array.isArray(tasks) ? tasks : [];
    const total = validTasks.length;
    const completed = validTasks.filter(t => t && t.status === 'completed').length;
    const pending = validTasks.filter(t => t && t.status === 'pending').length;
    const overdue = validTasks.filter(t => t && t.status === 'overdue').length;
    const completionRate = total > 0 ? (completed / total) * 100 : 0;

    // 优先级分布
    const priorityCount = validTasks.reduce((acc, task) => {
      if (!task) return acc;
      const priority = task.priority || 'medium';
      acc[priority] = (acc[priority] || 0) + 1;
      return acc;
    }, {});

    const priorityDistribution: CategoryData[] = Object.entries(priorityCount).map(([name, value]) => ({
      name: name === 'high' ? '高优先级' : name === 'medium' ? '中优先级' : '低优先级',
      value: value as number
    }));

    // 完成趋势（最近7天）
    const completionTrend: TimeSeriesData[] = Array.from({ length: 7 }, (_, i) => {
      const date = format(subDays(new Date(), 6 - i), 'yyyy-MM-dd');
      const dayTasks = validTasks.filter(task => {
        if (!task) return false;
        const taskDate = task.completedAt ? format(new Date(task.completedAt), 'yyyy-MM-dd') : null;
        return taskDate === date && task.status === 'completed';
      });
      
      return {
        date,
        value: dayTasks.length
      };
    });

    return {
      total,
      completed,
      pending,
      overdue,
      completionRate,
      priorityDistribution,
      completionTrend
    };
  }

  // 处理情绪数据
  private processEmotionData(emotions: any[]): any {
    // 确保emotions是数组
    const validEmotions = Array.isArray(emotions) ? emotions : [];
    
    if (validEmotions.length === 0) {
      // 创建默认的7天情绪趋势数据
      const defaultMoodTrendData: TimeSeriesData[] = Array.from({ length: 7 }, (_, i) => {
        const date = format(subDays(new Date(), 6 - i), 'yyyy-MM-dd');
        return {
          date,
          value: 5
        };
      });
      
      return {
        averageMood: 5,
        moodTrend: 'stable',
        dominantEmotion: '中性',
        emotionLogCount: 0,
        emotionDistribution: [],
        moodTrendData: defaultMoodTrendData
      };
    }

    const averageMood = validEmotions.reduce((sum, e) => sum + (e?.intensity || 5), 0) / validEmotions.length;
    
    // 情绪分布
    const emotionCount = validEmotions.reduce((acc, emotion) => {
      if (!emotion) return acc;
      const emotionName = emotion.emotion || '中性';
      acc[emotionName] = (acc[emotionName] || 0) + 1;
      return acc;
    }, {});

    const emotionDistribution: CategoryData[] = Object.entries(emotionCount)
      .slice(0, 6) // 只显示前6种情绪
      .map(([name, value]) => ({ name, value: value as number }));

    // 情绪趋势（最近7天）
    const moodTrendData: TimeSeriesData[] = Array.from({ length: 7 }, (_, i) => {
      const date = format(subDays(new Date(), 6 - i), 'yyyy-MM-dd');
      const dayEmotions = validEmotions.filter(emotion => {
        if (!emotion || !emotion.timestamp) return false;
        try {
          const emotionDate = format(new Date(emotion.timestamp), 'yyyy-MM-dd');
          return emotionDate === date;
        } catch (error) {
          return false;
        }
      });
      
      const avgMood = dayEmotions.length > 0 
        ? dayEmotions.reduce((sum, e) => sum + (e?.intensity || 5), 0) / dayEmotions.length
        : 5;
      
      return {
        date,
        value: avgMood
      };
    });

    // 计算情绪趋势
    const moodTrend = this.calculateMoodTrendImproved(moodTrendData);
    const dominantEmotion = Object.entries(emotionCount).sort(([,a], [,b]) => (b as number) - (a as number))[0]?.[0] || '中性';

    return {
      averageMood,
      moodTrend,
      dominantEmotion,
      emotionLogCount: validEmotions.length,
      emotionDistribution,
      moodTrendData
    };
  }

  // 处理番茄钟数据
  private processPomodoroData(pomodoroData: any): any {
    // 确保pomodoroData是对象
    const validPomodoroData = typeof pomodoroData === 'object' && pomodoroData !== null ? pomodoroData : {};
    const sessions = Array.isArray(validPomodoroData.sessions) ? validPomodoroData.sessions : [];
    const totalSessions = sessions.length;
    const totalFocusTime = sessions.reduce((sum: number, s: any) => sum + (s?.duration || 0), 0);
    const averageSessionLength = totalSessions > 0 ? totalFocusTime / totalSessions : 0;
    const completedSessions = sessions.filter((s: any) => s?.completed).length;
    const focusEfficiency = totalSessions > 0 ? (completedSessions / totalSessions) * 100 : 0;

    // 会话趋势（最近7天）
    const sessionTrend: TimeSeriesData[] = Array.from({ length: 7 }, (_, i) => {
      const date = format(subDays(new Date(), 6 - i), 'yyyy-MM-dd');
      const daySessions = sessions.filter((session: any) => {
        if (!session || !session.startTime) return false;
        try {
          const sessionDate = format(new Date(session.startTime), 'yyyy-MM-dd');
          return sessionDate === date;
        } catch (error) {
          return false;
        }
      });
      
      return {
        date,
        value: daySessions.length
      };
    });

    // 小时分布
    const hourlyDistribution: CategoryData[] = Array.from({ length: 6 }, (_, i) => {
      const startHour = i * 4;
      const endHour = startHour + 4;
      const hourSessions = sessions.filter((session: any) => {
        if (!session || !session.startTime) return false;
        try {
          const hour = new Date(session.startTime).getHours();
          return hour >= startHour && hour < endHour;
        } catch (error) {
          return false;
        }
      });
      
      return {
        name: `${startHour.toString().padStart(2, '0')}:00-${endHour.toString().padStart(2, '0')}:00`,
        value: hourSessions.length
      };
    }).filter(item => item.value > 0);

    return {
      totalSessions,
      totalFocusTime,
      averageSessionLength,
      dailyGoalProgress: focusEfficiency,
      focusEfficiency,
      sessionTrend,
      hourlyDistribution
    };
  }

  // 处理AI数据
  private processAIData(aiInteractions: any[]): any {
    // 确保aiInteractions是数组
    const validAIInteractions = Array.isArray(aiInteractions) ? aiInteractions : [];
    const totalInteractions = validAIInteractions.length;
    const averageConfidence = totalInteractions > 0 
      ? validAIInteractions.reduce((sum, interaction) => sum + (interaction?.confidence || 0.8), 0) / totalInteractions
      : 0.8;

    // 功能使用统计
    const featureCount = validAIInteractions.reduce((acc, interaction) => {
      if (!interaction) return acc;
      const feature = interaction.feature || 'general';
      acc[feature] = (acc[feature] || 0) + 1;
      return acc;
    }, {});

    const featureUsage: CategoryData[] = Object.entries(featureCount)
      .slice(0, 5) // 只显示前5个功能
      .map(([name, value]) => ({ name, value: value as number }));

    // 交互趋势（最近7天）
    const interactionTrend: TimeSeriesData[] = Array.from({ length: 7 }, (_, i) => {
      const date = format(subDays(new Date(), 6 - i), 'yyyy-MM-dd');
      const dayInteractions = validAIInteractions.filter(interaction => {
        if (!interaction) return false;
        try {
          const interactionDate = format(new Date(interaction.timestamp || Date.now()), 'yyyy-MM-dd');
          return interactionDate === date;
        } catch (error) {
          return false;
        }
      });
      
      return {
        date,
        value: dayInteractions.length
      };
    });

    const mostUsedFeature = Object.entries(featureCount).sort(([,a], [,b]) => (b as number) - (a as number))[0]?.[0] || '通用对话';
    const learningProgress = Math.min(100, totalInteractions * 2); // 简单的学习进度计算

    return {
      totalInteractions,
      averageConfidence,
      mostUsedFeature,
      learningProgress,
      interactionTrend,
      featureUsage
    };
  }

  // 处理生产力数据
  private processProductivityData(productivityData: any): any {
    // 确保productivityData是对象
    const validProductivityData = typeof productivityData === 'object' && productivityData !== null ? productivityData : {};
    const dailyStats = Array.isArray(validProductivityData.dailyStats) ? validProductivityData.dailyStats : [];
    const efficiencyScore = validProductivityData.focusEfficiency || 0;

    // 转换数据格式
    const daily: TimeSeriesData[] = dailyStats.map((stat: any) => {
      if (!stat) return { date: format(new Date(), 'yyyy-MM-dd'), value: 0 };
      return {
        date: stat.date || format(new Date(), 'yyyy-MM-dd'),
        value: stat.productivityScore || 0
      };
    });

    // 如果没有daily数据，生成默认的7天数据
    const finalDaily: TimeSeriesData[] = daily.length > 0 ? daily : Array.from({ length: 7 }, (_, i) => {
      const date = format(subDays(new Date(), 6 - i), 'yyyy-MM-dd');
      return {
        date,
        value: Math.floor(Math.random() * 50) + 30
      };
    });

    // 计算峰值时段
    const peakHours: CategoryData[] = [
      { name: '早晨 (6-12点)', value: dailyStats.filter((s: any) => {
        if (!s || !s.date) return false;
        try {
          const hour = new Date(s.date).getHours();
          return hour >= 6 && hour < 12;
        } catch (error) {
          return false;
        }
      }).length },
      { name: '下午 (12-18点)', value: dailyStats.filter((s: any) => {
        if (!s || !s.date) return false;
        try {
          const hour = new Date(s.date).getHours();
          return hour >= 12 && hour < 18;
        } catch (error) {
          return false;
        }
      }).length },
      { name: '晚上 (18-24点)', value: dailyStats.filter((s: any) => {
        if (!s || !s.date) return false;
        try {
          const hour = new Date(s.date).getHours();
          return hour >= 18 && hour < 24;
        } catch (error) {
          return false;
        }
      }).length }
    ];

    // 计算周数据（最近8周）
    const weekly: TimeSeriesData[] = [];
    const weeklyData: Record<string, number[]> = {};
    
    dailyStats.forEach((stat: any) => {
      if (!stat || !stat.date) return;
      try {
        const date = new Date(stat.date);
        const weekKey = `${date.getFullYear()}-W${Math.ceil(date.getDate() / 7)}`;
        
        if (!weeklyData[weekKey]) {
          weeklyData[weekKey] = [];
        }
        weeklyData[weekKey].push(stat.productivityScore || 0);
      } catch (error) {
        return;
      }
    });
    
    // 转换为TimeSeriesData格式
    Object.entries(weeklyData).forEach(([week, scores]) => {
      const average = scores.reduce((sum, score) => sum + score, 0) / scores.length;
      weekly.push({
        date: week,
        value: Math.round(average)
      });
    });
    
    // 只保留最近8周数据
    weekly.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const recentWeekly = weekly.slice(-8);
    
    // 如果没有周数据，生成默认数据
    const finalWeekly = recentWeekly.length > 0 ? recentWeekly : Array.from({ length: 4 }, (_, i) => {
      const weekNum = Math.floor(new Date().getDate() / 7) - 3 + i;
      return {
        date: `${new Date().getFullYear()}-W${weekNum}`,
        value: Math.floor(Math.random() * 50) + 30
      };
    });
    
    // 计算月数据（最近6个月）
    const monthly: TimeSeriesData[] = [];
    const monthlyData: Record<string, number[]> = {};
    
    dailyStats.forEach((stat: any) => {
      if (!stat || !stat.date) return;
      try {
        const date = new Date(stat.date);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        
        if (!monthlyData[monthKey]) {
          monthlyData[monthKey] = [];
        }
        monthlyData[monthKey].push(stat.productivityScore || 0);
      } catch (error) {
        return;
      }
    });
    
    // 转换为TimeSeriesData格式
    Object.entries(monthlyData).forEach(([month, scores]) => {
      const average = scores.reduce((sum, score) => sum + score, 0) / scores.length;
      monthly.push({
        date: month,
        value: Math.round(average)
      });
    });
    
    // 只保留最近6个月数据
    monthly.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const recentMonthly = monthly.slice(-6);
    
    // 如果没有月数据，生成默认数据
    const finalMonthly = recentMonthly.length > 0 ? recentMonthly : Array.from({ length: 3 }, (_, i) => {
      const month = new Date().getMonth() - 2 + i;
      const year = new Date().getFullYear();
      return {
        date: `${year}-${String(month + 1).padStart(2, '0')}`,
        value: Math.floor(Math.random() * 50) + 30
      };
    });

    // 计算趋势
    const trend = this.calculateProductivityTrend(finalDaily);

    return {
      daily: finalDaily,
      weekly: finalWeekly,
      monthly: finalMonthly,
      trend,
      efficiencyScore,
      peakHours
    };
  }

  // 处理习惯数据
  private processHabitData(habitData: any): any {
    // 确保habitData是对象
    const validHabitData = typeof habitData === 'object' && habitData !== null ? habitData : {};
    const patterns = Array.isArray(validHabitData.patterns) ? validHabitData.patterns : [];
    
    // 创建雷达图数据
    const habitRadar = [
      { subject: '连续性', value: validHabitData.streak || 0, fullMark: 30 },
      { subject: '一致性', value: validHabitData.consistency || 0, fullMark: 100 },
      { subject: '改善度', value: Math.max(0, validHabitData.improvement || 0), fullMark: 100 },
      { subject: '专注效率', value: validHabitData.focusEfficiency || 0, fullMark: 100 },
      { subject: '任务完成率', value: validHabitData.taskCompletionRate || 0, fullMark: 100 }
    ];

    return {
      streak: validHabitData.streak || 0,
      consistency: validHabitData.consistency || 0,
      improvement: validHabitData.improvement || 0,
      patterns: patterns.slice(0, 5), // 只显示前5个模式
      habitRadar
    };
  }

  // 生成预测数据
  private generatePredictions(
    productivityData: TimeSeriesData[],
    emotions: any[],
    tasks: any[],
    sessions: any[]
  ): any {
    try {
      // 确保所有输入数据都是有效的
      const validProductivityData = Array.isArray(productivityData) ? productivityData : [];
      const validEmotions = Array.isArray(emotions) ? emotions : [];
      const validTasks = Array.isArray(tasks) ? tasks : [];
      const validSessions = Array.isArray(sessions) ? sessions : [];

      // 生产力预测
      const productivityPrediction = this.predictionService.predictProductivity(validProductivityData);
      
      // 情绪预测
      const emotionPrediction = this.predictionService.predictEmotionTrend(validEmotions);
      
      // 任务完成概率预测
      const taskCompletionProbability = this.predictionService.predictTaskCompletionProbability(validTasks);
      
      // 推荐专注时段预测
      const optimalFocusTime = this.predictionService.predictOptimalFocusTime(validSessions);
      
      // 生产力趋势预测（未来7天）
      const productivityForecast = this.predictionService.linearRegressionPredict(validProductivityData, 7);

      // 确保生产力预测数据有效
      const finalProductivityForecast = Array.isArray(productivityForecast) ? productivityForecast : [];

      return {
        tomorrowProductivity: productivityPrediction?.score || 50,
        recommendedFocusTime: optimalFocusTime?.timeRange || '09:00-11:00',
        emotionForecast: emotionPrediction?.forecast || '稳定',
        taskCompletionProbability: taskCompletionProbability || 0.5,
        productivityForecast: finalProductivityForecast,
        confidence: Math.min(0.95, ((productivityPrediction?.score || 50) / 100) * 0.4 + (emotionPrediction?.confidence || 0.7) * 0.3 + (optimalFocusTime?.confidence || 0.7) * 0.3)
      };
    } catch (error) {
      console.error('生成预测数据失败:', error);
      
      // 生成默认预测数据
      const defaultProductivityForecast: TimeSeriesData[] = Array.from({ length: 7 }, (_, i) => {
        const date = format(new Date(Date.now() + (i + 1) * 24 * 60 * 60 * 1000), 'yyyy-MM-dd');
        return {
          date,
          value: Math.floor(Math.random() * 50) + 30
        };
      });
      
      return {
        tomorrowProductivity: 50,
        recommendedFocusTime: '09:00-11:00',
        emotionForecast: '稳定',
        taskCompletionProbability: 0.5,
        productivityForecast: defaultProductivityForecast,
        confidence: 0.7
      };
    }
  }

  // 计算情绪趋势
  private calculateMoodTrendImproved(moodData: TimeSeriesData[]): 'improving' | 'stable' | 'declining' {
    if (moodData.length < 5) return 'stable';
    const alpha = 0.3;
    const smoothed: number[] = [];
    for (let i = 0; i < moodData.length; i++) {
      const val = moodData[i].value;
      if (i === 0) smoothed.push(val);
      else smoothed.push(alpha * val + (1 - alpha) * smoothed[i - 1]);
    }
    const recent = smoothed.slice(-5);
    const earlier = smoothed.slice(-10, -5);
    const recentAvg = recent.reduce((s, v) => s + v, 0) / recent.length;
    const earlierAvg = earlier.length > 0 ? earlier.reduce((s, v) => s + v, 0) / earlier.length : recentAvg;
    const diff = recentAvg - earlierAvg;
    const threshold = 0.4;
    if (diff > threshold) return 'improving';
    if (diff < -threshold) return 'declining';
    return 'stable';
  }

  // 计算生产力趋势
  private calculateProductivityTrend(productivityData: TimeSeriesData[]): 'up' | 'down' | 'stable' {
    if (productivityData.length < 3) return 'stable';
    
    const recent = productivityData.slice(-3);
    const earlier = productivityData.slice(-6, -3);
    
    const recentAvg = recent.reduce((sum, item) => sum + item.value, 0) / recent.length;
    const earlierAvg = earlier.reduce((sum, item) => sum + item.value, 0) / earlier.length;
    
    const diff = recentAvg - earlierAvg;
    const threshold = 5;
    
    if (diff > threshold) return 'up';
    if (diff < -threshold) return 'down';
    return 'stable';
  }
}