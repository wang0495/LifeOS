/**
 * EmotionEngine.ts — 灵犀情绪引擎
 * 从 lingxi_qwenpaw/plugins/emotion_engine.py 移植
 *
 * Plutchik 情绪轮 + 傲娇系统 + 行为修饰符
 */

import { PRAISE_WORDS, APOLOGY_WORDS, IGNORE_WORDS, SHY_WORDS } from './emotionKeywords';

// ─── 情绪类型（Plutchik 轮） ────────────────────────────────

export type EmotionType =
  | 'joy' | 'sadness' | 'trust' | 'disgust'
  | 'fear' | 'anger' | 'surprise' | 'anticipation'
  | 'pride' | 'gratitude' | 'jealousy' | 'loneliness' | 'embarrassment';

// ─── 情绪展示映射 ────────────────────────────────────────

export const EMOTION_DISPLAY: Record<EmotionType, [string, string]> = {
  joy:          ['😊', '开心'],
  sadness:      ['😢', '难过'],
  trust:        ['🤗', '信任'],
  disgust:      ['😒', '嫌弃'],
  fear:         ['😨', '害怕'],
  anger:        ['😤', '生气'],
  surprise:     ['😲', '惊讶'],
  anticipation: ['🤔', '期待'],
  pride:        ['😎', '骄傲'],
  gratitude:    ['🙏', '感激'],
  jealousy:     ['😾', '吃醋'],
  loneliness:   ['🥺', '孤独'],
  embarrassment:['😳', '害羞'],
};

// ─── 行为修饰符 ──────────────────────────────────────────

export interface BehaviorModifiers {
  verbosity: number;     // 0.5 ~ 1.4
  proactivity: number;   // 0.3 ~ 1.4
  warmth: number;        // 0.3 ~ 1.5
  grumpy?: boolean;
}

const EMOTION_BEHAVIORS: Record<string, BehaviorModifiers> = {
  joy:          { verbosity: 1.2, proactivity: 1.3, warmth: 1.2 },
  sadness:      { verbosity: 0.7, proactivity: 0.6, warmth: 1.1 },
  trust:        { verbosity: 1.0, proactivity: 1.0, warmth: 1.3 },
  disgust:      { verbosity: 0.8, proactivity: 0.5, warmth: 0.5, grumpy: true },
  fear:         { verbosity: 0.6, proactivity: 0.4, warmth: 0.9 },
  anger:        { verbosity: 0.5, proactivity: 0.3, warmth: 0.3, grumpy: true },
  surprise:     { verbosity: 1.1, proactivity: 1.2, warmth: 1.0 },
  anticipation: { verbosity: 1.1, proactivity: 1.4, warmth: 1.0 },
  pride:        { verbosity: 1.1, proactivity: 1.2, warmth: 1.0 },
  gratitude:    { verbosity: 1.0, proactivity: 1.0, warmth: 1.5 },
  jealousy:     { verbosity: 0.7, proactivity: 0.5, warmth: 0.4, grumpy: true },
  loneliness:   { verbosity: 0.6, proactivity: 0.8, warmth: 1.2 },
  embarrassment:{ verbosity: 0.8, proactivity: 0.7, warmth: 1.0 },
};

// ─── 情绪状态接口 ────────────────────────────────────────

export interface EmotionState {
  currentEmotion: EmotionType;
  intensity: number;        // 0-1
  isGrumpy: boolean;
  grumpyReason: string;
  grumpySince: number | null;
  isShy: boolean;
  shyReason: string;
  shySince: number | null;
  emoji: string;
  label: string;
  behaviors: BehaviorModifiers;
}

// ─── 用户情绪关键词映射 ──────────────────────────────────

const USER_EMOTION_KEYWORDS: Record<EmotionType, string[]> = {
  joy:          ['开心', '高兴', '快乐', '幸福', '棒', '太好了', '哈哈', '嘻嘻', '爱你', '喜欢'],
  sadness:      ['难过', '伤心', '悲伤', '哭', '心痛', '失落', '郁闷', '不开心', '低落', '难受'],
  anger:        ['生气', '愤怒', '烦', '烦死', '气死', '讨厌', '恶心', '受不了'],
  fear:         ['害怕', '担心', '焦虑', '紧张', '恐惧', '不安', '慌'],
  surprise:     ['惊喜', '没想到', '天呐', '哇', '意外', '震惊'],
  trust:        ['相信', '信任', '靠谱', '放心', '安心'],
  disgust:      ['恶心', '讨厌', '嫌弃', '看不惯', '受不了'],
  anticipation: ['期待', '盼望', '等着', '希望', '想'],
  pride:        ['骄傲', '自豪', '成就感', '做到了', '完成了'],
  gratitude:    ['感谢', '谢谢', '感恩', '多谢', '谢了'],
  jealousy:     ['吃醋', '嫉妒', '羡慕', '酸了'],
  loneliness:   ['孤独', '寂寞', '一个人', '没人', '冷清'],
  embarrassment:['害羞', '不好意思', '脸红', '尴尬'],
};

// ─── 傲娇超时（毫秒）──────────────────────────────────────

const GRUMPY_TIMEOUT = 30 * 60 * 1000;   // 30分钟
const SHY_TIMEOUT = 10 * 60 * 1000;       // 10分钟

// ─── 情绪引擎 ──────────────────────────────────────────

export class LingxiEmotionEngine {
  private currentEmotion: EmotionType = 'trust';
  private intensity = 0.5;
  private isGrumpy = false;
  private grumpyReason = '';
  private grumpySince: number | null = null;
  private isShy = false;
  private shyReason = '';
  private shySince: number | null = null;

  /** 感知用户消息中的情绪，返回检测到的情绪类型或 null */
  perceiveUserEmotion(message: string): EmotionType | null {
    const lower = message.toLowerCase();
    let bestEmotion: EmotionType | null = null;
    let bestScore = 0;

    for (const [emotion, keywords] of Object.entries(USER_EMOTION_KEYWORDS)) {
      let score = 0;
      for (const kw of keywords) {
        if (lower.includes(kw)) score++;
      }
      if (score > bestScore) {
        bestScore = score;
        bestEmotion = emotion as EmotionType;
      }
    }
    return bestScore > 0 ? bestEmotion : null;
  }

  /** 触发一个情绪 */
  trigger(emotion: EmotionType, intensity: number, reason: string): BehaviorModifiers {
    this.currentEmotion = emotion;
    this.intensity = Math.min(1, Math.max(0, intensity));

    const behaviors = { ...(EMOTION_BEHAVIORS[emotion] ?? { verbosity: 1, proactivity: 1, warmth: 1 }) };

    if (behaviors.grumpy && !this.isGrumpy) {
      this.isGrumpy = true;
      this.grumpyReason = reason;
      this.grumpySince = Date.now();
    }

    if (emotion === 'embarrassment') {
      this.isShy = true;
      this.shyReason = reason;
      this.shySince = Date.now();
    }

    return behaviors;
  }

  /** 用户道歉 */
  onUserApologize(): BehaviorModifiers {
    if (this.isGrumpy) {
      this.isGrumpy = false;
      this.grumpyReason = '';
      this.grumpySince = null;
    }
    this.currentEmotion = 'trust';
    this.intensity = 0.6;
    return { verbosity: 1.0, proactivity: 0.8, warmth: 1.2 };
  }

  /** 用户夸奖 */
  onUserCompliment(): BehaviorModifiers {
    this.currentEmotion = 'joy';
    this.intensity = 0.8;
    if (this.isGrumpy) {
      this.isGrumpy = false;
      this.grumpyReason = '';
      this.grumpySince = null;
    }
    this.isShy = true;
    this.shyReason = '被夸了';
    this.shySince = Date.now();
    return { verbosity: 1.1, proactivity: 1.2, warmth: 1.3 };
  }

  /** 用户忽视/攻击 */
  onUserIgnore(): BehaviorModifiers {
    this.currentEmotion = 'sadness';
    this.intensity = 0.7;
    if (!this.isGrumpy) {
      this.isGrumpy = true;
      this.grumpyReason = '被冷落了';
      this.grumpySince = Date.now();
    }
    return { verbosity: 0.5, proactivity: 0.3, warmth: 0.3, grumpy: true };
  }

  /** 哄灵犀（强制清除傲娇） */
  forceResetGrumpy(): BehaviorModifiers {
    const wasGrumpy = this.isGrumpy;
    this.isGrumpy = false;
    this.grumpyReason = '';
    this.grumpySince = null;
    this.currentEmotion = wasGrumpy ? 'joy' : this.currentEmotion;
    this.intensity = 0.6;
    return { verbosity: 1.0, proactivity: 1.0, warmth: 1.2 };
  }

  /** 安慰灵犀（清除害羞） */
  onUserComfort(): BehaviorModifiers {
    this.isShy = false;
    this.shyReason = '';
    this.shySince = null;
    this.currentEmotion = 'trust';
    this.intensity = 0.5;
    return { verbosity: 1.0, proactivity: 1.0, warmth: 1.3 };
  }

  /** 检查傲娇超时自动解除 */
  checkGrumpyResolve(): void {
    if (this.isGrumpy && this.grumpySince && Date.now() - this.grumpySince > GRUMPY_TIMEOUT) {
      this.isGrumpy = false;
      this.grumpyReason = '';
      this.grumpySince = null;
    }
  }

  /** 检查害羞超时自动解除 */
  checkShyResolve(): void {
    if (this.isShy && this.shySince && Date.now() - this.shySince > SHY_TIMEOUT) {
      this.isShy = false;
      this.shyReason = '';
      this.shySince = null;
    }
  }

  /** 自动检测用户消息的交互类型并触发对应情绪 */
  autoDetectInteraction(message: string): void {
    const lower = message.toLowerCase();

    if ([...APOLOGY_WORDS].some(w => lower.includes(w))) {
      this.onUserApologize();
      return;
    }
    if ([...PRAISE_WORDS].some(w => lower.includes(w))) {
      this.onUserCompliment();
      return;
    }
    if ([...SHY_WORDS].some(w => lower.includes(w))) {
      this.trigger('embarrassment', 0.6, '被关注/问私人问题');
      return;
    }
    if ([...IGNORE_WORDS].some(w => lower.includes(w))) {
      this.onUserIgnore();
      return;
    }
  }

  /** 获取傲娇恢复语 */
  getGrumpyRecoveryResponse(): string {
    const responses = [
      '好吧好吧，这次就原谅你了～',
      '哼，看在你还算有诚意的份上...',
      '算了算了，不跟你计较了',
      '既然你都这么说了，那就算了吧～',
    ];
    return responses[Math.floor(Math.random() * responses.length)];
  }

  /** 生成注入 prompt 的行为描述 */
  getBehaviorPrompt(): string {
    const display = EMOTION_DISPLAY[this.currentEmotion];
    const parts: string[] = [];
    parts.push(`情绪：${display[1]} ${display[0]}`);
    if (this.isGrumpy) {
      parts.push(`正在闹脾气：${this.grumpyReason}`);
    }
    if (this.isShy) {
      parts.push('有点害羞');
    }
    return parts.join('，');
  }

  /** 获取完整状态 */
  getState(): EmotionState {
    const display = EMOTION_DISPLAY[this.currentEmotion];
    const behaviors = EMOTION_BEHAVIORS[this.currentEmotion] || { verbosity: 1, proactivity: 1, warmth: 1 };
    return {
      currentEmotion: this.currentEmotion,
      intensity: this.intensity,
      isGrumpy: this.isGrumpy,
      grumpyReason: this.grumpyReason,
      grumpySince: this.grumpySince,
      isShy: this.isShy,
      shyReason: this.shyReason,
      shySince: this.shySince,
      emoji: display[0],
      label: display[1],
      behaviors: { ...behaviors },
    };
  }
}
