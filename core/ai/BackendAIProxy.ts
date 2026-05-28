/**
 * BackendAIProxy.ts — 前端 AI 请求后端代理适配层
 *
 * 将 AIModelManager 的 API 调用从直接请求 DeepSeek API 改为请求本地后端代理。
 * 目的：保护 API Key 不在浏览器中暴露。
 *
 * 使用方式：
 *   import { backendAIProxy } from './BackendAIProxy';
 *   const result = await backendAIProxy.chat(messages, options);
 */

const BACKEND_URL = 'http://localhost:3030/api/ai/chat';

export interface AIProxyOptions {
  model?: string;
  stream?: boolean;
  tools?: any[];
  toolChoice?: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  provider?: string;
  signal?: AbortSignal;
  onChunk?: (chunk: string) => void;
}

export interface AIProxyResult {
  content: string;
  toolCalls: any[];
  finishReason: string;
  usage: any;
  model: string;
  reasoning_content?: string;
}

class BackendAIProxy {
  /**
   * 代理 AI 对话请求到后端
   */
  async chat(messages: Array<{ role: string; content: any }>, options: AIProxyOptions = {}): Promise<AIProxyResult> {
    const {
      model = 'deepseek-v4-flash',
      stream = false,
      tools,
      toolChoice,
      temperature,
      maxTokens,
      topP,
      provider,
      signal,
      onChunk,
    } = options;

    const requestBody: Record<string, any> = {
      messages,
      model,
      stream,
      provider,
    };
    if (temperature !== undefined) requestBody.temperature = temperature;
    if (maxTokens !== undefined) requestBody.maxTokens = maxTokens;
    if (topP !== undefined) requestBody.topP = topP;
    if (tools && tools.length > 0) {
      requestBody.tools = tools;
      requestBody.toolChoice = toolChoice || 'auto';
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 120000);

    // 合并外部 signal
    if (signal) {
      signal.addEventListener('abort', () => controller.abort());
    }

    try {
      const response = await fetch(BACKEND_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`AI proxy error: ${errorData.error || response.statusText}`);
      }

      // 流式响应
      if (stream && response.body) {
        return await this.parseStreamResponse(response, onChunk);
      }

      // 非流式响应
      const data = await response.json();
      const result = data.data || data;
      return this.normalizeResponse(result, model);
    } catch (error: any) {
      if (error.name === 'AbortError') {
        throw new Error('AI proxy request timeout');
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * 解析流式 SSE 响应
   */
  private async parseStreamResponse(
    response: Response,
    onChunk?: (chunk: string) => void
  ): Promise<AIProxyResult> {
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let fullContent = '';
    let reasoningContent = '';
    const toolCalls: any[] = [];
    let finishReason = 'stop';

    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6).trim();
        if (data === '[DONE]') continue;

        try {
          const parsed = JSON.parse(data);
          const delta = parsed.choices?.[0]?.delta;
          if (!delta) continue;

          if (delta.content) {
            fullContent += delta.content;
            onChunk?.(delta.content);
          }
          if (delta.reasoning_content) {
            reasoningContent += delta.reasoning_content;
          }
          if (delta.tool_calls) {
            for (const tc of delta.tool_calls) {
              const existing = toolCalls.find(t => t.index === tc.index);
              if (existing) {
                if (tc.function?.arguments) existing.function.arguments += tc.function.arguments;
                if (tc.id) existing.id = tc.id;
              } else {
                toolCalls.push({ ...tc, index: tc.index });
              }
            }
          }
          if (parsed.choices?.[0]?.finish_reason) {
            finishReason = parsed.choices[0].finish_reason;
          }
        } catch {
          // skip malformed chunks
        }
      }
    }

    return {
      content: fullContent,
      toolCalls,
      finishReason,
      usage: null,
      model: '',
      reasoning_content: reasoningContent || undefined,
    };
  }

  /**
   * 标准化非流式响应
   */
  private normalizeResponse(data: any, defaultModel: string): AIProxyResult {
    const choice = data.choices?.[0];
    return {
      content: choice?.message?.content || '',
      toolCalls: choice?.message?.tool_calls || [],
      finishReason: choice?.finish_reason || 'stop',
      usage: data.usage || null,
      model: data.model || defaultModel,
      reasoning_content: choice?.message?.reasoning_content,
    };
  }
}

export const backendAIProxy = new BackendAIProxy();
