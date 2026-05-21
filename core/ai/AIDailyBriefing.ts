/**
 * AIDailyBriefing.ts - AI 每日晨报生成模块
 *
 * 负责从用户的多维度数据（日历事件、任务、习惯打卡、情绪记录等）中收集信息，
 * 调用 AI 模型生成个性化的每日晨报，返回结构化的晨报数据供前端展示。
 */

import { Task, CalendarEvent } from '../unified/UnifiedDataModel';
import { UnifiedDataService } from '../unified/UnifiedDataService';
import { habitService } from '../../services/habitService';
import { EmotionRecord } from '../../types';
import { getData } from '../../services/storageService';

// ============================================================================
// 类型定义
// ============================================================================

/**
 * 核心目标项：晨报中重点突出的今日核心目标
 */
export interface CoreGoal {
  /** 目标标题 */
  title: string;
  /** 设定该目标的原因 */
  reason: string;
  /** 可选的截止时间 */
  deadline?: string;
  /** 关联的任务ID列表 */
  relatedTasks: string[];
}

/**
 * 日程摘要项：今日某个时间段的日程安排
 */
export interface ScheduleSummary {
  /** 时间段，如 "09:00-10:30" */
  time: string;
  /** 日程标题 */
  title: string;
  /** 日程类型：calendar(日历事件) | task(任务) | habit(习惯) */
  type: 'calendar' | 'task' | 'habit';
}

/**
 * 精力预测：预测用户在不同时间段的精力水平（0-100）
 */
export interface EnergyPrediction {
  /** 上午精力水平 */
  morning: number;
  /** 下午精力水平 */
  afternoon: number;
  /** 晚上精力水平 */
  evening: number;
}

/**
 * 周进度概览：本周在多个维度的进展情况
 */
export interface WeeklyProgress {
  /** 任务完成率（百分比） */
  taskCompletion: number;
  /** 习惯连续打卡天数 */
  habitStreak: number;
  /** 情绪趋势描述 */
  emotionTrend: string;
}

/**
 * AI 建议项
 */
export interface AISuggestion {
  /** 建议内容 */
  text: string;
  /** 建议的理由 */
  reason: string;
}

/**
 * 每日晨报完整数据结构
 */
export interface DailyBriefing {
  /** ISO 日期字符串 */
  date: string;
  /** 天气信息（可选） */
  weather?: string;
  /** 今日核心目标 */
  coreGoals: CoreGoal[];
  /** 今日日程摘要 */
  scheduleSummary: ScheduleSummary[];
  /** 精力预测 */
  energyPrediction: EnergyPrediction;
  /** 本周进度概览 */
  weeklyProgress: WeeklyProgress;
  /** AI 建议列表 */
  aiSuggestions: AISuggestion[];
}

/**
 * 晨报数据收集的原始数据（用于组装提示词）
 */
interface BriefingData {
  /** 用户基本信息 */
  userInfo: {
    date: string;
    dayOfWeek: string;
    weekOfYear: number;
  };
  /** 今日日历事件 */
  calendarEvents: {
    title: string;
    startDate: string;
    endDate: string;
    allDay: boolean;
    category?: string;
  }[];
  /** 今日到期/待办任务 */
  todayTasks: {
    title: string;
    priority: string;
    status: string;
    dueDate: string | null;
    category?: string;
  }[];
  /** 今日习惯打卡状态 */
  habitStatus: {
    habitId: string;
    completed: boolean;
    notes?: string;
  }[];
  /** 最近情绪记录（7天内） */
  recentEmotions: {
    type: string;
    intensity: number;
    date: string;
    triggers?: string[];
  }[];
  /** 统计信息 */
  statistics: {
    totalTasksToday: number;
    pendingTasksToday: number;
    completedTasksThisWeek: number;
    totalTasksThisWeek: number;
    habitCompletionRate: number;
  };
}

// ============================================================================
// 数据查询函数
// ============================================================================

/**
 * 查询指定日期的日历事件
 */
function getCalendarEventsForDate(date: Date): CalendarEvent[] {
  try {
    const dataService = UnifiedDataService.getInstance();
    const allEvents = dataService.getCalendarEvents();
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    return allEvents.filter(event => {
      const eventStart = new Date(event.startDate);
      return eventStart >= startOfDay && eventStart <= endOfDay;
    });
  } catch (error) {
    console.error('[AIDailyBriefing] 查询日历事件失败:', error);
    return [];
  }
}

/**
 * 查询指定日期到期的任务
 */
function getTasksDueOnDate(date: Date): Task[] {
  try {
    const dataService = UnifiedDataService.getInstance();
    const allTasks = dataService.getTasks();
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    return allTasks.filter(task => {
      if (!task.dueDate) return false;
      const dueDate = new Date(task.dueDate);
      return dueDate >= startOfDay && dueDate <= endOfDay && task.status !== 'completed';
    });
  } catch (error) {
    console.error('[AIDailyBriefing] 查询任务失败:', error);
    return [];
  }
}

/**
 * 查询指定日期的习惯打卡状态
 */
async function getHabitStatusForDate(date: Date): Promise<Array<{ habitId: string; completed: boolean; notes?: string }>> {
  try {
    const dateStr = date.toISOString().split('T')[0];
    const dailyHabit = await habitService.getDailyHabitByDate(dateStr);
    if (!dailyHabit) return [];
    return dailyHabit.habits;
  } catch (error) {
    console.error('[AIDailyBriefing] 查询习惯打卡失败:', error);
    return [];
  }
}

/**
 * 查询最近 N 天的情绪记录
 */
async function getRecentEmotions(days: number = 7): Promise<EmotionRecord[]> {
  try {
    const allEmotions = await getData<EmotionRecord[]>('emotions', []);
    const cutoffDate = Date.now() - days * 24 * 60 * 60 * 1000;
    return allEmotions
      .filter(record => record.timestamp >= cutoffDate)
      .sort((a, b) => b.timestamp - a.timestamp);
  } catch (error) {
    console.error('[AIDailyBriefing] 查询情绪记录失败:', error);
    return [];
  }
}

/**
 * 计算本周的任务统计数据
 */
function getWeeklyTaskStats(): { completed: number; total: number } {
  try {
    const dataService = UnifiedDataService.getInstance();
    const allTasks = dataService.getTasks();

    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    const weekTasks = allTasks.filter(task => {
      const created = new Date(task.createdAt);
      return created >= startOfWeek;
    });

    const completed = weekTasks.filter(task => task.status === 'completed').length;
    return { completed, total: weekTasks.length };
  } catch (error) {
    console.error('[AIDailyBriefing] 计算周任务统计失败:', error);
    return { completed: 0, total: 0 };
  }
}

/**
 * 计算习惯打卡率（最近7天）
 */
async function getHabitCompletionRate(days: number = 7): Promise<number> {
  try {
    const dailyHabits = await habitService.getDailyHabits();
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    const cutoffStr = cutoffDate.toISOString().split('T')[0];

    const recentDays = dailyHabits.filter(dh => dh.date >= cutoffStr);
    if (recentDays.length === 0) return 0;

    let totalHabits = 0;
    let completedHabits = 0;
    recentDays.forEach(dh => {
      dh.habits.forEach(h => {
        totalHabits++;
        if (h.completed) completedHabits++;
      });
    });

    return totalHabits > 0 ? Math.round((completedHabits / totalHabits) * 100) : 0;
  } catch (error) {
    console.error('[AIDailyBriefing] 计算习惯完成率失败:', error);
    return 0;
  }
}

// ============================================================================
// 提示词组装
// ============================================================================

/**
 * 将收集到的数据组装为 AI 提示词
 *
 * @param data - 晨报原始数据
 * @returns 格式化后的提示词字符串
 */
export function assembleBriefingPrompt(data: BriefingData): string {
  const { userInfo, calendarEvents, todayTasks, habitStatus, recentEmotions, statistics } = data;

  const calendarSection = calendarEvents.length > 0
    ? calendarEvents.map(e => `- [${e.startDate} → ${e.endDate}] ${e.title}${e.allDay ? ' (全天)' : ''}${e.category ? ` (${e.category})` : ''}`).join('\n')
    : '今日无日历事件';

  const tasksSection = todayTasks.length > 0
    ? todayTasks.map(t => `- ${t.title} | 优先级: ${translatePriority(t.priority)} | 状态: ${translateStatus(t.status)}${t.category ? ` | 分类: ${t.category}` : ''}`).join('\n')
    : '今日无到期任务';

  const habitSection = habitStatus.length > 0
    ? habitStatus.map(h => `- 习惯ID: ${h.habitId} | 状态: ${h.completed ? '✅ 已完成' : '❌ 未完成'}${h.notes ? ` | 备注: ${h.notes}` : ''}`).join('\n')
    : '今日无习惯打卡记录';

  const emotionSection = recentEmotions.length > 0
    ? recentEmotions.map(e => `- ${e.date}: ${translateEmotionType(e.type)} (强度: ${e.intensity}/5)${e.triggers && e.triggers.length > 0 ? ` | 触发因素: ${e.triggers.join(', ')}` : ''}`).join('\n')
    : '最近无情绪记录';

  return `你是一个专业的AI个人助理，擅长分析用户数据并生成有洞察力的每日晨报。

## 一、用户基本信息
- 日期: ${userInfo.date} (${userInfo.dayOfWeek})
- 本年度第 ${userInfo.weekOfYear} 周

## 二、今日日历事件
${calendarSection}

## 三、今日到期/待办任务（共 ${statistics.totalTasksToday} 项，其中待完成 ${statistics.pendingTasksToday} 项）
${tasksSection}

## 四、今日习惯打卡状态
${habitSection}

## 五、最近情绪趋势（7天内）
${emotionSection}

## 六、统计数据
- 本周任务: 已完成 ${statistics.completedTasksThisWeek}/${statistics.totalTasksThisWeek}
- 近7天习惯打卡率: ${statistics.habitCompletionRate}%

## 输出要求

请以 JSON 格式返回晨报数据，严格遵循以下结构（不要包含任何其他说明文字，只输出JSON）：

{
  "coreGoals": [
    {
      "title": "核心目标标题",
      "reason": "为什么这是核心目标的原因",
      "deadline": "可选截止时间（ISO格式字符串，若无则为null）",
      "relatedTasks": ["关联任务ID或标题"]
    }
  ],
  "scheduleSummary": [
    {
      "time": "时间段，如 09:00-10:30",
      "title": "日程标题",
      "type": "calendar 或 task 或 habit"
    }
  ],
  "energyPrediction": {
    "morning": 0到100的整数,
    "afternoon": 0到100的整数,
    "evening": 0到100的整数
  },
  "weeklyProgress": {
    "taskCompletion": 本周任务完成率(0到100的整数),
    "habitStreak": 习惯连续打卡天数,
    "emotionTrend": "情绪趋势描述（如：整体平稳向上/略有波动/需要关注）"
  },
  "aiSuggestions": [
    {
      "text": "建议内容",
      "reason": "给出该建议的原因"
    }
  ]
}

要求：
1. coreGoals：根据任务的优先级和紧迫程度，提炼 2-4 个今日核心目标
2. scheduleSummary：按时间顺序排列，将日历事件和任务整合为清晰的日程表
3. energyPrediction：基于情绪趋势和日程密度预测精力水平
4. weeklyProgress：基于统计数据客观描述本周进展
5. aiSuggestions：给出 2-3 条个性化建议，要具体、可操作`;
}

/**
 * 将优先级英文翻译为中文
 */
function translatePriority(priority: string): string {
  const map: Record<string, string> = {
    low: '低',
    medium: '中',
    high: '高',
    urgent: '紧急'
  };
  return map[priority] || priority;
}

/**
 * 将状态英文翻译为中文
 */
function translateStatus(status: string): string {
  const map: Record<string, string> = {
    pending: '待完成',
    in_progress: '进行中',
    completed: '已完成',
    cancelled: '已取消'
  };
  return map[status] || status;
}

/**
 * 将情绪类型英文翻译为中文
 */
function translateEmotionType(type: string): string {
  const map: Record<string, string> = {
    happy: '开心',
    calm: '平静',
    confident: '自信',
    grateful: '感恩',
    neutral: '中性',
    focused: '专注',
    tired: '疲惫',
    anxious: '焦虑',
    frustrated: '挫败',
    angry: '愤怒',
    sad: '难过'
  };
  return map[type] || type;
}

// ============================================================================
// AI 调用
// ============================================================================

/**
 * 调用 AI 模型生成晨报
 *
 * @param prompt - 组装好的提示词
 * @returns 解析后的 AI 响应（晨报数据片段）
 */
async function callAIForBriefing(prompt: string): Promise<Partial<DailyBriefing>> {
  try {
    const { AIModelManager } = await import('../../ai/AIModelManager.js');
    const modelManager = new AIModelManager();

    await modelManager.initialize();

    const messages = [{ role: 'user' as const, content: prompt }];

    const result = await modelManager.callModel(messages, {
      taskType: 'chat',
      temperature: 0.6,
      maxTokens: 2048,
    });

    // 尝试从 AI 响应中解析 JSON
    let content = result.content || '';

    // 处理可能的 markdown 代码块包裹
    const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      content = jsonMatch[1].trim();
    }

    const parsed = JSON.parse(content) as Partial<DailyBriefing>;
    return parsed;
  } catch (error) {
    console.error('[AIDailyBriefing] AI 调用失败:', error);
    throw error;
  }
}

/**
 * 降级方案：当 AI 调用失败时，基于原始数据生成基础晨报
 */
function generateFallbackBriefing(date: string, data: BriefingData): DailyBriefing {
  const scheduleSummary: ScheduleSummary[] = [
    ...data.calendarEvents.map(e => ({
      time: e.allDay ? '全天' : `${e.startDate} - ${e.endDate}`,
      title: e.title,
      type: 'calendar' as const,
    })),
    ...data.todayTasks.map(t => ({
      time: t.dueDate ? new Date(t.dueDate).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '待安排',
      title: t.title,
      type: 'task' as const,
    })),
  ];

  const coreGoals: CoreGoal[] = data.todayTasks
    .filter(t => t.priority === 'urgent' || t.priority === 'high')
    .slice(0, 3)
    .map(t => ({
      title: t.title,
      reason: `${translatePriority(t.priority)}优先级任务，建议优先完成`,
      deadline: t.dueDate || undefined,
      relatedTasks: [t.title],
    }));

  return {
    date,
    coreGoals: coreGoals.length > 0 ? coreGoals : [{
      title: '查看并完成今日任务',
      reason: '今日有任务到期，请及时处理',
      relatedTasks: data.todayTasks.map(t => t.title),
    }],
    scheduleSummary,
    energyPrediction: {
      morning: 75,
      afternoon: 60,
      evening: 45,
    },
    weeklyProgress: {
      taskCompletion: data.statistics.totalTasksThisWeek > 0
        ? Math.round((data.statistics.completedTasksThisWeek / data.statistics.totalTasksThisWeek) * 100)
        : 0,
      habitStreak: 0,
      emotionTrend: data.recentEmotions.length > 0 ? '有情绪记录可追踪' : '暂无情绪记录',
    },
    aiSuggestions: [
      {
        text: '建议先处理高优先级任务',
        reason: `今日有 ${data.statistics.pendingTasksToday} 项待完成任务`,
      },
      {
        text: '完成今日习惯打卡',
        reason: `近7天习惯打卡率为 ${data.statistics.habitCompletionRate}%`,
      },
    ],
  };
}

// ============================================================================
// 主入口函数
// ============================================================================

/**
 * 生成指定日期的 AI 每日晨报
 *
 * 执行流程：
 * 1. 收集用户当日的多维数据（日历、任务、习惯、情绪）
 * 2. 组装提示词
 * 3. 调用 AI 模型生成结构化晨报
 * 4. 若 AI 调用失败，返回降级的基础统计数据
 *
 * @param userId - 用户ID（预留，当前为单用户模式）
 * @param date - 目标日期（ISO字符串或Date对象），默认为今天
 * @returns 结构化的 DailyBriefing 对象
 */
export async function generateDailyBriefing(
  userId: string = 'default',
  date: string | Date = new Date()
): Promise<DailyBriefing> {
  const targetDate = typeof date === 'string' ? new Date(date) : date;
  const dateStr = targetDate.toISOString().split('T')[0];

  // 收集所有数据
  const calendarEvents = getCalendarEventsForDate(targetDate);
  const todayTasks = getTasksDueOnDate(targetDate);
  const [habitStatus, recentEmotions, weeklyTaskStats, habitRate] = await Promise.all([
    getHabitStatusForDate(targetDate),
    getRecentEmotions(7),
    Promise.resolve(getWeeklyTaskStats()),
    getHabitCompletionRate(7),
  ]);

  const briefingData: BriefingData = {
    userInfo: {
      date: targetDate.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
      dayOfWeek: targetDate.toLocaleDateString('zh-CN', { weekday: 'long' }),
      weekOfYear: getWeekOfYear(targetDate),
    },
    calendarEvents: calendarEvents.map(e => ({
      title: e.title,
      startDate: formatTimeOnly(e.startDate),
      endDate: formatTimeOnly(e.endDate),
      allDay: e.allDay,
      category: e.category,
    })),
    todayTasks: todayTasks.map(t => ({
      title: t.title,
      priority: t.priority,
      status: t.status,
      dueDate: t.dueDate,
      category: t.category,
    })),
    habitStatus,
    recentEmotions: recentEmotions.map(e => ({
      type: e.type,
      intensity: e.intensity,
      date: new Date(e.timestamp).toLocaleDateString('zh-CN'),
      triggers: e.triggers,
    })),
    statistics: {
      totalTasksToday: todayTasks.length,
      pendingTasksToday: todayTasks.filter(t => t.status !== 'completed').length,
      completedTasksThisWeek: weeklyTaskStats.completed,
      totalTasksThisWeek: weeklyTaskStats.total,
      habitCompletionRate: habitRate,
    },
  };

  // 组装提示词
  const prompt = assembleBriefingPrompt(briefingData);

  // 尝试调用 AI 生成晨报
  try {
    const aiResult = await callAIForBriefing(prompt);

    // 合并 AI 结果与基础数据
    return {
      date: dateStr,
      coreGoals: aiResult.coreGoals || generateFallbackBriefing(dateStr, briefingData).coreGoals,
      scheduleSummary: aiResult.scheduleSummary || generateFallbackBriefing(dateStr, briefingData).scheduleSummary,
      energyPrediction: aiResult.energyPrediction || generateFallbackBriefing(dateStr, briefingData).energyPrediction,
      weeklyProgress: aiResult.weeklyProgress || generateFallbackBriefing(dateStr, briefingData).weeklyProgress,
      aiSuggestions: aiResult.aiSuggestions || generateFallbackBriefing(dateStr, briefingData).aiSuggestions,
    };
  } catch (error) {
    console.warn('[AIDailyBriefing] AI 调用失败，使用降级方案:', error);
    return generateFallbackBriefing(dateStr, briefingData);
  }
}

/**
 * 获取指定日期是一年中的第几周
 */
function getWeekOfYear(date: Date): number {
  const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
  const pastDaysOfYear = (date.getTime() - firstDayOfYear.getTime()) / 86400000;
  return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
}

/**
 * 从 ISO 字符串中提取时间部分（HH:mm 格式）
 */
function formatTimeOnly(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return dateStr;
  }
}
