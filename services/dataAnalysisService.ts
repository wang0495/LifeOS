// 数据分析服务 - 从本地存储获取真实数据
import { getData } from './storageService';

// 任务数据接口
export interface TaskData {
  id: string;
  title: string;
  description?: string;
  priority: 'high' | 'medium' | 'low';
  status: 'pending' | 'in_progress' | 'completed';
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
  estimatedHours?: number;
  actualHours?: number;
  tags?: string[];
}

// 情绪数据接口
export interface EmotionData {
  id: string;
  date: Date;
  mood: number; // 1-10 评分
  emotion: 'positive' | 'neutral' | 'negative';
  intensity: 'high' | 'medium' | 'low';
  notes?: string;
  triggers?: string[];
}

// 生产力数据接口
export interface ProductivityData {
  id: string;
  date: Date;
  hour: string; // 格式: "HH:00"
  productivity: number; // 1-100 评分
  sessionType: 'deep_focus' | 'moderate_focus' | 'light_focus';
  duration: number; // 分钟
  distractions?: number;
}

// 习惯数据接口
export interface HabitData {
  id: string;
  name: string;
  category: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  targetDays: number;
  completedDays: number;
  currentStreak: number;
  longestStreak: number;
  lastCompleted?: Date;
  createdAt: Date;
  entries: Array<{
    date: Date;
    completed: boolean;
    notes?: string;
  }>;
}

// 获取任务数据
export const getTaskData = async (): Promise<TaskData[]> => {
  try {
    const tasks = await getData('tasks', []);
    return tasks.map((task: any) => ({
      ...task,
      createdAt: new Date(task.createdAt),
      updatedAt: new Date(task.updatedAt),
      completedAt: task.completedAt ? new Date(task.completedAt) : undefined
    }));
  } catch (error) {
    console.error('获取任务数据失败:', error);
    return [];
  }
};

// 获取情绪数据
export const getEmotionData = async (): Promise<EmotionData[]> => {
  try {
    const emotions = await getData('emotions', []);
    return emotions.map((emotion: any) => ({
      ...emotion,
      date: new Date(emotion.date)
    }));
  } catch (error) {
    console.error('获取情绪数据失败:', error);
    return [];
  }
};

// 获取生产力数据
export const getProductivityData = async (): Promise<ProductivityData[]> => {
  try {
    const productivity = await getData('productivity', []);
    return productivity.map((item: any) => ({
      ...item,
      date: new Date(item.date)
    }));
  } catch (error) {
    console.error('获取生产力数据失败:', error);
    return [];
  }
};

// 获取习惯数据
export const getHabitData = async (): Promise<HabitData[]> => {
  try {
    const habits = await getData('habits', []);
    return habits.map((habit: any) => ({
      ...habit,
      createdAt: new Date(habit.createdAt),
      lastCompleted: habit.lastCompleted ? new Date(habit.lastCompleted) : undefined,
      entries: habit.entries.map((entry: any) => ({
        ...entry,
        date: new Date(entry.date)
      }))
    }));
  } catch (error) {
    console.error('获取习惯数据失败:', error);
    return [];
  }
};

// 生成任务分析数据
export const generateTaskAnalysis = async () => {
  const tasks = await getTaskData();
  
  // 如果没有任务数据，返回空数据
  if (tasks.length === 0) {
    return {
      completionTrend: [],
      priorityDistribution: [],
      timeSpentAnalysis: [],
      overdueTasks: 0,
      completionRate: 0,
      averageCompletionTime: 0
    };
  }
  
  const completedTasks = tasks.filter(task => task.status === 'completed');
  const overdueTasks = tasks.filter(task => 
    task.status !== 'completed' && new Date() > new Date(task.updatedAt.getTime() + 7 * 24 * 60 * 60 * 1000)
  );
  
  // 计算完成率
  const completionRate = Math.round((completedTasks.length / tasks.length) * 100);
  
  // 计算平均完成时间
  const tasksWithTime = completedTasks.filter(task => task.completedAt && task.createdAt);
  const avgCompletionTime = tasksWithTime.length > 0 
    ? Math.round(tasksWithTime.reduce((sum, task) => {
        const days = (task.completedAt!.getTime() - task.createdAt.getTime()) / (1000 * 60 * 60 * 24);
        return sum + days;
      }, 0) / tasksWithTime.length * 10) / 10
    : 0;
  
  // 生成每日完成趋势
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - i));
    const dayName = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][date.getDay()];
    
    const dayTasks = tasks.filter(task => {
      const taskDate = new Date(task.updatedAt);
      return taskDate.toDateString() === date.toDateString();
    });
    
    const completed = dayTasks.filter(task => task.status === 'completed').length;
    const total = dayTasks.length;
    
    return {
      date: dayName,
      completed,
      total
    };
  });
  
  // 生成优先级分布
  const priorityDistribution = [
    { priority: '高优先级', count: tasks.filter(task => task.priority === 'high').length },
    { priority: '中优先级', count: tasks.filter(task => task.priority === 'medium').length },
    { priority: '低优先级', count: tasks.filter(task => task.priority === 'low').length }
  ];
  
  // 生成时间投入分析 - 基于真实数据
  const tagsSet = new Set<string>();
  tasks.forEach(task => {
    if (task.tags && task.tags.length > 0) {
      task.tags.forEach(tag => tagsSet.add(tag));
    }
  });
  
  // 如果没有标签，使用默认分类
  if (tagsSet.size === 0) {
    const timeSpentAnalysis = [
      { category: '无标签任务', hours: tasks.length * 1.5 }
    ];
    return {
      completionTrend: last7Days,
      priorityDistribution,
      timeSpentAnalysis,
      overdueTasks: overdueTasks.length,
      completionRate,
      averageCompletionTime: avgCompletionTime
    };
  }
  
  // 基于标签生成时间投入分析
  const tagHoursMap: { [key: string]: number } = {};
  tasks.forEach(task => {
    if (task.tags && task.tags.length > 0) {
      const hours = task.actualHours || task.estimatedHours || 1.5; // 使用实际或预估时间，默认1.5小时
      task.tags.forEach(tag => {
        if (!tagHoursMap[tag]) {
          tagHoursMap[tag] = 0;
        }
        tagHoursMap[tag] += hours;
      });
    } else {
      // 没有标签的任务归类到"其他"
      if (!tagHoursMap['其他']) {
        tagHoursMap['其他'] = 0;
      }
      const hours = task.actualHours || task.estimatedHours || 1.5;
      tagHoursMap['其他'] += hours;
    }
  });
  
  const timeSpentAnalysis = Object.entries(tagHoursMap).map(([category, hours]) => ({
    category,
    hours: Math.round(hours * 10) / 10
  }));
  
  return {
    completionTrend: last7Days,
    priorityDistribution,
    timeSpentAnalysis,
    overdueTasks: overdueTasks.length,
    completionRate,
    averageCompletionTime: avgCompletionTime
  };
};

// 生成情绪分析数据
export const generateEmotionAnalysis = async () => {
  const emotions = await getEmotionData();
  
  // 如果没有情绪数据，返回空数据
  if (emotions.length === 0) {
    return {
      moodTrend: [],
      emotionDistribution: [],
      intensityAnalysis: [],
      dominantEmotion: '',
      moodStability: 0,
      emotionalPatterns: []
    };
  }
  
  // 生成情绪趋势
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - i));
    const dayName = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][date.getDay()];
    
    const dayEmotions = emotions.filter(emotion => {
      const emotionDate = new Date(emotion.date);
      return emotionDate.toDateString() === date.toDateString();
    });
    
    const avgMood = dayEmotions.length > 0 
      ? Math.round(dayEmotions.reduce((sum, emotion) => sum + emotion.mood, 0) / dayEmotions.length * 10) / 10
      : 0;
    
    return {
      date: dayName,
      mood: avgMood
    };
  });
  
  // 生成情绪分布
  const emotionDistribution = [
    { emotion: '积极', count: emotions.filter(e => e.emotion === 'positive').length },
    { emotion: '中性', count: emotions.filter(e => e.emotion === 'neutral').length },
    { emotion: '消极', count: emotions.filter(e => e.emotion === 'negative').length }
  ];
  
  // 生成强度分析
  const intensityAnalysis = [
    { intensity: '强烈', frequency: emotions.filter(e => e.intensity === 'high').length },
    { intensity: '中等', frequency: emotions.filter(e => e.intensity === 'medium').length },
    { intensity: '轻微', frequency: emotions.filter(e => e.intensity === 'low').length }
  ];
  
  // 计算主导情绪
  const emotionCounts = {
    positive: emotions.filter(e => e.emotion === 'positive').length,
    neutral: emotions.filter(e => e.emotion === 'neutral').length,
    negative: emotions.filter(e => e.emotion === 'negative').length
  };
  const dominantEmotion = Object.keys(emotionCounts).reduce((a, b) => 
    emotionCounts[a as keyof typeof emotionCounts] > emotionCounts[b as keyof typeof emotionCounts] ? a : b
  ) as string;
  
  // 计算情绪稳定性
  const moodValues = emotions.map(e => e.mood);
  const avgMood = moodValues.length > 0 
    ? moodValues.reduce((sum, mood) => sum + mood, 0) / moodValues.length 
    : 0;
  const variance = moodValues.length > 0
    ? moodValues.reduce((sum, mood) => sum + Math.pow(mood - avgMood, 2), 0) / moodValues.length
    : 0;
  const moodStability = Math.max(0, Math.min(100, Math.round((1 - Math.sqrt(variance) / 10) * 100)));
  
  // 生成情绪模式 - 基于真实数据
  const emotionalPatterns = [];
  
  // 分析一天中的情绪变化
  const morningEmotions = emotions.filter(e => {
    const hour = e.date.getHours();
    return hour >= 6 && hour < 12;
  });
  
  const afternoonEmotions = emotions.filter(e => {
    const hour = e.date.getHours();
    return hour >= 12 && hour < 18;
  });
  
  const eveningEmotions = emotions.filter(e => {
    const hour = e.date.getHours();
    return hour >= 18 && hour < 24;
  });
  
  const avgMorningMood = morningEmotions.length > 0 
    ? morningEmotions.reduce((sum, e) => sum + e.mood, 0) / morningEmotions.length 
    : 0;
    
  const avgAfternoonMood = afternoonEmotions.length > 0 
    ? afternoonEmotions.reduce((sum, e) => sum + e.mood, 0) / afternoonEmotions.length 
    : 0;
    
  const avgEveningMood = eveningEmotions.length > 0 
    ? eveningEmotions.reduce((sum, e) => sum + e.mood, 0) / eveningEmotions.length 
    : 0;
  
  if (avgMorningMood > avgAfternoonMood + 0.5 && avgMorningMood > avgEveningMood + 0.5) {
    emotionalPatterns.push('晨间情绪较高');
  } else if (avgAfternoonMood > avgMorningMood + 0.5 && avgAfternoonMood > avgEveningMood + 0.5) {
    emotionalPatterns.push('下午情绪较高');
  } else if (avgEveningMood > avgMorningMood + 0.5 && avgEveningMood > avgAfternoonMood + 0.5) {
    emotionalPatterns.push('晚上情绪较高');
  }
  
  // 分析情绪波动
  if (moodStability > 70) {
    emotionalPatterns.push('情绪稳定');
  } else if (moodStability < 40) {
    emotionalPatterns.push('情绪波动较大');
  } else {
    emotionalPatterns.push('下午情绪稳定');
  }
  
  return {
    moodTrend: last7Days,
    emotionDistribution,
    intensityAnalysis,
    dominantEmotion: dominantEmotion === 'positive' ? '积极' : dominantEmotion === 'neutral' ? '中性' : '消极',
    moodStability,
    emotionalPatterns
  };
};

// 生成生产力分析数据
export const generateProductivityAnalysis = async () => {
  const productivity = await getProductivityData();
  
  // 如果没有生产力数据，返回空数据
  if (productivity.length === 0) {
    return {
      dailyProductivity: [],
      weeklyComparison: [],
      focusTimeAnalysis: [],
      peakHours: [],
      efficiencyScore: 0,
      distractionFrequency: 0
    };
  }
  
  // 生成每日生产力分布
  const dailyProductivity = Array.from({ length: 7 }, (_, i) => {
    const hour = 8 + i * 2; // 8:00, 10:00, 12:00, 14:00, 16:00, 18:00, 20:00
    const hourStr = `${hour.toString().padStart(2, '0')}:00`;
    
    const hourData = productivity.filter(p => p.hour === hourStr);
    const avgProductivity = hourData.length > 0
      ? Math.round(hourData.reduce((sum, p) => sum + p.productivity, 0) / hourData.length)
      : 0;
    
    return {
      hour: hourStr,
      productivity: avgProductivity
    };
  });
  
  // 生成周度对比 - 基于真实数据
  const now = new Date();
  const thisWeekStart = new Date(now.setDate(now.getDate() - now.getDay()));
  const lastWeekStart = new Date(now.setDate(now.getDate() - 7));
  const lastWeekEnd = new Date(now.setDate(now.getDate() - 1));
  
  const thisWeekData = productivity.filter(p => p.date >= thisWeekStart);
  const lastWeekData = productivity.filter(p => p.date >= lastWeekStart && p.date <= lastWeekEnd);
  
  const thisWeekProductivity = thisWeekData.reduce((sum, p) => sum + p.productivity, 0);
  const lastWeekProductivity = lastWeekData.reduce((sum, p) => sum + p.productivity, 0);
  
  const weeklyComparison = [
    { week: '上周', productivity: lastWeekProductivity },
    { week: '本周', productivity: thisWeekProductivity }
  ];
  
  // 生成专注时间分析 - 基于真实数据
  const sessionTypes = ['deep_focus', 'moderate_focus', 'light_focus'] as const;
  const focusTimeAnalysis = sessionTypes.map(sessionType => {
    const sessions = productivity.filter(p => p.sessionType === sessionType);
    const totalDuration = sessions.reduce((sum, p) => sum + p.duration, 0);
    const sessionTypeName = sessionType === 'deep_focus' ? '深度专注' : 
                           sessionType === 'moderate_focus' ? '中度专注' : '轻度专注';
    
    return {
      sessionType: sessionTypeName,
      duration: Math.round(totalDuration / 60) // 转换为小时
    };
  });
  
  // 计算效率分数
  const avgProductivity = Math.round(productivity.reduce((sum, p) => sum + p.productivity, 0) / productivity.length);
  
  // 计算高峰时段
  const hourlyProductivity = Array.from({ length: 24 }, (_, i) => {
    const hour = i.toString().padStart(2, '0') + ':00';
    const hourData = productivity.filter(p => p.hour === hour);
    const avg = hourData.length > 0 
      ? hourData.reduce((sum, p) => sum + p.productivity, 0) / hourData.length 
      : 0;
    return { hour, avg };
  }).sort((a, b) => b.avg - a.avg).slice(0, 2);
  
  const peakHours = hourlyProductivity.map(item => {
    const endHour = (parseInt(item.hour.split(':')[0]) + 2) % 24;
    return `${item.hour}-${endHour.toString().padStart(2, '0')}:00`;
  });
  
  // 计算干扰频率
  const distractionFrequency = productivity.reduce((sum, p) => sum + (p.distractions || 0), 0);
  
  return {
    dailyProductivity,
    weeklyComparison,
    focusTimeAnalysis,
    peakHours,
    efficiencyScore: avgProductivity,
    distractionFrequency
  };
};

// 生成习惯分析数据
export const generateHabitAnalysis = async () => {
  const habits = await getHabitData();
  
  // 如果没有习惯数据，返回空数据
  if (habits.length === 0) {
    return {
      consistencyTrend: [],
      habitDistribution: [],
      improvementAnalysis: [],
      currentStreak: 0,
      habitSuccessRate: 0,
      habitPatterns: []
    };
  }
  
  // 生成坚持趋势
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - i));
    const dayName = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][date.getDay()];
    
    // 计算当天的习惯完成率
    const completedHabits = habits.filter(habit => {
      const entry = habit.entries.find(e => 
        e.date.toDateString() === date.toDateString() && e.completed
      );
      return !!entry;
    }).length;
    
    const consistency = habits.length > 0 
      ? Math.round((completedHabits / habits.length) * 100)
      : 0;
    
    return {
      date: dayName,
      consistency
    };
  });
  
  // 生成习惯分布 - 基于真实数据
  const habitCategories: { [key: string]: number } = {};
  habits.forEach(habit => {
    if (!habitCategories[habit.category]) {
      habitCategories[habit.category] = 0;
    }
    habitCategories[habit.category]++;
  });
  
  const habitDistribution = Object.entries(habitCategories).map(([category, frequency]) => ({
    habit: category,
    frequency
  }));
  
  // 生成改进分析 - 基于真实数据
  const improvementAnalysis = habits.map(habit => {
    // 计算最近7天与之前7天的完成率差异
    const now = new Date();
    const recent7DaysStart = new Date(now.setDate(now.getDate() - 7));
    const previous7DaysStart = new Date(now.setDate(now.getDate() - 14));
    const previous7DaysEnd = new Date(now.setDate(now.getDate() - 7));
    
    const recentEntries = habit.entries.filter(e => e.date >= recent7DaysStart);
    const previousEntries = habit.entries.filter(e => e.date >= previous7DaysStart && e.date < previous7DaysEnd);
    
    const recentCompletionRate = recentEntries.length > 0 
      ? recentEntries.filter(e => e.completed).length / recentEntries.length * 100 
      : 0;
    
    const previousCompletionRate = previousEntries.length > 0 
      ? previousEntries.filter(e => e.completed).length / previousEntries.length * 100 
      : 0;
    
    const improvement = Math.round(recentCompletionRate - previousCompletionRate);
    
    return {
      habit: habit.name,
      improvement
    };
  });
  
  // 计算当前连续天数和成功率
  const currentStreak = Math.max(...habits.map(h => h.currentStreak));
  
  const habitSuccessRate = Math.round(habits.reduce((sum, h) => sum + (h.completedDays / h.targetDays), 0) / habits.length * 100);
  
  // 生成习惯模式 - 基于真实数据
  const weekdayEntries = habits.flatMap(h => 
    h.entries.filter(e => {
      const day = e.date.getDay();
      return day >= 1 && day <= 5; // 周一到周五
    })
  );
  
  const weekendEntries = habits.flatMap(h => 
    h.entries.filter(e => {
      const day = e.date.getDay();
      return day === 0 || day === 6; // 周六和周日
    })
  );
  
  const weekdayCompletionRate = weekdayEntries.length > 0 
    ? weekdayEntries.filter(e => e.completed).length / weekdayEntries.length * 100 
    : 0;
    
  const weekendCompletionRate = weekendEntries.length > 0 
    ? weekendEntries.filter(e => e.completed).length / weekendEntries.length * 100 
    : 0;
  
  const habitPatterns = [];
  if (weekdayCompletionRate > weekendCompletionRate + 10) {
    habitPatterns.push('工作日习惯更稳定');
  } else if (weekendCompletionRate > weekdayCompletionRate + 10) {
    habitPatterns.push('周末习惯执行率更高');
  }
  
  return {
    consistencyTrend: last7Days,
    habitDistribution,
    improvementAnalysis,
    currentStreak,
    habitSuccessRate,
    habitPatterns
  };
};

// 计算皮尔逊相关系数
export const computePearson = (x: number[], y: number[]): number => {
  if (!x || !y || x.length === 0 || y.length === 0) return 0;
  const n = Math.min(x.length, y.length);
  const xs = x.slice(0, n);
  const ys = y.slice(0, n);
  const meanX = xs.reduce((s, v) => s + v, 0) / n;
  const meanY = ys.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let denomX = 0;
  let denomY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denomX += dx * dx;
    denomY += dy * dy;
  }
  const denom = Math.sqrt(denomX) * Math.sqrt(denomY);
  if (denom === 0) return 0;
  return +(num / denom).toFixed(4);
};

// 生成完整分析数据
export const generateAnalysisData = async () => {
  const [taskAnalysis, emotionAnalysis, productivityAnalysis, habitAnalysis] = await Promise.all([
    generateTaskAnalysis(),
    generateEmotionAnalysis(),
    generateProductivityAnalysis(),
    generateHabitAnalysis()
  ]);
  
  return {
    taskAnalysis,
    emotionAnalysis,
    productivityAnalysis,
    habitAnalysis
  };
};