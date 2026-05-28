/**
 * Tool.ts - 统一工具接口定义
 * 
 * 定义了 SOP 项目中 AI Agent 工具系统的核心接口和类型。
 * 包含工具的输入输出规范、安全属性、执行结果和上下文信息。
 */

import { z, ZodTypeAny } from 'zod';

/**
 * 工具分类枚举
 * 用于将工具按功能模块分组
 */
export enum ToolCategory {
  /** 任务管理 */
  Task = 'task',
  /** 日历管理 */
  Calendar = 'calendar',
  /** 提醒管理 */
  Reminder = 'reminder',
  /** 日记管理 */
  Diary = 'diary',
  /** 财务管理 */
  Finance = 'finance',
  /** 健康管理 */
  Health = 'health',
  /** 习惯管理 */
  Habit = 'habit',
  /** 阅读管理 */
  Reading = 'reading',
  /** 知识库管理 */
  Knowledge = 'knowledge',
  /** 网页搜索 */
  Search = 'search'
}

/**
 * 工具安全属性
 * 定义工具的执行权限和安全性特征
 */
export interface ToolSecurity {
  /** 是否为只读操作（不修改任何数据） */
  isReadOnly: boolean;
  /** 是否为破坏性操作（删除或不可逆操作） */
  isDestructive: boolean;
  /** 是否支持并发执行（无副作用冲突） */
  isConcurrencySafe: boolean;
}

/**
 * 工具调用参数
 * AI 模型返回的工具调用格式
 */
export interface ToolCall {
  /** 工具调用唯一标识 */
  id: string;
  /** 工具名称 */
  name: string;
  /** 工具输入参数（已解析的 JSON 对象） */
  arguments: Record<string, unknown>;
}

/**
 * 工具调用结果
 * 工具执行后的返回格式
 */
export interface ToolCallResult {
  /** 工具调用 ID */
  toolCallId: string;
  /** 工具名称 */
  toolName: string;
  /** 是否执行成功 */
  success: boolean;
  /** 执行结果数据 */
  data?: unknown;
  /** 错误信息 */
  error?: string;
  /** 执行耗时（毫秒） */
  duration?: number;
}

/**
 * 工具执行结果泛型类型
 * @template T - 工具输出的数据类型
 */
export interface ToolResult<T = unknown> {
  /** 是否执行成功 */
  success: boolean;
  /** 成功时返回的数据 */
  data?: T;
  /** 失败时的错误信息 */
  error?: string;
  /** 工具执行后生成的新消息（用于反馈给 AI） */
  newMessages?: string[];
}

/**
 * 工具执行上下文
 * 包含工具执行时需要的环境信息
 */
export interface ToolContext {
  /** 当前用户 ID */
  userId: string;
  /** 当前会话 ID */
  sessionId: string;
  /** 可用的工具列表（用于工具间互相调用） */
  availableTools: readonly Tool[];
  /** 请求的超时时间（毫秒） */
  timeout?: number;
  /** 额外的上下文信息 */
  metadata?: Record<string, unknown>;
}

/**
 * 统一工具接口
 * 
 * 所有 AI 工具必须实现此接口。使用泛型约束输入和输出类型，
 * 确保类型安全的工具调用。
 * 
 * @template Input - 工具输入的类型定义（Zod Schema）
 * @template Output - 工具输出的数据类型
 * 
 * @example
 * const createTaskTool: Tool<z.ZodObject<{...}>, Task> = {
 *   name: 'createTask',
 *   description: '创建新任务',
 *   inputSchema: z.object({ title: z.string(), ... }),
 *   category: ToolCategory.Task,
 *   security: { isReadOnly: false, isDestructive: false, isConcurrencySafe: true },
 *   execute: async (input, context) => { ... }
 * };
 */
export interface Tool<
  Input extends ZodTypeAny = ZodTypeAny,
  Output = unknown
> {
  /** 工具唯一名称（用于 AI 模型调用） */
  name: string;
  /** 工具功能描述（会被发送给 AI 模型） */
  description: string;
  /** 输入参数的 Zod Schema（用于验证和类型推断） */
  inputSchema: Input;
  /** 工具所属分类 */
  category: ToolCategory;
  /** 工具安全属性 */
  security: ToolSecurity;
  /**
   * 是否为只读操作（不修改任何数据）
   * @deprecated 使用 security.isReadOnly
   */
  isReadOnly?: boolean;
  /**
   * 是否支持并发执行（无副作用冲突）
   * @deprecated 使用 security.isConcurrencySafe
   */
  isConcurrencySafe?: boolean;
  /**
   * 是否延迟执行
   * 延迟执行的工具不会立即执行，而是等待主Agent确认后再执行
   * 适用于需要额外处理或确认的工具（如技能执行）
   */
  shouldDefer?: boolean;
  /**
   * 工具执行方法
   * @param input - 经过 Zod 验证后的输入数据
   * @param context - 工具执行上下文
   * @returns ToolResult<Output> 执行结果
   */
  execute: (
    input: z.infer<Input>,
    context: ToolContext
  ) => Promise<ToolResult<Output>>;
}

/**
 * 工具注册信息
 * 用于工具注册中心的内部存储
 */
export interface ToolRegistration {
  /** 工具实例 */
  tool: Tool;
  /** 注册时间戳 */
  registeredAt: number;
  /** 是否启用 */
  enabled: boolean;
}

/**
 * 工具编排配置
 * 用于控制工具编排器的执行行为
 */
export interface ToolOrchestrationConfig {
  /** 最大并发执行数 */
  maxConcurrency: number;
  /** 单个工具执行超时时间（毫秒） */
  toolTimeout: number;
  /** 失败时是否继续执行其他工具 */
  continueOnError: boolean;
}

/**
 * 默认工具编排配置
 */
export const DEFAULT_ORCHESTRATION_CONFIG: ToolOrchestrationConfig = {
  /** 最多同时执行 5 个工具 */
  maxConcurrency: 5,
  /** 每个工具最多执行 30 秒 */
  toolTimeout: 30000,
  /** 单个工具失败不影响其他工具 */
  continueOnError: true
};
