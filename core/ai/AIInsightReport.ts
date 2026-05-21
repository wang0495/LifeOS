/**
 * AIInsightReport.ts - AI 周报/月报洞察报告生成模块
 *
 * 负责从用户的任务、情绪、习惯、财务等多维度数据中收集周期性统计信息，
 * 调用 AI 模型生成结构化的洞察报告，包含发现、证据、建议和行动计划。
 */

import { Task, PomodoroSession } from '../unified/UnifiedDataModel';
import { UnifiedDataService } from '../unified/UnifiedDataService';
import { habitService } from '../../services/habitService';
import { EmotionRecord, HabitDefinition, DailyHabit, Transaction } from '../../types';
import { getData } from '../../services/storageService';

// ============================================================================
// 类型定义
// ============================================================================

/**
 * 任务分析数据
 */
export interface TaskAnalysis {
  /** 任务完成率（百分比） */
  completionRate: number;
  /** 平均完成时间（分钟） */
  averageCompletionTime: number;
  /** 瓶颈任务（耗时最长或反复延期的任务） */
  bottleneckTasks: Array<{
    title: string;
    category?: string;
    reason: string;
    daysOverdue: number;
  }>;
  /** 高效时段（产出最高的时间段） */
  peakProductivityHours: Array<{
    hourRange: string;
    taskCount: number;
    completionRate: number;
  }>;
}

/**
 * 情绪触发因素
 */
export interface EmotionTrigger {
  /** 触发事件/因素 */
  event: string;
  /** 对情绪的影响（positive/negative/neutral） */
  impact: 'positive' | 'negative' | 'neutral';
  /** 出现频次 */
  frequency: number;
}

/**
 * 情绪分析数据
 */
export interface EmotionAnalysis {
  /** 情绪趋势描述（如：稳定向好/波动较大/需要关注） */
  trend: string;
  /** 情绪触发因素列表 */
  triggers: EmotionTrigger[];
}

/**
 * 习惯分析数据
 */
export interface HabitAnalysis {
  /** 当前连续打卡天数 */
  streak: number;
  /** 掉线模式（通常在什么时间/情况下中断） */
  dropoutPatterns: Array<{
    pattern: string;
    frequency: number;
  }>;
  /** 成功因素（有助于坚持的条件） */
  successFactors: string[];
}

/**
 * 单条洞察发现
 */
export interface Insight {
  /** 发现内容 */
  finding: string;
  /** 支撑该发现的证据（数据） */
  evidence: string;
  /** 基于此发现的建议 */
  recommendation: string;
  /** 置信度（0-100） */
  confidence: number;
}

/**
 * 建议行动计划
 */
export interface SuggestedAction {
  /** 行动内容 */
  action: string;
  /** 建议该行动的原因 */
  reason: string;
  /** 优先级（high/medium/low） */
  priority: 'high' | 'medium' | 'low';
}

/**
 * AI 洞察报告完整数据结构
 */
export interface AIInsightReport {
  /** 报告周期 */
  period: 'weekly' | 'monthly';
  /** 周期起始日期（ISO字符串） */
  startDate: string;
  /** 周期结束日期（ISO字符串） */
  endDate: string;
  /** 任务分析 */
  taskAnalysis: TaskAnalysis;
  /** 情绪分析 */
  emotionAnalysis: EmotionAnalysis;
  /** 习惯分析 */
  habitAnalysis: HabitAnalysis;
  /** 洞察发现列表 */
  insights: Insight[];
  /** 建议行动计划 */
  suggestedPlan: SuggestedAction[];
}

/**
 * 洞察报告数据收集的原始数据（用于组装提示词）
 */
interface InsightData {
  /** 报告周期信息 */
  periodInfo: {
    period: 'weekly' | 'monthly';
    startDate: string;
    endDate: string;
    label: string;
  };
  /** 任务统计数据 */
  taskStats: {
    total: number;
    completed: number;
    pending: number;
    inProgress: number;
    cancelled: number;
    byCategory: Record<string, { total: number; completed: number }>;
    byPriority: Record<string, { total: number; completed: number }>;
    avgCompletionDays: number;
    overdueCount: number;
    bottleneckTasks: Array<{
      title: string;
      category?: string;
      dueDate: string | null;
      createdAt: string;
      status: string;
    }>;
  };
  /** 情绪统计数据 */
  emotionStats: {
    total: number;
    byType: Record<string, number>;
    avgIntensity: number;
    positiveRatio: number;
    negativeRatio: number;
    topTriggers: Array<{ trigger: string; count: number }>;
    dailyTrend: Array<{ date: string; type: string; intensity: number }>;
  };
  /** 习惯统计数据 */
  habitStats: {
    currentStreak: number;
    totalDays: number;
    completedDays: number;
    completionRate: number;
    dropoutDates: string[];
    dailyCompletion: Array<{ date: string; percentage: number }>;
  };
  /** 番茄钟统计数据 */
  pomodoroStats: {
    totalSessions: number;
    completedSessions: number;
    totalMinutes: number;
    avgMinutesPerDay: number;
  };
  /** 财务统计数据（可选） */
  financeStats?: {
    totalIncome: number;
    totalExpense: number;
    netSavings: number;
    topExpenseCategories: Array<{ category: string; amount: number }>;
  };
}

// ============================================================================
// 数据查询函数
// ============================================================================

/**
 * 查询指定周期内的任务数据
 */
function getTasksForPeriod(startDate: Date, endDate: Date): Task[] {
  try {
    const dataService = UnifiedDataService.getInstance();
    const allTasks = dataService.getTasks();

    return allTasks.filter(task => {
      const created = new Date(task.createdAt);
      return created >= startDate && created <= endDate;
    });
  } catch (error) {
    console.error('[AIInsightReport] 查询任务数据失败:', error);
    return [];
  }
}

/**
 * 查询指定周期内的番茄钟数据
 */
function getPomodoroForPeriod(startDate: Date, endDate: Date): PomodoroSession[] {
  try {
    const dataService = UnifiedDataService.getInstance();
    const allSessions = dataService.getPomodoroSessions();

    return allSessions.filter(session => {
      const sessionDate = new Date(session.startTime);
      return sessionDate >= startDate && sessionDate <= endDate;
    });
  } catch (error) {
    console.error('[AIInsightReport] 查询番茄钟数据失败:', error);
    return [];
  }
}

/**
 * 查询指定周期内的情绪记录
 */
async function getEmotionsForPeriod(startDate: Date, endDate: Date): Promise<EmotionRecord[]> {
  try {
    const allEmotions = await getData<EmotionRecord[]>('emotions', []);
    const startTs = startDate.getTime();
    const endTs = endDate.getTime();

    return allEmotions.filter(record => {
      return record.timestamp >= startTs && record.timestamp <= endTs;
    }).sort((a, b) => a.timestamp - b.timestamp);
  } catch (error) {
    console.error('[AIInsightReport] 查询情绪数据失败:', error);
    return [];
  }
}

/**
 * 查询指定周期内的习惯数据
 */
async function getHabitsForPeriod(startDate: Date, endDate: Date): Promise<DailyHabit[]> {
  try {
    const dailyHabits = await habitService.getDailyHabits();
    const startStr = startDate.toISOString().split('T')[0];
    const endStr = endDate.toISOString().split('T')[0];

    return dailyHabits.filter(dh => dh.date >= startStr && dh.date <= endStr);
  } catch (error) {
    console.error('[AIInsightReport] 查询习惯数据失败:', error);
    return [];
  }
}

/**
 * 查询指定周期内的财务数据
 */
async function getFinanceForPeriod(startDate: Date, endDate: Date): Promise<Transaction[]> {
  try {
    const allTransactions = await getData<Transaction[]>('transactions', []);
    const startTs = startDate.getTime();
    const endTs = endDate.getTime();

    return allTransactions.filter(record => {
      return record.date >= startTs && record.date <= endTs;
    });
  } catch (error) {
    console.error('[AIInsightReport] 查询财务数据失败:', error);
    return [];
  }
}

/**
 * 计算当前习惯连续打卡天数
 */
async function calculateCurrentStreak(): Promise<number> {
  try {
    const habits = await habitService.getHabits();
    if (habits.length === 0) return 0;

    // 取第一个习惯的连续打卡天数作为代表
    const firstHabit = habits[0];
    return habitService.calculateHabitStreak(firstHabit.id);
  } catch (error) {
    console.error('[AIInsightReport] 计算习惯连续打卡失败:', error);
    return 0;
  }
}

// ============================================================================
// 统计分析函数
// ============================================================================

/**
 * 分析任务数据
 */
function analyzeTasks(tasks: Task[], pomodoroSessions: PomodoroSession[]): TaskAnalysis {
  const total = tasks.length;
  if (total === 0) {
    return {
      completionRate: 0,
      averageCompletionTime: 0,
      bottleneckTasks: [],
      peakProductivityHours: [],
    };
  }

  const completed = tasks.filter(t => t.status === 'completed');
  const completionRate = Math.round((completed.length / total) * 100);

  // 计算平均完成时间（分钟）
  let totalCompletionTime = 0;
  let completedWithTime = 0;
  completed.forEach(task => {
    if (task.actualTime > 0) {
      totalCompletionTime += task.actualTime;
      completedWithTime++;
    }
  });
  const avgCompletionTime = completedWithTime > 0 ? Math.round(totalCompletionTime / completedWithTime) : 0;

  // 识别瓶颈任务（超期未完成或实际时间远超估计时间）
  const now = new Date();
  const bottleneckTasks = tasks
    .filter(t => t.status !== 'completed')
    .map(t => {
      let daysOverdue = 0;
      if (t.dueDate) {
        const due = new Date(t.dueDate);
        daysOverdue = Math.max(0, Math.floor((now.getTime() - due.getTime()) / (1000 * 60 * 60 * 24)));
      }
      const isOverBudget = t.actualTime > t.estimatedTime * 1.5;
      return { task: t, daysOverdue, isOverBudget };
    })
    .filter(item => item.daysOverdue > 0 || item.isOverBudget)
    .sort((a, b) => b.daysOverdue - a.daysOverdue)
    .slice(0, 5)
    .map(item => ({
      title: item.task.title,
      category: item.task.category,
      reason: item.daysOverdue > 0
        ? `已超期 ${item.daysOverdue} 天`
        : `实际耗时(${item.task.actualTime}分钟)远超预计(${item.task.estimatedTime}分钟)`,
      daysOverdue: item.daysOverdue,
    }));

  // 基于番茄钟数据分析高效时段
  const peakProductivityHours = analyzeProductivityHours(pomodoroSessions);

  return {
    completionRate,
    averageCompletionTime: avgCompletionTime,
    bottleneckTasks,
    peakProductivityHours,
  };
}

/**
 * 分析生产力高峰时段
 */
function analyzeProductivityHours(sessions: PomodoroSession[]): Array<{ hourRange: string; taskCount: number; completionRate: number }> {
  if (sessions.length === 0) return [];

  const hourBuckets: Record<string, { total: number; completed: number }> = {};

  sessions.forEach(session => {
    const hour = new Date(session.startTime).getHours();
    const bucket = getHourRange(hour);

    if (!hourBuckets[bucket]) {
      hourBuckets[bucket] = { total: 0, completed: 0 };
    }
    hourBuckets[bucket].total++;
    if (session.completed) hourBuckets[bucket].completed++;
  });

  return Object.entries(hourBuckets)
    .map(([range, data]) => ({
      hourRange: range,
      taskCount: data.total,
      completionRate: Math.round((data.completed / data.total) * 100),
    }))
    .sort((a, b) => b.taskCount - a.taskCount)
    .slice(0, 3);
}

/**
 * 将小时映射到时间段
 */
function getHourRange(hour: number): string {
  if (hour >= 6 && hour < 9) return '06:00-09:00';
  if (hour >= 9 && hour < 12) return '09:00-12:00';
  if (hour >= 12 && hour < 14) return '12:00-14:00';
  if (hour >= 14 && hour < 18) return '14:00-18:00';
  if (hour >= 18 && hour < 22) return '18:00-22:00';
  return '其他时段';
}

/**
 * 分析情绪数据
 */
function analyzeEmotions(emotions: EmotionRecord[]): EmotionAnalysis {
  if (emotions.length === 0) {
    return {
      trend: '无足够情绪数据进行分析',
      triggers: [],
    };
  }

  // 统计各情绪类型
  const typeCount: Record<string, number> = {};
  let totalIntensity = 0;
  const triggerCount: Record<string, number> = {};

  emotions.forEach(record => {
    typeCount[record.type] = (typeCount[record.type] || 0) + 1;
    totalIntensity += record.intensity;
    record.triggers?.forEach(trigger => {
      triggerCount[trigger] = (triggerCount[trigger] || 0) + 1;
    });
  });

  const avgIntensity = totalIntensity / emotions.length;

  // 情绪正负分类
  const positiveTypes = ['happy', 'calm', 'confident', 'grateful', 'focused'];
  const negativeTypes = ['tired', 'anxious', 'frustrated', 'angry', 'sad'];

  const positiveCount = emotions.filter(e => positiveTypes.includes(e.type)).length;
  const negativeCount = emotions.filter(e => negativeTypes.includes(e.type)).length;
  const positiveRatio = emotions.length > 0 ? Math.round((positiveCount / emotions.length) * 100) : 0;
  const negativeRatio = emotions.length > 0 ? Math.round((negativeCount / emotions.length) * 100) : 0;

  // 趋势判断
  let trend: string;
  if (positiveRatio > 60) {
    trend = `整体情绪积极向好，${positiveRatio}% 的情绪记录为正面`;
  } else if (negativeRatio > 40) {
    trend = `情绪状态需要关注，${negativeRatio}% 的情绪记录为负面`;
  } else {
    trend = `情绪状态相对平稳，正面情绪占 ${positiveRatio}%`;
  }

  if (avgIntensity > 4) {
    trend += '，且情绪强度较高';
  }

  // 情绪触发因素
  const triggers: EmotionTrigger[] = Object.entries(triggerCount)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 8)
    .map(([trigger, count]) => {
      // 判断该触发因素主要是正面还是负面
      const relatedEmotions = emotions.filter(e => e.triggers?.includes(trigger));
      const posCount = relatedEmotions.filter(e => positiveTypes.includes(e.type)).length;
      const negCount = relatedEmotions.filter(e => negativeTypes.includes(e.type)).length;
      const impact: 'positive' | 'negative' | 'neutral' =
        posCount > negCount ? 'positive' : negCount > posCount ? 'negative' : 'neutral';
      return { event: trigger, impact, frequency: count };
    });

  return { trend, triggers };
}

/**
 * 分析习惯数据
 */
function analyzeHabits(dailyHabits: DailyHabit[]): HabitAnalysis {
  if (dailyHabits.length === 0) {
    return {
      streak: 0,
      dropoutPatterns: [],
      successFactors: [],
    };
  }

  const totalDays = dailyHabits.length;
  const completedDays = dailyHabits.filter(dh => dh.percentage >= 80).length;
  const completionRate = Math.round((completedDays / totalDays) * 100);

  // 识别掉线模式
  const dropoutDates = dailyHabits
    .filter(dh => dh.percentage < 50)
    .map(dh => dh.date);

  const dropoutPatterns = analyzeDropoutPatterns(dailyHabits);

  // 识别成功因素
  const successFactors = analyzeSuccessFactors(dailyHabits);

  return {
    streak: 0, // 使用 calculateCurrentStreak 获取更准确值
    dropoutPatterns,
    successFactors,
  };
}

/**
 * 分析掉线模式
 */
function analyzeDropoutPatterns(dailyHabits: DailyHabit[]): Array<{ pattern: string; frequency: number }> {
  const patterns: Record<string, number> = {};

  dailyHabits.forEach(dh => {
    if (dh.percentage < 50) {
      const dayOfWeek = dh.dayOfWeek || '未知';
      patterns[`周${dayOfWeek}打卡率偏低`] = (patterns[`周${dayOfWeek}打卡率偏低`] || 0) + 1;
    }
  });

  return Object.entries(patterns)
    .map(([pattern, frequency]) => ({ pattern, frequency }))
    .sort((a, b) => b.frequency - a.frequency);
}

/**
 * 分析成功因素
 */
function analyzeSuccessFactors(dailyHabits: DailyHabit[]): string[] {
  const factors: string[] = [];

  const highRateDays = dailyHabits.filter(dh => dh.percentage >= 80);
  if (highRateDays.length > dailyHabits.length * 0.5) {
    factors.push('大部分时间打卡率超过80%，说明习惯已形成稳定模式');
  }

  // 检查连续打卡的最长周期
  let maxStreak = 0;
  let currentStreak = 0;
  dailyHabits.forEach(dh => {
    if (dh.percentage >= 80) {
      currentStreak++;
      maxStreak = Math.max(maxStreak, currentStreak);
    } else {
      currentStreak = 0;
    }
  });

  if (maxStreak >= 7) {
    factors.push(`最长连续打卡 ${maxStreak} 天，展现出良好的坚持能力`);
  }

  if (factors.length === 0) {
    factors.push('目前尚未形成明显的成功模式，建议从小目标开始培养');
  }

  return factors;
}

/**
 * 分析番茄钟数据
 */
function analyzePomodoro(sessions: PomodoroSession[], daysInPeriod: number): {
  totalSessions: number;
  completedSessions: number;
  totalMinutes: number;
  avgMinutesPerDay: number;
} {
  const totalSessions = sessions.length;
  const completedSessions = sessions.filter(s => s.completed).length;
  const totalMinutes = Math.round(sessions.reduce((sum, s) => sum + s.duration, 0) / 60);
  const avgMinutesPerDay = daysInPeriod > 0 ? Math.round(totalMinutes / daysInPeriod) : 0;

  return { totalSessions, completedSessions, totalMinutes, avgMinutesPerDay };
}

/**
 * 分析财务数据
 */
function analyzeFinance(transactions: Transaction[]): {
  totalIncome: number;
  totalExpense: number;
  netSavings: number;
  topExpenseCategories: Array<{ category: string; amount: number }>;
} | undefined {
  if (transactions.length === 0) return undefined;

  const totalIncome = transactions
    .filter(t => t.nature === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = transactions
    .filter(t => t.nature === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  // 按分类统计支出
  const categoryMap: Record<string, number> = {};
  transactions.filter(t => t.nature === 'expense').forEach(t => {
    categoryMap[t.category] = (categoryMap[t.category] || 0) + t.amount;
  });

  const topExpenseCategories = Object.entries(categoryMap)
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  return {
    totalIncome: Math.round(totalIncome * 100) / 100,
    totalExpense: Math.round(totalExpense * 100) / 100,
    netSavings: Math.round((totalIncome - totalExpense) * 100) / 100,
    topExpenseCategories: topExpenseCategories.map(c => ({
      ...c,
      amount: Math.round(c.amount * 100) / 100,
    })),
  };
}

// ============================================================================
// 提示词组装
// ============================================================================

/**
 * 将统计数据组装为 AI 提示词
 *
 * @param data - 洞察报告原始数据
 * @returns 格式化后的提示词字符串
 */
export function assembleInsightPrompt(data: InsightData): string {
  const { periodInfo, taskStats, emotionStats, habitStats, pomodoroStats, financeStats } = data;

  // 任务分类分布
  const categorySection = Object.entries(taskStats.byCategory)
    .map(([cat, d]) => `- ${cat}: 总计 ${d.total} 项，已完成 ${d.completed} 项 (${d.total > 0 ? Math.round((d.completed / d.total) * 100) : 0}%)`)
    .join('\n') || '无分类数据';

  // 任务优先级分布
  const prioritySection = Object.entries(taskStats.byPriority)
    .map(([pri, d]) => `- ${translatePriority(pri)}: 总计 ${d.total} 项，已完成 ${d.completed} 项`)
    .join('\n') || '无优先级数据';

  // 情绪分布
  const emotionDistribution = Object.entries(emotionStats.byType)
    .sort(([, a], [, b]) => b - a)
    .map(([type, count]) => `- ${translateEmotionType(type)}: ${count} 次`)
    .join('\n') || '无情绪数据';

  // 情绪触发因素
  const triggersSection = emotionStats.topTriggers.length > 0
    ? emotionStats.topTriggers.map(t => `- "${t.trigger}": 出现 ${t.count} 次`).join('\n')
    : '无触发因素数据';

  // 习惯完成趋势
  const habitTrendSection = habitStats.dailyCompletion.length > 0
    ? habitStats.dailyCompletion.slice(-7).map(d => `- ${d.date}: ${d.percentage}%`).join('\n')
    : '无习惯数据';

  // 瓶颈任务
  const bottleneckSection = taskStats.bottleneckTasks.length > 0
    ? taskStats.bottleneckTasks.map(t => `- ${t.title}${t.category ? ` (${t.category})` : ''}: ${t.dueDate ? '已到期' : '无截止日期'}`).join('\n')
    : '无明显瓶颈任务';

  const financeSection = financeStats
    ? `
## 七、财务统计（可选）
- 总收入: ¥${financeStats.totalIncome}
- 总支出: ¥${financeStats.totalExpense}
- 净结余: ¥${financeStats.netSavings}
- 主要支出分类:
${financeStats.topExpenseCategories.map(c => `  - ${c.category}: ¥${c.amount}`).join('\n')}`
    : '';

  return `你是一个专业的数据分析师和个人成长顾问，请根据以下用户在${periodInfo.label}（${periodInfo.startDate} 至 ${periodInfo.endDate}）的多维度数据，生成一份深刻的洞察报告。

## 一、任务统计
- 总任务数: ${taskStats.total}
- 已完成: ${taskStats.completed}
- 进行中: ${taskStats.inProgress}
- 待完成: ${taskStats.pending}
- 已取消: ${taskStats.cancelled}
- 超期任务: ${taskStats.overdueCount}
- 平均完成天数: ${taskStats.avgCompletionDays} 天

### 按分类分布
${categorySection}

### 按优先级分布
${prioritySection}

### 瓶颈任务
${bottleneckSection}

## 二、情绪统计
- 记录总数: ${emotionStats.total}
- 平均情绪强度: ${emotionStats.avgIntensity.toFixed(1)}/5
- 正面情绪占比: ${emotionStats.positiveRatio}%
- 负面情绪占比: ${emotionStats.negativeRatio}%

### 情绪类型分布
${emotionDistribution}

### 主要情绪触发因素
${triggersSection}

## 三、习惯统计
- 周期内总天数: ${habitStats.totalDays}
- 达标天数（打卡率≥80%）: ${habitStats.completedDays}
- 打卡达标率: ${habitStats.completionRate}%
- 掉线日期: ${habitStats.dropoutDates.length > 0 ? habitStats.dropoutDates.join(', ') : '无'}

### 最近7天打卡率趋势
${habitTrendSection}

## 四、番茄钟统计
- 总番茄钟数: ${pomodoroStats.totalSessions}
- 完成番茄钟数: ${pomodoroStats.completedSessions}
- 总专注时长: ${pomodoroStats.totalMinutes} 分钟
- 日均专注时长: ${pomodoroStats.avgMinutesPerDay} 分钟
${financeSection}

## 输出要求

请以 JSON 格式返回洞察报告，严格遵循以下结构（不要包含任何其他说明文字，只输出JSON）：

{
  "taskAnalysis": {
    "completionRate": 任务完成率(0-100的整数),
    "averageCompletionTime": 平均完成时间(分钟),
    "bottleneckTasks": [
      {
        "title": "瓶颈任务标题",
        "category": "任务分类（可选）",
        "reason": "为什么是瓶颈的具体原因",
        "daysOverdue": 超期天数
      }
    ],
    "peakProductivityHours": [
      {
        "hourRange": "时间段，如 09:00-12:00",
        "taskCount": 该时段完成任务数,
        "completionRate": 该时段完成率
      }
    ]
  },
  "emotionAnalysis": {
    "trend": "情绪趋势的整体描述（1-2句话）",
    "triggers": [
      {
        "event": "触发事件",
        "impact": "positive 或 negative 或 neutral",
        "frequency": 出现次数
      }
    ]
  },
  "habitAnalysis": {
    "streak": 当前连续打卡天数,
    "dropoutPatterns": [
      {
        "pattern": "掉线模式描述",
        "frequency": 出现次数
      }
    ],
    "successFactors": ["成功因素1", "成功因素2"]
  },
  "insights": [
    {
      "finding": "洞察发现内容",
      "evidence": "支撑该发现的具体数据证据",
      "recommendation": "基于该发现的具体建议",
      "confidence": 置信度(0-100的整数)
    }
  ],
  "suggestedPlan": [
    {
      "action": "具体行动内容",
      "reason": "为什么建议该行动",
      "priority": "high 或 medium 或 low"
    }
  ]
}

要求：
1. insights：至少给出 3-5 条有价值的洞察发现，要基于真实数据而非空泛描述
2. suggestedPlan：给出 3-4 条具体的行动计划，按优先级排序
3. 所有数字必须与提供的数据一致，不可捏造
4. 建议要具体、可操作、有针对性`;
}

/**
 * 将优先级英文翻译为中文
 */
function translatePriority(priority: string): string {
  const map: Record<string, string> = { low: '低', medium: '中', high: '高', urgent: '紧急' };
  return map[priority] || priority;
}

/**
 * 将情绪类型英文翻译为中文
 */
function translateEmotionType(type: string): string {
  const map: Record<string, string> = {
    happy: '开心', calm: '平静', confident: '自信', grateful: '感恩',
    neutral: '中性', focused: '专注', tired: '疲惫', anxious: '焦虑',
    frustrated: '挫败', angry: '愤怒', sad: '难过',
  };
  return map[type] || type;
}

// ============================================================================
// AI 调用
// ============================================================================

/**
 * 调用 AI 模型生成洞察报告
 *
 * @param prompt - 组装好的提示词
 * @returns 解析后的 AI 响应（洞察报告数据片段）
 */
async function callAIForInsight(prompt: string): Promise<Partial<AIInsightReport>> {
  try {
    const { AIModelManager } = await import('../../ai/AIModelManager.js');
    const modelManager = new AIModelManager();

    await modelManager.initialize();

    const messages = [{ role: 'user' as const, content: prompt }];

    const result = await modelManager.callModel(messages, {
      taskType: 'data-analysis',
      temperature: 0.5,
      maxTokens: 4096,
    });

    // 尝试从 AI 响应中解析 JSON
    let content = result.content || '';

    // 处理可能的 markdown 代码块包裹
    const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      content = jsonMatch[1].trim();
    }

    const parsed = JSON.parse(content) as Partial<AIInsightReport>;
    return parsed;
  } catch (error) {
    console.error('[AIInsightReport] AI 调用失败:', error);
    throw error;
  }
}

/**
 * 降级方案：当 AI 调用失败时，基于统计数据生成基础报告
 */
function generateFallbackReport(
  period: 'weekly' | 'monthly',
  startDate: string,
  endDate: string,
  data: InsightData
): AIInsightReport {
  const { taskStats, emotionStats, habitStats, pomodoroStats } = data;

  const completionRate = taskStats.total > 0 ? Math.round((taskStats.completed / taskStats.total) * 100) : 0;

  const bottleneckTasks = taskStats.bottleneckTasks.slice(0, 3).map(t => {
    const daysOverdue = t.dueDate ? Math.max(0, Math.floor((new Date(endDate).getTime() - new Date(t.dueDate).getTime()) / (1000 * 60 * 60 * 24))) : 0;
    return {
      title: t.title,
      category: t.category,
      reason: daysOverdue > 0 ? `已超期 ${daysOverdue} 天` : '长期处于未完成状态',
      daysOverdue,
    };
  });

  const topTriggers = emotionStats.topTriggers.slice(0, 5).map(t => ({
    event: t.trigger,
    impact: 'neutral' as const,
    frequency: t.count,
  }));

  const dropoutPatterns = habitStats.dropoutDates.map(d => ({
    pattern: `${d} 打卡率偏低`,
    frequency: 1,
  }));

  return {
    period,
    startDate,
    endDate,
    taskAnalysis: {
      completionRate,
      averageCompletionTime: 0,
      bottleneckTasks,
      peakProductivityHours: [],
    },
    emotionAnalysis: {
      trend: emotionStats.total > 0
        ? `周期内记录 ${emotionStats.total} 次情绪，正面情绪占 ${emotionStats.positiveRatio}%`
        : '周期内无情绪记录',
      triggers: topTriggers,
    },
    habitAnalysis: {
      streak: habitStats.completedDays,
      dropoutPatterns,
      successFactors: habitStats.completionRate > 70
        ? ['整体打卡率良好']
        : ['建议设定更小的每日目标'],
    },
    insights: [
      {
        finding: `本周任务完成率为 ${completionRate}%`,
        evidence: `共 ${taskStats.total} 项任务，已完成 ${taskStats.completed} 项`,
        recommendation: completionRate < 50 ? '建议减少同时进行的任务数量，专注完成关键任务' : '保持良好的任务管理习惯',
        confidence: 90,
      },
      {
        finding: `番茄钟专注时长总计 ${pomodoroStats.totalMinutes} 分钟`,
        evidence: `完成 ${pomodoroStats.completedSessions}/${pomodoroStats.totalSessions} 个番茄钟`,
        recommendation: pomodoroStats.completedSessions < pomodoroStats.totalSessions * 0.5 ? '尝试减少干扰，提高番茄钟完成率' : '继续保持高效专注',
        confidence: 80,
      },
    ],
    suggestedPlan: [
      {
        action: '梳理并关闭超期任务',
        reason: `当前有 ${taskStats.overdueCount} 项超期任务`,
        priority: 'high' as const,
      },
      {
        action: '坚持每日习惯打卡',
        reason: `周期内习惯达标率为 ${habitStats.completionRate}%`,
        priority: 'medium' as const,
      },
    ],
  };
}

// ============================================================================
// 主入口函数
// ============================================================================

/**
 * 生成指定周期的 AI 洞察报告
 *
 * 执行流程：
 * 1. 根据周期类型（weekly/monthly）计算起止日期
 * 2. 收集周期内的多维度数据（任务、情绪、习惯、番茄钟、财务）
 * 3. 进行统计分析
 * 4. 组装提示词并调用 AI 生成结构化报告
 * 5. 若 AI 调用失败，返回降级的基础统计报告
 *
 * @param userId - 用户ID（预留，当前为单用户模式）
 * @param period - 报告周期：'weekly'（周报）或 'monthly'（月报）
 * @returns 结构化的 AIInsightReport 对象
 */
export async function generateInsightReport(
  userId: string = 'default',
  period: 'weekly' | 'monthly' = 'weekly'
): Promise<AIInsightReport> {
  const now = new Date();
  let startDate: Date;
  let endDate: Date = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

  if (period === 'weekly') {
    // 本周一到本周日
    const dayOfWeek = now.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    startDate = new Date(now);
    startDate.setDate(now.getDate() + diffToMonday);
    startDate.setHours(0, 0, 0, 0);
  } else {
    // 本月1日到今天
    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    startDate.setHours(0, 0, 0, 0);
  }

  const daysInPeriod = Math.max(1, Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1);
  const startDateStr = startDate.toISOString().split('T')[0];
  const endDateStr = endDate.toISOString().split('T')[0];

  const periodLabel = period === 'weekly' ? '本周' : '本月';

  // 并行收集所有数据
  const [tasks, pomodoroSessions, emotions, dailyHabits, transactions] = await Promise.all([
    Promise.resolve(getTasksForPeriod(startDate, endDate)),
    Promise.resolve(getPomodoroForPeriod(startDate, endDate)),
    getEmotionsForPeriod(startDate, endDate),
    getHabitsForPeriod(startDate, endDate),
    getFinanceForPeriod(startDate, endDate),
  ]);

  const currentStreak = await calculateCurrentStreak();

  // 统计分析
  const taskAnalysis = analyzeTasks(tasks, pomodoroSessions);
  const emotionStats = analyzeEmotionsStats(emotions);
  const habitStats = analyzeHabitsStats(dailyHabits, currentStreak);
  const pomodoroStats = analyzePomodoro(pomodoroSessions, daysInPeriod);
  const financeStats = analyzeFinance(transactions);

  // 构建原始数据对象
  const insightData: InsightData = {
    periodInfo: {
      period,
      startDate: startDateStr,
      endDate: endDateStr,
      label: periodLabel,
    },
    taskStats: buildTaskStats(tasks),
    emotionStats,
    habitStats,
    pomodoroStats,
    financeStats,
  };

  // 组装提示词
  const prompt = assembleInsightPrompt(insightData);

  // 尝试调用 AI 生成报告
  try {
    const aiResult = await callAIForInsight(prompt);

    return {
      period,
      startDate: startDateStr,
      endDate: endDateStr,
      taskAnalysis: aiResult.taskAnalysis || generateFallbackReport(period, startDateStr, endDateStr, insightData).taskAnalysis,
      emotionAnalysis: aiResult.emotionAnalysis || generateFallbackReport(period, startDateStr, endDateStr, insightData).emotionAnalysis,
      habitAnalysis: aiResult.habitAnalysis || generateFallbackReport(period, startDateStr, endDateStr, insightData).habitAnalysis,
      insights: aiResult.insights || generateFallbackReport(period, startDateStr, endDateStr, insightData).insights,
      suggestedPlan: aiResult.suggestedPlan || generateFallbackReport(period, startDateStr, endDateStr, insightData).suggestedPlan,
    };
  } catch (error) {
    console.warn('[AIInsightReport] AI 调用失败，使用降级方案:', error);
    return generateFallbackReport(period, startDateStr, endDateStr, insightData);
  }
}

/**
 * 分析情绪统计数据
 */
function analyzeEmotionsStats(emotions: EmotionRecord[]): InsightData['emotionStats'] {
  const byType: Record<string, number> = {};
  let totalIntensity = 0;
  const triggerCount: Record<string, number> = {};
  const dailyTrend: Array<{ date: string; type: string; intensity: number }> = [];

  emotions.forEach(record => {
    byType[record.type] = (byType[record.type] || 0) + 1;
    totalIntensity += record.intensity;
    record.triggers?.forEach(trigger => {
      triggerCount[trigger] = (triggerCount[trigger] || 0) + 1;
    });
    dailyTrend.push({
      date: new Date(record.timestamp).toISOString().split('T')[0],
      type: record.type,
      intensity: record.intensity,
    });
  });

  const positiveTypes = ['happy', 'calm', 'confident', 'grateful', 'focused'];
  const negativeTypes = ['tired', 'anxious', 'frustrated', 'angry', 'sad'];

  const positiveCount = emotions.filter(e => positiveTypes.includes(e.type)).length;
  const negativeCount = emotions.filter(e => negativeTypes.includes(e.type)).length;
  const total = emotions.length;

  const topTriggers = Object.entries(triggerCount)
    .map(([trigger, count]) => ({ trigger, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    total,
    byType,
    avgIntensity: total > 0 ? totalIntensity / total : 0,
    positiveRatio: total > 0 ? Math.round((positiveCount / total) * 100) : 0,
    negativeRatio: total > 0 ? Math.round((negativeCount / total) * 100) : 0,
    topTriggers,
    dailyTrend,
  };
}

/**
 * 分析习惯统计数据
 */
function analyzeHabitsStats(dailyHabits: DailyHabit[], currentStreak: number): InsightData['habitStats'] {
  const totalDays = dailyHabits.length;
  const completedDays = dailyHabits.filter(dh => dh.percentage >= 80).length;
  const dropoutDates = dailyHabits.filter(dh => dh.percentage < 50).map(dh => dh.date);
  const dailyCompletion = dailyHabits.map(dh => ({ date: dh.date, percentage: dh.percentage }));

  return {
    currentStreak,
    totalDays,
    completedDays,
    completionRate: totalDays > 0 ? Math.round((completedDays / totalDays) * 100) : 0,
    dropoutDates,
    dailyCompletion,
  };
}

/**
 * 构建任务统计数据
 */
function buildTaskStats(tasks: Task[]): InsightData['taskStats'] {
  const total = tasks.length;
  const completed = tasks.filter(t => t.status === 'completed');
  const pending = tasks.filter(t => t.status === 'pending');
  const inProgress = tasks.filter(t => t.status === 'in_progress');
  const cancelled = tasks.filter(t => t.status === 'cancelled');

  // 按分类统计
  const byCategory: Record<string, { total: number; completed: number }> = {};
  tasks.forEach(t => {
    const cat = t.category || '未分类';
    if (!byCategory[cat]) byCategory[cat] = { total: 0, completed: 0 };
    byCategory[cat].total++;
    if (t.status === 'completed') byCategory[cat].completed++;
  });

  // 按优先级统计
  const byPriority: Record<string, { total: number; completed: number }> = {};
  tasks.forEach(t => {
    const pri = t.priority || 'medium';
    if (!byPriority[pri]) byPriority[pri] = { total: 0, completed: 0 };
    byPriority[pri].total++;
    if (t.status === 'completed') byPriority[pri].completed++;
  });

  // 计算平均完成天数
  let totalDays = 0;
  let completedCount = 0;
  completed.forEach(task => {
    if (task.completedAt) {
      const created = new Date(task.createdAt);
      const done = new Date(task.completedAt);
      const days = Math.round((done.getTime() - created.getTime()) / (1000 * 60 * 60 * 24));
      totalDays += days;
      completedCount++;
    }
  });

  // 识别瓶颈任务
  const now = new Date();
  const bottleneckTasks = tasks
    .filter(t => t.status !== 'completed')
    .sort((a, b) => {
      const aDue = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
      const bDue = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
      return aDue - bDue;
    })
    .slice(0, 5)
    .map(t => ({
      title: t.title,
      category: t.category,
      dueDate: t.dueDate,
      createdAt: t.createdAt,
      status: t.status,
    }));

  const overdueCount = tasks.filter(t => {
    if (!t.dueDate || t.status === 'completed') return false;
    return new Date(t.dueDate) < now;
  }).length;

  return {
    total,
    completed: completed.length,
    pending: pending.length,
    inProgress: inProgress.length,
    cancelled: cancelled.length,
    byCategory,
    byPriority,
    avgCompletionDays: completedCount > 0 ? Math.round(totalDays / completedCount) : 0,
    overdueCount,
    bottleneckTasks,
  };
}
