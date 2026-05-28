/**
 * AutoDiaryRecorder.ts - AI回答自动记录日记
 *
 * 功能说明：
 * - 监听 PostAIResponse 事件
 * - 当用户配置了自动日记功能时，将 AI 对话摘要自动记录到日记
 * - 支持根据对话内容自动提取情绪标签和关键词
 *
 * 使用场景：
 * - 用户与 AI 进行了有意义的对话，希望自动保存对话要点
 * - 系统自动分析对话情感，生成情绪记录
 *
 * @module core/hooks/builtins
 */

import { HookEngine } from '../HookEngine';
import { HookInput, HookContext, HookResult } from '../types';
import { getData, saveData } from '../../../services/storageService';

/**
 * 用户自动日记配置
 */
interface AutoDiaryConfig {
  /** 是否启用自动日记 */
  enabled: boolean;
  /** 自动记录的模式：'summary'（摘要）| 'full'（完整内容）| 'emotion_only'（仅情绪） */
  mode: 'summary' | 'full' | 'emotion_only';
  /** 是否包含情绪分析 */
  includeEmotion: boolean;
  /** 对话摘要的最大长度 */
  maxSummaryLength: number;
  /** 自动日记的标签 */
  tags: string[];
}

/**
 * AI 对话记录的数据结构
 */
interface AIConversationRecord {
  /** 对话 ID */
  conversationId: string;
  /** 用户输入 */
  userPrompt: string;
  /** AI 响应 */
  aiResponse: string;
  /** 对话时间戳 */
  timestamp: number;
  /** 提取的摘要（可选） */
  summary?: string;
  /** 检测到的情绪类型（可选） */
  detectedEmotion?: string;
  /** 情绪强度（可选） */
  emotionIntensity?: number;
}

/**
 * 日记条目数据结构
 */
interface DiaryEntry {
  id: string;
  date: string;
  isToday: boolean;
  hasDiary: boolean;
  diaryList: string;
  timeDesign: string;
  fullDate: string;
  content?: string;
  createdAt: number;
  updatedAt: number;
  emotionType?: string;
  emotionIntensity?: number;
  emotionTriggers?: string[];
  emotionNotes?: string;
  tags?: string[];
}

/**
 * 从用户配置中获取自动日记设置
 *
 * @returns 自动日记配置
 */
async function getAutoDiaryConfig(): Promise<AutoDiaryConfig> {
  try {
    // 尝试从用户配置中读取自动日记设置
    const userConfig = await getData<{ autoDiary?: AutoDiaryConfig } | null>('userHookConfig', null);

    // 默认配置
    const defaultConfig: AutoDiaryConfig = {
      enabled: false,
      mode: 'summary',
      includeEmotion: true,
      maxSummaryLength: 500,
      tags: ['AI对话', '自动记录']
    };

    // 合并用户配置
    if (userConfig?.autoDiary) {
      return {
        ...defaultConfig,
        ...userConfig.autoDiary
      };
    }

    return defaultConfig;
  } catch (error) {
    console.error('[AutoDiaryRecorder] 获取自动日记配置失败:', error);
    return {
      enabled: false,
      mode: 'summary',
      includeEmotion: true,
      maxSummaryLength: 500,
      tags: ['AI对话', '自动记录']
    };
  }
}

/**
 * 简单摘要提取函数
 * 从对话内容中提取关键信息生成摘要
 *
 * @param userPrompt - 用户输入
 * @param aiResponse - AI 响应
 * @param maxLength - 最大摘要长度
 * @returns 摘要文本
 */
function extractSummary(userPrompt: string, aiResponse: string, maxLength: number = 500): string {
  // 简单的摘要提取策略：
  // 1. 取用户输入的前半部分
  // 2. 取 AI 响应的关键结论
  // 3. 拼接并截断

  const parts: string[] = [];

  // 添加用户输入要点
  if (userPrompt) {
    const promptSummary = userPrompt.length > 100
      ? userPrompt.substring(0, 100) + '...'
      : userPrompt;
    parts.push(`用户：${promptSummary}`);
  }

  // 添加 AI 响应的前几句
  if (aiResponse) {
    const responseLines = aiResponse.split(/[。！？\n]/).filter(line => line.trim());
    const keyPoints = responseLines.slice(0, 3).join('。');
    const responseSummary = keyPoints.length > maxLength / 2
      ? keyPoints.substring(0, maxLength / 2) + '...'
      : keyPoints;
    parts.push(`AI：${responseSummary}`);
  }

  const summary = parts.join('\n');

  // 根据 maxLength 截断
  if (summary.length > maxLength) {
    return summary.substring(0, maxLength) + '...';
  }

  return summary;
}

/**
 * 简单的情绪检测函数
 * 基于关键词匹配检测对话情绪
 *
 * @param content - 对话内容
 * @returns 情绪类型和强度
 */
function detectEmotion(content: string): { type: string; intensity: number } {
  // 情绪关键词映射
  const emotionKeywords: Record<string, { keywords: string[]; baseIntensity: number }> = {
    'happy': {
      keywords: ['开心', '高兴', '快乐', '很好', '太棒了', '感谢', '完美', ' excellent', 'great'],
      baseIntensity: 4
    },
    'calm': {
      keywords: ['平静', '放松', '不错', '还好', ' calm', 'relaxed'],
      baseIntensity: 3
    },
    'confident': {
      keywords: ['有信心', '确定', '相信', '一定能', ' confident', 'sure'],
      baseIntensity: 4
    },
    'grateful': {
      keywords: ['感谢', '谢谢', '感激', ' grateful', 'thanks'],
      baseIntensity: 4
    },
    'focused': {
      keywords: ['专注', '集中', '明白了', '懂了', ' focused', 'concentrate'],
      baseIntensity: 3
    },
    'tired': {
      keywords: ['累了', '困了', '疲惫', '没精神', ' tired', 'exhausted'],
      baseIntensity: 3
    },
    'anxious': {
      keywords: ['担心', '焦虑', '紧张', '害怕', '不安', ' anxious', 'worried', 'nervous'],
      baseIntensity: 4
    },
    'frustrated': {
      keywords: ['沮丧', '失望', '受挫', ' frustrated', 'disappointed'],
      baseIntensity: 4
    },
    'angry': {
      keywords: ['生气', '愤怒', '恼火', '烦躁', ' angry', 'mad'],
      baseIntensity: 5
    },
    'sad': {
      keywords: ['难过', '伤心', '悲伤', '失落', ' sad', 'unhappy'],
      baseIntensity: 4
    }
  };

  let detectedEmotion = 'neutral';
  let maxMatchCount = 0;
  let maxIntensity = 3;

  // 遍历情绪类型，统计匹配次数
  for (const [emotion, config] of Object.entries(emotionKeywords)) {
    let matchCount = 0;
    for (const keyword of config.keywords) {
      if (content.includes(keyword)) {
        matchCount++;
      }
    }
    if (matchCount > maxMatchCount) {
      maxMatchCount = matchCount;
      detectedEmotion = emotion;
      maxIntensity = config.baseIntensity;
    }
  }

  // 根据匹配次数调整强度
  if (maxMatchCount === 0) {
    return { type: 'neutral', intensity: 3 };
  }

  const intensity = Math.min(5, Math.max(1, maxIntensity + Math.floor(maxMatchCount / 2)));

  return { type: detectedEmotion, intensity };
}

/**
 * 格式化日期为日记系统所需的格式
 *
 * @param date - 日期对象
 * @returns 格式化后的日期信息
 */
function formatDiaryDate(date: Date): {
  dateStr: string;      // MM/DD format
  fullDateStr: string;  // YYYY年MM月DD日 format
  diaryId: string;      // diary-YYYY-MM-DD format
} {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();

  return {
    dateStr: `${month.toString().padStart(2, '0')}/${day.toString().padStart(2, '0')}`,
    fullDateStr: `${year}年${month}月${day}日`,
    diaryId: `diary-${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`
  };
}

/**
 * 自动日记记录处理函数
 *
 * @param input - Hook 输入数据
 * @param context - Hook 执行上下文
 * @returns Hook 执行结果
 */
async function handleAutoDiaryRecord(
  input: HookInput,
  context: HookContext
): Promise<HookResult> {
  const startTime = Date.now();

  try {
    // 1. 获取用户自动日记配置
    const config = await getAutoDiaryConfig();

    // 如果未启用自动日记，直接返回
    if (!config.enabled) {
      return {
        id: 'auto-diary-recorder',
        success: true,
        output: { recorded: false, reason: 'disabled' },
        executionTime: Date.now() - startTime
      };
    }

    // 2. 从 input 中提取对话信息
    const userPrompt = input.aiPrompt || '';
    const aiResponse = input.aiResponse || '';

    // 如果没有有效对话内容，跳过
    if (!userPrompt && !aiResponse) {
      return {
        id: 'auto-diary-recorder',
        success: true,
        output: { recorded: false, reason: 'no_content' },
        executionTime: Date.now() - startTime
      };
    }

    // 3. 根据配置决定记录模式
    let diaryContent = '';
    const emotionConfig = config.includeEmotion ? detectEmotion(userPrompt + aiResponse) : null;

    switch (config.mode) {
      case 'full':
        // 完整内容模式：记录完整对话
        diaryContent = `【AI对话记录】\n\n用户：${userPrompt}\n\nAI：${aiResponse}`;
        break;

      case 'emotion_only':
        // 仅情绪模式：只记录情绪分析
        if (emotionConfig) {
          diaryContent = `【情绪记录】\n\n检测到情绪：${emotionConfig.type}\n情绪强度：${emotionConfig.intensity}/5\n\n对话内容摘要：${extractSummary(userPrompt, aiResponse, config.maxSummaryLength)}`;
        }
        break;

      case 'summary':
      default:
        // 摘要模式（默认）
        const summary = extractSummary(userPrompt, aiResponse, config.maxSummaryLength);
        diaryContent = `【AI对话摘要】\n\n${summary}`;
        if (emotionConfig && emotionConfig.type !== 'neutral') {
          diaryContent += `\n\n情绪状态：${emotionConfig.type}（${emotionConfig.intensity}/5）`;
        }
        break;
    }

    // 4. 获取现有日记或创建新的
    const today = new Date();
    const { dateStr, fullDateStr, diaryId } = formatDiaryDate(today);

    // 读取现有日记条目列表
    const existingEntries = await getData<DiaryEntry[]>('diaryEntries', []);

    // 查找今天是否已有日记
    const existingEntryIndex = existingEntries.findIndex(e => e.id === diaryId);
    const existingEntry = existingEntryIndex >= 0 ? existingEntries[existingEntryIndex] : null;

    // 5. 构建日记内容
    let finalContent: string;
    if (existingEntry?.content) {
      // 如果已有日记，追加到现有内容后面
      finalContent = `${existingEntry.content}\n\n---\n\n${diaryContent}`;
    } else {
      finalContent = diaryContent;
    }

    // 6. 构建更新后的日记条目
    const updatedEntry: DiaryEntry = {
      id: diaryId,
      date: dateStr,
      isToday: false, // 由前端组件实时计算
      hasDiary: true,
      diaryList: existingEntry?.diaryList || '',
      timeDesign: existingEntry?.timeDesign || '',
      fullDate: fullDateStr,
      content: finalContent,
      createdAt: existingEntry?.createdAt || Date.now(),
      updatedAt: Date.now(),
      // 情绪相关数据
      emotionType: emotionConfig?.type || existingEntry?.emotionType,
      emotionIntensity: emotionConfig?.intensity as 1 | 2 | 3 | 4 | 5 || existingEntry?.emotionIntensity,
      emotionTriggers: existingEntry?.emotionTriggers || ['AI对话'],
      emotionNotes: existingEntry?.emotionNotes,
      // 合并标签
      tags: [...new Set([...(existingEntry?.tags || []), ...config.tags])]
    };

    // 7. 保存更新后的日记
    let updatedEntries: DiaryEntry[];
    if (existingEntryIndex >= 0) {
      updatedEntries = [...existingEntries];
      updatedEntries[existingEntryIndex] = updatedEntry;
    } else {
      updatedEntries = [...existingEntries, updatedEntry];
    }

    await saveData('diaryEntries', updatedEntries);

    console.log(`[AutoDiaryRecorder] 已自动记录日记到 ${fullDateStr}，模式：${config.mode}`);

    return {
      id: 'auto-diary-recorder',
      success: true,
      output: {
        recorded: true,
        diaryId,
        date: fullDateStr,
        mode: config.mode,
        emotion: emotionConfig,
        wordCount: diaryContent.length
      },
      executionTime: Date.now() - startTime
    };
  } catch (error) {
    console.error('[AutoDiaryRecorder] 自动记录日记失败:', error);

    return {
      id: 'auto-diary-recorder',
      success: false,
      error: error instanceof Error ? error.message : String(error),
      executionTime: Date.now() - startTime
    };
  }
}

/**
 * 注册 AI 回答自动记录日记的 Hook
 *
 * 调用此函数将注册一个监听 PostAIResponse 事件的回调 Hook。
 * 当 AI 生成响应后，如果用户启用了自动日记功能，系统会自动将对话摘要记录到日记。
 *
 * @example
 * // 在应用初始化时调用
 * import { registerAutoDiaryRecorderHook } from './builtins/AutoDiaryRecorder';
 * registerAutoDiaryRecorderHook();
 */
export function registerAutoDiaryRecorderHook(): void {
  const engine = HookEngine.getInstance();

  // 注册回调 Hook，监听 PostAIResponse 事件
  // 使用 '*' 作为 matcher，匹配所有 AI 响应
  engine.registerCallbackHook(
    'PostAIResponse',  // 事件类型：AI 响应后
    '*',              // 匹配器：匹配所有
    handleAutoDiaryRecord
  );

  console.log('[AutoDiaryRecorder] AI回答自动记录日记 Hook 已注册');
}

// 默认导出注册函数
export default registerAutoDiaryRecorderHook;
