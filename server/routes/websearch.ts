/**
 * Tavily 网页搜索 API 代理路由
 *
 * 后端代理 Tavily API，避免 API key 暴露给前端。
 * 提供 search 和 extract 两个接口。
 */

import express from 'express';
import { optionalAuth } from '../middleware/auth';
import { successResponse, errorResponse } from '../utils/response.utils';

const router = express.Router();

const TAVILY_API_URL = 'https://api.tavily.com';

/** 搜索请求参数 */
interface SearchRequest {
  query: string;
  search_depth?: 'basic' | 'advanced';
  topic?: 'general' | 'news';
  max_results?: number;
  include_answer?: boolean;
  include_raw_content?: boolean;
}

/** 提取请求参数 */
interface ExtractRequest {
  urls: string[];
  extract_depth?: 'basic' | 'advanced';
}

/**
 * POST /search
 * 代理 Tavily 搜索
 */
router.post('/search', optionalAuth, async (req, res) => {
  try {
    const apiKey = process.env.TAVILY_API_KEY;
    if (!apiKey) {
      return res.status(500).json(errorResponse('Tavily API key not configured'));
    }

    const body: SearchRequest = req.body;

    if (!body.query || body.query.trim().length === 0) {
      return res.status(400).json(errorResponse('query is required'));
    }

    const requestBody: Record<string, any> = {
      api_key: apiKey,
      query: body.query,
      search_depth: body.search_depth || 'basic',
      topic: body.topic || 'general',
      max_results: Math.min(Math.max(body.max_results || 5, 1), 10),
      include_answer: body.include_answer !== false,
      include_raw_content: body.include_raw_content || false,
    };

    console.log(`[WebSearch] Searching: "${body.query}" (depth=${requestBody.search_depth})`);

    const response = await fetch(`${TAVILY_API_URL}/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[WebSearch] Tavily API error:', errorText);
      return res.status(response.status).json(errorResponse(`Search failed: ${errorText}`));
    }

    const data = await response.json();

    return res.json(successResponse({
      answer: data.answer || '',
      results: (data.results || []).map((r: any) => ({
        title: r.title,
        url: r.url,
        content: r.content,
        raw_content: r.raw_content || null,
        score: r.score,
      })),
      query: body.query,
    }));
  } catch (error) {
    console.error('[WebSearch] Search failed:', error);
    return res.status(500).json(errorResponse('Web search failed'));
  }
});

/**
 * POST /extract
 * 代理 Tavily 网页内容提取
 */
router.post('/extract', optionalAuth, async (req, res) => {
  try {
    const apiKey = process.env.TAVILY_API_KEY;
    if (!apiKey) {
      return res.status(500).json(errorResponse('Tavily API key not configured'));
    }

    const body: ExtractRequest = req.body;

    if (!body.urls || !Array.isArray(body.urls) || body.urls.length === 0) {
      return res.status(400).json(errorResponse('urls is required and must be a non-empty array'));
    }

    const requestBody: Record<string, any> = {
      api_key: apiKey,
      urls: body.urls.slice(0, 10),
      extract_depth: body.extract_depth || 'basic',
    };

    console.log(`[WebSearch] Extracting ${requestBody.urls.length} URLs`);

    const response = await fetch(`${TAVILY_API_URL}/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[WebSearch] Tavily extract error:', errorText);
      return res.status(response.status).json(errorResponse(`Extract failed: ${errorText}`));
    }

    const data = await response.json();

    return res.json(successResponse({
      results: (data.results || []).map((r: any) => ({
        url: r.url,
        raw_content: r.raw_content || '',
      })),
      failed_urls: data.failed_urls || [],
    }));
  } catch (error) {
    console.error('[WebSearch] Extract failed:', error);
    return res.status(500).json(errorResponse('Web content extraction failed'));
  }
});

export default router;
