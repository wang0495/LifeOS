/**
 * VisionAnalyzer.ts — 灵犀视觉分析（Qwen3-VL）
 * 从 lingxi_qwenpaw/api.py 的 _analyze_image 移植
 *
 * 通过 SiliconFlow API 调用 Qwen3-VL 模型分析图片
 */

import { getLocalStorageItem, setLocalStorageItem } from '../../../services/storageService';

export interface VisionConfig {
  apiURL: string;
  apiKey: string;
  model: string;
}

const DEFAULT_CONFIG: VisionConfig = {
  apiURL: import.meta.env.PROD ? '/lifeos/api/ai/siliconflow/chat/completions' : 'https://api.siliconflow.cn/v1/chat/completions',
  apiKey: '',
  model: 'Qwen/Qwen3-VL-8B-Instruct',
};

export class VisionAnalyzer {
  private config: VisionConfig;

  constructor(config?: Partial<VisionConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };

    // 尝试从 localStorage 读取 API Key
    if (!this.config.apiKey && typeof localStorage !== 'undefined') {
      this.config.apiKey = getLocalStorageItem<string>('sop_vision_api_key', '');
    }
  }

  /** 分析 base64 图片 */
  async analyzeImage(imageBase64: string, userMessage: string = ''): Promise<string> {
    if (!this.config.apiKey) {
      return '[视觉分析未配置 API Key]';
    }

    const normalized = this.normalizeImage(imageBase64);
    if (!normalized) return '[图片解码失败，无法分析]';

    const prompt = userMessage
      ? `用户说：${userMessage}\n\n请结合图片内容回答用户的问题。`
      : '请详细描述这张图片的内容。如果图片中有文字，请完整提取。';

    try {
      const response = await fetch(this.config.apiURL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.config.model,
          messages: [{
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: normalized } },
              { type: 'text', text: prompt },
            ],
          }],
          max_tokens: 1024,
        }),
      });

      if (!response.ok) {
        return `[图片分析请求失败: ${response.status}]`;
      }

      const data = await response.json();
      return data.choices?.[0]?.message?.content ?? '[图片分析无返回]';
    } catch (e) {
      return `[图片分析失败：${e instanceof Error ? e.message : String(e)}]`;
    }
  }

  /** 检查是否已配置 */
  isAvailable(): boolean {
    return !!this.config.apiKey;
  }

  /** 设置 API Key */
  setApiKey(key: string): void {
    this.config.apiKey = key;
    if (typeof localStorage !== 'undefined') {
      setLocalStorageItem('sop_vision_api_key', key);
    }
  }

  /** 归一化 base64 图片（浏览器端用 Canvas） */
  private normalizeImage(imageBase64: string): string | null {
    try {
      // 如果已经有 data URI 前缀，直接返回（浏览器环境由 fetch/Canvas 处理）
      if (imageBase64.startsWith('data:')) {
        return imageBase64;
      }
      // 假设是纯 base64，加上前缀
      return `data:image/jpeg;base64,${imageBase64}`;
    } catch {
      return null;
    }
  }
}

// ─── 语音转写（SenseVoice） ──────────────────────────────

export interface STTConfig {
  apiURL: string;
  apiKey: string;
  model: string;
}

const DEFAULT_STT_CONFIG: STTConfig = {
  apiURL: import.meta.env.PROD ? '/lifeos/api/ai/siliconflow/audio/transcriptions' : 'https://api.siliconflow.cn/v1/audio/transcriptions',
  apiKey: '',
  model: 'FunAudioLLM/SenseVoiceSmall',
};

export class VoiceTranscriber {
  private config: STTConfig;

  constructor(config?: Partial<STTConfig>) {
    this.config = { ...DEFAULT_STT_CONFIG, ...config };

    if (!this.config.apiKey && typeof localStorage !== 'undefined') {
      this.config.apiKey = getLocalStorageItem<string>('sop_stt_api_key', '');
    }
  }

  /** 转写音频 Blob */
  async transcribe(audioBlob: Blob): Promise<string> {
    if (!this.config.apiKey) {
      return '[语音转写未配置 API Key]';
    }

    try {
      const formData = new FormData();
      formData.append('model', this.config.model);
      formData.append('file', audioBlob, 'audio.wav');

      const response = await fetch(this.config.apiURL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.apiKey}`,
        },
        body: formData,
      });

      if (!response.ok) {
        return `[语音转写请求失败: ${response.status}]`;
      }

      const data = await response.json();
      return data.text ?? '[语音转写无返回]';
    } catch (e) {
      return `[语音转写失败：${e instanceof Error ? e.message : String(e)}]`;
    }
  }

  isAvailable(): boolean {
    return !!this.config.apiKey;
  }

  setApiKey(key: string): void {
    this.config.apiKey = key;
    if (typeof localStorage !== 'undefined') {
      setLocalStorageItem('sop_stt_api_key', key);
    }
  }
}
