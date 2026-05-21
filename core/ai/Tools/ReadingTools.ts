/**
 * ReadingTools.ts - 阅读模块工具
 * 
 * 定义阅读管理的 4 个核心 AI 工具：
 * - addBook: 添加书籍
 * - updateReadingProgress: 更新阅读进度
 * - getReadingList: 获取书单
 * - getReadingStats: 获取阅读统计
 * 
 * 所有工具通过调用 storageService 来实现功能。
 */

import { z } from 'zod';
import { Tool, ToolCategory, ToolContext, ToolResult } from '../Tool';
import { getData, saveData } from '../../../services/storageService';
import { Book } from '../../../types';

/**
 * 添加书籍的输入参数 Schema
 */
const AddBookInputSchema = z.object({
  /** 书名 */
  title: z.string().min(1, '书名不能为空').max(200, '书名过长'),
  /** 作者 */
  author: z.string().min(1, '作者不能为空').max(100, '作者名称过长'),
  /** 书籍类别（如：小说、技术、历史等） */
  category: z.string().default('general'),
  /** ISBN（可选） */
  isbn: z.string().optional().default(''),
  /** 总页数（可选） */
  totalPages: z.number().min(1).optional(),
  /** 总字数（可选） */
  totalWords: z.number().min(1).optional(),
  /** 封面 URL（可选） */
  coverUrl: z.string().optional().default(''),
  /** 标签列表 */
  tags: z.array(z.string()).optional().default([]),
  /** 备注（可选） */
  notes: z.string().max(2000).optional().default(''),
  /** 书籍状态 */
  status: z.enum(['not-started', 'reading', 'completed']).optional().default('not-started')
});

/**
 * 添加书籍工具
 * 在系统中添加一本新的书籍
 */
export const addBookTool: Tool<typeof AddBookInputSchema, Book> = {
  name: 'addBook',
  description: '添加一本新书。需要提供书名和作者，可选提供类别、ISBN、页数、字数、封面、标签和备注。',
  inputSchema: AddBookInputSchema,
  category: ToolCategory.Reading,
  security: {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<Book>> => {
    try {
      const books = await getData<Book[]>('readingBooks', []);

      const now = Date.now();
      const newBook: Book = {
        id: generateId(),
        title: input.title,
        author: input.author,
        category: input.category,
        status: input.status,
        progress: {
          pages: { current: 0, total: input.totalPages || 0 },
          percentage: 0,
          words: { current: 0, total: input.totalWords || 0 }
        },
        rating: 0,
        notes: input.notes,
        tags: input.tags,
        isbn: input.isbn || '',
        coverUrl: input.coverUrl || '',
        publishDate: 0,
        addedAt: now,
        startedAt: input.status === 'reading' ? now : undefined,
        completedAt: undefined,
        ebookDownloaded: false,
        physicalBookPurchased: false,
        referenceRating: 0
      };

      books.push(newBook);
      await saveData('readingBooks', books);

      return {
        success: true,
        data: newBook,
        newMessages: [`书籍"${input.title}"已成功添加到书单`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['书籍添加失败，请稍后重试']
      };
    }
  }
};

/**
 * 更新阅读进度的输入参数 Schema
 */
const UpdateReadingProgressInputSchema = z.object({
  /** 书籍 ID */
  bookId: z.string().min(1, '书籍 ID 不能为空'),
  /** 当前阅读页码（可选） */
  currentPage: z.number().min(0).optional(),
  /** 当前阅读字数（可选） */
  currentWords: z.number().min(0).optional(),
  /** 阅读百分比（0-100，可选） */
  percentage: z.number().min(0).max(100).optional(),
  /** 是否标记为完成 */
  markCompleted: z.boolean().optional().default(false),
  /** 评分（1-5，可选） */
  rating: z.number().min(1).max(5).optional(),
  /** 阅读笔记（可选） */
  notes: z.string().max(5000).optional()
});

/**
 * 更新阅读进度工具
 * 更新指定书籍的阅读进度、状态和备注
 */
export const updateReadingProgressTool: Tool<typeof UpdateReadingProgressInputSchema, Book> = {
  name: 'updateReadingProgress',
  description: '更新书籍的阅读进度。需要提供书籍 ID，可选更新页码、字数、百分比、完成状态、评分和笔记。',
  inputSchema: UpdateReadingProgressInputSchema,
  category: ToolCategory.Reading,
  security: {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<Book>> => {
    try {
      const books = await getData<Book[]>('readingBooks', []);
      const bookIndex = books.findIndex(b => b.id === input.bookId);

      if (bookIndex === -1) {
        return {
          success: false,
          error: `未找到 ID 为 "${input.bookId}" 的书籍`,
          newMessages: [`未找到指定的书籍 "${input.bookId}"`]
        };
      }

      const book = books[bookIndex];
      const now = Date.now();

      // 更新进度
      const updatedPages = { ...book.progress.pages };
      const updatedWords = { ...book.progress.words };

      if (input.currentPage !== undefined) {
        updatedPages.current = input.currentPage;
        if (updatedPages.total > 0) {
          book.progress.percentage = Math.round((input.currentPage / updatedPages.total) * 100);
        }
      }
      if (input.currentWords !== undefined) {
        updatedWords.current = input.currentWords;
        if (updatedWords.total > 0) {
          book.progress.percentage = Math.round((input.currentWords / updatedWords.total) * 100);
        }
      }
      if (input.percentage !== undefined) {
        book.progress.percentage = input.percentage;
      }

      book.progress.pages = updatedPages;
      book.progress.words = updatedWords;

      // 更新状态
      if (input.markCompleted) {
        book.status = 'completed';
        book.progress.percentage = 100;
        book.progress.pages.current = updatedPages.total;
        book.progress.words.current = updatedWords.total;
        book.completedAt = now;
      } else if (book.status === 'not-started' && book.progress.percentage > 0) {
        book.status = 'reading';
        book.startedAt = book.startedAt || now;
      }

      // 更新评分
      if (input.rating !== undefined) {
        book.rating = input.rating;
      }

      // 更新笔记
      if (input.notes !== undefined) {
        book.notes = book.notes
          ? `${book.notes}\n\n[${new Date().toLocaleDateString('zh-CN')}] ${input.notes}`
          : input.notes;
      }

      book.updatedAt = now;
      books[bookIndex] = book;
      await saveData('readingBooks', books);

      const statusText = book.status === 'completed' ? '已读完' : book.status === 'reading' ? '正在阅读' : '尚未开始';
      return {
        success: true,
        data: book,
        newMessages: [`${book.title} 的阅读进度已更新：${book.progress.percentage}%（${statusText}）`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['阅读进度更新失败，请稍后重试']
      };
    }
  }
};

/**
 * 获取书单的输入参数 Schema
 */
const GetReadingListInputSchema = z.object({
  /** 按状态过滤 */
  status: z.enum(['not-started', 'reading', 'completed']).optional(),
  /** 按类别过滤 */
  category: z.string().optional(),
  /** 按标签过滤 */
  tag: z.string().optional(),
  /** 是否按添加时间倒序排列 */
  sortByAddedDesc: z.boolean().optional().default(true)
});

/**
 * 获取书单工具
 * 返回用户的书籍列表，支持多种过滤条件
 */
export const getReadingListTool: Tool<typeof GetReadingListInputSchema, Book[]> = {
  name: 'getReadingList',
  description: '获取书单列表。支持按状态（未读/在读/已读）、类别、标签等条件过滤。',
  inputSchema: GetReadingListInputSchema,
  category: ToolCategory.Reading,
  security: {
    isReadOnly: true,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<Book[]>> => {
    try {
      let books = await getData<Book[]>('readingBooks', []);

      // 按状态过滤
      if (input.status) {
        books = books.filter(b => b.status === input.status);
      }

      // 按类别过滤
      if (input.category) {
        books = books.filter(b => b.category === input.category);
      }

      // 按标签过滤
      if (input.tag) {
        books = books.filter(b => b.tags?.includes(input.tag));
      }

      // 排序
      if (input.sortByAddedDesc) {
        books.sort((a, b) => b.addedAt - a.addedAt);
      } else {
        books.sort((a, b) => a.addedAt - b.addedAt);
      }

      return {
        success: true,
        data: books,
        newMessages: [`共找到 ${books.length} 本书籍`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['书单查询失败，请稍后重试']
      };
    }
  }
};

/**
 * 获取阅读统计的输入参数 Schema
 */
const GetReadingStatsInputSchema = z.object({
  /** 统计时间范围（天数） */
  days: z.number().min(1).max(3650).optional().default(365)
});

/**
 * 获取阅读统计工具
 * 返回阅读相关的统计数据（总书籍数、完成率、各类别分布等）
 */
export const getReadingStatsTool: Tool<typeof GetReadingStatsInputSchema, any> = {
  name: 'getReadingStats',
  description: '获取阅读统计数据。包括总书籍数、已读数、在读数、各类别分布、平均进度等信息。',
  inputSchema: GetReadingStatsInputSchema,
  category: ToolCategory.Reading,
  security: {
    isReadOnly: true,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<any>> => {
    try {
      const books = await getData<Book[]>('readingBooks', []);

      const totalBooks = books.length;
      const completedBooks = books.filter(b => b.status === 'completed').length;
      const readingBooks = books.filter(b => b.status === 'reading').length;
      const notStartedBooks = books.filter(b => b.status === 'not-started').length;

      // 按类别统计
      const categoryMap = new Map<string, number>();
      books.forEach(book => {
        categoryMap.set(book.category, (categoryMap.get(book.category) || 0) + 1);
      });

      // 计算平均进度（仅针对在读和已完成的书籍）
      const activeBooks = books.filter(b => b.status === 'reading' || b.status === 'completed');
      const averageProgress = activeBooks.length > 0
        ? Math.round(activeBooks.reduce((sum, b) => sum + b.progress.percentage, 0) / activeBooks.length)
        : 0;

      // 计算平均评分
      const ratedBooks = books.filter(b => b.rating > 0);
      const averageRating = ratedBooks.length > 0
        ? Math.round((ratedBooks.reduce((sum, b) => sum + b.rating, 0) / ratedBooks.length) * 10) / 10
        : 0;

      // 计算完成率
      const completionRate = totalBooks > 0 ? Math.round((completedBooks / totalBooks) * 100) : 0;

      const stats = {
        totalBooks,
        completedBooks,
        readingBooks,
        notStartedBooks,
        completionRate,
        averageProgress,
        averageRating,
        categories: Object.fromEntries(categoryMap),
        period: `过去 ${input.days} 天内的所有书籍`
      };

      return {
        success: true,
        data: stats,
        newMessages: [`阅读统计已生成：共 ${totalBooks} 本书，已读 ${completedBooks} 本，完成率 ${completionRate}%`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['阅读统计查询失败，请稍后重试']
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
 * 阅读模块工具数组
 * 用于批量注册到工具注册中心
 */
export const readingTools: Tool[] = [
  addBookTool,
  updateReadingProgressTool,
  getReadingListTool,
  getReadingStatsTool
];
