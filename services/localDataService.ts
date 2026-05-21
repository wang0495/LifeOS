import { getData, saveData } from '@/services/storageService';
import { DataStoreCenter } from '@/features/social/utils/DataStoreCenter';

// 数据访问统一接口
export interface DataAccessResult<T> {
  success: boolean;
  data: T;
  error?: string;
}

// 本地存储数据服务
export class LocalDataService {
  private static instance: LocalDataService;
  private dataStoreCenter: DataStoreCenter;

  private constructor() {
    this.dataStoreCenter = new DataStoreCenter();
  }

  public static getInstance(): LocalDataService {
    if (!LocalDataService.instance) {
      LocalDataService.instance = new LocalDataService();
    }
    return LocalDataService.instance;
  }

  // 获取任务数据
  async getTaskData(): Promise<DataAccessResult<any[]>> {
    try {
      // 优先从DataStoreCenter获取
      const centerData = await this.dataStoreCenter.getData('Tasks', 'tasks');
      if (centerData && Array.isArray(centerData)) {
        return { success: true, data: centerData };
      }

      // 尝试获取整个Tasks模块数据
      const fullCenterData = await this.dataStoreCenter.getData('Tasks');
      if (fullCenterData && Array.isArray(fullCenterData)) {
        return { success: true, data: fullCenterData };
      }

      // 回退到localStorage
      const localData = await getData('sop-tasks', []);
      return { success: true, data: localData };
    } catch (error) {
      console.error('获取任务数据失败:', error);
      return { success: true, data: [], error: error.message };
    }
  }

  // 获取情绪数据
  async getEmotionData(): Promise<DataAccessResult<any[]>> {
    try {
      // 优先从DataStoreCenter获取
      const centerData = await this.dataStoreCenter.getData('EmotionMonitor', 'records');
      if (centerData && Array.isArray(centerData)) {
        return { success: true, data: centerData };
      }

      // 尝试获取整个EmotionMonitor模块数据
      const fullCenterData = await this.dataStoreCenter.getData('EmotionMonitor');
      if (fullCenterData && fullCenterData.records && Array.isArray(fullCenterData.records)) {
        return { success: true, data: fullCenterData.records };
      }

      // 回退到localStorage
      const localData = await getData('sop-emotion-records', []);
      return { success: true, data: localData };
    } catch (error) {
      console.error('获取情绪数据失败:', error);
      return { success: true, data: [], error: error.message };
    }
  }

  // 获取番茄钟数据
  async getPomodoroData(): Promise<DataAccessResult<any>> {
    try {
      // 优先从DataStoreCenter获取
      const centerData = await this.dataStoreCenter.getData('PomodoroTimer');
      if (centerData) {
        const normalized = {
          sessions: centerData.sessions || centerData.history || [],
          settings: centerData.settings || {},
          stats: centerData.stats || {},
          detailedAnalytics: centerData.detailedAnalytics || {}
        };
        return { success: true, data: normalized };
      }

      // 回退到localStorage的各个键
      const sessions = await getData('sop-pomodoro-sessions', []);
      const settings = await getData('sop-pomodoro-settings', {});
      const stats = await getData('sop-pomodoro-stats', {});
      const detailedAnalytics = await getData('pomodoro_detailed_analytics', {});

      return {
        success: true,
        data: {
          sessions,
          settings,
          stats,
          detailedAnalytics
        }
      };
    } catch (error) {
      console.error('获取番茄钟数据失败:', error);
      return {
        success: true,
        data: {
          sessions: [],
          settings: {},
          stats: {},
          detailedAnalytics: {}
        },
        error: error.message
      };
    }
  }

  // 获取AI交互数据
  async getAIInteractionData(): Promise<DataAccessResult<any[]>> {
    try {
      // 优先从DataStoreCenter获取
      const centerData = await this.dataStoreCenter.getData('AIChat', 'conversations');
      if (centerData && Array.isArray(centerData)) {
        return { success: true, data: centerData };
      }

      // 尝试获取整个AIChat模块数据
      const fullCenterData = await this.dataStoreCenter.getData('AIChat');
      if (fullCenterData && fullCenterData.messages && Array.isArray(fullCenterData.messages)) {
        return { success: true, data: fullCenterData.messages };
      }

      // 回退到localStorage
      const localData = await getData('ai_conversation_history', []);
      return { success: true, data: localData };
    } catch (error) {
      console.error('获取AI交互数据失败:', error);
      return { success: true, data: [], error: error.message };
    }
  }

  // 获取生产力数据
  async getProductivityData(): Promise<DataAccessResult<any>> {
    try {
      const pomodoroData = await this.getPomodoroData();
      const taskData = await this.getTaskData();

      if (!pomodoroData.success || !taskData.success) {
        return { success: false, data: {}, error: '无法获取基础数据' };
      }

      // 计算生产力指标
      const productivity = this.calculateProductivityMetrics(pomodoroData.data, taskData.data);
      return { success: true, data: productivity };
    } catch (error) {
      console.error('获取生产力数据失败:', error);
      return { success: false, data: {}, error: error.message };
    }
  }

  // 获取习惯数据
  async getHabitData(): Promise<DataAccessResult<any>> {
    try {
      const taskData = await this.getTaskData();
      const pomodoroData = await this.getPomodoroData();
      const emotionData = await this.getEmotionData();

      if (!taskData.success || !pomodoroData.success || !emotionData.success) {
        return { success: false, data: {}, error: '无法获取基础数据' };
      }

      // 计算习惯指标
      const habits = this.calculateHabitMetrics(taskData.data, pomodoroData.data, emotionData.data);
      return { success: true, data: habits };
    } catch (error) {
      console.error('获取习惯数据失败:', error);
      return { success: false, data: {}, error: error.message };
    }
  }

  // 获取日记数据
  async getJournalData(): Promise<DataAccessResult<any[]>> {
    try {
      // 优先从DataStoreCenter获取
      const centerData = await this.dataStoreCenter.getData('Journal');
      if (centerData && Array.isArray(centerData)) {
        return { success: true, data: centerData };
      }

      // 回退到localStorage
      const localData = await getData('sop-journal', []);
      return { success: true, data: localData };
    } catch (error) {
      console.error('获取日记数据失败:', error);
      return { success: false, data: [], error: error.message };
    }
  }

  // 获取社交网络数据
  async getSocialNetworkData(): Promise<DataAccessResult<any>> {
    try {
      // 优先从DataStoreCenter获取
      const centerData = await this.dataStoreCenter.getData('SocialNetwork');
      if (centerData) {
        return { success: true, data: centerData };
      }

      // 回退到localStorage
      const localData = await getData('sop-socialnetwork', { contacts: [], relationships: [] });
      return { success: true, data: localData };
    } catch (error) {
      console.error('获取社交网络数据失败:', error);
      return { success: false, data: { contacts: [], relationships: [] }, error: error.message };
    }
  }

  // 获取创意灵感数据
  async getCreativeInspirationData(): Promise<DataAccessResult<any[]>> {
    try {
      // 优先从DataStoreCenter获取
      const centerData = await this.dataStoreCenter.getData('CreativeInspiration');
      if (centerData && Array.isArray(centerData)) {
        return { success: true, data: centerData };
      }

      // 回退到localStorage
      const localData = await getData('sop-creativeinspiration', []);
      return { success: true, data: localData };
    } catch (error) {
      console.error('获取创意灵感数据失败:', error);
      return { success: false, data: [], error: error.message };
    }
  }

  // 获取阅读管理数据
  async getReadingManagementData(): Promise<DataAccessResult<any>> {
    try {
      // 优先从DataStoreCenter获取
      const centerData = await this.dataStoreCenter.getData('ReadingManagement');
      if (centerData) {
        return { success: true, data: centerData };
      }

      // 回退到localStorage
      const localData = await getData('sop-readingmanagement', { books: [], readingLists: [] });
      return { success: true, data: localData };
    } catch (error) {
      console.error('获取阅读管理数据失败:', error);
      return { success: false, data: { books: [], readingLists: [] }, error: error.message };
    }
  }

  // 获取人生地图数据
  async getLifeMapData(): Promise<DataAccessResult<any[]>> {
    try {
      // 优先从DataStoreCenter获取
      const centerData = await this.dataStoreCenter.getData('LifeMap');
      if (centerData && Array.isArray(centerData)) {
        return { success: true, data: centerData };
      }

      // 回退到localStorage
      const localData = await getData('sop-lifemap', []);
      return { success: true, data: localData };
    } catch (error) {
      console.error('获取人生地图数据失败:', error);
      return { success: false, data: [], error: error.message };
    }
  }

  // 计算生产力指标
  private calculateProductivityMetrics(pomodoroData: any, taskData: any[]): any {
    const sessions = pomodoroData.sessions || [];
    const tasks = taskData || [];

    // 计算每日生产力
    const dailyStats = this.calculateDailyProductivity(sessions, tasks);
    
    // 计算专注效率
    const focusEfficiency = this.calculateFocusEfficiency(sessions);
    
    // 计算任务完成效率
    const taskEfficiency = this.calculateTaskEfficiency(tasks);

    return {
      dailyStats,
      focusEfficiency,
      taskEfficiency,
      totalFocusTime: sessions.reduce((sum: number, session: any) => sum + (session.duration || 0), 0),
      totalSessions: sessions.length,
      averageSessionLength: sessions.length > 0 ? sessions.reduce((sum: number, session: any) => sum + (session.duration || 0), 0) / sessions.length : 0
    };
  }

  // 计算习惯指标
  private calculateHabitMetrics(taskData: any[], pomodoroData: any, emotionData: any[]): any {
    const tasks = taskData || [];
    const sessions = pomodoroData.sessions || [];
    const emotions = emotionData || [];

    // 计算连续天数
    const streakData = this.calculateStreak(tasks, sessions);
    
    // 计算一致性
    const consistency = this.calculateConsistency(tasks, sessions, emotions);
    
    // 识别行为模式
    const patterns = this.identifyPatterns(tasks, sessions, emotions);

    return {
      streak: streakData.current,
      longestStreak: streakData.longest,
      consistency: consistency,
      patterns: patterns.slice(0, 5), // 只显示前5个模式
      improvement: this.calculateImprovementRate(tasks, sessions)
    };
  }

  // 计算每日生产力
  private calculateDailyProductivity(sessions: any[], tasks: any[]): any[] {
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - i));
      return date.toISOString().split('T')[0];
    });

    return last7Days.map(date => {
      const daySessions = sessions.filter(session => 
        new Date(session.startTime).toISOString().split('T')[0] === date &&
        session.type === 'work'
      );
      const dayTasks = tasks.filter(task => 
        task.completedAt && new Date(task.completedAt).toISOString().split('T')[0] === date
      );

      const focusMinutes = daySessions.reduce((sum, session) => sum + (session.duration || 0), 0) / 60;
      const completedTasks = dayTasks.length;
      const efficiency = daySessions.length > 0 ? (daySessions.filter(s => s.completed).length / daySessions.length) * 100 : 0;

      return {
        date,
        focusMinutes,
        completedTasks,
        efficiency,
        productivityScore: (focusMinutes * 0.6 + completedTasks * 10 + efficiency * 0.4) / 3
      };
    });
  }

  // 计算专注效率
  private calculateFocusEfficiency(sessions: any[]): number {
    if (sessions.length === 0) return 0;
    const completedSessions = sessions.filter(session => session.completed && session.type === 'work');
    const workSessions = sessions.filter(session => session.type === 'work');
    if (workSessions.length === 0) return 0;
    return (completedSessions.length / workSessions.length) * 100;
  }

  // 保存任务数据
  async saveTaskData(tasks: any[]): Promise<DataAccessResult<boolean>> {
    try {
      // 保存到DataStoreCenter
      await this.dataStoreCenter.saveData('Tasks', 'tasks', tasks);
      
      // 同时保存到localStorage作为备份
      await saveData('sop-tasks', tasks);
      
      return { success: true, data: true };
    } catch (error) {
      console.error('保存任务数据失败:', error);
      return { success: false, data: false, error: error.message };
    }
  }

  // 获取任务层级结构数据
  async getTaskHierarchyData(): Promise<DataAccessResult<any[]>> {
    try {
      const taskResult = await this.getTaskData();
      if (!taskResult.success) {
        return { success: false, data: [], error: taskResult.error };
      }

      const tasks = taskResult.data;
      
      // 构建任务层级结构
      const topLevelTasks = tasks.filter(task => !task.parentId);
      const hierarchy = this.buildTaskHierarchy(topLevelTasks, tasks);
      
      return { success: true, data: hierarchy };
    } catch (error) {
      console.error('获取任务层级结构数据失败:', error);
      return { success: false, data: [], error: error.message };
    }
  }

  // 递归构建任务层级结构
  private buildTaskHierarchy(parentTasks: any[], allTasks: any[]): any[] {
    return parentTasks.map(task => {
      const childTasks = allTasks.filter(t => t.parentId === task.id);
      const children = childTasks.length > 0 ? this.buildTaskHierarchy(childTasks, allTasks) : [];
      
      // 计算任务进度
      let progress = task.progress || 0;
      if (children.length > 0) {
        const totalProgress = children.reduce((sum, child) => sum + (child.progress || 0), 0);
        progress = Math.round(totalProgress / children.length);
      }
      
      return {
        ...task,
        progress,
        children,
        hasChildren: children.length > 0,
        childCount: children.length,
        completedChildCount: children.filter(child => child.status === 'completed').length
      };
    });
  }

  // 获取任务统计信息（考虑层级结构）
  async getTaskStatsWithHierarchy(): Promise<DataAccessResult<any>> {
    try {
      const taskResult = await this.getTaskData();
      if (!taskResult.success) {
        return { success: false, data: {}, error: taskResult.error };
      }

      const tasks = taskResult.data;
      
      // 获取所有顶级任务
      const topLevelTasks = tasks.filter(task => !task.parentId);
      
      // 计算统计信息
      const total = topLevelTasks.length;
      const completed = topLevelTasks.filter(task => task.status === 'completed').length;
      const pending = topLevelTasks.filter(task => task.status === 'pending').length;
      const inProgress = topLevelTasks.filter(task => task.status === 'in_progress').length;
      
      const now = new Date();
      const overdue = topLevelTasks.filter(task => {
        return task.dueDate && new Date(task.dueDate) < now && task.status !== 'completed';
      }).length;
      
      const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
      
      // 计算平均完成时间
      const completedTasks = topLevelTasks.filter(task => task.status === 'completed');
      const averageCompletionTime = completedTasks.length > 0
        ? Math.round(completedTasks.reduce((sum, task) => sum + (task.actualTime || 0), 0) / completedTasks.length)
        : 0;
      
      // 计算层级统计
      const hierarchyStats = this.calculateHierarchyStats(tasks);
      
      return {
        success: true,
        data: {
          total,
          completed,
          pending,
          inProgress,
          overdue,
          completionRate,
          averageCompletionTime,
          ...hierarchyStats
        }
      };
    } catch (error) {
      console.error('获取任务统计信息失败:', error);
      return { success: false, data: {}, error: error.message };
    }
  }

  // 计算层级统计信息
  private calculateHierarchyStats(tasks: any[]): any {
    // 获取所有任务的最大层级
    const maxLevel = Math.max(...tasks.map(task => task.level || 0), 0);
    
    // 按层级统计任务数量
    const tasksByLevel = Array.from({ length: maxLevel + 1 }, (_, i) => 
      tasks.filter(task => (task.level || 0) === i)
    );
    
    // 计算每个层级的完成率
    const completionByLevel = tasksByLevel.map(levelTasks => {
      const total = levelTasks.length;
      const completed = levelTasks.filter(task => task.status === 'completed').length;
      return total > 0 ? Math.round((completed / total) * 100) : 0;
    });
    
    // 计算有子任务的任务数量
    const tasksWithChildren = tasks.filter(task => 
      tasks.some(t => t.parentId === task.id)
    ).length;
    
    // 计算平均子任务数量
    const parentTasks = tasks.filter(task => 
      tasks.some(t => t.parentId === task.id)
    );
    const avgChildCount = parentTasks.length > 0
      ? Math.round(parentTasks.reduce((sum, task) => {
          const childCount = tasks.filter(t => t.parentId === task.id).length;
          return sum + childCount;
        }, 0) / parentTasks.length)
      : 0;
    
    return {
      maxLevel,
      tasksByLevel: tasksByLevel.map(levelTasks => levelTasks.length),
      completionByLevel,
      tasksWithChildren,
      avgChildCount
    };
  }

  // 计算任务完成效率
  private calculateTaskEfficiency(tasks: any[]): number {
    if (tasks.length === 0) return 0;
    
    // 只计算顶级任务的完成效率
    const topLevelTasks = tasks.filter(task => !task.parentId);
    if (topLevelTasks.length === 0) return 0;
    
    const completedTasks = topLevelTasks.filter(task => task.status === 'completed');
    return (completedTasks.length / topLevelTasks.length) * 100;
  }

  // 计算连续天数
  private calculateStreak(tasks: any[], sessions: any[]): any {
    // 简化的连续天数计算逻辑
    const allDates = [
      ...tasks.map(task => task.createdAt?.split('T')[0]),
      ...sessions.map(session => session.startTime?.split('T')[0])
    ].filter(Boolean).sort();

    if (allDates.length === 0) return { current: 0, longest: 0 };

    let currentStreak = 1;
    let longestStreak = 1;
    let tempStreak = 1;

    for (let i = 1; i < allDates.length; i++) {
      const prevDate = new Date(allDates[i - 1]);
      const currDate = new Date(allDates[i]);
      const diffDays = (currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24);

      if (diffDays === 1) {
        tempStreak++;
      } else if (diffDays > 1) {
        longestStreak = Math.max(longestStreak, tempStreak);
        tempStreak = 1;
      }
    }

    currentStreak = tempStreak;
    longestStreak = Math.max(longestStreak, tempStreak);

    return { current: currentStreak, longest: longestStreak };
  }

  // 计算一致性
  private calculateConsistency(tasks: any[], sessions: any[], emotions: any[]): number {
    // 基于最近7天的活动频率计算一致性
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - i));
      return date.toISOString().split('T')[0];
    });

    const activeDays = last7Days.filter(date => {
      const hasTask = tasks.some(task => task.createdAt?.split('T')[0] === date);
      const hasSession = sessions.some(session => session.startTime?.split('T')[0] === date);
      const hasEmotion = emotions.some(emotion => emotion.timestamp?.toString().split('T')[0] === date);
      return hasTask || hasSession || hasEmotion;
    }).length;

    return (activeDays / 7) * 100;
  }

  // 识别行为模式
  private identifyPatterns(tasks: any[], sessions: any[], emotions: any[]): string[] {
    const patterns: string[] = [];

    // 基于时间段的分析
    const morningSessions = sessions.filter(s => {
      const hour = new Date(s.startTime).getHours();
      return hour >= 6 && hour < 12;
    });
    const afternoonSessions = sessions.filter(s => {
      const hour = new Date(s.startTime).getHours();
      return hour >= 12 && hour < 18;
    });
    const eveningSessions = sessions.filter(s => {
      const hour = new Date(s.startTime).getHours();
      return hour >= 18 && hour < 24;
    });

    if (morningSessions.length > afternoonSessions.length && morningSessions.length > eveningSessions.length) {
      patterns.push('晨间工作效率最高');
    } else if (afternoonSessions.length > morningSessions.length && afternoonSessions.length > eveningSessions.length) {
      patterns.push('下午工作状态最佳');
    } else if (eveningSessions.length > morningSessions.length && eveningSessions.length > afternoonSessions.length) {
      patterns.push('晚间创造力最强');
    }

    // 基于任务类型的分析
    const highPriorityTasks = tasks.filter(t => t.priority === 'high');
    const completedHighPriority = highPriorityTasks.filter(t => t.status === 'completed');
    
    if (highPriorityTasks.length > 0) {
      const completionRate = (completedHighPriority.length / highPriorityTasks.length) * 100;
      if (completionRate > 80) {
        patterns.push('高优先级任务完成率优秀');
      } else if (completionRate < 50) {
        patterns.push('需要关注高优先级任务的处理');
      }
    }

    // 基于情绪的分析
    const positiveEmotions = emotions.filter(e => 
      ['快乐', '满足', '兴奋', '平静'].includes(e.emotion)
    );
    if (positiveEmotions.length > emotions.length * 0.6) {
      patterns.push('整体情绪状态积极');
    }

    return patterns;
  }

  // 计算改善率
  private calculateImprovementRate(tasks: any[], sessions: any[]): number {
    // 简化的改善率计算：基于最近vs最早的数据对比
    if (tasks.length < 2 || sessions.length < 2) return 0;

    const recentTasks = tasks.slice(-10);
    const earlyTasks = tasks.slice(0, 10);
    
    const recentCompletionRate = recentTasks.filter(t => t.status === 'completed').length / recentTasks.length;
    const earlyCompletionRate = earlyTasks.filter(t => t.status === 'completed').length / earlyTasks.length;

    return ((recentCompletionRate - earlyCompletionRate) / earlyCompletionRate) * 100;
  }

  // 导出所有数据
  async exportData(): Promise<any> {
    try {
      const { exportAllData } = await import('./storageService');
      return await exportAllData();
    } catch (error) {
      console.error('导出数据失败:', error);
      return { success: false, error: error.message };
    }
  }

  // 导入数据
  async importData(importedData: any, mode: 'overwrite' | 'merge' = 'overwrite'): Promise<{ success: boolean; message: string; importedKeys: string[] }> {
    try {
      const { importData } = await import('./storageService');
      
      // 调用存储服务的导入功能
      const result = await importData(importedData, mode);
      
      if (result.success) {
        // 清除所有缓存，以便重新加载数据
        // 注意：这里假设 DashboardDataService 有 clearCache 方法
        // 实际实现中可能需要根据具体的缓存机制调整
        console.log('数据导入成功，建议清除相关缓存以重新加载数据');
      }
      
      return result;
    } catch (error) {
      console.error('导入数据失败:', error);
      return { 
        success: false, 
        message: `导入失败: ${error.message}`, 
        importedKeys: [] 
      };
    }
  }
}