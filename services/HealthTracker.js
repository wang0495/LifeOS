/**
 * 健康追踪器
 * 提供健康数据收集、分析和建议功能
 */

export class HealthTracker {
  constructor() {
    this.healthData = new Map();
    this.healthGoals = new Map();
    this.healthAlerts = [];
    this.lastUpdate = null;
    this.updateInterval = 60 * 60 * 1000; // 1小时更新一次
    this.isInitialized = false;
  }

  async initialize() {
    try {
      // 加载历史健康数据
      await this.loadHealthData();
      
      // 设置默认健康目标
      this.setDefaultHealthGoals();
      
      // 设置模拟健康数据
      this.setMockHealthData();
      
      this.isInitialized = true;
      console.log('[HealthTracker] 初始化完成');
    } catch (error) {
      console.error('[HealthTracker] 初始化失败:', error);
      throw error;
    }
  }

  async loadHealthData() {
    // 在实际应用中，这里应该从存储中加载健康数据
    // 这里使用模拟数据
    this.healthData = new Map();
  }

  setDefaultHealthGoals() {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    
    this.healthGoals.set('steps', {
      id: 'steps',
      name: '每日步数',
      value: 10000,
      unit: '步',
      category: 'exercise',
      createdDate: today
    });
    
    this.healthGoals.set('water', {
      id: 'water',
      name: '每日饮水量',
      value: 2000,
      unit: '毫升',
      category: 'hydration',
      createdDate: today
    });
    
    this.healthGoals.set('sleep', {
      id: 'sleep',
      name: '每日睡眠',
      value: 8,
      unit: '小时',
      category: 'rest',
      createdDate: today
    });
    
    this.healthGoals.set('exercise', {
      id: 'exercise',
      name: '每日运动',
      value: 30,
      unit: '分钟',
      category: 'exercise',
      createdDate: today
    });
  }

  setMockHealthData() {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    
    // 设置今日健康数据
    const todayData = {
      date: today,
      steps: {
        current: 7543,
        goal: 10000,
        unit: '步',
        percentage: 75.43
      },
      water: {
        current: 1600,
        goal: 2000,
        unit: '毫升',
        percentage: 80
      },
      sleep: {
        current: 7.5,
        goal: 8,
        unit: '小时',
        percentage: 93.75
      },
      exercise: {
        current: 25,
        goal: 30,
        unit: '分钟',
        percentage: 83.33
      },
      heartRate: {
        resting: 65,
        average: 78,
        max: 120
      },
      calories: {
        consumed: 1850,
        burned: 2100,
        net: -250
      },
      mood: {
        morning: 7,
        afternoon: 6,
        evening: 8,
        average: 7
      },
      stress: {
        level: 3,
        triggers: ['工作压力', '截止日期'],
        coping: ['深呼吸', '短暂休息']
      }
    };
    
    this.healthData.set(today, todayData);
    this.lastUpdate = now;
  }

  recordHealthMetric(metric, value, unit = null) {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    
    if (!this.healthData.has(today)) {
      this.healthData.set(today, {
        date: today
      });
    }
    
    const dayData = this.healthData.get(today);
    dayData[metric] = {
      value,
      unit,
      timestamp: now.toISOString()
    };
    
    this.lastUpdate = now;
    return dayData;
  }

  getHealthData(date = null) {
    if (!date) {
      date = new Date().toISOString().split('T')[0];
    }
    
    return this.healthData.get(date) || null;
  }

  getHealthTrend(metric, days = 7) {
    const trend = [];
    const now = new Date();
    
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      const dayData = this.healthData.get(dateStr);
      if (dayData && dayData[metric]) {
        trend.push({
          date: dateStr,
          value: dayData[metric].current || dayData[metric].value,
          goal: dayData[metric].goal || this.healthGoals.get(metric)?.value
        });
      }
    }
    
    return trend;
  }

  getHealthRecommendations() {
    const recommendations = [];
    const todayData = this.getHealthData();
    
    if (!todayData) return recommendations;
    
    // 步数建议
    if (todayData.steps && todayData.steps.percentage < 80) {
      const remaining = todayData.steps.goal - todayData.steps.current;
      recommendations.push({
        type: 'exercise',
        title: '增加步数',
        description: `您还需要走${remaining}步达到今日目标，建议晚饭后散步15分钟`,
        priority: 'medium'
      });
    }
    
    // 饮水建议
    if (todayData.water && todayData.water.percentage < 80) {
      const remaining = todayData.water.goal - todayData.water.current;
      recommendations.push({
        type: 'hydration',
        title: '增加饮水',
        description: `您还需要喝${remaining}毫升水达到今日目标，建议每小时喝一杯水`,
        priority: 'medium'
      });
    }
    
    // 运动建议
    if (todayData.exercise && todayData.exercise.percentage < 80) {
      const remaining = todayData.exercise.goal - todayData.exercise.current;
      recommendations.push({
        type: 'exercise',
        title: '增加运动',
        description: `您还需要运动${remaining}分钟达到今日目标，建议做些简单的拉伸运动`,
        priority: 'medium'
      });
    }
    
    // 压力管理建议
    if (todayData.stress && todayData.stress.level > 5) {
      recommendations.push({
        type: 'mental',
        title: '压力管理',
        description: '您的压力水平较高，建议尝试深呼吸、冥想或听音乐放松',
        priority: 'high'
      });
    }
    
    // 心率建议
    if (todayData.heartRate && todayData.heartRate.resting > 80) {
      recommendations.push({
        type: 'cardiovascular',
        title: '心率监测',
        description: '您的静息心率偏高，建议增加有氧运动并保证充足睡眠',
        priority: 'medium'
      });
    }
    
    return recommendations;
  }

  getHealthAlerts() {
    const alerts = [];
    const todayData = this.getHealthData();
    
    if (!todayData) return alerts;
    
    // 步数不足警报
    if (todayData.steps && todayData.steps.percentage < 50) {
      alerts.push({
        type: 'warning',
        title: '步数不足',
        description: `您的步数仅为目标的${todayData.steps.percentage.toFixed(0)}%，需要增加活动量`,
        severity: 'warning'
      });
    }
    
    // 饮水不足警报
    if (todayData.water && todayData.water.percentage < 50) {
      alerts.push({
        type: 'warning',
        title: '饮水不足',
        description: `您的饮水量仅为目标的${todayData.water.percentage.toFixed(0)}%，需要多喝水`,
        severity: 'warning'
      });
    }
    
    // 高压力警报
    if (todayData.stress && todayData.stress.level > 7) {
      alerts.push({
        type: 'alert',
        title: '压力过高',
        description: '您的压力水平过高，建议立即采取放松措施',
        severity: 'error'
      });
    }
    
    return alerts;
  }

  calculateHealthScore() {
    const todayData = this.getHealthData();
    
    if (!todayData) return 0;
    
    let totalScore = 0;
    let metricsCount = 0;
    
    // 计算各项指标得分
    if (todayData.steps) {
      totalScore += todayData.steps.percentage;
      metricsCount++;
    }
    
    if (todayData.water) {
      totalScore += todayData.water.percentage;
      metricsCount++;
    }
    
    if (todayData.sleep) {
      totalScore += todayData.sleep.percentage;
      metricsCount++;
    }
    
    if (todayData.exercise) {
      totalScore += todayData.exercise.percentage;
      metricsCount++;
    }
    
    // 计算平均分
    const averageScore = metricsCount > 0 ? totalScore / metricsCount : 0;
    
    // 转换为100分制
    return Math.round(averageScore);
  }

  getHealthInsights() {
    const insights = [];
    const healthScore = this.calculateHealthScore();
    
    // 健康评分洞察
    if (healthScore >= 90) {
      insights.push({
        type: 'achievement',
        title: '健康状态优秀',
        description: '您的健康指标非常出色，请继续保持良好的生活习惯'
      });
    } else if (healthScore >= 70) {
      insights.push({
        type: 'encouragement',
        title: '健康状态良好',
        description: '您的健康指标良好，稍加调整就能达到最佳状态'
      });
    } else {
      insights.push({
        type: 'suggestion',
        title: '需要改善健康习惯',
        description: '您的健康指标有提升空间，建议关注健康建议并积极调整'
      });
    }
    
    // 趋势分析
    const stepsTrend = this.getHealthTrend('steps', 7);
    if (stepsTrend.length >= 3) {
      const recent = stepsTrend.slice(-3);
      const increasing = recent.every((day, index) => 
        index === 0 || day.value >= recent[index - 1].value
      );
      
      if (increasing) {
        insights.push({
          type: 'trend',
          title: '运动量呈上升趋势',
          description: '您最近的活动量在稳步增加，这对健康非常有益'
        });
      }
    }
    
    return insights;
  }

  /**
   * 销毁健康追踪器
   */
  destroy() {
    // 清理数据
    this.healthData.clear();
    this.healthGoals.clear();
    this.healthAlerts = [];
    this.lastUpdate = null;
    this.isInitialized = false;
    
    console.log('[HealthTracker] 健康追踪器已销毁');
  }
}