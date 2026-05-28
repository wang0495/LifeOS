/**
 * DiaryTools.ts - 日记模块工具
 * 
 * 定义日记管理的 1 个核心 AI 工具：
 * - writeDiary: 写日记
 * 
 * 工具通过调用 storageService 的 getData/saveData 来实现日记的读写功能。
 */

import { z } from 'zod';
import { Tool, ToolCategory, ToolContext, ToolResult } from '../Tool';
import { getData, saveData } from '../../../services/storageService';
import { DiaryEntry } from '../../../types';

/**
 * 写日记的输入参数 Schema
 */
const WriteDiaryInputSchema = z.object({
  /** 日记内容（可选，不传时根据情绪信息自动生成） */
  content: z.string().max(50000, '日记内容过长').optional().default(''),
  /** 日记日期（可选，默认为今天，格式：YYYY-MM-DD） */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式无效，应为 YYYY-MM-DD').optional(),
  /** 情绪类型（可选） */
  emotionType: z.enum([
    'happy', 'calm', 'confident', 'grateful', 'neutral',
    'focused', 'tired', 'anxious', 'frustrated', 'angry', 'sad'
  ]).optional(),
  /** 情绪强度（可选，1-5，超出范围自动 clamp） */
  emotionIntensity: z.number().min(1).max(10).int().optional().transform(v => v ? Math.min(v, 5) : v),
  /** 情绪触发因素（可选） */
  emotionTriggers: z.array(z.string()).optional().default([]),
  /** 情绪备注（可选） */
  emotionNotes: z.string().max(2000).optional(),
  /** 日记标签（可选） */
  tags: z.array(z.string()).optional().default([])
});

/**
 * 写日记工具
 * 创建或更新指定日期的日记条目
 */
export const writeDiaryTool: Tool<typeof WriteDiaryInputSchema, DiaryEntry> = {
  name: 'writeDiary',
  description: '写一篇日记。可以提供日记内容，也可以只提供情绪信息（此时会根据情绪自动生成简短内容）。可选指定日期（默认为今天）、情绪信息、标签等。如果指定日期已有日记，则将新内容追加到现有日记后面。',
  inputSchema: WriteDiaryInputSchema,
  category: ToolCategory.Diary,
  security: {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<DiaryEntry>> => {
    try {
      // 获取现有日记条目列表
      const existingEntries = await getData<DiaryEntry[]>('diaryEntries', []);
      
      // 确定日期
      const targetDate = input.date ? new Date(input.date) : new Date();
      
      // 格式化为日记系统所需的格式
      const year = targetDate.getFullYear();
      const month = targetDate.getMonth() + 1;
      const day = targetDate.getDate();
      const dateStr = `${month.toString().padStart(2, '0')}/${day.toString().padStart(2, '0')}`;
      const fullDateStr = `${year}年${month}月${day}日`;
      const diaryId = `diary-${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
      
      // 查找是否已有对应日期的日记条目
      const existingEntryIndex = existingEntries.findIndex(e => e.id === diaryId);
      const existingEntry = existingEntryIndex >= 0 ? existingEntries[existingEntryIndex] : undefined;
      
      // 如果内容为空但提供了情绪信息，自动生成简短内容
      const contentText = input.content || input.emotionNotes || (input.emotionType ? `心情${input.emotionType}` : '');
      
      // 决定新内容的存储方式
      let newContent: string;
      if (existingEntry?.content && contentText) {
        // 如果已有日记内容，追加到后面
        newContent = `${existingEntry.content}\n\n---\n\n${contentText}`;
      } else {
        newContent = contentText || existingEntry?.content || '';
      }
      
      // 创建或更新日记条目
      const updatedEntry: DiaryEntry = {
        id: diaryId,
        date: dateStr,
        isToday: false, // 日记系统会实时计算
        hasDiary: true,
        diaryList: existingEntry?.diaryList || '',
        timeDesign: existingEntry?.timeDesign || '',
        fullDate: fullDateStr,
        content: newContent,
        createdAt: existingEntry?.createdAt || Date.now(),
        updatedAt: Date.now(),
        // 情绪相关数据
        emotionType: input.emotionType || existingEntry?.emotionType,
        emotionIntensity: (input.emotionIntensity as 1 | 2 | 3 | 4 | 5) || existingEntry?.emotionIntensity,
        emotionTriggers: input.emotionTriggers.length > 0
          ? input.emotionTriggers
          : existingEntry?.emotionTriggers || [],
        emotionNotes: input.emotionNotes || existingEntry?.emotionNotes,
        // 合并标签
        tags: input.tags.length > 0
          ? Array.from(new Set([...(existingEntry?.tags || []), ...input.tags]))
          : existingEntry?.tags || []
      };
      
      let updatedEntries: DiaryEntry[];
      if (existingEntryIndex >= 0) {
        // 更新现有条目
        updatedEntries = [...existingEntries];
        updatedEntries[existingEntryIndex] = updatedEntry;
      } else {
        // 添加新条目
        updatedEntries = [...existingEntries, updatedEntry];
      }
      
      // 保存更新后的日记列表
      await saveData('diaryEntries', updatedEntries);
      
      return {
        success: true,
        data: updatedEntry,
        newMessages: [`${fullDateStr} 的日记已成功保存`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['日记保存失败，请稍后重试']
      };
    }
  }
};

/**
 * 日记模块工具数组
 * 用于批量注册到工具注册中心
 */
export const diaryTools: Tool[] = [
  writeDiaryTool
];
