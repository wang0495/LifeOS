/**
 * LingxiMemoryProvider — 灵犀 4 层记忆系统
 * 从 lingxi_qwenpaw/plugins/memory_manager.py 移植
 *
 * 实现 SOP 的 MemoryProvider 接口，可被 MemoryManager 统一管理。
 *
 * 4 层记忆架构：
 * - observation (观察层, TTL 72h): 原始对话片段
 * - experience (经验层, TTL 14d): 提炼的要点
 * - pattern (模式层, TTL 90d): 行为模式
 * - model (心智模型层, TTL 365d): 核心认知/情感记忆
 *
 * 艾宾浩斯遗忘曲线：strength = importance * e^(-λ*t) * recall_boost
 */

import type { MemoryProvider, MemoryToolSchema, ToolCallArgs } from './MemoryManager';
import { VectorIndex, cosineSimilarity } from './VectorIndex';

// ─── TTL 常量（毫秒）───────────────────────────────────────

const TTL = {
  observation: 72 * 3600 * 1000,       // 72 小时
  experience: 14 * 24 * 3600 * 1000,   // 14 天
  pattern: 90 * 24 * 3600 * 1000,      // 90 天
  model: 365 * 24 * 3600 * 1000,       // 365 天
} as const;

// ─── 艾宾浩斯衰减率 ──────────────────────────────────────

const LAYER_DECAY: Record<MemoryLayer, number> = {
  observation: 0.16,
  experience: 0.12,
  pattern: 0.08,
  model: 0.05,
};

const PRUNE_THRESHOLD = 0.05;

// ─── 层级默认值 ──────────────────────────────────────────

type MemoryLayer = 'observation' | 'experience' | 'pattern' | 'model';

const LAYER_IMPORTANCE: Record<MemoryLayer, number> = {
  observation: 3, experience: 6, pattern: 8, model: 10,
};

const LAYER_EMOJI: Record<MemoryLayer, string> = {
  observation: '👁️', experience: '💡', pattern: '🔁', model: '🧠',
};

const LAYER_CONFIDENCE: Record<MemoryLayer, number> = {
  observation: 0.6, experience: 0.75, pattern: 0.85, model: 0.9,
};

// ─── 共鸣触发词库 ────────────────────────────────────────

const RESONANCE_TRIGGERS: Record<string, string[]> = {
  '孤独': ['陪伴', '孤独'], '孤单': ['陪伴', '孤独'], '一个人': ['陪伴', '孤独'],
  '寂寞': ['陪伴', '孤独'], '家人': ['家庭', '父母'], '父母': ['家庭', '父母'],
  '家里': ['家庭', '父母'], '小时候': ['童年'], '童年': ['童年'],
  '难过': ['创伤', '情感'], '伤心': ['创伤', '情感'], '哭': ['创伤', '情感'],
  '想哭': ['创伤', '情感'], '被欺负': ['欺凌'], '被嘲笑': ['欺凌'],
  '睡不着': ['崩溃'], '失眠': ['崩溃'], '失去': ['死亡', '失去'],
  '去世': ['死亡', '失去'], '离开': ['死亡', '失去'],
  '下雨': ['天气'], '雨天': ['天气'], '承诺': ['承诺', '失望'],
};

// ─── 核心情感关键词（写入 model 层） ──────────────────────

const MODEL_KEYWORDS = new Set([
  '孤独', '孤单', '寂寞', '一个人', '想哭', '难过', '伤心',
  '压力大', '崩溃', '撑不下去', '不想活', '死', '绝望',
  '被欺负', '被嘲笑', '校园欺凌', '家人', '父母', '去世', '失去',
  '梦想', '理想', '人生意义', '未来', '迷茫',
]);

// ─── 记忆条目 ────────────────────────────────────────────

interface MemoryEntry {
  id: string;
  layer: MemoryLayer;
  content: string;
  sourceEvent: string;
  confidence: number;
  importance: number;
  tags: string[];
  createdAt: number;
  expiresAt: number | null;
  recallCount: number;
}

// ─── 艾宾浩斯遗忘曲线 ────────────────────────────────────

function computeStrength(entry: MemoryEntry): number {
  const baseImportance = entry.importance / 10;
  const createdDays = (Date.now() - entry.createdAt) / (24 * 3600 * 1000);
  const decayRate = LAYER_DECAY[entry.layer] ?? 0.16;
  const effectiveLambda = decayRate * (1 - baseImportance * 0.8);
  const recallBoost = 1 + entry.recallCount * 0.2;
  const strength = baseImportance * Math.exp(-effectiveLambda * createdDays / 24) * recallBoost;
  return Math.max(PRUNE_THRESHOLD, strength);
}

// ─── 简单 bigram 相关性检测 ────────────────────────────────

function isRelevant(query: string, content: string): boolean {
  if (query.length < 2 || content.length < 2) return false;
  const bigrams = new Set<string>();
  for (let i = 0; i < query.length - 1; i++) bigrams.add(query.substring(i, i + 2));
  for (let i = 0; i < content.length - 1; i++) {
    if (bigrams.has(content.substring(i, i + 2))) return true;
  }
  return false;
}

// ─── LingxiMemoryProvider ────────────────────────────────

export class LingxiMemoryProvider implements MemoryProvider {
  readonly name = 'lingxi';

  private entries: Map<string, MemoryEntry> = new Map();
  private vectorIndex: VectorIndex;
  private nextId = 1;
  private initialized = false;

  constructor(vectorIndex?: VectorIndex) {
    this.vectorIndex = vectorIndex ?? new VectorIndex();
  }

  // ─── MemoryProvider 接口实现 ──────────────────────────

  isAvailable(): boolean {
    return true; // 始终可用（纯内存 + LocalStorage）
  }

  async initialize(_sessionId: string): Promise<void> {
    if (this.initialized) return;
    await this.vectorIndex.load();
    this.loadFromStorage();
    this.initialized = true;
  }

  buildSystemPrompt(): string {
    return '你拥有4层记忆系统（观察/经验/模式/心智模型），会记住用户说过的话并适时提起。';
  }

  prefetch(query: string, _sessionId?: string): string {
    return this.getContextForLLM(query);
  }

  queuePrefetch(_query: string, _sessionId?: string): void {
    // 当前实现为同步，无需后台预取
  }

  syncTurn(userContent: string, assistantContent: string, _sessionId?: string): void {
    this.recordInteraction(userContent, assistantContent);
  }

  getToolSchemas(): MemoryToolSchema[] {
    return [
      {
        name: 'lingxi_memory_recall',
        description: '从灵犀记忆系统中召回相关记忆',
        parameters: {
          type: 'object',
          properties: {
            query: { type: 'string', description: '查询文本' },
            layers: {
              type: 'array',
              items: { type: 'string', enum: ['observation', 'experience', 'pattern', 'model'] },
              description: '要搜索的记忆层',
            },
            limit: { type: 'number', description: '返回数量上限' },
          },
          required: ['query'],
        },
      },
      {
        name: 'lingxi_memory_store',
        description: '存储一条记忆到灵犀记忆系统',
        parameters: {
          type: 'object',
          properties: {
            layer: { type: 'string', enum: ['observation', 'experience', 'pattern', 'model'] },
            content: { type: 'string', description: '记忆内容' },
            importance: { type: 'number', description: '重要性 1-10' },
            tags: { type: 'array', items: { type: 'string' }, description: '标签' },
          },
          required: ['layer', 'content'],
        },
      },
    ];
  }

  handleToolCall(toolName: string, args: ToolCallArgs): string {
    switch (toolName) {
      case 'lingxi_memory_recall': {
        const layers = (args.layers as MemoryLayer[]) ?? undefined;
        const limit = (args.limit as number) ?? 8;
        const results = this.recall(args.query as string, layers, limit);
        return JSON.stringify({ memories: results });
      }
      case 'lingxi_memory_store': {
        const id = this.store(
          args.layer as MemoryLayer,
          args.content as string,
          '',
          (args.importance as number) ?? undefined,
          (args.tags as string[]) ?? undefined,
        );
        return JSON.stringify({ success: true, id });
      }
      default:
        return JSON.stringify({ error: `Unknown tool: ${toolName}` });
    }
  }

  async shutdown(): Promise<void> {
    this.saveToStorage();
    await this.vectorIndex.save();
  }

  // ─── 核心记忆操作 ────────────────────────────────────

  store(
    layer: MemoryLayer,
    content: string,
    sourceEvent: string = '',
    importance?: number,
    tags?: string[],
  ): string {
    const id = `mem_${this.nextId++}_${Date.now()}`;
    const imp = importance ?? LAYER_IMPORTANCE[layer];
    const conf = LAYER_CONFIDENCE[layer];

    const expiresAt = TTL[layer] ? Date.now() + TTL[layer] : null;

    const entry: MemoryEntry = {
      id,
      layer,
      content,
      sourceEvent,
      confidence: conf,
      importance: imp,
      tags: tags ?? [],
      createdAt: Date.now(),
      expiresAt,
      recallCount: 0,
    };

    this.entries.set(id, entry);

    // 向量化（异步，不阻塞）
    this.vectorIndex.add(id, content, { layer, importance: imp }).catch(() => {});

    this.saveToStorage();
    return id;
  }

  recall(
    query: string,
    layers?: MemoryLayer[],
    limit: number = 8,
  ): Array<{ id: string; layer: string; content: string; relevanceScore: number }> {
    const targetLayers = layers ?? ['observation', 'experience', 'pattern', 'model'];
    const now = Date.now();

    // 先尝试向量召回
    let scoredEntries: Array<{ score: number; entry: MemoryEntry }> = [];

    // 收集有效的条目
    const validEntries: MemoryEntry[] = [];
    for (const entry of this.entries.values()) {
      if (!targetLayers.includes(entry.layer)) continue;
      if (entry.expiresAt && entry.expiresAt < now) continue;
      validEntries.push(entry);
    }

    if (validEntries.length === 0) return [];

    // 对每个条目计算分数
    for (const entry of validEntries) {
      const strength = computeStrength(entry);
      scoredEntries.push({ score: strength * (entry.importance / 10), entry });
    }

    // 按分数排序
    scoredEntries.sort((a, b) => b.score - a.score);

    // 取 top limit 条
    const results = scoredEntries.slice(0, limit)
      .filter(({ score }) => score >= 0.1)
      .map(({ score, entry }) => {
        // 递增 recall_count
        entry.recallCount++;
        return {
          id: entry.id,
          layer: entry.layer,
          content: entry.content,
          relevanceScore: Math.round(score * 1000) / 1000,
        };
      });

    return results;
  }

  randomRecall(limit: number = 1): Array<{ id: string; layer: string; content: string }> {
    const now = Date.now();
    const valid = [...this.entries.values()].filter(
      e => !e.expiresAt || e.expiresAt > now,
    );
    if (valid.length === 0) return [];

    const results: Array<{ id: string; layer: string; content: string }> = [];
    for (let i = 0; i < Math.min(limit, valid.length); i++) {
      // 按重要性加权随机
      const totalWeight = valid.reduce((sum, e) => sum + e.importance, 0);
      let r = Math.random() * totalWeight;
      for (const entry of valid) {
        r -= entry.importance;
        if (r <= 0) {
          results.push({ id: entry.id, layer: entry.layer, content: entry.content });
          break;
        }
      }
    }
    return results;
  }

  /** 生成注入 LLM 的记忆上下文 */
  getContextForLLM(query: string, limit: number = 8): string {
    const memories = this.recall(query, undefined, limit);
    if (memories.length === 0) return '';

    const parts = ['【相关记忆】（供参考）'];
    for (const m of memories) {
      const emoji = LAYER_EMOJI[m.layer as MemoryLayer] ?? '📝';
      parts.push(`${emoji} [${m.layer}] ${m.content}`);
    }
    return parts.join('\n');
  }

  /** 共鸣召回 */
  resonanceRecall(userMessage: string): string {
    let matched = false;
    for (const keyword of Object.keys(RESONANCE_TRIGGERS)) {
      if (userMessage.includes(keyword)) {
        matched = true;
        break;
      }
    }
    if (!matched) return '';

    const modelMemories = this.recall(userMessage, ['model'], 3);
    if (modelMemories.length === 0) return '';

    return '【灵犀的内在共鸣】\n用户刚才说的内容让灵犀想起了自己的一些经历。它可以适当提及自己的经历来共鸣，但不要过度，保持自然。';
  }

  /** 自动记录交互 */
  recordInteraction(userMessage: string, response: string): void {
    // 判断层级：核心情感事件写入 model 层
    let layer: MemoryLayer = 'observation';
    if ([...MODEL_KEYWORDS].some(kw => userMessage.includes(kw))) {
      layer = 'model';
    } else if (userMessage.length > 50) {
      layer = 'experience';
    }

    const content = `用户说：${userMessage.substring(0, 50)}，回复：${response.substring(0, 50)}`;
    this.store(layer, content, 'interaction');
  }

  /** 清理过期记忆 */
  cleanup(): number {
    const now = Date.now();
    let deleted = 0;
    for (const [id, entry] of this.entries) {
      if (entry.expiresAt && entry.expiresAt < now - 7 * 24 * 3600 * 1000) {
        this.entries.delete(id);
        deleted++;
      }
    }
    if (deleted > 0) this.saveToStorage();
    return deleted;
  }

  // ─── 持久化（LocalStorage）─────────────────────────────

  private STORAGE_KEY = 'lingxi_memory_entries';

  private saveToStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const data = [...this.entries.values()].map(e => ({
        ...e,
      }));
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
    } catch {
      // LocalStorage 不可用时静默失败
    }
  }

  private loadFromStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as MemoryEntry[];
      let maxId = 0;
      for (const entry of data) {
        this.entries.set(entry.id, entry);
        const numPart = entry.id.match(/mem_(\d+)/);
        if (numPart) maxId = Math.max(maxId, parseInt(numPart[1]));
      }
      this.nextId = maxId + 1;
    } catch {
      // 解析失败时静默
    }
  }
}

export default LingxiMemoryProvider;
