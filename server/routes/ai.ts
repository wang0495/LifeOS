/**
 * AI 透明代理路由 — 将前端 AI 请求原样转发到目标 API
 *
 * 设计原则：
 * - 透明代理：前端发送什么就转发什么，只替换 Authorization header
 * - AIModelManager 零修改：只需把 baseURL 指向本地后端即可
 * - 支持流式/非流式、工具调用、所有 OpenAI 兼容参数
 *
 * 路由：
 *   /api/ai/deepseek/chat/completions  → https://api.deepseek.com/chat/completions
 *   /api/ai/siliconflow/chat/completions  → https://api.siliconflow.cn/v1/chat/completions
 */

import { Router, Request, Response } from 'express';

const router = Router();

// API 提供商配置（Key 只存在后端）
const PROVIDERS: Record<string, { baseURL: string; envKey: string }> = {
  deepseek: {
    baseURL: 'https://api.deepseek.com',
    envKey: 'VITE_DEEPSEEK_API_KEY',
  },
  siliconflow: {
    baseURL: 'https://api.siliconflow.cn/v1',
    envKey: 'VITE_SILICONFLOW_API_KEY',
  },
  openai: {
    baseURL: 'https://api.openai.com/v1',
    envKey: 'VITE_OPENAI_API_KEY',
  },
};

// 使用中间件捕获所有子路由
router.use((req: Request, res: Response) => {
  // 从 URL 中提取 provider 和 subpath: /api/ai/:provider/:subpath...
  const urlParts = req.originalUrl.replace(/^\/api\/ai\//, '').split('/');
  const provider = urlParts[0];
  const subPath = urlParts.slice(1).join('/');

  const providerConfig = PROVIDERS[provider];

  if (!providerConfig) {
    res.status(400).json({ error: { message: `Unknown provider: ${provider}` } });
    return;
  }

  const apiKey = process.env[providerConfig.envKey] || '';
  if (!apiKey) {
    res.status(500).json({ error: { message: `API key not configured for ${provider}` } });
    return;
  }

  // 构建目标 URL
  const targetURL = subPath
    ? `${providerConfig.baseURL}/${subPath}`
    : providerConfig.baseURL;

  proxyRequest(req, res, targetURL, apiKey);
});

async function proxyRequest(req: Request, res: Response, targetURL: string, apiKey: string) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 180000);

    const isStream = req.body?.stream === true;

    const response = await fetch(targetURL, {
      method: req.method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : JSON.stringify(req.body),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      res.status(response.status).json(errorData);
      return;
    }

    // 流式响应：透传 SSE
    if (isStream && response.body) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          res.write(chunk);
        }
      } catch {
        // Client disconnected
      }
      res.end();
      return;
    }

    // 非流式响应
    const data = await response.json();
    res.json(data);
  } catch (error: any) {
    if (error.name === 'AbortError') {
      res.status(504).json({ error: { message: 'AI API request timeout' } });
      return;
    }
    res.status(500).json({ error: { message: `AI proxy failed: ${error.message}` } });
  }
}

export default router;
