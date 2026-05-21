import { EventEmitter } from '../../utils/EventEmitter.js';
import { dataStoreCenter } from '../social/utils/DataStoreCenter.js';

export class EmotionMonitor extends EventEmitter {
  constructor() {
    super();
    this.emotions = new Map();
    this.aiService = null;
    this.dataStore = null;
    this.initialized = false;
    this.moodPatterns = new Map();
    this.triggers = new Map();
  }

  async initialize() {
    try {
      this.dataStore = dataStoreCenter;
      await this.dataStore.waitForInitialization();
      await this.loadEmotions();
      await this.loadMoodPatterns();
      await this.loadTriggers();
      this.initialized = true;
      this.emit('initialized');
      console.log('[EmotionMonitor] 初始化完成');
    } catch (error) {
      console.error('[EmotionMonitor] 初始化失败:', error);
      throw error;
    }
  }

  async loadEmotions() {
    try {
      const emotionsData = await this.dataStore.get('EmotionMonitor', 'emotions');
      if (emotionsData) {
        this.emotions = new Map(Object.entries(emotionsData));
      }
    } catch (error) {
      console.error('[EmotionMonitor] 加载情绪数据失败:', error);
    }
  }

  async saveEmotions() {
    try {
      const emotionsData = Object.fromEntries(this.emotions);
      await this.dataStore.set('EmotionMonitor', 'emotions', emotionsData);
    } catch (error) {
      console.error('[EmotionMonitor] 保存情绪数据失败:', error);
    }
  }

  async loadMoodPatterns() {
    try {
      const patternsData = await this.dataStore.get('EmotionMonitor', 'moodPatterns');
      if (patternsData) {
        this.moodPatterns = new Map(Object.entries(patternsData));
      }
    } catch (error) {
      console.error('[EmotionMonitor] 加载情绪模式失败:', error);
    }
  }

  async saveMoodPatterns() {
    try {
      const patternsData = Object.fromEntries(this.moodPatterns);
      await this.dataStore.set('EmotionMonitor', 'moodPatterns', patternsData);
    } catch (error) {
      console.error('[EmotionMonitor] 保存情绪模式失败:', error);
    }
  }

  async loadTriggers() {
    try {
      const triggersData = await this.dataStore.get('EmotionMonitor', 'triggers');
      if (triggersData) {
        this.triggers = new Map(Object.entries(triggersData));
      }
    } catch (error) {
      console.error('[EmotionMonitor] 加载触发器失败:', error);
    }
  }

  async saveTriggers() {
    try {
      const triggersData = Object.fromEntries(this.triggers);
      await this.dataStore.set('EmotionMonitor', 'triggers', triggersData);
    } catch (error) {
      console.error('[EmotionMonitor] 保存触发器失败:', error);
    }
  }

  setAIService(aiService) {
    this.aiService = aiService;
  }

  recordEmotion(emotionData) {
    const emotion = {
      id: this.generateId(),
      emotion: emotionData.emotion,
      intensity: emotionData.intensity || 5,
      description: emotionData.description || '',
      triggers: emotionData.triggers || [],
      context: emotionData.context || {},
      timestamp: new Date().toISOString(),
      location: emotionData.location || null,
      weather: emotionData.weather || null,
      socialContext: emotionData.socialContext || null,
      physicalState: emotionData.physicalState || {},
      notes: emotionData.notes || '',
      tags: emotionData.tags || []
    };

    this.emotions.set(emotion.id, emotion);
    this.saveEmotions();
    this.analyzeMoodPattern(emotion);
    this.emit('emotionRecorded', emotion);

    if (this.aiService) {
      this.analyzeEmotion(emotion);
    }

    return emotion;
  }

  async analyzeEmotion(emotion) {
    if (!this.aiService) {
      console.warn('[EmotionMonitor] AI服务未配置');
      return;
    }

    try {
      const prompt = `
        请分析以下情绪记录并提供洞察：
        情绪：${emotion.emotion}
        强度：${emotion.intensity}/10
        描述：${emotion.description}
        触发因素：${emotion.triggers.join(', ')}
        上下文：${JSON.stringify(emotion.context)}
        时间：${emotion.timestamp}
        
        请提供：
        1. 情绪分析
        2. 可能的原因
        3. 改善建议
        4. 是否需要关注
        
        请以JSON格式返回，包含analysis对象。
      `;

      const response = await this.aiService.generateText(prompt);
      const analysis = JSON.parse(response);
      
      emotion.aiAnalysis = analysis.analysis || {};
      this.updateEmotion(emotion.id, { aiAnalysis: emotion.aiAnalysis });
      
      this.emit('emotionAnalyzed', { emotionId: emotion.id, analysis: emotion.aiAnalysis });
    } catch (error) {
      console.error('[EmotionMonitor] 情绪分析失败:', error);
    }
  }

  analyzeMoodPattern(emotion) {
    const date = new Date(emotion.timestamp);
    const dateKey = date.toISOString().split('T')[0];
    const hour = date.getHours();
    
    if (!this.moodPatterns.has(dateKey)) {
      this.moodPatterns.set(dateKey, {
        emotions: [],
        averageMood: 0,
        dominantEmotion: null,
        hourlyPattern: new Array(24).fill(0)
      });
    }

    const dayPattern = this.moodPatterns.get(dateKey);
    dayPattern.emotions.push(emotion);
    dayPattern.hourlyPattern[hour] = emotion.intensity;
    
    const moodScore = this.calculateMoodScore(dayPattern.emotions);
    dayPattern.averageMood = moodScore.average;
    dayPattern.dominantEmotion = moodScore.dominant;
    
    this.saveMoodPatterns();
  }

  calculateMoodScore(emotions) {
    const emotionScores = {
      happy: 8, joy: 8, excited: 7, content: 7, peaceful: 6,
      sad: 3, angry: 2, frustrated: 3, anxious: 2, stressed: 2,
      neutral: 5, calm: 6, tired: 4, energetic: 7
    };

    let totalScore = 0;
    let emotionCounts = {};

    emotions.forEach(emotion => {
      const baseScore = emotionScores[emotion.emotion.toLowerCase()] || 5;
      const weightedScore = baseScore * (emotion.intensity / 10);
      totalScore += weightedScore;
      
      emotionCounts[emotion.emotion] = (emotionCounts[emotion.emotion] || 0) + 1;
    });

    const averageScore = emotions.length > 0 ? totalScore / emotions.length : 0;
    const dominantEmotion = Object.keys(emotionCounts).reduce((a, b) => 
      emotionCounts[a] > emotionCounts[b] ? a : b, Object.keys(emotionCounts)[0]
    );

    return {
      average: averageScore,
      dominant: dominantEmotion,
      distribution: emotionCounts
    };
  }

  updateEmotion(emotionId, updates) {
    const emotion = this.emotions.get(emotionId);
    if (!emotion) {
      throw new Error(`情绪记录 ${emotionId} 不存在`);
    }

    const updatedEmotion = {
      ...emotion,
      ...updates,
      updatedAt: new Date().toISOString()
    };

    this.emotions.set(emotionId, updatedEmotion);
    this.saveEmotions();
    this.emit('emotionUpdated', updatedEmotion);
    
    return updatedEmotion;
  }

  deleteEmotion(emotionId) {
    const emotion = this.emotions.get(emotionId);
    if (!emotion) {
      throw new Error(`情绪记录 ${emotionId} 不存在`);
    }

    this.emotions.delete(emotionId);
    this.saveEmotions();
    this.emit('emotionDeleted', emotionId);
    
    return true;
  }

  getEmotion(emotionId) {
    return this.emotions.get(emotionId);
  }

  getEmotions(filters = {}) {
    let emotions = Array.from(this.emotions.values());
    
    // 应用过滤条件
    if (filters.emotion) {
      emotions = emotions.filter(e => e.emotion === filters.emotion);
    }
    
    if (filters.dateFrom) {
      emotions = emotions.filter(e => 
        new Date(e.timestamp) >= new Date(filters.dateFrom)
      );
    }
    
    if (filters.dateTo) {
      emotions = emotions.filter(e => 
        new Date(e.timestamp) <= new Date(filters.dateTo)
      );
    }
    
    if (filters.intensityMin) {
      emotions = emotions.filter(e => e.intensity >= filters.intensityMin);
    }
    
    if (filters.intensityMax) {
      emotions = emotions.filter(e => e.intensity <= filters.intensityMax);
    }
    
    if (filters.tags && filters.tags.length > 0) {
      emotions = emotions.filter(e => 
        filters.tags.some(tag => e.tags.includes(tag))
      );
    }
    
    // 排序
    emotions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    // 应用分页
    if (filters.page && filters.limit) {
      const startIndex = (filters.page - 1) * filters.limit;
      const endIndex = startIndex + filters.limit;
      return emotions.slice(startIndex, endIndex);
    }
    
    return emotions;
  }

  getMoodTrend(days = 7) {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - days);
    
    const trend = [];
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const dateKey = d.toISOString().split('T')[0];
      const dayPattern = this.moodPatterns.get(dateKey);
      
      if (dayPattern) {
        trend.push({
          date: dateKey,
          averageMood: dayPattern.averageMood,
          dominantEmotion: dayPattern.dominantEmotion,
          emotionCount: dayPattern.emotions.length
        });
      } else {
        trend.push({
          date: dateKey,
          averageMood: null,
          dominantEmotion: null,
          emotionCount: 0
        });
      }
    }
    
    return trend;
  }

  getEmotionStats(days = 30) {
    // 获取最近指定天数的情绪记录用于统计
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - days);
    
    // 只处理最近指定天数的情绪记录，避免性能问题
    const recentEmotions = Array.from(this.emotions.values())
      .filter(emotion => new Date(emotion.timestamp) >= startDate);
    
    const stats = {
      total: recentEmotions.length,
      byEmotion: {},
      averageIntensity: 0,
      recentTrend: this.getMoodTrend(Math.min(days, 7)), // 最多返回7天的趋势
      triggers: {},
      hourlyPattern: new Array(24).fill(0),
      weeklyPattern: new Array(7).fill(0)
    };

    let totalIntensity = 0;
    
    recentEmotions.forEach(emotion => {
      stats.byEmotion[emotion.emotion] = (stats.byEmotion[emotion.emotion] || 0) + 1;
      totalIntensity += emotion.intensity;
      
      emotion.triggers.forEach(trigger => {
        stats.triggers[trigger] = (stats.triggers[trigger] || 0) + 1;
      });
      
      const date = new Date(emotion.timestamp);
      const hour = date.getHours();
      const dayOfWeek = date.getDay();
      
      stats.hourlyPattern[hour]++;
      stats.weeklyPattern[dayOfWeek]++;
    });
    
    stats.averageIntensity = recentEmotions.length > 0 ? totalIntensity / recentEmotions.length : 0;
    
    return stats;
  }

  addTrigger(triggerData) {
    const trigger = {
      id: this.generateId(),
      name: triggerData.name,
      description: triggerData.description || '',
      category: triggerData.category || 'general',
      frequency: 0,
      associatedEmotions: [],
      severity: triggerData.severity || 5,
      createdAt: new Date().toISOString()
    };

    this.triggers.set(trigger.id, trigger);
    this.saveTriggers();
    this.emit('triggerAdded', trigger);
    
    return trigger;
  }

  recordTrigger(triggerId, emotionId) {
    const trigger = this.triggers.get(triggerId);
    const emotion = this.emotions.get(emotionId);
    
    if (!trigger || !emotion) {
      throw new Error('触发器或情绪记录不存在');
    }

    trigger.frequency++;
    if (!trigger.associatedEmotions.includes(emotion.emotion)) {
      trigger.associatedEmotions.push(emotion.emotion);
    }
    
    this.saveTriggers();
  }

  getTriggers() {
    return Array.from(this.triggers.values()).sort((a, b) => b.frequency - a.frequency);
  }

  async generateEmotionReport(days = 30) {
    if (!this.aiService) {
      console.warn('[EmotionMonitor] AI服务未配置');
      return null;
    }

    try {
      const emotions = this.getEmotions({
        dateFrom: new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
      });
      
      const stats = this.getEmotionStats();
      
      const prompt = `
        请基于以下情绪数据生成${days}天的情绪健康报告：
        
        总记录数：${emotions.length}
        平均情绪强度：${stats.averageIntensity.toFixed(2)}/10
        情绪分布：${JSON.stringify(stats.byEmotion)}
        主要触发因素：${JSON.stringify(stats.triggers)}
        情绪趋势：${JSON.stringify(stats.recentTrend)}
        
        请提供：
        1. 情绪健康评估
        2. 主要情绪模式分析
        3. 改善建议
        4. 需要关注的信号
        5. 下阶段的建议目标
        
        请以JSON格式返回，包含report对象。
      `;

      const response = await this.aiService.generateText(prompt);
      const report = JSON.parse(response);
      
      return report.report || {};
    } catch (error) {
      console.error('[EmotionMonitor] 生成情绪报告失败:', error);
      return null;
    }
  }

  getRecommendations() {
    const stats = this.getEmotionStats();
    const recommendations = [];
    
    if (stats.averageIntensity > 7) {
      recommendations.push({
        type: 'intensity',
        message: '您的情绪强度较高，建议尝试放松技巧',
        priority: 'high'
      });
    }
    
    const negativeEmotions = ['sad', 'angry', 'frustrated', 'anxious', 'stressed'];
    const negativeCount = negativeEmotions.reduce((sum, emotion) => 
      sum + (stats.byEmotion[emotion] || 0), 0
    );
    
    if (negativeCount > stats.total * 0.6) {
      recommendations.push({
        type: 'negative_pattern',
        message: '检测到较多负面情绪，建议寻求支持或专业帮助',
        priority: 'high'
      });
    }
    
    const topTriggers = Object.entries(stats.triggers)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 3);
    
    topTriggers.forEach(([trigger, count]) => {
      recommendations.push({
        type: 'trigger',
        message: `触发器 "${trigger}" 出现 ${count} 次，建议制定应对策略`,
        priority: 'medium'
      });
    });
    
    return recommendations;
  }

  generateId() {
    return 'emotion_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  exportEmotions(format = 'json') {
    const emotions = Array.from(this.emotions.values());
    
    if (format === 'json') {
      return JSON.stringify(emotions, null, 2);
    } else if (format === 'csv') {
      const headers = ['ID', '情绪', '强度', '描述', '触发因素', '时间', '标签'];
      const rows = emotions.map(emotion => [
        emotion.id,
        emotion.emotion,
        emotion.intensity,
        emotion.description,
        emotion.triggers.join('; '),
        emotion.timestamp,
        emotion.tags.join('; ')
      ]);
      
      return [headers, ...rows].map(row => 
        row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(',')
      ).join('\n');
    }
    
    throw new Error(`不支持的导出格式: ${format}`);
  }
}