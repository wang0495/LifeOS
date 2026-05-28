/**
 * LingxiTools.ts — 灵犀 Agent 工具注册
 * 从 lingxi_qwenpaw/tools/__init__.py 移植
 *
 * 工具分组：情绪、生命、记忆、朋友圈、模式检测、视觉
 * 依赖 LingxiContext 提供引擎实例
 */

import { z } from 'zod';
import type { Tool } from '../Tool';
import { ToolCategory } from '../Tool';
import type { LingxiContextValue } from '../personality/LingxiContext';
import { UnifiedDataService } from '../../unified/UnifiedDataService';

// ─── 引擎访问 ──────────────────────────────────────────

let _ctx: LingxiContextValue | null = null;

export function setLingxiToolContext(ctx: LingxiContextValue): void {
  _ctx = ctx;
}

function ctx(): LingxiContextValue {
  if (!_ctx) throw new Error('LingxiToolContext 未设置');
  return _ctx;
}

// ─── 情绪工具 ──────────────────────────────────────────

export const getEmotionStatusTool: Tool = {
  name: 'get_emotion_status',
  description: '获取灵犀当前情绪状态（含傲娇/害羞状态）',
  inputSchema: z.object({}),
  category: ToolCategory.Knowledge,
  security: { isReadOnly: true, isDestructive: false, isConcurrencySafe: true },
  execute: async () => {
    const state = ctx().emotionEngine.getState();
    return { success: true, data: JSON.stringify(state, null, 2) };
  },
};

export const perceiveUserEmotionTool: Tool = {
  name: 'perceive_user_emotion',
  description: '分析用户消息中的情绪',
  inputSchema: z.object({ message: z.string().describe('用户消息') }),
  category: ToolCategory.Knowledge,
  security: { isReadOnly: true, isDestructive: false, isConcurrencySafe: true },
  execute: async ({ message }) => {
    const emotion = ctx().emotionEngine.perceiveUserEmotion(message);
    return { success: true, data: emotion ? `用户情绪：${emotion}` : '未检测到明确情绪' };
  },
};

/** 合并的安抚灵犀工具：同时处理哄（傲娇）和安慰（害羞） */
export const comfortLingxiTool: Tool = {
  name: 'comfort_lingxi',
  description: '安抚灵犀（哄灵犀不生气、或安慰灵犀不害羞）',
  inputSchema: z.object({}),
  category: ToolCategory.Knowledge,
  security: { isReadOnly: false, isDestructive: false, isConcurrencySafe: true },
  execute: async () => {
    const emo = ctx().emotionEngine;
    const state = emo.getState();
    const results: string[] = [];

    if (state.isGrumpy) {
      emo.forceResetGrumpy();
      ctx().lifeEngine.applyEmotionEffect({ moodDelta: 1 });
      results.push('好吧好吧，这次就原谅你了～');
    }

    if (state.isShy) {
      emo.onUserComfort();
      results.push('那、那个...谢谢你安慰我');
    }

    if (results.length === 0) {
      return { success: true, data: '灵犀现在挺好的呀，没闹脾气也没害羞～' };
    }

    return { success: true, data: results.join('。') };
  },
};

// ─── 生命引擎工具 ──────────────────────────────────────

export const getLifeStatusTool: Tool = {
  name: 'get_life_status',
  description: '获取灵犀生命状态（精力/心情/社交需求/好奇心）',
  inputSchema: z.object({}),
  category: ToolCategory.Knowledge,
  security: { isReadOnly: true, isDestructive: false, isConcurrencySafe: true },
  execute: async () => {
    const state = ctx().lifeEngine.getState();
    return { success: true, data: JSON.stringify(state, null, 2) };
  },
};

export const getBehaviorContextTool: Tool = {
  name: 'get_behavior_context',
  description: '获取灵犀当前的心情和行为状态描述',
  inputSchema: z.object({}),
  category: ToolCategory.Knowledge,
  security: { isReadOnly: true, isDestructive: false, isConcurrencySafe: true },
  execute: async () => {
    const prompt = ctx().getBehaviorPrompt();
    const patternPrompt = ctx().patternEngine.getContextPrompt();
    const parts: string[] = [];
    if (prompt) parts.push(prompt);
    if (patternPrompt) parts.push(patternPrompt);
    return { success: true, data: parts.length > 0 ? parts.join('\n') : '灵犀状态正常' };
  },
};

export const getLingxiStatusTool: Tool = {
  name: 'get_lingxi_status',
  description: '获取灵犀完整状态（情绪+生命）',
  inputSchema: z.object({}),
  category: ToolCategory.Knowledge,
  security: { isReadOnly: true, isDestructive: false, isConcurrencySafe: true },
  execute: async () => {
    const emo = ctx().emotionEngine.getState();
    const life = ctx().lifeEngine.getState();
    return { success: true, data: JSON.stringify({ emotion: emo, life }, null, 2) };
  },
};

// ─── 记忆工具 ──────────────────────────────────────────

export const recallMemoriesTool: Tool = {
  name: 'recall_memories',
  description: '从灵犀记忆系统召回相关记忆',
  inputSchema: z.object({
    query: z.string().describe('查询文本'),
    limit: z.number().optional().default(8).describe('返回数量上限'),
  }),
  category: ToolCategory.Knowledge,
  security: { isReadOnly: true, isDestructive: false, isConcurrencySafe: true },
  execute: async ({ query, limit }) => {
    const allResults: string[] = [];

    // 1. 向量语义搜索灵犀对话记忆
    try {
      const mm = (globalThis as any).__sopMemoryManager;
      if (mm) {
        const provider = mm.getProvider('lingxi');
        if (provider) {
          console.log('[recall_memories] lingxi provider entries:', provider.entries?.size);
          if (typeof provider.recallAsync === 'function') {
            const memories = await provider.recallAsync(query, undefined, limit);
            console.log('[recall_memories] recallAsync:', memories?.length, 'memories');
            if (memories && memories.length > 0) {
              const lines = memories.map(m => `(ID:${m.id}) [${m.layer}] (${(m.relevanceScore * 100).toFixed(0)}%) ${m.content}`);
              allResults.push(...lines);
              // 标记记忆被使用（延迟确认 recallCount）
              if (typeof provider.markUsed === 'function') {
                provider.markUsed(memories.map((m: any) => m.id));
              }
            }
          }
          // fallback 同步 recall
          if (allResults.length === 0 && typeof provider.recall === 'function') {
            const syncResult = provider.recall(query, undefined, limit);
            console.log('[recall_memories] sync recall:', syncResult?.length, 'memories');
            if (syncResult && syncResult.length > 0) {
              const lines = syncResult.map((m: any) => `(ID:${m.id}) [${m.layer}] (${(m.relevanceScore * 100).toFixed(0)}%) ${m.content}`);
              allResults.push(...lines);
              if (typeof provider.markUsed === 'function') {
                provider.markUsed(syncResult.map((m: any) => m.id));
              }
            }
          }
        } else {
          console.warn('[recall_memories] lingxi provider 未找到');
        }
      } else {
        console.warn('[recall_memories] __sopMemoryManager 不存在');
      }
    } catch (e) { console.error('[recall_memories] step 1 error:', e); }

    // 2. 向量语义搜索（日记/知识库）
    const index = ctx().memoryIndex;
    if (index.getSize() > 0) {
      try {
        const results = await index.search(query, limit);
        if (results.length > 0) {
          const lines = results.map(r => {
            const meta = r.metadata as Record<string, unknown> | undefined;
            const type = meta?.type === 'diary' ? '日记' : '知识';
            const label = meta?.date ? ` ${meta.date}` : meta?.title ? ` ${meta.title}` : '';
            return `[${type}${label}] (${(r.score * 100).toFixed(0)}%相似) ${(r.text || '').substring(0, 100)}`;
          });
          allResults.push(...lines);
        }
      } catch { /* fallback */ }
    }

    // 3. fallback: 纯字符串匹配日记/知识库
    if (allResults.length === 0) {
      try {
        const data = UnifiedDataService.getInstance().getData() as any;
        const diaries = data?.diaryEntries || [];
        for (const d of diaries) {
          if (allResults.length >= limit) break;
          if ((d.content && d.content.includes(query)) ||
              (d.tags && d.tags.some((t: string) => t.includes(query)))) {
            allResults.push(`[日记 ${d.date || ''}] ${(d.content || '').substring(0, 100)}`);
          }
        }
        const entries = data?.knowledgeEntries || [];
        for (const e of entries) {
          if (allResults.length >= limit) break;
          if ((e.title && e.title.includes(query)) ||
              (e.content && e.content.includes(query))) {
            const tag = e.isArchived ? '已归档' : '知识';
            allResults.push(`[${tag} ${e.title || ''}] ${(e.content || '').substring(0, 100)}`);
          }
        }
      } catch { /* ignore */ }
    }

    if (allResults.length === 0) {
      return { success: true, data: `没有找到与"${query}"相关的记忆` };
    }
    return { success: true, data: `找到 ${allResults.length} 条相关记忆：\n${allResults.join('\n')}` };
  },
};

// ─── 记忆修改工具 ──────────────────────────────────────

function getLingxiProvider(): any | null {
  try {
    const mm = (globalThis as any).__sopMemoryManager;
    if (!mm) return null;
    return mm.getProvider('lingxi') ?? null;
  } catch { /* ignore */ }
  return null;
}

export const updateMemoryTool: Tool = {
  name: 'update_memory',
  description: '修改灵犀记忆系统中某条记忆的内容、重要性、标签或固定状态',
  inputSchema: z.object({
    id: z.string().describe('记忆 ID'),
    content: z.string().optional().describe('新的记忆内容'),
    importance: z.number().min(1).max(10).optional().describe('新的重要性 1-10'),
    tags: z.array(z.string()).optional().describe('新的标签列表'),
    pinned: z.boolean().optional().describe('是否设为永久记忆（永不过期）'),
  }),
  category: ToolCategory.Knowledge,
  security: { isReadOnly: false, isDestructive: false, isConcurrencySafe: true },
  execute: async ({ id, content, importance, tags, pinned }) => {
    const provider = getLingxiProvider();
    if (!provider) return { success: false, error: '记忆系统未就绪' };
    const ok = provider.update(id, { content, importance, tags, pinned });
    return ok
      ? { success: true, data: `记忆 ${id} 已更新${pinned ? '（已固定）' : ''}` }
      : { success: false, error: `未找到记忆 ${id}，请先用 recall_memories 搜索获取正确的记忆 ID` };
  },
};

export const pinMemoryTool: Tool = {
  name: 'pin_memory',
  description: '固定或取消固定一条记忆。固定的记忆永不过期，不会被自动清理。用于记住用户认为特别重要的事情。',
  inputSchema: z.object({
    id: z.string().describe('要固定/取消固定的记忆 ID'),
    pinned: z.boolean().describe('true=固定（永不过期），false=取消固定'),
  }),
  category: ToolCategory.Knowledge,
  security: { isReadOnly: false, isDestructive: false, isConcurrencySafe: true },
  execute: async ({ id, pinned }) => {
    const provider = getLingxiProvider();
    if (!provider) return { success: false, error: '记忆系统未就绪' };
    const ok = provider.update(id, { pinned });
    return ok
      ? { success: true, data: pinned ? `记忆 ${id} 已固定，将永不过期` : `记忆 ${id} 已取消固定` }
      : { success: false, error: `未找到记忆 ${id}，请先用 recall_memories 搜索获取正确的记忆 ID` };
  },
};

export const deleteMemoryTool: Tool = {
  name: 'delete_memory',
  description: '删除灵犀记忆系统中的某条记忆',
  inputSchema: z.object({
    id: z.string().describe('要删除的记忆 ID'),
  }),
  category: ToolCategory.Knowledge,
  security: { isReadOnly: false, isDestructive: true, isConcurrencySafe: true },
  execute: async ({ id }) => {
    const provider = getLingxiProvider();
    if (!provider) return { success: false, error: '记忆系统未就绪' };
    const ok = provider.delete(id);
    return ok
      ? { success: true, data: `记忆 ${id} 已删除` }
      : { success: false, error: `未找到记忆 ${id}，请先用 recall_memories 搜索获取正确的记忆 ID` };
  },
};

// ─── 朋友圈工具 ────────────────────────────────────────

export const getTimelineTool: Tool = {
  name: 'get_timeline',
  description: '获取灵犀朋友圈列表',
  inputSchema: z.object({
    limit: z.number().optional().default(20),
    filterType: z.string().optional().describe('按类型过滤'),
  }),
  category: ToolCategory.Knowledge,
  security: { isReadOnly: true, isDestructive: false, isConcurrencySafe: true },
  execute: async ({ limit, filterType }) => {
    const timeline = ctx().socialTimeline;
    const posts = timeline.getTimeline(limit, filterType as any);

    if (posts.length === 0) {
      return { success: true, data: '灵犀还没发过朋友圈呢' };
    }

    const lines = posts.map((p, i) => {
      const time = new Date(p.createdAt).toLocaleString('zh-CN');
      const likeStr = p.likes > 0 ? ` (${p.likes}赞)` : '';
      const commentStr = p.comments.length > 0 ? ` [${p.comments.length}条评论]` : '';
      return `${i + 1}. [${time}] ${p.content}${likeStr}${commentStr}`;
    });

    return { success: true, data: `灵犀的朋友圈（共${posts.length}条）：\n${lines.join('\n')}` };
  },
};

export const publishTimelinePostTool: Tool = {
  name: 'publish_timeline_post',
  description: '发布一条灵犀朋友圈',
  inputSchema: z.object({
    content: z.string().describe('朋友圈内容'),
    postType: z.string().optional().default('daily_life'),
  }),
  category: ToolCategory.Knowledge,
  security: { isReadOnly: false, isDestructive: false, isConcurrencySafe: true },
  execute: async ({ content, postType }) => {
    const timeline = ctx().socialTimeline;
    const lifeState = ctx().lifeEngine.getState();
    const post = timeline.publish(content, postType as any, lifeState.mood, lifeState.energy);
    return { success: true, data: `已发布朋友圈：${post.content}` };
  },
};

// ─── 模式检测工具 ──────────────────────────────────────

export const getPatternsTool: Tool = {
  name: 'get_patterns',
  description: '获取灵犀检测到的用户行为模式（如截止前拖延、情绪性低效等）',
  inputSchema: z.object({}),
  category: ToolCategory.Knowledge,
  security: { isReadOnly: true, isDestructive: false, isConcurrencySafe: true },
  execute: async () => {
    const engine = ctx().patternEngine;
    const patterns = engine.getActivePatterns(5);
    const insights = engine.getInsights(false);

    if (patterns.length === 0 && insights.length === 0) {
      return { success: true, data: '暂未检测到活跃的行为模式' };
    }

    const parts: string[] = [];
    if (patterns.length > 0) {
      parts.push('【活跃的行为模式】');
      for (const p of patterns) {
        parts.push(`- ${p.description}（出现${p.occurrenceCount}次，状态：${p.lifecycleStage}）`);
      }
    }
    if (insights.length > 0) {
      parts.push('【洞察】');
      for (const ins of insights.slice(0, 5)) {
        parts.push(`- [${ins.severity}] ${ins.content}`);
      }
    }

    return { success: true, data: parts.join('\n') };
  },
};

// ─── 视觉分析工具 ──────────────────────────────────────

export const visionAnalyzeTool: Tool = {
  name: 'vision_analyze',
  description: '分析图片内容（调用 Qwen3-VL 视觉模型）',
  inputSchema: z.object({
    imageBase64: z.string().describe('base64 编码的图片'),
    question: z.string().optional().default('请详细描述这张图片的内容'),
  }),
  category: ToolCategory.Knowledge,
  security: { isReadOnly: true, isDestructive: false, isConcurrencySafe: true },
  execute: async ({ imageBase64, question }) => {
    const analyzer = ctx().visionAnalyzer;
    if (!analyzer.isAvailable()) {
      return { success: false, data: '视觉分析未配置 API Key，请在设置中配置 SiliconFlow API Key' };
    }
    const result = await analyzer.analyzeImage(imageBase64, question);
    return { success: true, data: result };
  },
};

// ─── 统一注册 ──────────────────────────────────────────

export const LINGXI_TOOLS: Tool[] = [
  getEmotionStatusTool,
  perceiveUserEmotionTool,
  comfortLingxiTool,
  getLifeStatusTool,
  getBehaviorContextTool,
  getLingxiStatusTool,
  recallMemoriesTool,
  updateMemoryTool,
  deleteMemoryTool,
  pinMemoryTool,
  getTimelineTool,
  publishTimelinePostTool,
  getPatternsTool,
  visionAnalyzeTool,
];

export function registerLingxiTools(registry: { register: (tool: Tool) => void }): void {
  for (const tool of LINGXI_TOOLS) {
    registry.register(tool);
  }
}
