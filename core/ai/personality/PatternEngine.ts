/**
 * PatternEngine.ts — 灵犀行为模式检测引擎
 *
 * 5 种检测模式：截止前拖延、情绪性低效、熬夜模式、过劳模式、社交孤立
 * 支持生命周期转换、localStorage 持久化、prompt 注入
 */

import { getLocalStorageItem, setLocalStorageItem } from '../../../services/storageService';

// ─── 模式类型 ──────────────────────────────────────────

export type PatternType =
  | 'deadline_procrastination'    // 截止前拖延
  | 'emotional_inefficiency'      // 情绪性低效
  | 'night_owl'                   // 熬夜模式
  | 'overwork'                    // 过劳模式
  | 'social_isolation';           // 社交孤立

export type LifecycleStage = 'discovered' | 'confirmed' | 'intervening' | 'broken' | 'persisted';

export const PATTERN_LABELS: Record<string, string> = {
  deadline_procrastination: '截止前拖延',
  emotional_inefficiency: '情绪性低效',
  night_owl: '熬夜模式',
  overwork: '过劳模式',
  social_isolation: '社交孤立',
};

const PATTERN_EMOJI: Record<LifecycleStage, string> = {
  discovered: '🔍', confirmed: '✅', intervening: '💪', broken: '🎉', persisted: '⚠️',
};

const STORAGE_KEY = 'sop_pattern_engine_v1';

// ─── 关键词库 ──────────────────────────────────────────

const NEGATIVE_EMOTION_WORDS = [
  '烦', '累', '压力', '焦虑', '难过', '伤心', '崩溃', '烦死', '好烦', '心累',
  '郁闷', '沮丧', '烦躁', '疲惫', '撑不下去', '受不了', '想哭', '头疼',
];

const TASK_WORDS = [
  '作业', '论文', '截止', '报告', '考试', '任务', 'deadline', '交', '提交',
  '写完', '做完', '赶', '复习', '背诵', '答辩',
];

const DEADLINE_RELATIVE = [
  '明天交', '明天要', '后天交', '后天截止', '今晚交', '今晚要',
  '马上交', '快到期', '马上截止', '今天交', '今天要',
];

const OVERWORK_WORDS = [
  '累死了', '忙死了', '太多了', '做不完', '加班', '没日没夜',
  '连轴转', '受不了', '撑不住', '透不过气',
];

const SOCIAL_ISOLATION_WORDS = [
  '孤独', '一个人', '没朋友', '孤单', '好孤独', '寂寞',
  '没人理', '没人陪', '没人说', '一个人呆着', '被冷落',
];

// ─── 模式记录 ──────────────────────────────────────────

interface PatternRecord {
  id: string;
  patternType: PatternType;
  description: string;
  lifecycleStage: LifecycleStage;
  occurrenceCount: number;
  createdAt: number;
}

// ─── 洞察 ──────────────────────────────────────────────

export interface Insight {
  id: string;
  type: string;
  content: string;
  severity: 'info' | 'warning' | 'critical';
  isRead: boolean;
  createdAt: number;
}

// ─── PatternEngine ────────────────────────────────────

export class PatternEngine {
  private patterns: Map<string, PatternRecord> = new Map();
  private insights: Insight[] = [];
  private nextId = 1;

  /**
   * 分析用户消息，检测行为模式
   * @param message 用户消息文本
   * @param context.hour 当前小时 (0-23)
   * @param context.activeTaskCount 当前未完成任务数
   */
  analyzeMessage(message: string, context: { hour: number; activeTaskCount: number }): PatternRecord[] {
    const detected: PatternRecord[] = [];
    const msg = message.toLowerCase();

    // 1. 截止前拖延：消息含相对截止日期词 + 任务关键词
    if (DEADLINE_RELATIVE.some(k => msg.includes(k)) || TASK_WORDS.some(k => msg.includes(k))) {
      if (DEADLINE_RELATIVE.some(k => msg.includes(k))) {
        const p = this.ensurePattern('deadline_procrastination', '检测到截止前紧张情绪');
        if (p) detected.push(p);
      }
    }

    // 2. 情绪性低效：负面情绪词 + 任务词同时出现
    const hasNegEmo = NEGATIVE_EMOTION_WORDS.some(k => msg.includes(k));
    const hasTask = TASK_WORDS.some(k => msg.includes(k));
    if (hasNegEmo && hasTask) {
      const p = this.ensurePattern('emotional_inefficiency', '情绪影响学习/工作效率');
      if (p) detected.push(p);
    }

    // 3. 熬夜模式：0-4 点活跃
    if (context.hour >= 0 && context.hour < 5) {
      const p = this.ensurePattern('night_owl', `${context.hour}点还在活动`);
      if (p) detected.push(p);
    }

    // 4. 过劳模式：任务数 > 10 + 疲惫关键词
    if (context.activeTaskCount > 10 && (hasNegEmo || OVERWORK_WORDS.some(k => msg.includes(k)))) {
      const p = this.ensurePattern('overwork', `任务量过大(${context.activeTaskCount}个)`);
      if (p) detected.push(p);
    }

    // 5. 社交孤立
    if (SOCIAL_ISOLATION_WORDS.some(k => msg.includes(k))) {
      const p = this.ensurePattern('social_isolation', '检测到孤独感表达');
      if (p) detected.push(p);
    }

    // 自动生成洞察
    for (const p of detected) {
      this.maybeAddInsight(p);
    }

    return detected;
  }

  /** 兼容旧接口 */
  checkAndDetect(intent: string, entities: Record<string, unknown>): PatternRecord[] {
    if (intent === 'task' && entities.deadline) {
      const daysLeft = this.daysUntilDeadline(entities.deadline as string);
      if (daysLeft !== null && daysLeft <= 1) {
        const p = this.ensurePattern('deadline_procrastination', `截止前拖延：${entities.content ?? ''} 即将到期`);
        return p ? [p] : [];
      }
    }
    return [];
  }

  /** 获取活跃的行为模式 */
  getActivePatterns(limit: number = 5): PatternRecord[] {
    return [...this.patterns.values()]
      .filter(p => ['discovered', 'confirmed', 'intervening'].includes(p.lifecycleStage))
      .sort((a, b) => b.occurrenceCount - a.occurrenceCount)
      .slice(0, limit);
  }

  /** 获取用于注入 prompt 的上下文 */
  getContextPrompt(): string {
    const patterns = this.getActivePatterns(5);
    if (patterns.length === 0) return '';

    const parts = ['【检测到的行为模式】'];
    for (const p of patterns) {
      const emoji = PATTERN_EMOJI[p.lifecycleStage] ?? '🔍';
      const label = PATTERN_LABELS[p.patternType] ?? p.patternType;
      parts.push(`${emoji} ${label}（出现${p.occurrenceCount}次）`);
    }
    return parts.join('\n');
  }

  /** 获取洞察列表 */
  getInsights(unreadOnly: boolean = false): Insight[] {
    let result = [...this.insights].sort((a, b) => b.createdAt - a.createdAt);
    if (unreadOnly) result = result.filter(i => !i.isRead);
    return result.slice(0, 20);
  }

  /** 标记洞察为已读 */
  markInsightRead(id: string): void {
    const insight = this.insights.find(i => i.id === id);
    if (insight) insight.isRead = true;
  }

  /** 添加洞察 */
  addInsight(type: string, content: string, severity: 'info' | 'warning' | 'critical' = 'info'): void {
    this.insights.push({
      id: `insight_${this.nextId++}`,
      type, content, severity,
      isRead: false,
      createdAt: Date.now(),
    });
  }

  // ─── 持久化 ──────────────────────────────────────────

  saveToStorage(): void {
    try {
      const data = {
        patterns: [...this.patterns.entries()],
        insights: this.insights.slice(-50),
        nextId: this.nextId,
      };
      setLocalStorageItem(STORAGE_KEY, data);
    } catch { /* ignore */ }
  }

  loadFromStorage(): void {
    try {
      const data = getLocalStorageItem<{ patterns: Array<[string, PatternRecord]>; insights: Insight[]; nextId: number } | null>(STORAGE_KEY, null);
      if (!data) return;
      if (data.patterns) {
        this.patterns = new Map(data.patterns);
      }
      if (data.insights) {
        this.insights = data.insights;
      }
      if (data.nextId) {
        this.nextId = data.nextId;
      }
    } catch { /* ignore */ }
  }

  // ─── 内部方法 ──────────────────────────────────────────

  private ensurePattern(patternType: PatternType, description: string): PatternRecord | null {
    // 查找已有的活跃模式
    for (const p of this.patterns.values()) {
      if (p.patternType === patternType &&
          ['discovered', 'confirmed', 'intervening'].includes(p.lifecycleStage)) {
        p.occurrenceCount++;
        // 生命周期转换
        this.maybeTransition(p);
        return p;
      }
    }

    // 创建新模式
    const id = `pattern_${this.nextId++}`;
    const record: PatternRecord = {
      id, patternType, description,
      lifecycleStage: 'discovered',
      occurrenceCount: 1,
      createdAt: Date.now(),
    };
    this.patterns.set(id, record);
    return record;
  }

  /** 生命周期转换 */
  private maybeTransition(p: PatternRecord): void {
    if (p.lifecycleStage === 'discovered' && p.occurrenceCount >= 3) {
      p.lifecycleStage = 'confirmed';
    } else if (p.lifecycleStage === 'confirmed' && p.occurrenceCount >= 5) {
      p.lifecycleStage = 'persisted';
    }
  }

  /** 模式达到阈值时自动生成洞察 */
  private maybeAddInsight(p: PatternRecord): void {
    if (p.occurrenceCount === 3) {
      this.addInsight(p.patternType, `${PATTERN_LABELS[p.patternType]}已确认（出现3次）`, 'warning');
    } else if (p.occurrenceCount === 5) {
      this.addInsight(p.patternType, `${PATTERN_LABELS[p.patternType]}持续出现（5次），建议关注`, 'critical');
    }
  }

  private daysUntilDeadline(deadlineStr: string): number | null {
    try {
      const deadline = new Date(deadlineStr);
      return Math.ceil((deadline.getTime() - Date.now()) / (24 * 3600 * 1000));
    } catch {
      return null;
    }
  }
}
