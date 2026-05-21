/**
 * KnowledgeTools.ts - 知识/文件模块工具
 * 
 * 定义知识管理的 4 个核心 AI 工具：
 * - addKnowledge: 添加知识条目
 * - searchKnowledge: 搜索知识
 * - getKnowledge: 获取知识详情
 * - deleteKnowledge: 删除知识
 * 
 * 所有工具通过调用 storageService 来实现知识的 CRUD 操作。
 */

import { z } from 'zod';
import { Tool, ToolCategory, ToolContext, ToolResult } from '../Tool';
import { getData, saveData } from '../../../services/storageService';

/**
 * 知识条目接口
 */
interface KnowledgeEntry {
  /** 唯一标识 */
  id: string;
  /** 知识标题 */
  title: string;
  /** 知识内容 */
  content: string;
  /** 知识类别 */
  category: string;
  /** 标签列表 */
  tags: string[];
  /** 来源 URL（可选） */
  sourceUrl?: string;
  /** 附件文件路径列表（可选） */
  attachments?: string[];
  /** 创建时间戳 */
  createdAt: number;
  /** 更新时间戳 */
  updatedAt: number;
  /** 创建者用户 ID */
  userId: string;
  /** 是否已归档 */
  isArchived: boolean;
}

/**
 * 添加知识的输入参数 Schema
 */
const AddKnowledgeInputSchema = z.object({
  /** 知识标题 */
  title: z.string().min(1, '标题不能为空').max(200, '标题过长'),
  /** 知识内容 */
  content: z.string().min(1, '内容不能为空').max(50000, '内容过长'),
  /** 知识类别（如：技术、笔记、资料等） */
  category: z.string().min(1, '类别不能为空'),
  /** 标签列表 */
  tags: z.array(z.string()).optional().default([]),
  /** 来源 URL（可选） */
  sourceUrl: z.string().url().optional(),
  /** 附件路径列表（可选） */
  attachments: z.array(z.string()).optional().default([])
});

/**
 * 添加知识条目工具
 * 在知识库中添加一个新的知识条目
 */
export const addKnowledgeTool: Tool<typeof AddKnowledgeInputSchema, KnowledgeEntry> = {
  name: 'addKnowledge',
  description: '添加一条新的知识条目。需要提供标题、内容和类别，可选提供标签、来源 URL 和附件。',
  inputSchema: AddKnowledgeInputSchema,
  category: ToolCategory.Knowledge,
  security: {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<KnowledgeEntry>> => {
    try {
      const entries = await getData<KnowledgeEntry[]>('knowledgeEntries', []);

      const now = Date.now();
      const newEntry: KnowledgeEntry = {
        id: generateId(),
        title: input.title,
        content: input.content,
        category: input.category,
        tags: input.tags,
        sourceUrl: input.sourceUrl,
        attachments: input.attachments,
        createdAt: now,
        updatedAt: now,
        userId: context.userId,
        isArchived: false
      };

      entries.push(newEntry);
      await saveData('knowledgeEntries', entries);

      return {
        success: true,
        data: newEntry,
        newMessages: [`知识条目"${input.title}"已成功添加`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['知识条目添加失败，请稍后重试']
      };
    }
  }
};

/**
 * 搜索知识的输入参数 Schema
 */
const SearchKnowledgeInputSchema = z.object({
  /** 搜索关键词（在标题和内容中搜索） */
  query: z.string().min(1, '搜索关键词不能为空').max(200, '关键词过长'),
  /** 按类别过滤 */
  category: z.string().optional(),
  /** 按标签过滤 */
  tag: z.string().optional(),
  /** 是否包含已归档的知识 */
  includeArchived: z.boolean().optional().default(false),
  /** 结果数量限制 */
  limit: z.number().min(1).max(100).optional().default(20)
});

/**
 * 搜索知识工具
 * 在知识库中搜索匹配的条目
 */
export const searchKnowledgeTool: Tool<typeof SearchKnowledgeInputSchema, KnowledgeEntry[]> = {
  name: 'searchKnowledge',
  description: '在知识库中搜索。根据关键词匹配标题和内容，支持按类别、标签过滤，可控制是否包含已归档知识。',
  inputSchema: SearchKnowledgeInputSchema,
  category: ToolCategory.Knowledge,
  security: {
    isReadOnly: true,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<KnowledgeEntry[]>> => {
    try {
      let entries = await getData<KnowledgeEntry[]>('knowledgeEntries', []);
      const queryLower = input.query.toLowerCase();

      // 关键词搜索（标题和内容）
      entries = entries.filter(entry =>
        entry.title.toLowerCase().includes(queryLower) ||
        entry.content.toLowerCase().includes(queryLower)
      );

      // 按类别过滤
      if (input.category) {
        entries = entries.filter(e => e.category === input.category);
      }

      // 按标签过滤
      if (input.tag) {
        entries = entries.filter(e => e.tags?.includes(input.tag));
      }

      // 是否包含已归档的知识
      if (!input.includeArchived) {
        entries = entries.filter(e => !e.isArchived);
      }

      // 限制结果数量
      const result = entries.slice(0, input.limit);

      return {
        success: true,
        data: result,
        newMessages: [`搜索"${input.query}"共找到 ${entries.length} 条结果，返回 ${result.length} 条`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['知识搜索失败，请稍后重试']
      };
    }
  }
};

/**
 * 获取知识详情的输入参数 Schema
 */
const GetKnowledgeInputSchema = z.object({
  /** 知识条目 ID */
  entryId: z.string().min(1, '知识 ID 不能为空')
});

/**
 * 获取知识详情工具
 * 根据 ID 获取单条知识条目的完整信息
 */
export const getKnowledgeTool: Tool<typeof GetKnowledgeInputSchema, KnowledgeEntry> = {
  name: 'getKnowledge',
  description: '获取知识详情。根据 ID 获取单条知识条目的完整信息，包括标题、内容、标签、来源等。',
  inputSchema: GetKnowledgeInputSchema,
  category: ToolCategory.Knowledge,
  security: {
    isReadOnly: true,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<KnowledgeEntry>> => {
    try {
      const entries = await getData<KnowledgeEntry[]>('knowledgeEntries', []);
      const entry = entries.find(e => e.id === input.entryId);

      if (!entry) {
        return {
          success: false,
          error: `未找到 ID 为 "${input.entryId}" 的知识条目`,
          newMessages: [`未找到指定的知识条目 "${input.entryId}"`]
        };
      }

      return {
        success: true,
        data: entry,
        newMessages: [`已获取知识条目：${entry.title}`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['知识详情获取失败，请稍后重试']
      };
    }
  }
};

/**
 * 删除知识的输入参数 Schema
 */
const DeleteKnowledgeInputSchema = z.object({
  /** 要删除的知识条目 ID */
  entryId: z.string().min(1, '知识 ID 不能为空'),
  /** 是否永久删除（否则仅归档） */
  permanent: z.boolean().optional().default(false)
});

/**
 * 删除知识工具
 * 删除或归档指定的知识条目
 */
export const deleteKnowledgeTool: Tool<typeof DeleteKnowledgeInputSchema, { deleted: boolean; entryId: string }> = {
  name: 'deleteKnowledge',
  description: '删除或归档知识条目。默认仅归档（可恢复），如果设置 permanent 为 true 则永久删除。此操作需要谨慎。',
  inputSchema: DeleteKnowledgeInputSchema,
  category: ToolCategory.Knowledge,
  security: {
    isReadOnly: false,
    isDestructive: true,
    isConcurrencySafe: false
  },
  execute: async (input, context): Promise<ToolResult<{ deleted: boolean; entryId: string }>> => {
    try {
      const entries = await getData<KnowledgeEntry[]>('knowledgeEntries', []);
      const entryIndex = entries.findIndex(e => e.id === input.entryId);

      if (entryIndex === -1) {
        return {
          success: false,
          error: `未找到 ID 为 "${input.entryId}" 的知识条目`,
          newMessages: [`未找到指定的知识条目 "${input.entryId}"`]
        };
      }

      const entry = entries[entryIndex];

      if (input.permanent) {
        // 永久删除
        entries.splice(entryIndex, 1);
        await saveData('knowledgeEntries', entries);

        return {
          success: true,
          data: { deleted: true, entryId: input.entryId },
          newMessages: [`知识条目"${entry.title}"已永久删除`]
        };
      } else {
        // 仅归档
        entries[entryIndex] = {
          ...entry,
          isArchived: true,
          updatedAt: Date.now()
        };
        await saveData('knowledgeEntries', entries);

        return {
          success: true,
          data: { deleted: false, entryId: input.entryId },
          newMessages: [`知识条目"${entry.title}"已归档`]
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['知识删除操作失败，请稍后重试']
      };
    }
  }
};

/**
 * 生成唯一 ID 的辅助函数
 */
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

/**
 * 知识模块工具数组
 * 用于批量注册到工具注册中心
 */
export const knowledgeTools: Tool[] = [
  addKnowledgeTool,
  searchKnowledgeTool,
  getKnowledgeTool,
  deleteKnowledgeTool
];
