/**
 * LLMMemorySummarizer — 基于 AIModelManager 的记忆摘要实现
 *
 * 所有方法 catch 错误返回安全 fallback，保证不抛异常。
 * 摘要和抽象走 AIModelManager（taskType: 'summarization' → Qwen2.5-7B）。
 * 矛盾检测用直接 fetch + JSON mode，保证输出一定是合法 JSON。
 */

import type { MemorySummarizer, MemoryLayer, ContradictionResult } from './MemorySummarizer';

// ─── SiliconFlow 直接调用配置 ─────────────────────────────

const SF_BASE_URL = import.meta.env.PROD ? '/lifeos/api/ai/siliconflow/chat/completions' : 'https://api.siliconflow.cn/v1/chat/completions';
const SF_MODEL = 'Qwen/Qwen2.5-7B-Instruct';

function getSiliconFlowKey(): string {
  // 优先从 AI_CONFIG 环境变量取
  try {
    const envKey = (globalThis as any).__sopSiliconFlowKey;
    if (envKey) return envKey;
  } catch { /* ignore */ }
  // 从 import.meta.env 取（Vite 环境变量）
  try {
    const env = (globalThis as any).importMetaEnv;
    if (env?.VITE_SILICONFLOW_API_KEY) return env.VITE_SILICONFLOW_API_KEY;
  } catch { /* ignore */ }
  return '';
}

/** 直接调 SiliconFlow API（带 JSON mode） */
async function sfJSONCall(systemPrompt: string, userPrompt: string): Promise<string | null> {
  const apiKey = getSiliconFlowKey();
  if (!apiKey) return null;

  const res = await fetch(SF_BASE_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: SF_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.1,
      max_tokens: 256,
      response_format: { type: 'json_object' },
    }),
  });

  if (!res.ok) return null;
  const data = await res.json();
  return data?.choices?.[0]?.message?.content?.trim() ?? null;
}

// ─── 升层抽象 prompt 模板 ────────────────────────────────

const ABSTRACTION_PROMPTS: Record<string, string> = {
  'observation->experience':
    '从以下对话片段中提取关键事实和要点，去除对话噪音（语气词、寒暄等），保留核心信息。输出1-2句话，不要加前缀。',
  'experience->pattern':
    '从以下经验记录中识别反复出现的模式或规律，用简洁的一句话描述用户的行为倾向或偏好。不要加前缀。',
  'pattern->model':
    '从以下行为模式中提炼对用户的核心认知或深层理解，形成1句洞察。不要加前缀。',
};

// ─── pin 意图关键词 ──────────────────────────────────────

const PIN_KEYWORDS = [
  '永远记住', '一定要记住', '千万别忘', '永远不要忘',
  '永久记住', '永远别忘了', '这个很重要别忘',
];

export class LLMMemorySummarizer implements MemorySummarizer {
  private ai: any; // AIModelManager (JS 文件，无 TS 类型)

  constructor(aiModelManager: any) {
    this.ai = aiModelManager;
  }

  async summarizeTurn(userMsg: string, response: string): Promise<string> {
    try {
      const result = await this.ai.callModel(
        [
          {
            role: 'system',
            content: '你是记忆摘要助手。用1-2句话概括对话要点：讨论了什么、决定了什么、用户情绪如何。只输出摘要，不要加前缀标签。',
          },
          {
            role: 'user',
            content: `用户说：${userMsg}\n\nAI回复：${response}`,
          },
        ],
        { taskType: 'summarization' },
      );
      const text = (result?.content ?? '').trim();
      return text || basicFallback(userMsg, response);
    } catch {
      return basicFallback(userMsg, response);
    }
  }

  async abstractForPromotion(
    content: string,
    fromLayer: MemoryLayer,
    toLayer: MemoryLayer,
  ): Promise<string> {
    const key = `${fromLayer}->${toLayer}`;
    const prompt = ABSTRACTION_PROMPTS[key];
    if (!prompt) return content + ' [未抽象]';

    try {
      const result = await this.ai.callModel(
        [
          { role: 'system', content: prompt },
          { role: 'user', content },
        ],
        { taskType: 'summarization' },
      );
      const text = (result?.content ?? '').trim();
      return text || content + ' [未抽象]';
    } catch {
      return content + ' [未抽象]';
    }
  }

  async detectContradiction(
    existingContent: string,
    newContent: string,
  ): Promise<ContradictionResult> {
    try {
      const text = await sfJSONCall(
        '你是记忆矛盾检测助手。判断两段记忆是否存在矛盾（态度转变、事实变更等）。\n' +
        '输出格式：\n' +
        '- 矛盾：{"contradiction":true,"merged":"合并后的记忆，保留时间线（如：用户曾经X，但后来Y）"}\n' +
        '- 不矛盾：{"contradiction":false}',
        `旧记忆：${existingContent}\n\n新记忆：${newContent}`,
      );
      if (!text) return { isContradiction: false };
      const parsed = JSON.parse(text);
      if (parsed.contradiction && parsed.merged) {
        return { isContradiction: true, mergedContent: parsed.merged };
      }
      return { isContradiction: false };
    } catch {
      return { isContradiction: false };
    }
  }

  detectPinIntent(userMessage: string): boolean {
    const msg = userMessage.toLowerCase();
    return PIN_KEYWORDS.some(kw => msg.includes(kw));
  }
}

// ─── fallback：简单截断 ──────────────────────────────────

function basicFallback(userMsg: string, response: string): string {
  return `${truncateAtSentence(userMsg, 200)} | ${truncateAtSentence(response, 150)}`;
}

/** 在 maxLen 范围内找最后一个句号位置截断，找不到就硬切 */
function truncateAtSentence(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const sub = text.substring(0, maxLen);
  const lastPunc = Math.max(
    sub.lastIndexOf('。'),
    sub.lastIndexOf('！'),
    sub.lastIndexOf('？'),
    sub.lastIndexOf('.'),
    sub.lastIndexOf('!'),
    sub.lastIndexOf('?'),
  );
  if (lastPunc > maxLen * 0.5) return sub.substring(0, lastPunc + 1);
  return sub + '…';
}
