import { TimeSeriesData, CategoryData } from '@/components/charts/ChartTypes';

// 预测算法服务
export class PredictionService {
  private static instance: PredictionService;

  private constructor() {}

  public static getInstance(): PredictionService {
    if (!PredictionService.instance) {
      PredictionService.instance = new PredictionService();
    }
    return PredictionService.instance;
  }

  // 简单线性回归预测
  linearRegressionPredict(data: TimeSeriesData[], daysToPredict: number = 7): TimeSeriesData[] {
    if (data.length < 2) return [];

    const n = data.length;
    const sumX = data.reduce((sum, _, index) => sum + index, 0);
    const sumY = data.reduce((sum, item) => sum + item.value, 0);
    const sumXY = data.reduce((sum, item, index) => sum + index * item.value, 0);
    const sumXX = data.reduce((sum, _, index) => sum + index * index, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    const lastDate = new Date(data[data.length - 1].date);
    const predictions: TimeSeriesData[] = [];

    for (let i = 1; i <= daysToPredict; i++) {
      const futureDate = new Date(lastDate);
      futureDate.setDate(futureDate.getDate() + i);
      const predictedValue = slope * (n + i - 1) + intercept;
      
      predictions.push({
        date: futureDate.toISOString().split('T')[0],
        value: Math.max(0, predictedValue) // 确保不为负数
      });
    }

    return predictions;
  }

  // 移动平均预测
  movingAveragePredict(data: TimeSeriesData[], windowSize: number = 3, daysToPredict: number = 7): TimeSeriesData[] {
    if (data.length < windowSize) return [];

    const lastDate = new Date(data[data.length - 1].date);
    const predictions: TimeSeriesData[] = [];

    for (let i = 1; i <= daysToPredict; i++) {
      const futureDate = new Date(lastDate);
      futureDate.setDate(futureDate.getDate() + i);
      
      // 使用最近的数据计算移动平均
      const recentData = data.slice(-windowSize);
      const avgValue = recentData.reduce((sum, item) => sum + item.value, 0) / recentData.length;
      
      predictions.push({
        date: futureDate.toISOString().split('T')[0],
        value: Math.max(0, avgValue)
      });
    }

    return predictions;
  }

  // 指数平滑预测
  exponentialSmoothingPredict(data: TimeSeriesData[], alpha: number = 0.3, daysToPredict: number = 7): TimeSeriesData[] {
    if (data.length < 2) return [];

    const smoothedData = [data[0].value];
    
    for (let i = 1; i < data.length; i++) {
      const smoothedValue = alpha * data[i].value + (1 - alpha) * smoothedData[i - 1];
      smoothedData.push(smoothedValue);
    }

    const lastDate = new Date(data[data.length - 1].date);
    const predictions: TimeSeriesData[] = [];
    const lastSmoothed = smoothedData[smoothedData.length - 1];

    for (let i = 1; i <= daysToPredict; i++) {
      const futureDate = new Date(lastDate);
      futureDate.setDate(futureDate.getDate() + i);
      
      // 简单的预测：使用最后平滑值作为预测
      const predictedValue = lastSmoothed;
      
      predictions.push({
        date: futureDate.toISOString().split('T')[0],
        value: Math.max(0, predictedValue)
      });
    }

    return predictions;
  }

  // 任务完成概率预测
  predictTaskCompletionProbability(tasks: any[]): number {
    if (tasks.length === 0) return 0.7; // 默认70%概率

    const recentTasks = tasks.slice(-20); // 最近20个任务
    const completedTasks = recentTasks.filter(task => task.status === 'completed').length;
    const overdueTasks = recentTasks.filter(task => task.status === 'overdue').length;
    
    let baseProbability = completedTasks / recentTasks.length;
    
    // 根据逾期任务调整概率
    if (overdueTasks > 0) {
      baseProbability *= 0.9; // 降低10%
    }

    // 根据任务优先级调整
    const highPriorityTasks = recentTasks.filter(task => task.priority === 'high');
    const completedHighPriority = highPriorityTasks.filter(task => task.status === 'completed').length;
    
    if (highPriorityTasks.length > 0) {
      const highPriorityRate = completedHighPriority / highPriorityTasks.length;
      baseProbability = baseProbability * 0.7 + highPriorityRate * 0.3;
    }

    return Math.min(1, Math.max(0.1, baseProbability)); // 限制在10%-100%之间
  }

  // 情绪趋势预测
  predictEmotionTrend(emotions: any[]): { forecast: string; confidence: number } {
    if (emotions.length < 3) {
      return { forecast: '积极乐观', confidence: 0.7 };
    }

    const recentEmotions = emotions.slice(-7); // 最近7条情绪记录
    const positiveEmotions = ['快乐', '满足', '兴奋', '平静'];
    const negativeEmotions = ['焦虑', '压力', '沮丧', '愤怒', '消极'];
    
    const positiveCount = recentEmotions.filter(e => positiveEmotions.includes(e.emotion)).length;
    const negativeCount = recentEmotions.filter(e => negativeEmotions.includes(e.emotion)).length;
    
    const positiveRatio = positiveCount / recentEmotions.length;
    const negativeRatio = negativeCount / recentEmotions.length;

    let forecast: string;
    let confidence: number;

    if (positiveRatio > 0.7) {
      forecast = '积极乐观';
      confidence = 0.85;
    } else if (negativeRatio > 0.5) {
      forecast = '需要关注，建议调节';
      confidence = 0.75;
    } else {
      forecast = '情绪稳定';
      confidence = 0.8;
    }

    // 根据趋势调整
    const trend = this.calculateEmotionTrend(emotions);
    if (trend === 'improving') {
      confidence = Math.min(0.95, confidence + 0.1);
    } else if (trend === 'declining') {
      confidence = Math.max(0.5, confidence - 0.1);
    }

    return { forecast, confidence };
  }

  // 生产力预测
  predictProductivity(productivityData: TimeSeriesData[]): { score: number; trend: string } {
    if (productivityData.length < 3) {
      return { score: 75, trend: 'stable' };
    }

    const recentData = productivityData.slice(-7);
    const avgScore = recentData.reduce((sum, item) => sum + item.value, 0) / recentData.length;
    
    // 计算趋势
    const trend = this.calculateProductivityTrend(productivityData);
    
    let predictedScore = avgScore;
    
    // 根据趋势调整分数
    if (trend === 'up') {
      predictedScore = Math.min(100, avgScore * 1.1);
    } else if (trend === 'down') {
      predictedScore = Math.max(20, avgScore * 0.9);
    }

    return {
      score: Math.round(predictedScore),
      trend
    };
  }

  // 推荐专注时段预测
  predictOptimalFocusTime(sessions: any[]): { timeRange: string; confidence: number } {
    if (sessions.length < 5) {
      return { timeRange: '09:00-11:30', confidence: 0.6 };
    }

    // 分析会话完成率最高的时段
    const hourlyStats = Array.from({ length: 24 }, (_, hour) => {
      const hourSessions = sessions.filter(session => {
        const sessionHour = new Date(session.startTime).getHours();
        return sessionHour === hour;
      });
      
      const completedSessions = hourSessions.filter(s => s.completed).length;
      const completionRate = hourSessions.length > 0 ? completedSessions / hourSessions.length : 0;
      
      return {
        hour,
        completionRate,
        sessionCount: hourSessions.length
      };
    });

    // 找到完成率最高的连续2-3小时时段
    let bestTimeRange = '09:00-11:30';
    let bestScore = 0;

    for (let startHour = 6; startHour <= 20; startHour++) {
      const endHour = startHour + 2;
      const timeRangeSessions = hourlyStats.slice(startHour, endHour + 1);
      
      const avgCompletionRate = timeRangeSessions.reduce((sum, stat) => sum + stat.completionRate, 0) / timeRangeSessions.length;
      const totalSessions = timeRangeSessions.reduce((sum, stat) => sum + stat.sessionCount, 0);
      
      const score = avgCompletionRate * 0.7 + (totalSessions / sessions.length) * 0.3;
      
      if (score > bestScore) {
        bestScore = score;
        bestTimeRange = `${startHour.toString().padStart(2, '0')}:00-${(endHour + 1).toString().padStart(2, '0')}:30`;
      }
    }

    const confidence = Math.min(0.95, bestScore + 0.3);

    return {
      timeRange: bestTimeRange,
      confidence: Math.round(confidence * 100) / 100
    };
  }

  // 私人计算辅助方法
  private calculateEmotionTrend(emotions: any[]): 'improving' | 'stable' | 'declining' {
    if (emotions.length < 5) return 'stable';

    const recent = emotions.slice(-5);
    const earlier = emotions.slice(-10, -5);

    const recentAvg = recent.reduce((sum, e) => sum + (e.intensity || 5), 0) / recent.length;
    const earlierAvg = earlier.reduce((sum, e) => sum + (e.intensity || 5), 0) / earlier.length;

    const diff = recentAvg - earlierAvg;
    
    if (diff > 1) return 'improving';
    if (diff < -1) return 'declining';
    return 'stable';
  }

  private calculateProductivityTrend(data: TimeSeriesData[]): 'up' | 'down' | 'stable' {
    if (data.length < 5) return 'stable';

    const recent = data.slice(-5);
    const earlier = data.slice(-10, -5);

    const recentAvg = recent.reduce((sum, item) => sum + item.value, 0) / recent.length;
    const earlierAvg = earlier.reduce((sum, item) => sum + item.value, 0) / earlier.length;

    const diff = recentAvg - earlierAvg;
    const threshold = 5; // 阈值

    if (diff > threshold) return 'up';
    if (diff < -threshold) return 'down';
    return 'stable';
  }
}