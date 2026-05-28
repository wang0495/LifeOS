/**
 * WebSearchTools.ts - 网页搜索工具
 *
 * 通过后端 Tavily 代理提供网页搜索和内容提取能力。
 * - webSearch: 搜索互联网获取实时信息
 * - webExtract: 提取指定 URL 的网页内容
 */

import { z } from 'zod';
import { Tool, ToolCategory, ToolContext, ToolResult } from '../Tool';
import { sessionManager } from '../../../auth/SessionManager';

/** 后端 API 地址 */
const API_BASE_URL = 'http://localhost:3030/api';

/** 获取当前用户的认证 token */
function getAuthToken(): string | null {
  const session = sessionManager.getSession();
  return session?.token ?? null;
}

/** 封装带鉴权的后端请求 */
async function fetchBackend(path: string, body: Record<string, unknown>): Promise<any> {
  const token = getAuthToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Backend ${path} returned ${response.status}: ${text}`);
    }

    return response.json();
  } catch (error: any) {
    clearTimeout(timer);
    if (error.name === 'AbortError') {
      throw new Error('请求超时（15秒），后端服务可能未启动');
    }
    if (error.message?.includes('Failed to fetch') || error.message?.includes('NetworkError') || error.message?.includes('fetch failed')) {
      throw new Error('无法连接后端服务（localhost:3030），请确认后端已启动');
    }
    throw error;
  }
}

// ==================== webSearch ====================

const WebSearchInputSchema = z.object({
  /** 搜索关键词 */
  query: z.string().min(1, '搜索关键词不能为空').max(500, '关键词过长'),
  /** 搜索深度：basic 快速，advanced 深入 */
  search_depth: z.enum(['basic', 'advanced']).optional().default('basic'),
  /** 搜索主题：general 通用，news 新闻 */
  topic: z.enum(['general', 'news']).optional().default('general'),
  /** 最多返回结果数 */
  max_results: z.number().min(1).max(10).optional().default(5),
});

/** 搜索结果条目 */
interface SearchResultItem {
  title: string;
  url: string;
  content: string;
  score: number;
}

/** 搜索结果 */
interface WebSearchOutput {
  answer: string;
  results: SearchResultItem[];
  query: string;
}

/**
 * 网页搜索工具
 * 让 AI 能够搜索互联网获取实时信息
 */
export const webSearchTool: Tool<typeof WebSearchInputSchema, WebSearchOutput> = {
  name: 'webSearch',
  description:
    '搜索互联网获取实时信息。支持通用搜索和新闻搜索。当用户问到需要最新信息、实时数据、新闻资讯或你不了解的知识时使用此工具。',
  inputSchema: WebSearchInputSchema,
  category: ToolCategory.Search,
  security: {
    isReadOnly: true,
    isDestructive: false,
    isConcurrencySafe: true,
  },
  execute: async (input, _context): Promise<ToolResult<WebSearchOutput>> => {
    try {
      const res = await fetchBackend('/websearch/search', {
        query: input.query,
        search_depth: input.search_depth,
        topic: input.topic,
        max_results: input.max_results,
        include_answer: true,
        include_raw_content: false,
      });

      if (!res.success) {
        return {
          success: false,
          error: res.message || '搜索请求失败',
          newMessages: [`网页搜索"${input.query}"失败：${res.message || '未知错误'}`],
        };
      }

      const data: WebSearchOutput = res.data;
      const count = data.results?.length || 0;

      // 构造给 AI 的摘要消息
      let summary = `搜索"${input.query}"返回 ${count} 条结果。`;
      if (data.answer) {
        summary += `\nAI 摘要：${data.answer}`;
      }

      return {
        success: true,
        data,
        newMessages: [summary],
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['网页搜索失败，请稍后重试'],
      };
    }
  },
};

// ==================== webExtract ====================

const WebExtractInputSchema = z.object({
  /** 要提取内容的 URL 列表 */
  urls: z.array(z.string().url()).min(1, '至少提供一个 URL').max(10, '最多 10 个 URL'),
});

/** 提取结果 */
interface ExtractResultItem {
  url: string;
  raw_content: string;
}

interface WebExtractOutput {
  results: ExtractResultItem[];
  failed_urls: string[];
}

/**
 * 网页内容提取工具
 * 从指定 URL 提取文本内容
 */
export const webExtractTool: Tool<typeof WebExtractInputSchema, WebExtractOutput> = {
  name: 'webExtract',
  description:
    '从指定 URL 提取网页文本内容。当搜索结果中的内容不够详细，或用户指定了某个链接需要读取内容时使用。',
  inputSchema: WebExtractInputSchema,
  category: ToolCategory.Search,
  security: {
    isReadOnly: true,
    isDestructive: false,
    isConcurrencySafe: true,
  },
  execute: async (input, _context): Promise<ToolResult<WebExtractOutput>> => {
    try {
      const res = await fetchBackend('/websearch/extract', {
        urls: input.urls,
        extract_depth: 'basic',
      });

      if (!res.success) {
        return {
          success: false,
          error: res.message || '内容提取失败',
          newMessages: [`网页内容提取失败：${res.message || '未知错误'}`],
        };
      }

      const data: WebExtractOutput = res.data;
      const successCount = data.results?.filter((r: ExtractResultItem) => r.raw_content).length || 0;

      return {
        success: true,
        data,
        newMessages: [
          `成功提取 ${successCount} 个网页内容` +
            (data.failed_urls?.length ? `，${data.failed_urls.length} 个失败` : ''),
        ],
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['网页内容提取失败，请稍后重试'],
      };
    }
  },
};

/**
 * 网页搜索模块工具数组
 */
export const webSearchTools: Tool[] = [webSearchTool, webExtractTool];
