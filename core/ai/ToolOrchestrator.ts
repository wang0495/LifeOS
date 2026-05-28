/**
 * ToolOrchestrator.ts - 工具编排器
 * 
 * 负责协调多个工具的执行，实现智能的并发控制：
 * - 只读工具并行执行（Promise.all）
 * - 写入工具串行执行（for 循环）
 * - 并发安全控制（maxConcurrency = 5）
 * - 错误处理（单个工具失败不影响其他工具）
 * - 超时控制（每个工具 30 秒超时）
 */

import { z } from 'zod';
import {
  Tool,
  ToolCall,
  ToolCallResult,
  ToolContext,
  ToolResult,
  DEFAULT_ORCHESTRATION_CONFIG,
  ToolOrchestrationConfig
} from './Tool';
import { ToolRegistry } from './ToolRegistry';
import { HookEngine, HookInput, HookContext as HookExecContext, HookEventType } from '../hooks';

/**
 * 工具执行状态
 */
enum ToolExecutionStatus {
  /** 等待执行 */
  Pending = 'pending',
  /** 正在执行 */
  Running = 'running',
  /** 执行成功 */
  Success = 'success',
  /** 执行失败 */
  Failed = 'failed',
  /** 超时 */
  TimedOut = 'timed_out'
}

/**
 * 工具编排器
 * 
 * 智能调度多个工具的执行，根据工具的安全属性自动选择
 * 并行或串行执行策略。
 */
export class ToolOrchestrator {
  /** 工具注册中心实例 */
  private registry: ToolRegistry;
  
  /** 编排配置 */
  private config: ToolOrchestrationConfig;
  
  /** 当前正在执行的工具数量 */
  private runningCount: number = 0;
  
  /** 并发控制的 Promise 队列 */
  private queue: Array<() => Promise<void>> = [];

  /**
   * 构造函数
   * 
   * @param registry - 工具注册中心实例
   * @param config - 可选的编排配置
   */
  constructor(registry: ToolRegistry, config?: Partial<ToolOrchestrationConfig>) {
    this.registry = registry;
    this.config = { ...DEFAULT_ORCHESTRATION_CONFIG, ...config };
  }

  /**
   * 获取工具注册中心实例
   */
  getRegistry(): ToolRegistry {
    return this.registry;
  }

  /**
   * 执行多个工具调用
   * 
   * 执行策略：
   * 1. 将工具调用按安全属性分类
   * 2. 只读工具：并行执行（最多 maxConcurrency 个并发）
   * 3. 写入工具：串行执行（确保数据一致性）
   * 4. 破坏性工具：单独串行执行（最高安全级别）
   * 
   * @param toolCalls - 工具调用列表
   * @param context - 工具执行上下文
   * @returns Promise<ToolCallResult[]> - 所有工具的执行结果
   */
  async executeTools(
    toolCalls: ToolCall[],
    context: ToolContext
  ): Promise<ToolCallResult[]> {
    const results: ToolCallResult[] = [];
    
    if (toolCalls.length === 0) {
      return results;
    }

    // 将工具调用按安全属性分类
    const { readOnly, writeOnly, destructive } = this.classifyToolCalls(toolCalls);

    // 可用工具列表
    const availableTools = this.registry.getAllTools();

    // 更新上下文中的可用工具列表
    const enrichedContext: ToolContext = {
      ...context,
      availableTools
    };

    // 第一阶段：并行执行只读工具
    if (readOnly.length > 0) {
      const readOnlyResults = await this.executeReadOnlyTools(readOnly, enrichedContext);
      results.push(...readOnlyResults);
    }

    // 第二阶段：串行执行写入工具
    if (writeOnly.length > 0) {
      const writeOnlyResults = await this.executeWriteTools(writeOnly, enrichedContext);
      results.push(...writeOnlyResults);
    }

    // 第三阶段：串行执行破坏性工具
    if (destructive.length > 0) {
      const destructiveResults = await this.executeDestructiveTools(destructive, enrichedContext);
      results.push(...destructiveResults);
    }

    return results;
  }

  /**
   * 将工具调用按安全属性分类
   * 
   * @param toolCalls - 工具调用列表
   * @returns 分类后的工具调用对象
   */
  private classifyToolCalls(toolCalls: ToolCall[]): {
    readOnly: ToolCall[];
    writeOnly: ToolCall[];
    destructive: ToolCall[];
  } {
    const readOnly: ToolCall[] = [];
    const writeOnly: ToolCall[] = [];
    const destructive: ToolCall[] = [];

    for (const toolCall of toolCalls) {
      const tool = this.registry.getTool(toolCall.name);
      
      if (!tool) {
        // 未找到的工具归类为写入工具（保守策略）
        writeOnly.push(toolCall);
        continue;
      }

      if (tool.security.isDestructive) {
        destructive.push(toolCall);
      } else if (tool.security.isReadOnly) {
        readOnly.push(toolCall);
      } else {
        writeOnly.push(toolCall);
      }
    }

    return { readOnly, writeOnly, destructive };
  }

  /**
   * 并行执行只读工具
   * 
   * 使用并发控制确保不会同时执行过多的工具。
   * 
   * @param toolCalls - 只读工具调用列表
   * @param context - 工具执行上下文
   * @returns Promise<ToolCallResult[]> - 执行结果
   */
  private async executeReadOnlyTools(
    toolCalls: ToolCall[],
    context: ToolContext
  ): Promise<ToolCallResult[]> {
    const results: ToolCallResult[] = [];
    
    // 使用并发控制的并行执行
    const chunks = this.chunkArray(toolCalls, this.config.maxConcurrency);
    
    for (const chunk of chunks) {
      const chunkResults = await Promise.allSettled(
        chunk.map(call => this.executeSingleTool(call, context))
      );
      
      for (const result of chunkResults) {
        if (result.status === 'fulfilled') {
          results.push(result.value);
        } else {
          // 理论上不应到达这里，因为 executeSingleTool 内部处理了错误
          results.push({
            toolCallId: 'unknown',
            toolName: 'unknown',
            success: false,
            error: `工具执行异常: ${result.reason}`
          });
        }
      }
    }
    
    return results;
  }

  /**
   * 串行执行写入工具
   * 
   * 写入工具必须按顺序执行，以确保数据一致性。
   * 
   * @param toolCalls - 写入工具调用列表
   * @param context - 工具执行上下文
   * @returns Promise<ToolCallResult[]> - 执行结果
   */
  private async executeWriteTools(
    toolCalls: ToolCall[],
    context: ToolContext
  ): Promise<ToolCallResult[]> {
    const results: ToolCallResult[] = [];
    
    for (const toolCall of toolCalls) {
      const result = await this.executeSingleTool(toolCall, context);
      results.push(result);
    }
    
    return results;
  }

  /**
   * 串行执行破坏性工具
   * 
   * 破坏性工具（如删除操作）必须单独串行执行，
   * 并且每个工具之间有一定的间隔时间。
   * 
   * @param toolCalls - 破坏性工具调用列表
   * @param context - 工具执行上下文
   * @returns Promise<ToolCallResult[]> - 执行结果
   */
  private async executeDestructiveTools(
    toolCalls: ToolCall[],
    context: ToolContext
  ): Promise<ToolCallResult[]> {
    const results: ToolCallResult[] = [];
    
    for (const toolCall of toolCalls) {
      const result = await this.executeSingleTool(toolCall, context);
      results.push(result);
      
      // 破坏性工具执行后添加短暂延迟
      await this.delay(100);
    }
    
    return results;
  }

  /**
   * 执行单个工具
   * 
   * 包含完整的错误处理、超时控制和日志记录。
   * 同时触发相应的 Hook 事件（PreToolUse、PostToolUse、PostToolUseFailure）
   * 
   * @param toolCall - 工具调用
   * @param context - 工具执行上下文
   * @returns Promise<ToolCallResult> - 执行结果
   */
  private async executeSingleTool(
    toolCall: ToolCall,
    context: ToolContext
  ): Promise<ToolCallResult> {
    const startTime = Date.now();
    const result: ToolCallResult = {
      toolCallId: toolCall.id,
      toolName: toolCall.name,
      success: false
    };

    // 构建基础 Hook 输入数据（用于 PreToolUse 和 PostToolUseFailure 事件）
    const buildHookInput = (event: HookEventType, additionalData?: Partial<HookInput>): HookInput => {
      return {
        event: event,
        timestamp: Date.now(),
        sessionId: context.sessionId || 'default-session',
        userId: context.userId,
        toolName: toolCall.name,
        toolInput: toolCall.arguments,
        metadata: {
          toolCallId: toolCall.id,
          availableTools: context.availableTools,
          ...additionalData?.metadata
        }
      };
    };

    // 构建 Hook 执行上下文
    const buildHookContext = (): HookExecContext => {
      return {
        sessionId: context.sessionId || 'default-session',
        userId: context.userId
      };
    };

    try {
      // 获取工具实例
      const tool = this.registry.getTool(toolCall.name);
      
      if (!tool) {
        result.error = `工具 "${toolCall.name}" 未注册或已禁用`;
        console.error(`[ToolOrchestrator] ${result.error}`);
        
        // 工具未找到时触发 PostToolUseFailure Hook
        this.triggerToolHook('PostToolUseFailure', buildHookInput('PostToolUseFailure', {
          toolResult: { success: false, error: result.error }
        }), buildHookContext());
        
        return result;
      }

      // 验证输入参数
      let validatedInput: any;
      try {
        validatedInput = tool.inputSchema.parse(toolCall.arguments);
      } catch (validationError) {
        result.error = `输入参数验证失败: ${validationError instanceof Error ? validationError.message : String(validationError)}`;
        console.error(`[ToolOrchestrator] 工具 "${toolCall.name}" 参数验证失败:`, result.error);
        
        // 参数验证失败时触发 PostToolUseFailure Hook
        this.triggerToolHook('PostToolUseFailure', buildHookInput('PostToolUseFailure', {
          toolInput: toolCall.arguments,
          toolResult: { success: false, error: result.error }
        }), buildHookContext());
        
        return result;
      }

      // ========== 触发 PreToolUse Hook（工具执行前）==========
      this.triggerToolHook('PreToolUse', buildHookInput('PreToolUse', {
        toolInput: validatedInput
      }), buildHookContext());

      // 执行工具（带超时控制）
      const executionResult = await this.executeWithTimeout(
        () => tool.execute(validatedInput, context),
        this.config.toolTimeout
      );

      const duration = Date.now() - startTime;
      result.duration = duration;

      if (executionResult.success) {
        result.success = true;
        result.data = executionResult.data;
        result.error = undefined;
        console.log(`[ToolOrchestrator] 工具 "${toolCall.name}" 执行成功，耗时 ${duration}ms`);
        
        // ========== 触发 PostToolUse Hook（工具执行成功后）==========
        this.triggerToolHook('PostToolUse', buildHookInput('PostToolUse', {
          toolInput: validatedInput,
          toolResult: { success: true, data: executionResult.data, duration }
        }), buildHookContext());
      } else {
        result.success = false;
        result.error = executionResult.error || String(executionResult.data) || '工具执行失败';
        console.error(`[ToolOrchestrator] 工具 "${toolCall.name}" 执行失败:`, result.error);
        
        // ========== 触发 PostToolUseFailure Hook（工具执行失败后）==========
        this.triggerToolHook('PostToolUseFailure', buildHookInput('PostToolUseFailure', {
          toolInput: validatedInput,
          toolResult: { success: false, error: result.error }
        }), buildHookContext());
      }
    } catch (error) {
      const duration = Date.now() - startTime;
      result.duration = duration;
      result.success = false;
      result.error = error instanceof Error ? error.message : String(error);
      console.error(`[ToolOrchestrator] 工具 "${toolCall.name}" 执行异常:`, result.error);
      
      // 异常时触发 PostToolUseFailure Hook
      this.triggerToolHook('PostToolUseFailure', buildHookInput('PostToolUseFailure', {
        toolResult: { success: false, error: result.error }
      }), buildHookContext());
    }

    return result;
  }

  /**
   * 触发工具相关的 Hook 事件
   * 使用 fire-and-forget 模式，不阻塞主流程
   * 
   * @param event - Hook 事件类型
   * @param input - Hook 输入数据
   * @param hookContext - Hook 执行上下文
   */
  private triggerToolHook(event: HookEventType, input: HookInput, hookContext: HookExecContext): void {
    // 异步执行 Hook，不阻塞主流程
    HookEngine.getInstance().executeHooks(event, input, hookContext).catch((error) => {
      // 捕获 Hook 执行错误，但不影响主流程
      console.warn(`[ToolOrchestrator] Hook[${event}] 执行出错:`, error);
    });
  }

  /**
   * 带超时控制的执行方法
   * 
   * @param fn - 要执行的异步函数
   * @param timeoutMs - 超时时间（毫秒）
   * @returns Promise<T> - 执行结果
   * @throws Error - 如果超时
   */
  private async executeWithTimeout<T>(
    fn: () => Promise<T>,
    timeoutMs: number
  ): Promise<T> {
    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
    
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => {
        reject(new Error(`工具执行超时（${timeoutMs}ms）`));
      }, timeoutMs);
    });

    try {
      return await Promise.race([fn(), timeoutPromise]);
    } finally {
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
      }
    }
  }

  /**
   * 将数组分割成指定大小的块
   * 
   * @param array - 要分割的数组
   * @param size - 每块的大小
   * @returns T[][] - 分割后的数组
   */
  private chunkArray<T>(array: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  /**
   * 延迟执行
   * 
   * @param ms - 延迟时间（毫秒）
   * @returns Promise<void>
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 获取当前正在执行的工具数量
   * 
   * @returns number - 正在执行的工具数量
   */
  getRunningCount(): number {
    return this.runningCount;
  }

  /**
   * 获取当前配置
   * 
   * @returns ToolOrchestrationConfig - 当前配置
   */
  getConfig(): ToolOrchestrationConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   * 
   * @param config - 新的配置项
   */
  updateConfig(config: Partial<ToolOrchestrationConfig>): void {
    this.config = { ...this.config, ...config };
  }
}
