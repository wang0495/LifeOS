/**
 * SkillExecutor.ts - 技能执行引擎
 *
 * 负责技能的自动选择和执行：
 * 1. 执行入口（execute）：自动选择inline或fork模式
 * 2. Inline模式：将处理后的提示词注入当前对话
 * 3. Fork模式：创建隔离子Agent，传递提示词
 * 4. 结果聚合：合并多个技能执行结果
 */

import { Skill, SkillContext, SkillResult, SkillExecutionMode } from './types';
import { PromptPipeline } from './PromptPipeline';
import { Tool, ToolContext } from '../ai/Tool';
import { HookEngine } from '../hooks/HookEngine';
import { SkillPersistence } from './SkillPersistence';
import { ToolRegistry } from '../ai/ToolRegistry';
import { ToolOrchestrator } from '../ai/ToolOrchestrator';
import { SOPAgentEngine } from '../ai/SOPAgentLoop';

/**
 * 技能执行器配置
 */
export interface SkillExecutorConfig {
  /** 提示词管道配置 */
  promptPipeline?: {
    baseDataDir?: string;
    skillsDir?: string;
    enableInlineCommands?: boolean;
  };
  /** 默认执行模式 */
  defaultExecutionMode?: SkillExecutionMode;
  /** Fork模式默认超时（毫秒） */
  forkTimeout?: number;
  /** 最大并发Fork数 */
  maxConcurrentForks?: number;
  /** 是否启用技能级Hook */
  enableSkillHooks?: boolean;
  /** 是否启用持久化 */
  enablePersistence?: boolean;
  /** Agent ID（用于持久化隔离） */
  agentId?: string;
}

/**
 * 技能执行器配置
 */
export interface SkillExecutorConfig {
  /** 提示词管道配置 */
  promptPipeline?: {
    baseDataDir?: string;
    skillsDir?: string;
    enableInlineCommands?: boolean;
  };
  /** 默认执行模式 */
  defaultExecutionMode?: SkillExecutionMode;
  /** Fork模式默认超时（毫秒） */
  forkTimeout?: number;
  /** 最大并发Fork数 */
  maxConcurrentForks?: number;
}

/**
 * 默认配置
 */
const DEFAULT_CONFIG: Required<SkillExecutorConfig> = {
  promptPipeline: {
    baseDataDir: './data',
    skillsDir: './.sop-skills',
    enableInlineCommands: false
  },
  defaultExecutionMode: SkillExecutionMode.Inline,
  forkTimeout: 120000,
  maxConcurrentForks: 3,
  enableSkillHooks: true,
  enablePersistence: true,
  agentId: 'default'
};

/**
 * 技能执行器
 *
 * 核心执行引擎，负责：
 * - 自动选择执行模式（inline/fork）
 * - 管理技能执行的生命周期
 * - 与现有Agent系统集成
 */
export class SkillExecutor {
  private config: Required<SkillExecutorConfig>;
  private promptPipeline: PromptPipeline;
  private toolRegistry: ToolRegistry;
  private activeForks: Map<string, AbortController>;
  private hookEngine: HookEngine;
  private persistence: SkillPersistence;
  /** 技能级Hook注册ID映射：skillName -> hookIds */
  private skillHookIds: Map<string, string[]>;
  /** 当前Agent ID */
  private currentAgentId: string;

  constructor(
    config: SkillExecutorConfig = {},
    toolRegistry?: ToolRegistry
  ) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.promptPipeline = new PromptPipeline(this.config.promptPipeline);
    this.toolRegistry = toolRegistry || ToolRegistry.getInstance();
    this.activeForks = new Map();
    this.hookEngine = HookEngine.getInstance();
    this.persistence = SkillPersistence.getInstance();
    this.skillHookIds = new Map();
    this.currentAgentId = this.config.agentId || 'default';
  }

  // ============================================================================
  // 技能级Hook管理
  // ============================================================================

  /**
   * 注册技能级Hook
   *
   * 将技能的Hook配置注册到HookEngine中，支持：
   * - PreToolUse: 工具执行前Hook
   * - PostToolUse: 工具执行后Hook
   * - 其他Hook类型
   *
   * 注册的Hook与全局Hook叠加，全局Hook先执行。
   *
   * @param skill - 要注册Hook的技能
   * @returns 注册的Hook ID列表
   */
  public registerSkillHooks(skill: Skill): string[] {
    if (!this.config.enableSkillHooks) {
      return [];
    }

    const hooks = skill.metadata.hooks;
    if (!hooks) {
      return [];
    }

    const registeredHookIds: string[] = [];
    const skillName = skill.metadata.name;

    // 遍历所有Hook类型
    for (const [hookType, hookConfig] of Object.entries(hooks)) {
      if (!hookConfig || !hookConfig.hooks) {
        continue;
      }

      // 遍历该类型下的所有Hook
      for (const hook of hookConfig.hooks) {
        const matcher = hookConfig.matcher || skillName;

        if (hook.type === 'command' && hook.command) {
          const hookId = this.hookEngine.registerCommandHook(
            hookType as any,
            matcher,
            {
              command: hook.command,
              shell: (hook as any).shell,
              timeout: (hook as any).timeout,
              if: (hook as any).if,
              once: (hook as any).once,
              async: (hook as any).async
            }
          );
          registeredHookIds.push(hookId);
        } else if (hook.type === 'prompt' && (hook as any).prompt) {
          const hookId = this.hookEngine.registerPromptHook(
            hookType as any,
            matcher,
            {
              prompt: (hook as any).prompt,
              model: (hook as any).model,
              timeout: (hook as any).timeout,
              if: (hook as any).if,
              once: (hook as any).once
            }
          );
          registeredHookIds.push(hookId);
        } else if (hook.type === 'agent' && (hook as any).prompt) {
          const hookId = this.hookEngine.registerAgentHook(
            hookType as any,
            matcher,
            {
              prompt: (hook as any).prompt,
              model: (hook as any).model,
              timeout: (hook as any).timeout,
              once: (hook as any).once
            }
          );
          registeredHookIds.push(hookId);
        } else if (hook.type === 'callback' && (hook as any).callback) {
          const hookId = this.hookEngine.registerCallbackHook(
            hookType as any,
            matcher,
            (hook as any).callback
          );
          registeredHookIds.push(hookId);
        }
      }
    }

    // 保存Hook ID映射
    if (registeredHookIds.length > 0) {
      const existingHooks = this.skillHookIds.get(skillName) || [];
      this.skillHookIds.set(skillName, [...existingHooks, ...registeredHookIds]);
    }

    return registeredHookIds;
  }

  /**
   * 清除指定技能的Hook注册
   *
   * 从HookEngine中移除该技能注册的所有Hook。
   *
   * @param skill - 要清除Hook的技能
   */
  public unregisterSkillHooks(skill: Skill): void {
    const skillName = skill.metadata.name;
    const hookIds = this.skillHookIds.get(skillName);

    if (!hookIds) {
      return;
    }

    // 从HookEngine中注销每个Hook
    // 注意：这里假设所有技能级Hook都注册在相同的事件类型上
    // 实际应该根据Hook类型确定事件类型
    for (const hookId of hookIds) {
      for (const event of ['PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'PreDataWrite', 'PostDataWrite'] as const) {
        this.hookEngine.unregisterHook(event, hookId);
      }
    }

    // 清除保存的Hook ID
    this.skillHookIds.delete(skillName);
  }

  /**
   * 清除所有技能级Hook
   */
  public clearAllSkillHooks(): void {
    for (const [skillName] of this.skillHookIds) {
      const skillHooks = this.skillHookIds.get(skillName);
      if (skillHooks) {
        for (const hookId of skillHooks) {
          for (const event of ['PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'PreDataWrite', 'PostDataWrite'] as const) {
            this.hookEngine.unregisterHook(event, hookId);
          }
        }
      }
    }
    this.skillHookIds.clear();
  }

  /**
   * 获取指定技能的Hook ID列表
   *
   * @param skillName - 技能名称
   * @returns Hook ID列表
   */
  public getSkillHookIds(skillName: string): string[] {
    return this.skillHookIds.get(skillName) || [];
  }

  // ============================================================================
  // 持久化管理
  // ============================================================================

  /**
   * 设置当前Agent ID
   *
   * @param agentId - Agent ID
   */
  public setAgentId(agentId: string): void {
    this.currentAgentId = agentId;
  }

  /**
   * 获取当前Agent ID
   *
   * @returns 当前Agent ID
   */
  public getAgentId(): string {
    return this.currentAgentId;
  }

  /**
   * 获取持久化管理器
   *
   * @returns SkillPersistence实例
   */
  public getPersistence(): SkillPersistence {
    return this.persistence;
  }

  /**
   * 添加技能调用记录
   *
   * @param skill - 技能对象
   * @param content - 技能内容
   */
  private addSkillInvocation(skill: Skill, content: string): void {
    if (!this.config.enablePersistence) {
      return;
    }

    this.persistence.addInvokedSkill(
      skill.metadata.name,
      skill.filePath || '',
      content,
      this.currentAgentId
    );
  }

  /**
   * 创建技能附件（如果需要）
   *
   * @param maxTokens - 最大token数
   * @returns 技能附件字符串
   */
  public createSkillAttachment(maxTokens?: number): string | null {
    return this.persistence.createSkillAttachmentIfNeeded(this.currentAgentId, maxTokens);
  }

  // ============================================================================
  // 技能执行
  // ============================================================================

  /**
   * 执行技能（自动选择模式）
   *
   * 根据技能的context元数据自动选择执行模式：
   * - inline：将处理后的提示词注入当前对话
   * - fork：创建隔离子Agent执行
   *
   * @param skill - 要执行的技能
   * @param args - 传递给技能的参数
   * @param context - 技能执行上下文
   * @returns Promise<SkillResult> 执行结果
   */
  async execute(
    skill: Skill,
    args: string,
    context: SkillContext
  ): Promise<SkillResult> {
    const startTime = Date.now();
    const executionId = this.generateExecutionId();

    try {
      // 注册技能级Hook（如果尚未注册）
      if (this.config.enableSkillHooks && !this.skillHookIds.has(skill.metadata.name)) {
        this.registerSkillHooks(skill);
      }

      const processedPrompt = await this.promptPipeline.process(skill, args, {
        ...context,
        rawArgs: args,
        invokeTime: startTime
      });

      const executionMode = skill.metadata.context || this.config.defaultExecutionMode;

      let result: SkillResult;

      if (executionMode === SkillExecutionMode.Fork) {
        result = await this.executeFork(skill, processedPrompt, context);
      } else {
        result = await this.executeInline(skill, processedPrompt, context);
      }

      result.duration = Date.now() - startTime;
      result.executionMode = executionMode;

      // 技能执行成功后添加持久化记录
      if (result.success) {
        this.addSkillInvocation(skill, processedPrompt);
      }

      return result;
    } catch (error) {
      return {
        skillId: skill.id,
        skillName: skill.metadata.name,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        duration: Date.now() - startTime,
        executionMode: skill.metadata.context || this.config.defaultExecutionMode
      };
    }
  }

  /**
   * Inline模式执行
   *
   * 将处理后的提示词作为消息注入当前对话，
   * 共享对话上下文，模型在原有上下文中继续执行。
   *
   * @param skill - 要执行的技能
   * @param processedPrompt - 处理后的提示词
   * @param context - 技能执行上下文
   * @returns Promise<SkillResult> 执行结果
   */
  async executeInline(
    skill: Skill,
    processedPrompt: string,
    context: SkillContext
  ): Promise<SkillResult> {
    const messages: Array<{ role: string; content: string; timestamp: number }> = [];

    messages.push({
      role: 'system',
      content: `【技能调用】\n\n技能名称: ${skill.metadata.name}\n技能描述: ${skill.metadata.description}\n${skill.metadata.whenToUse ? `\n触发条件: ${skill.metadata.whenToUse}` : ''}\n\n---技能提示词---\n${processedPrompt}`,
      timestamp: Date.now()
    });

    if (context.messageHistory && context.messageHistory.length > 0) {
      const recentMessages = context.messageHistory.slice(-10).map(msg => ({
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp || Date.now()
      }));
      messages.push(...recentMessages);
    }

    const userMessage = context.rawArgs
      ? `请执行技能，参数: ${context.rawArgs}`
      : '请执行技能';

    messages.push({
      role: 'user',
      content: userMessage,
      timestamp: Date.now()
    });

    const toolContext: ToolContext = {
      userId: context.userId,
      sessionId: context.sessionId,
      availableTools: context.availableTools || this.toolRegistry.getAllTools()
    };

    const toolOrchestrator = new ToolOrchestrator(this.toolRegistry);

    const skillSystemPrompt = this.buildSkillSystemPrompt(skill);

    const engine = new SOPAgentEngine({
      userId: context.userId,
      sessionId: context.sessionId,
      systemPrompt: skillSystemPrompt,
      aiModelManager: this.getAIModelManager(),
      toolOrchestrator: toolOrchestrator,
      maxTurns: skill.metadata.effort === 'quick' ? 5 : 15,
      maxTokens: 64000,
      maxApiCalls: skill.metadata.effort === 'quick' ? 3 : 10
    });

    let finalMessage = '';
    let toolResults: SkillResult['toolResults'] = [];
    let usage: SkillResult['usage'] | undefined;

    try {
      for await (const event of engine.submitUserInput(processedPrompt)) {
        switch (event.type) {
          case 'token':
            break;
          case 'tool_start':
            break;
          case 'tool_result':
            toolResults.push({
              toolName: event.toolName,
              toolCallId: event.toolCallId,
              success: event.success,
              data: event.data,
              error: event.error,
              duration: 0
            });
            break;
          case 'complete':
            finalMessage = event.finalMessage;
            usage = {
              totalTurns: event.turnCount,
              apiCalls: event.usage.apiCalls,
              estimatedTokens: event.usage.estimatedTokens,
              toolCalls: event.usage.toolCalls
            };
            break;
          case 'error':
            console.warn(`[SkillExecutor:executeInline] 引擎错误: ${event.message}`);
            break;
        }
      }
    } catch (error) {
      return {
        skillId: skill.id,
        skillName: skill.metadata.name,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        executionMode: SkillExecutionMode.Inline,
        toolResults,
        messages
      };
    }

    return {
      skillId: skill.id,
      skillName: skill.metadata.name,
      success: true,
      content: finalMessage,
      toolResults,
      executionMode: SkillExecutionMode.Inline,
      messages,
      usage
    };
  }

  /**
   * Fork模式执行
   *
   * 创建独立子Agent，有自己的消息历史和工具池。
   * 通过allowed-tools限制工具使用，不污染主对话上下文。
   *
   * @param skill - 要执行的技能
   * @param processedPrompt - 处理后的提示词
   * @param context - 技能执行上下文
   * @returns Promise<SkillResult> 执行结果
   */
  async executeFork(
    skill: Skill,
    processedPrompt: string,
    context: SkillContext
  ): Promise<SkillResult> {
    const forkId = this.generateExecutionId();
    const abortController = new AbortController();

    this.activeForks.set(forkId, abortController);

    try {
      const allowedToolNames = skill.metadata.allowedTools || [];
      const allowedTools = this.filterAllowedTools(allowedToolNames);

      const forkSystemPrompt = this.buildForkSystemPrompt(skill, allowedTools);

      const toolContext: ToolContext = {
        userId: context.userId,
        sessionId: `${context.sessionId}-fork-${forkId}`,
        availableTools: allowedTools
      };

      const toolOrchestrator = new ToolOrchestrator(
        this.createFilteredRegistry(allowedTools)
      );

      const forkSessionId = `skill-fork-${skill.id}-${Date.now()}`;

      const engine = new SOPAgentEngine({
        userId: context.userId,
        sessionId: forkSessionId,
        systemPrompt: forkSystemPrompt,
        aiModelManager: this.getAIModelManager(),
        toolOrchestrator: toolOrchestrator,
        maxTurns: skill.metadata.effort === 'quick' ? 5 : 20,
        maxTokens: 64000,
        maxApiCalls: skill.metadata.effort === 'quick' ? 3 : 15,
        abortController: abortController
      });

      let finalMessage = '';
      const childResults: SkillResult[] = [];
      let toolResults: SkillResult['toolResults'] = [];
      let usage: SkillResult['usage'] | undefined;

      try {
        for await (const event of engine.submitUserInput(processedPrompt)) {
          switch (event.type) {
            case 'token':
              break;
            case 'tool_start':
              break;
            case 'tool_result':
              toolResults.push({
                toolName: event.toolName,
                toolCallId: event.toolCallId,
                success: event.success,
                data: event.data,
                error: event.error,
                duration: 0
              });
              break;
            case 'complete':
              finalMessage = event.finalMessage;
              usage = {
                totalTurns: event.turnCount,
                apiCalls: event.usage.apiCalls,
                estimatedTokens: event.usage.estimatedTokens,
                toolCalls: event.usage.toolCalls
              };
              break;
            case 'error':
              console.warn(`[SkillExecutor:executeFork] 子Agent错误: ${event.message}`);
              break;
          }
        }
      } catch (error) {
        return {
          skillId: skill.id,
          skillName: skill.metadata.name,
          success: false,
          error: error instanceof Error ? error.message : String(error),
          executionMode: SkillExecutionMode.Fork,
          childResults,
          toolResults
        };
      }

      return {
        skillId: skill.id,
        skillName: skill.metadata.name,
        success: true,
        content: finalMessage,
        toolResults,
        executionMode: SkillExecutionMode.Fork,
        childResults,
        usage
      };
    } finally {
      this.activeForks.delete(forkId);
    }
  }

  /**
   * 聚合多个技能执行结果
   *
   * 将多个技能的结果合并为一个综合结果。
   * 用于批量执行技能后的结果汇总。
   *
   * @param results - 技能执行结果数组
   * @returns SkillResult 聚合后的结果
   */
  aggregateResults(results: SkillResult[]): SkillResult {
    if (results.length === 0) {
      return {
        skillId: 'aggregated',
        skillName: 'AggregatedResults',
        success: false,
        error: '没有可聚合的结果'
      };
    }

    if (results.length === 1) {
      return results[0];
    }

    const allToolResults = results.flatMap(r => r.toolResults || []);
    const allChildResults = results.flatMap(r => r.childResults || []);
    const allMessages = results.flatMap(r => r.messages || []);

    const totalUsage = results.reduce(
      (acc, r) => {
        if (r.usage) {
          acc.totalTurns += r.usage.totalTurns;
          acc.apiCalls += r.usage.apiCalls;
          acc.estimatedTokens += r.usage.estimatedTokens;
          acc.toolCalls += r.usage.toolCalls;
        }
        return acc;
      },
      { totalTurns: 0, apiCalls: 0, estimatedTokens: 0, toolCalls: 0 }
    );

    const successCount = results.filter(r => r.success).length;
    const allSuccess = successCount === results.length;

    const combinedContent = results
      .filter(r => r.content)
      .map((r, i) => `【${r.skillName}】\n${r.content}`)
      .join('\n\n---\n\n');

    const combinedErrors = results
      .filter(r => r.error)
      .map(r => `[${r.skillName}] ${r.error}`)
      .join('\n');

    return {
      skillId: 'aggregated',
      skillName: 'AggregatedResults',
      success: allSuccess,
      content: combinedContent || undefined,
      error: allSuccess ? undefined : combinedErrors,
      toolResults: allToolResults.length > 0 ? allToolResults : undefined,
      childResults: allChildResults.length > 0 ? allChildResults : undefined,
      messages: allMessages.length > 0 ? allMessages : undefined,
      usage: Object.keys(totalUsage).some(k => totalUsage[k as keyof typeof totalUsage] > 0)
        ? totalUsage
        : undefined,
      metadata: {
        aggregatedCount: results.length,
        successCount,
        failedCount: results.length - successCount
      }
    };
  }

  /**
   * 取消指定ID的Fork执行
   *
   * @param forkId - Fork执行ID
   */
  cancelFork(forkId: string): void {
    const controller = this.activeForks.get(forkId);
    if (controller) {
      controller.abort();
      this.activeForks.delete(forkId);
    }
  }

  /**
   * 取消所有正在执行的Fork
   */
  cancelAllForks(): void {
    this.activeForks.forEach((controller) => {
      controller.abort();
    });
    this.activeForks.clear();
  }

  /**
   * 获取当前活跃的Fork数量
   *
   * @returns 活跃Fork数量
   */
  getActiveForkCount(): number {
    return this.activeForks.size;
  }

  /**
   * 构建技能系统提示词
   *
   * @param skill - 技能对象
   * @returns 系统提示词
   */
  private buildSkillSystemPrompt(skill: Skill): string {
    const lines: string[] = [
      `你是一个专注于执行技能的AI助手。`,
      ``,
      `当前技能: ${skill.metadata.name}`,
      `技能描述: ${skill.metadata.description}`,
      ``
    ];

    if (skill.metadata.argumentHint) {
      lines.push(`参数提示: ${skill.metadata.argumentHint}`);
      lines.push(``);
    }

    if (skill.metadata.whenToUse) {
      lines.push(`何时使用: ${skill.metadata.whenToUse}`);
      lines.push(``);
    }

    lines.push(`请仔细阅读以下技能提示词，并按照要求执行。`);

    return lines.join('\n');
  }

  /**
   * 构建Fork模式系统提示词
   *
   * @param skill - 技能对象
   * @param allowedTools - 允许使用的工具列表
   * @returns 系统提示词
   */
  private buildForkSystemPrompt(skill: Skill, allowedTools: readonly Tool[]): string {
    const lines: string[] = [
      `【隔离子Agent】`,
      ``,
      `你是一个隔离环境中的技能执行助手。`,
      `你的执行是独立的，不会影响主对话上下文。`,
      ``,
      `技能: ${skill.metadata.name}`,
      `描述: ${skill.metadata.description}`,
      ``
    ];

    if (allowedTools.length > 0) {
      lines.push(`可用工具 (仅限以下工具):`);
      for (const tool of allowedTools) {
        lines.push(`- ${tool.name}: ${tool.description}`);
      }
      lines.push(``);
    } else {
      lines.push(`可用工具: 无 (仅文本交互)`);
      lines.push(``);
    }

    lines.push(`请严格按照技能要求执行，完成后返回结果。`);

    return lines.join('\n');
  }

  /**
   * 过滤允许使用的工具
   *
   * @param allowedToolNames - 允许的工具名称列表
   * @returns 过滤后的工具列表
   */
  private filterAllowedTools(allowedToolNames: string[]): readonly Tool[] {
    if (allowedToolNames.length === 0) {
      return this.toolRegistry.getAllTools();
    }

    return allowedToolNames
      .map(name => this.toolRegistry.getTool(name))
      .filter((tool): tool is Tool => tool !== undefined);
  }

  /**
   * 创建过滤后的工具注册中心
   *
   * @param allowedTools - 允许的工具列表
   * @returns 新的工具注册中心
   */
  private createFilteredRegistry(allowedTools: readonly Tool[]): ToolRegistry {
    const filteredRegistry = ToolRegistry.createInstance();
    for (const tool of allowedTools) {
      filteredRegistry.register(tool);
    }
    return filteredRegistry;
  }

  /**
   * 获取AI模型管理器
   *
   * @returns AI模型管理器实例
   */
  private getAIModelManager(): any {
    try {
      const { AIModelManager } = require('../../ai/AIModelManager');
      return AIModelManager.getInstance();
    } catch {
      console.warn('[SkillExecutor] 无法获取AIModelManager，使用默认实现');
      return this.createDefaultAIModelManager();
    }
  }

  /**
   * 创建默认AI模型管理器（用于测试或降级）
   *
   * @returns 默认AI模型管理器
   */
  private createDefaultAIModelManager(): any {
    return {
      async callModel(messages: any[], options?: any) {
        return {
          content: 'Skill execution completed (mock mode)',
          toolCalls: []
        };
      }
    };
  }

  /**
   * 生成执行ID
   *
   * @returns 唯一执行ID
   */
  private generateExecutionId(): string {
    return `skill-exec-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * 更新配置
   *
   * @param config - 新配置
   */
  updateConfig(config: Partial<SkillExecutorConfig>): void {
    this.config = { ...this.config, ...config };
    if (config.promptPipeline) {
      this.promptPipeline.updateConfig(config.promptPipeline);
    }
    if (config.agentId) {
      this.currentAgentId = config.agentId;
    }
  }

  /**
   * 获取当前配置
   *
   * @returns 当前配置
   */
  getConfig(): Readonly<Required<SkillExecutorConfig>> {
    return { ...this.config };
  }
}
