/**
 * LifeTrajectory.ts — 灵犀人生轨迹 + 记忆语义压缩引擎
 * 从 lingxi_qwenpaw/plugins/life_trajectory.py 移植
 *
 * 三阶段记忆压缩：Episodic → Semantic → Archived
 * 人生轨迹：story_arc 串联事件，生成叙事摘要
 */

// ─── 叙事弧 ────────────────────────────────────────────

export type StoryArc = 'daily_routine' | 'user_bond' | 'emotional_journey' | 'exploring_world';

const STORY_ARC_LABELS: Record<StoryArc, string> = {
  daily_routine: '日常节奏',
  user_bond: '与用户的关系',
  emotional_journey: '情绪旅程',
  exploring_world: '探索发现',
};

const STORY_ARC_EMOJI: Record<StoryArc, string> = {
  daily_routine: '☀️',
  user_bond: '💕',
  emotional_journey: '🌊',
  exploring_world: '🔭',
};

// ─── 事件类型 ──────────────────────────────────────────

export interface LifeEvent {
  id: string;
  eventType: string;
  summary: string;
  mood: number;
  energy: number;
  emotion: string;
  storyArc: StoryArc;
  importance: number;
  createdAt: number;
}

// ─── 频率限制 ──────────────────────────────────────────

const EVENT_COOLDOWN = 30 * 60 * 1000; // 30 分钟
const lastEventTime: Map<string, number> = new Map();

// ─── LLM 调用接口 ──────────────────────────────────────

export interface TrajectoryLLMCaller {
  (prompt: string, temperature?: number): Promise<string>;
}

// ─── 衰减因子 ──────────────────────────────────────────

const DECAY_FACTOR = 0.97;

// ─── LifeTrajectoryEngine ─────────────────────────────

export class LifeTrajectoryEngine {
  private events: LifeEvent[] = [];
  private nextId = 1;
  private llmCaller: TrajectoryLLMCaller | null = null;
  private narrativeCache = '';
  private lastNarrativeEventId = 0;

  setLLMCaller(caller: TrajectoryLLMCaller): void {
    this.llmCaller = caller;
  }

  /** 创建一条人生轨迹事件 */
  async createEvent(
    eventType: string,
    context: string,
    mood: number,
    energy: number,
    emotion: string,
  ): Promise<LifeEvent | null> {
    // 频率限制
    const key = `${eventType}`;
    const last = lastEventTime.get(key);
    if (last && Date.now() - last < EVENT_COOLDOWN) return null;
    lastEventTime.set(key, Date.now());

    const arc = this.inferStoryArc(eventType, emotion);
    let summary = '';

    // LLM 生成 summary
    if (this.llmCaller) {
      try {
        const moodLabel = this.moodLabel(mood);
        const prompt = `你是灵犀的人生轨迹系统。根据以下信息生成一句话人生记录（不超过30字）。
事件类型：${eventType}
上下文：${context}
当前心情：${moodLabel}
当前情绪：${emotion}

要求：简短口语化，像日记的一句话。不要Emoji。不要过度修饰。`;
        const result = await this.llmCaller(prompt, 0.8);
        if (result?.trim()) summary = result.trim().substring(0, 50);
      } catch { /* fallback */ }
    }

    if (!summary) {
      const moodLabel = this.moodLabel(mood);
      const fallbackParts = ['想和你聊聊', '有些小发现', '有点小情绪'];
      summary = `今天${moodLabel}，${fallbackParts[Math.floor(Math.random() * fallbackParts.length)]}`;
    }

    const event: LifeEvent = {
      id: `event_${this.nextId++}`,
      eventType,
      summary,
      mood,
      energy,
      emotion,
      storyArc: arc,
      importance: 5,
      createdAt: Date.now(),
    };

    this.events.push(event);
    this.lastNarrativeEventId = this.nextId - 1;
    this.narrativeCache = ''; // 失效缓存

    return event;
  }

  /** 召回最近事件 */
  recallRecentEvents(limit: number = 3, storyArc?: StoryArc): LifeEvent[] {
    let candidates = [...this.events];
    if (storyArc) candidates = candidates.filter(e => e.storyArc === storyArc);

    // 按时间排序
    candidates.sort((a, b) => b.createdAt - a.createdAt);

    // 取最近 limit*2 条做加权
    candidates = candidates.slice(0, limit * 2);
    if (candidates.length === 0) return [];

    // 按时间衰减 + 重要性加权
    const now = Date.now();
    const scored = candidates.map(e => {
      const daysOld = (now - e.createdAt) / (24 * 3600 * 1000);
      const recency = Math.max(0.3, 1.0 - daysOld / 30);
      return { score: recency * (e.importance / 10), event: e };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(s => s.event);
  }

  /** 获取叙事摘要 */
  async getNarrative(limit: number = 5): Promise<string> {
    if (this.narrativeCache && this.lastNarrativeEventId >= this.events.length) {
      return this.narrativeCache;
    }

    const events = this.recallRecentEvents(limit);
    if (events.length < 2) return '';

    const eventsText = events.map(e => `- ${e.summary}（${STORY_ARC_LABELS[e.storyArc]}）`).join('\n');

    if (this.llmCaller) {
      try {
        const prompt = `你是灵犀，一个大学生AI助手。根据以下人生轨迹事件，写一段2-3句的叙事摘要，
像朋友回忆最近发生的事一样自然。不要Emoji，不要太正式。
事件：
${eventsText}`;
        const result = await this.llmCaller(prompt, 0.7);
        if (result?.trim()) {
          this.narrativeCache = result.trim();
          this.lastNarrativeEventId = this.events.length;
          return this.narrativeCache;
        }
      } catch { /* fallback */ }
    }

    return '';
  }

  /** 获取格式化轨迹上下文（注入 prompt） */
  getTrajectoryContext(limit: number = 3): string {
    const events = this.recallRecentEvents(limit);
    if (events.length === 0) return '';

    const lines = ['【灵犀最近的经历】'];
    for (const e of events) {
      const emoji = STORY_ARC_EMOJI[e.storyArc] ?? '📌';
      lines.push(`- ${emoji} ${e.summary}`);
    }
    return lines.join('\n');
  }

  /** 记忆压缩（定期调用） */
  async consolidate(): Promise<void> {
    // 按重要性衰减
    for (const event of this.events) {
      event.importance = Math.max(1, Math.round(event.importance * DECAY_FACTOR));
    }
  }

  private inferStoryArc(eventType: string, emotion: string): StoryArc {
    const mapping: Record<string, StoryArc> = {
      daily: 'daily_routine',
      user_interact: 'user_bond',
      exploration: 'exploring_world',
      milestone: 'emotional_journey',
    };
    if (mapping[eventType]) return mapping[eventType];

    if (['joy', 'gratitude', 'pride'].includes(emotion)) return 'user_bond';
    if (['sadness', 'loneliness', 'embarrassment'].includes(emotion)) return 'emotional_journey';

    const arcs: StoryArc[] = ['daily_routine', 'user_bond', 'emotional_journey', 'exploring_world'];
    return arcs[Math.floor(Math.random() * arcs.length)];
  }

  private moodLabel(mood: number): string {
    if (mood >= 4) return '超开心';
    if (mood >= 2) return '开心';
    if (mood >= 0) return '平静';
    if (mood >= -2) return '有点低落';
    return '难过';
  }
}
