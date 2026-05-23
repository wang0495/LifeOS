/**
 * PatternEngine.ts — 灵犀行为模式检测引擎
 * 从 lingxi_qwenpaw/plugins/pattern_engine.py 移植
 *
 * 检测用户行为模式（截止前拖延、情绪性低效等）
 */

// ─── 模式类型 ──────────────────────────────────────────

export type PatternType =
  | 'deadline_procrastination'    // 截止前拖延
  | 'emotional_inefficiency';     // 情绪性低效

export type LifecycleStage = 'discovered' | 'confirmed' | 'intervening' | 'broken' | 'persisted';

export const PATTERN_LABELS: Record<string, string> = {
  deadline_procrastination: '截止前拖延',
  emotional_inefficiency: '情绪性低效',
};

const PATTERN_EMOJI: Record<LifecycleStage, string> = {
  discovered: '🔍', confirmed: '✅', intervening: '💪', broken: '🎉', persisted: '⚠️',
};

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

  /** 每次对话后检测行为模式 */
  checkAndDetect(intent: string, entities: Record<string, unknown>): PatternRecord[] {
    const detected: PatternRecord[] = [];

    if (intent === 'task' && entities.deadline) {
      const daysLeft = this.daysUntilDeadline(entities.deadline as string);
      if (daysLeft !== null && daysLeft <= 1) {
        const p = this.ensurePattern(
          'deadline_procrastination',
          `截止前拖延：${entities.content ?? ''} 即将到期`,
        );
        if (p) detected.push(p);
      }
    }

    return detected;
  }

  /** 获取活跃的行为模式 */
  getActivePatterns(limit: number = 5): PatternRecord[] {
    const active = [...this.patterns.values()]
      .filter(p => ['discovered', 'confirmed', 'intervening'].includes(p.lifecycleStage))
      .sort((a, b) => b.occurrenceCount - a.occurrenceCount)
      .slice(0, limit);
    return active;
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
      type,
      content,
      severity,
      isRead: false,
      createdAt: Date.now(),
    });
  }

  // ─── 内部方法 ──────────────────────────────────────────

  private ensurePattern(patternType: PatternType, description: string): PatternRecord | null {
    // 查找已有的活跃模式
    for (const p of this.patterns.values()) {
      if (p.patternType === patternType &&
          ['discovered', 'confirmed', 'intervening'].includes(p.lifecycleStage)) {
        p.occurrenceCount++;
        return p;
      }
    }

    // 创建新模式
    const id = `pattern_${this.nextId++}`;
    const record: PatternRecord = {
      id,
      patternType,
      description,
      lifecycleStage: 'discovered',
      occurrenceCount: 1,
      createdAt: Date.now(),
    };
    this.patterns.set(id, record);
    return record;
  }

  private daysUntilDeadline(deadlineStr: string): number | null {
    try {
      const deadline = new Date(deadlineStr);
      const now = new Date();
      return Math.ceil((deadline.getTime() - now.getTime()) / (24 * 3600 * 1000));
    } catch {
      return null;
    }
  }
}
