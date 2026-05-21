/**
 * HookEngine.ts - Hook 引擎核心实现
 *
 * 功能说明：
 * - 管理所有 Hook 的注册、匹配和执行
 * - 支持单例模式获取实例
 * - 实现 6 阶段流水线执行机制
 * - 提供信任状态管理
 *
 * @module core/hooks
 */

import {
  HookEventType,
  HookType,
  HookDefinition,
  HookConfig,
  HookInput,
  HookContext,
  HookResult,
  CommandHookConfig,
  PromptHookConfig,
  AgentHookConfig,
  CallbackHookConfig
} from './types';

/**
 * Hook 优先级定义
 * 数值越低优先级越高
 */
const HOOK_PRIORITY: Record<HookType, number> = {
  callback: 0,  // 回调函数最高优先级
  command: 1,
  prompt: 2,
  agent: 3
};

/**
 * 破坏性 Hook 类型列表
 * 这些 Hook 可能会修改系统状态或执行不可逆操作
 */
const DESTRUCTIVE_HOOK_TYPES: HookType[] = ['command', 'agent'];

/**
 * 信任状态类型
 */
type TrustStatus = 'trusted' | 'untrusted' | 'unknown';

/**
 * Hook 匹配结果
 */
interface MatchResult {
  hook: HookDefinition;
  matched: boolean;
}

/**
 * HookEngine 类 - Hook 系统核心引擎
 *
 * 设计原则：
 * 1. 单例模式确保全局唯一实例
 * 2. 分层存储：按事件、类型、会话分层管理 Hook
 * 3. 流水线执行：6 阶段标准化执行流程
 * 4. 快速路径：callback 类型 Hook 使用独立存储加速访问
 */
export class HookEngine {
  /** 单例实例 */
  private static instance: HookEngine | null = null;

  /** 按事件名存储的 Hook 映射 */
  private registeredHooks: Map<string, HookDefinition[]>;

  /** 回调函数 Hook 快速路径映射 */
  private callbackHooks: Map<string, HookDefinition[]>;

  /** 会话级 Hook 映射 */
  private sessionHooks: Map<string, HookDefinition[]>;

  /** 已执行的 once Hook 集合（用于去重） */
  private executedHooks: Set<string>;

  /** 工作区信任状态 */
  private trustStatus: TrustStatus;

  /**
   * 私有构造函数（单例模式）
   */
  private constructor() {
    this.registeredHooks = new Map();
    this.callbackHooks = new Map();
    this.sessionHooks = new Map();
    this.executedHooks = new Set();
    this.trustStatus = 'unknown';
  }

  /**
   * 获取 HookEngine 单例实例
   * @returns HookEngine 实例
   */
  public static getInstance(): HookEngine {
    if (!HookEngine.instance) {
      HookEngine.instance = new HookEngine();
    }
    return HookEngine.instance;
  }

  // ============================================================================
  // 一、Hook 注册方法
  // ============================================================================

  /**
   * 注册命令 Hook
   * @param event - 事件类型
   * @param matcher - 匹配模式（工具名、事件类型等）
   * @param config - 命令 Hook 配置
   * @returns 生成的 hookId
   */
  public registerCommandHook(
    event: HookEventType,
    matcher: string,
    config: Omit<CommandHookConfig, 'type'>
  ): string {
    const fullConfig: CommandHookConfig = { ...config, type: 'command' };
    return this.registerHook(event, matcher, fullConfig);
  }

  /**
   * 注册提示词 Hook
   * @param event - 事件类型
   * @param matcher - 匹配模式
   * @param config - 提示词 Hook 配置
   * @returns 生成的 hookId
   */
  public registerPromptHook(
    event: HookEventType,
    matcher: string,
    config: Omit<PromptHookConfig, 'type'>
  ): string {
    const fullConfig: PromptHookConfig = { ...config, type: 'prompt' };
    return this.registerHook(event, matcher, fullConfig);
  }

  /**
   * 注册 Agent Hook
   * @param event - 事件类型
   * @param matcher - 匹配模式
   * @param config - Agent Hook 配置
   * @returns 生成的 hookId
   */
  public registerAgentHook(
    event: HookEventType,
    matcher: string,
    config: Omit<AgentHookConfig, 'type'>
  ): string {
    const fullConfig: AgentHookConfig = { ...config, type: 'agent' };
    return this.registerHook(event, matcher, fullConfig);
  }

  /**
   * 注册回调函数 Hook
   * @param event - 事件类型
   * @param matcher - 匹配模式
   * @param callback - 回调函数
   * @returns 生成的 hookId
   */
  public registerCallbackHook(
    event: HookEventType,
    matcher: string,
    callback: (input: HookInput, context: HookContext) => Promise<HookResult>
  ): string {
    const config: CallbackHookConfig = {
      type: 'callback',
      callback,
      internal: true  // 回调函数默认启用快速路径
    };
    return this.registerHook(event, matcher, config);
  }

  /**
   * 通用 Hook 注册方法
   * @param event - 事件类型
   * @param matcher - 匹配模式
   * @param config - Hook 配置
   * @returns 生成的 hookId
   */
  public registerHook(event: HookEventType, matcher: string, config: HookConfig): string {
    // 生成唯一 hookId
    const hookId = this.generateHookId();

    // 创建 Hook 定义
    const hookDefinition: HookDefinition = {
      id: hookId,
      config,
      enabled: true
    };

    // 获取或创建事件对应的 Hook 列表
    if (!this.registeredHooks.has(event)) {
      this.registeredHooks.set(event, []);
    }
    this.registeredHooks.get(event)!.push(hookDefinition);

    // 如果是 callback 类型，同时添加到快速路径映射
    if (config.type === 'callback') {
      if (!this.callbackHooks.has(event)) {
        this.callbackHooks.set(event, []);
      }
      this.callbackHooks.get(event)!.push(hookDefinition);
    }

    return hookId;
  }

  /**
   * 注销 Hook
   * @param event - 事件类型
   * @param hookId - 要注销的 Hook ID
   * @returns 是否成功注销
   */
  public unregisterHook(event: HookEventType, hookId: string): boolean {
    const hooks = this.registeredHooks.get(event);
    if (!hooks) {
      return false;
    }

    const index = hooks.findIndex(h => h.id === hookId);
    if (index === -1) {
      return false;
    }

    // 从主注册表中移除
    hooks.splice(index, 1);

    // 如果是 callback 类型，同时从快速路径映射中移除
    const callbackList = this.callbackHooks.get(event);
    if (callbackList) {
      const callbackIndex = callbackList.findIndex(h => h.id === hookId);
      if (callbackIndex !== -1) {
        callbackList.splice(callbackIndex, 1);
      }
    }

    return true;
  }

  /**
   * 检查 Hook 是否已注册
   * @param event - 事件类型
   * @param hookId - Hook ID
   * @returns 是否存在
   */
  public hasHook(event: HookEventType, hookId: string): boolean {
    const hooks = this.registeredHooks.get(event);
    if (!hooks) {
      return false;
    }
    return hooks.some(h => h.id === hookId);
  }

  // ============================================================================
  // 二、Hook 执行核心方法
  // ============================================================================

  /**
   * 执行 Hook 的主入口
   * 实现 6 阶段流水线：
   * 1. 信任检查 - 未信任时跳过所有 Hook
   * 2. 模式匹配 - 获取所有匹配的 Hook
   * 3. 去重 - 移除已执行的 once Hook
   * 4. 分组 - 按类型分组
   * 5. 执行 - 只读 Hook 并行，写入 Hook 串行
   * 6. 聚合 - 收集所有结果
   *
   * @param event - 事件类型
   * @param input - Hook 输入数据
   * @param context - 执行上下文
   * @returns 所有 Hook 的执行结果
   */
  public async executeHooks(
    event: HookEventType,
    input: HookInput,
    context: HookContext
  ): Promise<HookResult[]> {
    const startTime = Date.now();
    const results: HookResult[] = [];

    // ========== 阶段 1：信任检查 ==========
    if (!this.trustCheck(event, input)) {
      return results;
    }

    // ========== 阶段 2：模式匹配 ==========
    const matchedHooks = this.getMatchingHooks(event, input.toolName);

    // ========== 阶段 3：去重 ==========
    const dedupedHooks = this.deduplicateHooks(matchedHooks);

    // ========== 阶段 4：分组 ==========
    const groupedHooks = this.groupHooksByType(dedupedHooks);

    // ========== 阶段 5：执行 ==========
    // 只读 Hook（callback、prompt）并行执行
    const readOnlyPromises: Promise<HookResult>[] = [];

    if (groupedHooks.callback) {
      groupedHooks.callback.forEach(hook => {
        readOnlyPromises.push(this.execCallbackHook(hook, input, context));
      });
    }

    if (groupedHooks.prompt) {
      groupedHooks.prompt.forEach(hook => {
        readOnlyPromises.push(this.execPromptHook(hook, input, context));
      });
    }

    // 并行执行只读 Hook
    const readOnlyResults = await Promise.all(readOnlyPromises);
    results.push(...readOnlyResults);

    // 写入 Hook（command、agent）串行执行
    if (groupedHooks.command) {
      for (const hook of groupedHooks.command) {
        const result = await this.execCommandHook(hook, input, context);
        results.push(result);
        // 如果是 once Hook，记录到已执行集合
        if ((hook.config as CommandHookConfig).once) {
          this.executedHooks.add(this.hookDedupKey(hook));
        }
      }
    }

    if (groupedHooks.agent) {
      for (const hook of groupedHooks.agent) {
        const result = await this.execAgentHook(hook, input, context);
        results.push(result);
        // 如果是 once Hook，记录到已执行集合
        if ((hook.config as AgentHookConfig).once) {
          this.executedHooks.add(this.hookDedupKey(hook));
        }
      }
    }

    return results;
  }

  /**
   * 信任检查
   * @param event - 事件类型
   * @param input - Hook 输入
   * @returns 是否通过信任检查
   */
  private trustCheck(event: HookEventType, input: HookInput): boolean {
    // 如果信任状态为 untrusted，直接跳过所有 Hook
    if (this.trustStatus === 'untrusted') {
      return false;
    }

    // 如果信任状态为 unknown 或 'trusted'，允许执行
    return true;
  }

  /**
   * 阶段 2：获取匹配的 Hook
   * @param event - 事件类型
   * @param toolName - 工具名称（可选）
   * @returns 匹配的 Hook 列表
   */
  private getMatchingHooks(event: HookEventType, toolName?: string): HookDefinition[] {
    const hooks = this.registeredHooks.get(event) || [];
    const matched: HookDefinition[] = [];

    for (const hook of hooks) {
      // 跳过未启用的 Hook
      if (hook.enabled === false) {
        continue;
      }

      // 对于工具事件，需要匹配工具名
      // matcher 为空表示匹配所有
      const matcher = (hook.config as any).if || '';
      if (toolName && matcher) {
        if (this.matchesPattern(matcher, toolName)) {
          matched.push(hook);
        }
      } else {
        // 无需工具名匹配或没有 matcher
        matched.push(hook);
      }
    }

    return matched;
  }

  /**
   * 阶段 3：去重 - 移除已执行的 once Hook
   * @param hooks - 待去重的 Hook 列表
   * @returns 去重后的 Hook 列表
   */
  private deduplicateHooks(hooks: HookDefinition[]): HookDefinition[] {
    return hooks.filter(hook => {
      // 只对 once Hook 进行去重
      const config = hook.config;
      if ('once' in config && config.once) {
        const dedupKey = this.hookDedupKey(hook);
        // 如果已执行过，跳过
        if (this.executedHooks.has(dedupKey)) {
          return false;
        }
      }
      return true;
    });
  }

  /**
   * 阶段 4：按类型分组 Hook
   * @param hooks - 要分组的 Hook 列表
   * @returns 按类型分组的 Hook 对象
   */
  private groupHooksByType(hooks: HookDefinition[]): Record<HookType, HookDefinition[] | undefined> {
    const groups: Record<HookType, HookDefinition[]> = {
      callback: [],
      command: [],
      prompt: [],
      agent: []
    };

    for (const hook of hooks) {
      const type = hook.config.type;
      groups[type].push(hook);
    }

    return {
      callback: groups.callback.length > 0 ? groups.callback : undefined,
      command: groups.command.length > 0 ? groups.command : undefined,
      prompt: groups.prompt.length > 0 ? groups.prompt : undefined,
      agent: groups.agent.length > 0 ? groups.agent : undefined
    };
  }

  // ============================================================================
  // 三、Hook 匹配逻辑
  // ============================================================================

  /**
   * 三级模式匹配
   * 1. 精确匹配：pattern === value
   * 2. 管道分隔：pattern.split('|').includes(value)
   * 3. 正则表达式：new RegExp(pattern).test(value)
   *
   * @param pattern - 匹配模式
   * @param value - 要匹配的值
   * @returns 是否匹配
   */
  public matchesPattern(pattern: string, value: string): boolean {
    if (!pattern || !value) {
      return false;
    }

    // 1. 精确匹配
    if (pattern === value) {
      return true;
    }

    // 2. 管道分隔匹配（如 "read|write|delete"）
    if (pattern.includes('|')) {
      const options = pattern.split('|').map(p => p.trim());
      if (options.includes(value)) {
        return true;
      }
    }

    // 3. 正则表达式匹配
    try {
      const regex = new RegExp(pattern);
      return regex.test(value);
    } catch {
      // 正则表达式无效时返回不匹配
      return false;
    }
  }

  /**
   * 生成 Hook 去重的唯一键
   * 用于判断 once Hook 是否已执行
   *
   * @param hook - Hook 定义
   * @returns 去重唯一键
   */
  public hookDedupKey(hook: HookDefinition): string {
    const config = hook.config;
    // 使用 Hook ID + 事件 + 类型作为去重键
    return `${hook.id}:${config.type}`;
  }

  // ============================================================================
  // 四、工具类型判断
  // ============================================================================

  /**
   * 判断是否为只读 Hook
   * 只读 Hook 可以并行执行，不会修改系统状态
   *
   * @param hook - Hook 定义
   * @returns 是否为只读 Hook
   */
  public isReadOnlyHook(hook: HookDefinition): boolean {
    const type = hook.config.type;
    // callback 和 prompt 是只读的
    return type === 'callback' || type === 'prompt';
  }

  /**
   * 判断是否为破坏性 Hook
   * 破坏性 Hook 可能执行不可逆操作，需要特别处理
   *
   * @param hook - Hook 定义
   * @returns 是否为破坏性 Hook
   */
  public isDestructiveHook(hook: HookDefinition): boolean {
    const type = hook.config.type;
    return DESTRUCTIVE_HOOK_TYPES.includes(type);
  }

  // ============================================================================
  // 五、内置 Hook 执行器
  // ============================================================================

  /**
   * 执行命令 Hook
   * @param hook - Hook 定义
   * @param input - Hook 输入
   * @param context - 执行上下文
   * @returns 执行结果
   */
  private async execCommandHook(
    hook: HookDefinition,
    input: HookInput,
    context: HookContext
  ): Promise<HookResult> {
    const startTime = Date.now();
    const config = hook.config as CommandHookConfig;

    try {
      // 注意：实际执行命令的逻辑需要根据具体需求实现
      // 这里仅返回成功结果作为占位
      const output = {
        command: config.command,
        executed: true,
        timestamp: Date.now()
      };

      return {
        id: hook.id,
        success: true,
        output,
        executionTime: Date.now() - startTime
      };
    } catch (error) {
      return {
        id: hook.id,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        executionTime: Date.now() - startTime
      };
    }
  }

  /**
   * 执行回调函数 Hook
   * @param hook - Hook 定义
   * @param input - Hook 输入
   * @param context - 执行上下文
   * @returns 执行结果
   */
  private async execCallbackHook(
    hook: HookDefinition,
    input: HookInput,
    context: HookContext
  ): Promise<HookResult> {
    const startTime = Date.now();
    const config = hook.config as CallbackHookConfig;

    try {
      const result = await config.callback(input, context);
      return {
        ...result,
        id: hook.id,
        executionTime: Date.now() - startTime
      };
    } catch (error) {
      return {
        id: hook.id,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        executionTime: Date.now() - startTime
      };
    }
  }

  /**
   * 执行提示词 Hook
   * @param hook - Hook 定义
   * @param input - Hook 输入
   * @param context - 执行上下文
   * @returns 执行结果
   */
  private async execPromptHook(
    hook: HookDefinition,
    input: HookInput,
    context: HookContext
  ): Promise<HookResult> {
    const startTime = Date.now();
    const config = hook.config as PromptHookConfig;

    try {
      // 注意：实际调用 LLM 的逻辑需要根据具体需求实现
      // 这里仅返回成功结果作为占位
      const output = {
        prompt: config.prompt,
        model: config.model,
        executed: true,
        timestamp: Date.now()
      };

      return {
        id: hook.id,
        success: true,
        output,
        executionTime: Date.now() - startTime
      };
    } catch (error) {
      return {
        id: hook.id,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        executionTime: Date.now() - startTime
      };
    }
  }

  /**
   * 执行 Agent Hook
   * @param hook - Hook 定义
   * @param input - Hook 输入
   * @param context - 执行上下文
   * @returns 执行结果
   */
  private async execAgentHook(
    hook: HookDefinition,
    input: HookInput,
    context: HookContext
  ): Promise<HookResult> {
    const startTime = Date.now();
    const config = hook.config as AgentHookConfig;

    try {
      // 注意：实际调用 Agent 的逻辑需要根据具体需求实现
      // 这里仅返回成功结果作为占位
      const output = {
        prompt: config.prompt,
        model: config.model,
        executed: true,
        timestamp: Date.now()
      };

      return {
        id: hook.id,
        success: true,
        output,
        executionTime: Date.now() - startTime
      };
    } catch (error) {
      return {
        id: hook.id,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        executionTime: Date.now() - startTime
      };
    }
  }

  // ============================================================================
  // 六、信任状态管理
  // ============================================================================

  /**
   * 设置信任状态
   * @param status - 信任状态
   */
  public setTrustStatus(status: TrustStatus): void {
    this.trustStatus = status;
  }

  /**
   * 检查工作区是否已信任
   * @returns 是否已信任
   */
  public isTrusted(): boolean {
    return this.trustStatus === 'trusted';
  }

  /**
   * 获取当前信任状态
   * @returns 当前信任状态
   */
  public getTrustStatus(): TrustStatus {
    return this.trustStatus;
  }

  // ============================================================================
  // 七、辅助方法
  // ============================================================================

  /**
   * 生成唯一的 Hook ID
   * @returns 唯一 ID
   */
  private generateHookId(): string {
    return `hook_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 清除所有已执行的 once Hook 记录
   * 通常在新的会话开始时调用
   */
  public clearExecutedHooks(): void {
    this.executedHooks.clear();
  }

  /**
   * 重置 HookEngine 到初始状态
   * 用于测试或完全重新初始化
   */
  public reset(): void {
    this.registeredHooks.clear();
    this.callbackHooks.clear();
    this.sessionHooks.clear();
    this.executedHooks.clear();
    this.trustStatus = 'unknown';
  }

  /**
   * 获取所有已注册的 Hook 数量
   * @returns Hook 总数
   */
  public getHookCount(): number {
    let count = 0;
    for (const hooks of this.registeredHooks.values()) {
      count += hooks.length;
    }
    return count;
  }

  /**
   * 获取指定事件的 Hook 数量
   * @param event - 事件类型
   * @returns Hook 数量
   */
  public getHookCountByEvent(event: HookEventType): number {
    return this.registeredHooks.get(event)?.length || 0;
  }

  // ============================================================================
  // 八、配置导入导出
  // ============================================================================

  /**
   * 导出 Hook 配置
   *
   * 将当前 HookEngine 实例中的所有 Hook 配置导出为可序列化的配置对象
   * 导出的配置不包含运行时状态（如 enabled 状态、已执行的 once Hook 等）
   *
   * @returns HooksConfig 配置对象
   *
   * @example
   * ```typescript
   * const config = engine.exportConfig();
   * // config 格式: { 'PreToolUse': [{ matcher: 'read', hooks: [...] }] }
   * ```
   */
  public exportConfig(): HooksConfig {
    const config: HooksConfig = {};

    // 遍历所有已注册的事件和 Hook
    for (const [event, hooks] of this.registeredHooks.entries()) {
      if (hooks.length === 0) {
        continue;
      }

      // 按 matcher 分组
      const matcherMap = new Map<string, HookDefinition[]>();

      for (const hook of hooks) {
        // 从 config.if 获取 matcher，如果不存在则使用空字符串表示匹配所有
        const matcher = (hook.config as any).if || '';

        if (!matcherMap.has(matcher)) {
          matcherMap.set(matcher, []);
        }
        matcherMap.get(matcher)!.push({
          id: hook.id,
          name: hook.name,
          config: hook.config,
          enabled: hook.enabled
        });
      }

      // 转换为数组格式
      config[event] = Array.from(matcherMap.entries()).map(([matcher, hookDefs]) => ({
        matcher: matcher || undefined,
        hooks: hookDefs
      }));
    }

    return config;
  }

  /**
   * 导入 Hook 配置
   *
   * 将配置对象中的 Hook 批量注册到 HookEngine 实例中
   * 导入前会先清除现有的所有 Hook（除非是运行时添加的内部 Hook）
   *
   * @param config - 要导入的 HooksConfig 配置对象
   *
   * @example
   * ```typescript
   * engine.importConfig({
   *   'PreToolUse': [
   *     { matcher: 'read', hooks: [{ id: 'h1', config: { type: 'command', command: 'echo test' } }] }
   *   ]
   * });
   * ```
   */
  public importConfig(config: HooksConfig): void {
    // 导入前先清除现有 Hook
    this.clearAll();

    // 遍历配置中的每个事件
    for (const [event, matchers] of Object.entries(config)) {
      if (!Array.isArray(matchers)) {
        continue;
      }

      // 遍历每个匹配器
      for (const matcher of matchers) {
        if (!matcher.hooks || !Array.isArray(matcher.hooks)) {
          continue;
        }

        // 遍历每个 Hook 定义并注册
        for (const hookDef of matcher.hooks) {
          if (!hookDef.id || !hookDef.config) {
            console.warn(`[HookEngine] 跳过无效的 Hook 定义:`, hookDef);
            continue;
          }

          // 直接添加到注册表（绕过 generateHookId，因为配置中已有 id）
          const hookDefinition: HookDefinition = {
            id: hookDef.id,
            name: hookDef.name,
            config: hookDef.config,
            enabled: hookDef.enabled !== false
          };

          // 添加到主注册表
          if (!this.registeredHooks.has(event)) {
            this.registeredHooks.set(event, []);
          }
          this.registeredHooks.get(event)!.push(hookDefinition);

          // 如果是 callback 类型，同时添加到快速路径映射
          if (hookDef.config.type === 'callback') {
            if (!this.callbackHooks.has(event)) {
              this.callbackHooks.set(event, []);
            }
            this.callbackHooks.get(event)!.push(hookDefinition);
          }
        }
      }
    }
  }

  /**
   * 清除所有 Hook
   *
   * 重置 HookEngine 到初始状态，清除：
   * - 所有已注册的 Hook
   * - 所有回调函数 Hook（快速路径）
   * - 所有会话级 Hook
   * - 所有已执行的 once Hook 记录
   *
   * 注意：此方法不会清除信任状态
   *
   * @example
   * ```typescript
   * engine.clearAll();
   * ```
   */
  public clearAll(): void {
    this.registeredHooks.clear();
    this.callbackHooks.clear();
    this.sessionHooks.clear();
    this.executedHooks.clear();
  }
}

// 导出单例获取方法作为默认导出
export default HookEngine.getInstance;
