/**
 * LingxiMemoryProvider — 灵犀 4 层记忆系统
 * 从 lingxi_qwenpaw/plugins/memory_manager.py 移植
 *
 * 4 层记忆架构：
 * - observation (观察层, TTL 72h): 对话摘要
 * - experience (经验层, TTL 14d): 提炼的要点
 * - pattern (模式层, TTL 90d): 行为模式
 * - model (心智模型层, TTL 365d): 核心认知/情感记忆
 *
 * 艾宾浩斯遗忘曲线：strength = importance * e^(-λ*t) * recall_boost
 *
 * v2 架构改进：
 * - 摘要替代截断（LLM 生成，降级用 basicTruncate）
 * - 统一从 observation 入层（不再跳层）
 * - 升层时 LLM 抽象概括
 * - recallCount 延迟确认（markUsed）
 * - pinned 永久记忆
 * - 矛盾检测 + 合并更新
 */

import type { MemoryProvider, MemoryToolSchema, ToolCallArgs } from './MemoryManager';
import type { MemorySummarizer } from './MemorySummarizer';
import { VectorIndex } from './VectorIndex';
import { getLocalStorageItem, setLocalStorageItem } from '../../services/storageService';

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

const SCHEMA_VERSION = 2;
const SCHEMA_VERSION_KEY = 'lingxi_memory_schema_version';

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
  pinned?: boolean;
}

// ─── 艾宾浩斯遗忘曲线 ────────────────────────────────────

function computeStrength(entry: MemoryEntry): number {
  // pinned 记忆始终保持高分
  if (entry.pinned) return 0.95;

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

/** 在 maxLen 范围内找最后一个句号位置截断，找不到就硬切 */
function basicTruncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const sub = text.substring(0, maxLen);
  const lastPunc = Math.max(
    sub.lastIndexOf('。'), sub.lastIndexOf('！'), sub.lastIndexOf('？'),
    sub.lastIndexOf('.'), sub.lastIndexOf('!'), sub.lastIndexOf('?'),
  );
  if (lastPunc > maxLen * 0.5) return sub.substring(0, lastPunc + 1);
  return sub + '…';
}

// ─── LingxiMemoryProvider ────────────────────────────────

export class LingxiMemoryProvider implements MemoryProvider {
  readonly name = 'lingxi';

  private entries: Map<string, MemoryEntry> = new Map();
  private vectorIndex: VectorIndex;
  private nextId = 1;
  private initialized = false;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private interactionCount = 0;
  private summarizer: MemorySummarizer | null = null;
  private promotionInProgress = false;

  constructor(vectorIndex?: VectorIndex) {
    this.vectorIndex = vectorIndex ?? new VectorIndex();
  }

  /** 注入摘要器（由外部在初始化后调用） */
  setSummarizer(summarizer: MemorySummarizer): void {
    this.summarizer = summarizer;
  }

  /** 标记记忆被实际使用（注入 prompt 或工具返回时调用） */
  markUsed(ids: string[]): void {
    for (const id of ids) {
      const entry = this.entries.get(id);
      if (entry) entry.recallCount++;
    }
  }

  // ─── MemoryProvider 接口实现 ──────────────────────────

  isAvailable(): boolean {
    return true;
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
    // 无需后台预取
  }

  syncTurn(userContent: string, assistantContent: string, _sessionId?: string): void {
    // fire-and-forget：不阻塞 syncAll 调用方
    this.recordInteractionAsync(userContent, assistantContent).catch(e => {
      console.warn('[LingxiMemory] recordInteraction failed:', e);
    });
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
    if (this.saveTimer) { clearTimeout(this.saveTimer); this.saveTimer = null; }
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
    pinned: boolean = false,
  ): string {
    // 去重：同层同内容前60字符跳过
    const contentKey = content.substring(0, 60);
    for (const existing of this.entries.values()) {
      if (existing.layer === layer && existing.content.substring(0, 60) === contentKey) {
        return existing.id;
      }
    }

    const id = `mem_${this.nextId++}_${Date.now()}`;
    const imp = importance ?? LAYER_IMPORTANCE[layer];
    const conf = LAYER_CONFIDENCE[layer];
    const expiresAt = pinned ? null : (TTL[layer] ? Date.now() + TTL[layer] : null);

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
      pinned: pinned || undefined,
    };

    this.entries.set(id, entry);

    // 向量化（异步，不阻塞）
    this.vectorIndex.add(id, content, { layer, importance: imp }).catch(() => {});

    this.debouncedSave();
    console.log(`[LingxiMemory] store: id=${id}, layer=${layer}, pinned=${pinned}, entries=${this.entries.size}, content="${content.substring(0, 40)}..."`);

    // 后台异步矛盾检测
    this.detectContradictionAsync(id, content).catch(() => {});

    return id;
  }

  recall(
    query: string,
    layers?: MemoryLayer[],
    limit: number = 8,
  ): Array<{ id: string; layer: string; content: string; relevanceScore: number }> {
    const targetLayers = layers ?? ['observation', 'experience', 'pattern', 'model'];
    const now = Date.now();

    const validEntries: MemoryEntry[] = [];
    for (const entry of this.entries.values()) {
      if (!targetLayers.includes(entry.layer)) continue;
      // pinned 不受过期限制，其他检查 expiresAt
      if (!entry.pinned && entry.expiresAt && entry.expiresAt < now) continue;
      validEntries.push(entry);
    }

    if (validEntries.length === 0) return [];

    const scoredEntries: Array<{ score: number; entry: MemoryEntry }> = [];
    for (const entry of validEntries) {
      const strength = computeStrength(entry);
      const semanticBoost = isRelevant(query, entry.content) ? 1.3 : 1.0;
      scoredEntries.push({ score: strength * semanticBoost, entry });
    }

    scoredEntries.sort((a, b) => b.score - a.score);

    // 注意：不再自动 +1 recallCount，由调用方通过 markUsed() 确认
    const results = scoredEntries.slice(0, limit)
      .filter(({ score }) => score >= PRUNE_THRESHOLD)
      .map(({ score, entry }) => ({
        id: entry.id,
        layer: entry.layer,
        content: entry.content,
        relevanceScore: Math.round(score * 1000) / 1000,
      }));

    return results;
  }

  /** 异步向量语义召回 */
  async recallAsync(
    query: string,
    layers?: MemoryLayer[],
    limit: number = 8,
  ): Promise<Array<{ id: string; layer: string; content: string; relevanceScore: number }>> {
    const targetLayers = layers ?? ['observation', 'experience', 'pattern', 'model'];
    const now = Date.now();

    const validIds = new Set<string>();
    for (const entry of this.entries.values()) {
      if (!targetLayers.includes(entry.layer)) continue;
      if (!entry.pinned && entry.expiresAt && entry.expiresAt < now) continue;
      validIds.add(entry.id);
    }

    if (validIds.size === 0) return [];

    let vectorResults: Array<{ id: string; score: number }> = [];
    try {
      if (this.vectorIndex.getSize() > 0) {
        const searchResults = await this.vectorIndex.search(query, limit * 2);
        vectorResults = searchResults
          .filter(r => validIds.has(r.id))
          .map(r => ({ id: r.id, score: r.score }));
      }
    } catch { /* 降级 */ }

    if (vectorResults.length === 0) {
      return this.recall(query, layers, limit);
    }

    // 注意：不再自动 +1 recallCount
    const results: Array<{ id: string; layer: string; content: string; relevanceScore: number }> = [];
    for (const vr of vectorResults.slice(0, limit)) {
      const entry = this.entries.get(vr.id);
      if (!entry) continue;
      const strength = computeStrength(entry);
      const combinedScore = vr.score * 0.6 + strength * 0.4;
      results.push({
        id: entry.id,
        layer: entry.layer,
        content: entry.content,
        relevanceScore: Math.round(combinedScore * 1000) / 1000,
      });
    }

    return results;
  }

  randomRecall(limit: number = 1): Array<{ id: string; layer: string; content: string }> {
    const now = Date.now();
    const valid = [...this.entries.values()].filter(
      e => e.pinned || !e.expiresAt || e.expiresAt > now,
    );
    if (valid.length === 0) return [];

    const results: Array<{ id: string; layer: string; content: string }> = [];
    for (let i = 0; i < Math.min(limit, valid.length); i++) {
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

  /** 更新记忆内容（支持 pinned） */
  update(id: string, updates: { content?: string; importance?: number; tags?: string[]; pinned?: boolean }): boolean {
    const entry = this.entries.get(id);
    if (!entry) return false;
    if (updates.content !== undefined) entry.content = updates.content;
    if (updates.importance !== undefined) entry.importance = Math.max(1, Math.min(10, updates.importance));
    if (updates.tags !== undefined) entry.tags = updates.tags;
    if (updates.pinned !== undefined) {
      entry.pinned = updates.pinned || undefined;
      entry.expiresAt = entry.pinned ? null : (TTL[entry.layer] ? entry.createdAt + TTL[entry.layer] : null);
    }
    this.debouncedSave();
    return true;
  }

  /** 删除一条记忆 */
  delete(id: string): boolean {
    const deleted = this.entries.delete(id);
    if (deleted) this.debouncedSave();
    return deleted;
  }

  /** 生成注入 LLM 的记忆上下文 */
  getContextForLLM(query: string, limit: number = 8): string {
    const memories = this.recall(query, undefined, limit);
    if (memories.length === 0) return '';

    // 标记被注入 prompt 的记忆为已使用
    this.markUsed(memories.map(m => m.id));

    const parts = ['【相关记忆】（供参考）'];
    for (const m of memories) {
      const emoji = LAYER_EMOJI[m.layer as MemoryLayer] ?? '📝';
      const pinTag = (this.entries.get(m.id)?.pinned) ? '📌 ' : '';
      parts.push(`${emoji} [${m.layer}] ${pinTag}${m.content}`);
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

  // ─── 异步内部方法 ─────────────────────────────────────

  /** 异步记录交互：摘要 + 统一 observation 入层 + pin 检测 */
  private async recordInteractionAsync(userMessage: string, response: string): Promise<void> {
    // 1. 检测 pin 意图
    const pinned = this.summarizer?.detectPinIntent(userMessage) ?? false;

    // 2. 先用 basicTruncate 生成临时内容，立即存储
    const tempContent = `${basicTruncate(userMessage, 200)} | ${basicTruncate(response, 150)}`;
    const id = this.store('observation', tempContent, 'interaction', undefined, undefined, pinned);

    // 3. 后台异步调 LLM 生成摘要，成功后覆盖临时内容
    if (this.summarizer) {
      this.summarizer.summarizeTurn(userMessage, response).then(summary => {
        if (summary && summary !== tempContent) {
          this.update(id, { content: summary });
          console.log(`[LingxiMemory] 摘要覆盖: id=${id}, "${summary.substring(0, 40)}..."`);
        }
      }).catch(() => { /* 保持截断版本 */ });
    }

    // 4. 异步升层检查
    this.checkPromotionAsync().catch(() => {});

    // 5. 每 20 次交互清理
    this.interactionCount++;
    if (this.interactionCount % 20 === 0) {
      this.cleanup();
    }
  }

  /** 异步升层：LLM 抽象概括 */
  private async checkPromotionAsync(): Promise<void> {
    if (this.promotionInProgress) return;
    this.promotionInProgress = true;

    try {
      const layerOrder: MemoryLayer[] = ['observation', 'experience', 'pattern', 'model'];
      const PROMOTE_THRESHOLD = 3;

      const toPromote: Array<{ entry: MemoryEntry; newLayer: MemoryLayer }> = [];
      for (const entry of this.entries.values()) {
        if (entry.recallCount < PROMOTE_THRESHOLD) continue;
        const idx = layerOrder.indexOf(entry.layer);
        if (idx >= layerOrder.length - 1) continue;
        toPromote.push({ entry, newLayer: layerOrder[idx + 1] });
      }

      for (const { entry, newLayer } of toPromote) {
        // LLM 抽象概括
        let newContent = entry.content;
        if (this.summarizer) {
          try {
            const abstracted = await this.summarizer.abstractForPromotion(
              entry.content, entry.layer, newLayer,
            );
            if (abstracted) newContent = abstracted;
          } catch { /* 降级：用原文 */ }
        }

        // 更新条目
        this.entries.delete(entry.id);
        const promoted: MemoryEntry = {
          ...entry,
          layer: newLayer,
          content: newContent,
          importance: Math.min(10, entry.importance + 1),
          confidence: LAYER_CONFIDENCE[newLayer],
          expiresAt: entry.pinned ? null : (TTL[newLayer] ? entry.createdAt + TTL[newLayer] : null),
          recallCount: 0, // 升层后重置
        };
        this.entries.set(entry.id, promoted);

        // 更新向量索引
        this.vectorIndex.add(entry.id, newContent, { layer: newLayer, importance: promoted.importance }).catch(() => {});

        console.log(`[LingxiMemory] 升层: ${entry.layer}→${newLayer}, id=${entry.id}, content="${newContent.substring(0, 40)}..."`);
      }

      if (toPromote.length > 0) this.saveToStorage();
    } finally {
      this.promotionInProgress = false;
    }
  }

  /** 异步矛盾检测：找相似记忆，矛盾则合并更新 */
  private async detectContradictionAsync(newId: string, newContent: string): Promise<void> {
    if (!this.summarizer) return;
    if (this.vectorIndex.getSize() < 2) return;

    try {
      const results = await this.vectorIndex.search(newContent, 3);
      for (const r of results) {
        if (r.id === newId) continue; // 跳过自己
        if (r.score < 0.75) continue; // 不够相似

        const existing = this.entries.get(r.id);
        if (!existing) continue;

        const result = await this.summarizer.detectContradiction(existing.content, newContent);
        if (result.isContradiction && result.mergedContent) {
          // 合并到旧记忆，删除新记忆
          this.update(r.id, { content: result.mergedContent });
          this.delete(newId);
          console.log(`[LingxiMemory] 矛盾合并: new=${newId} → merged into ${r.id}, "${result.mergedContent.substring(0, 40)}..."`);
          return; // 一次只处理一个矛盾
        }
      }
    } catch { /* 矛盾检测失败不影响主流程 */ }
  }

  /** 清理过期记忆（跳过 pinned） */
  cleanup(): number {
    const now = Date.now();
    let deleted = 0;
    for (const [id, entry] of this.entries) {
      if (entry.pinned) continue; // pinned 永不清理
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

  private debouncedSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.saveToStorage();
    }, 500);
  }

  private saveToStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const data = [...this.entries.values()].map(e => ({ ...e }));
      setLocalStorageItem(this.STORAGE_KEY, data);
    } catch {
      // LocalStorage 不可用时静默失败
    }
  }

  /** 后台修复老旧截断记忆：识别并重跑摘要 */
  private async fixTruncatedEntries(): Promise<void> {
    if (!this.summarizer) return;

    const truncatedIds: string[] = [];
    for (const entry of this.entries.values()) {
      // 识别老旧截断格式：以…结尾，或包含 " | " 分隔的截断文本，或明显断句
      if (
        entry.content.endsWith('…') ||
        (entry.content.includes(' | ') && entry.content.length < 80) ||
        (entry.content.includes('，回复：') && entry.content.endsWith('…'))
      ) {
        truncatedIds.push(entry.id);
      }
    }

    if (truncatedIds.length === 0) return;
    console.log(`[LingxiMemory] 发现 ${truncatedIds.length} 条截断记忆，开始修复`);

    for (const id of truncatedIds) {
      const entry = this.entries.get(id);
      if (!entry) continue;

      try {
        // 把截断内容当作 observation 层，升层抽象生成完整摘要
        const repaired = await this.summarizer!.abstractForPromotion(
          entry.content, 'observation', 'experience',
        );
        if (repaired && !repaired.endsWith('[未抽象]') && repaired !== entry.content) {
          this.update(id, { content: repaired });
          console.log(`[LingxiMemory] 修复截断: "${entry.content.substring(0, 30)}…" → "${repaired.substring(0, 30)}..."`);
        }
        await new Promise(r => setTimeout(r, 500));
      } catch {
        // 修复失败不影响主流程
      }
    }
    console.log(`[LingxiMemory] 截断记忆修复完成`);
  }

  private loadFromStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;

      // 迁移：检查 schema 版本
      const versionStr = getLocalStorageItem<string | null>(SCHEMA_VERSION_KEY, null);
      const needsMigration = !versionStr || parseInt(versionStr) < SCHEMA_VERSION;

      const data = getLocalStorageItem<MemoryEntry[] | null>(this.STORAGE_KEY, null);
      if (!data) return;
      let maxId = 0;
      for (const entry of data) {
        // 迁移：补 pinned 字段
        if (needsMigration) {
          if (entry.pinned === undefined) entry.pinned = false;
        }
        this.entries.set(entry.id, entry);
        const numPart = entry.id.match(/mem_(\d+)/);
        if (numPart) maxId = Math.max(maxId, parseInt(numPart[1]));
      }
      this.nextId = maxId + 1;

      if (needsMigration) {
        setLocalStorageItem(SCHEMA_VERSION_KEY, String(SCHEMA_VERSION));
        this.saveToStorage();
        console.log(`[LingxiMemory] 迁移完成 → schema v${SCHEMA_VERSION}, entries=${data.length}`);
      }

      // 后台异步修复老旧截断记忆
      this.fixTruncatedEntries();
    } catch {
      // 解析失败时静默
    }
  }
}

export default LingxiMemoryProvider;
