/**
 * MemoryProvider 接口与 MemoryManager 记忆管理中枢
 *
 * 定义记忆提供者的核心契约。每个提供者实现此接口后可被 MemoryManager
 * 统一管理，实现跨会话的持久记忆 recall。
 *
 * 设计参考 Hermes Agent 的 MemoryProvider 抽象基类。
 *
 * 生命周期（由 MemoryManager 调用）：
 *   initialize()          - 初始化连接、创建资源
 *   buildSystemPrompt()   - 构建系统提示词
 *   prefetch(query, sessionId)  - 每次对话前召回相关上下文
 *   queuePrefetch(query, sessionId) - 后台预取供下一轮使用
 *   syncTurn(userContent, assistantContent, sessionId) - 对话后同步记忆
 *   getToolSchemas()      - 获取工具 schema 供模型调用
 *   handleToolCall(name, args) - 处理工具调用
 *   shutdown()            - 清理资源
 *
 * 可选钩子（子类可选择性实现）：
 *   onTurnStart(turn, message, kwargs)   - 每轮对话开始时触发
 *   onSessionEnd(messages)               - 会话结束时触发
 *   onPreCompress(messages)              - 上下文压缩前触发
 *   onMemoryWrite(action, target, content) - 内置记忆写入时触发
 *   onDelegation(task, result, kwargs)   - 子代理完成时触发
 */

/**
 * MemoryToolSchema - 记忆工具 Schema 定义
 *
 * 遵循 OpenAI 函数调用格式，用于向 AI 模型暴露记忆工具。
 */
export interface MemoryToolSchema {
  /** 工具名称 */
  name: string;
  /** 工具描述 */
  description: string;
  /** JSON Schema 格式的参数定义 */
  parameters: Record<string, unknown>;
}

/**
 * ToolCallArgs - 工具调用参数类型
 */
export type ToolCallArgs = Record<string, unknown>;

/**
 * 记忆提供者接口
 *
 * 所有记忆提供者（内置和外部插件）都必须实现此接口。
 * MemoryManager 通过此接口统一管理所有提供者。
 */
export interface MemoryProvider {
  /**
   * 提供者名称（唯一标识）
   * 例如：'builtin', 'honcho', 'hindsight'
   */
  readonly name: string;

  /**
   * 检查提供者是否已配置并可用
   *
   * 在 Agent 初始化时调用，决定是否激活此提供者。
   * 不应进行网络调用，仅检查配置和依赖。
   *
   * @returns 如果提供者可用则返回 true
   */
  isAvailable(): boolean;

  /**
   * 初始化提供者（会话级别）
   *
   * 在 Agent 启动时调用一次，可创建资源、建立连接、
   * 启动后台线程等。
   *
   * @param sessionId - 会话 ID
   * @param kwargs    - 额外参数（hermesHome, platform 等）
   */
  initialize(sessionId: string, kwargs?: Record<string, unknown>): void | Promise<void>;

  /**
   * 构建系统提示词
   *
   * 在系统提示词组装期间调用，返回静态提供者信息（指令、状态）。
   * 召回的上下文通过 prefetch() 单独注入。
   *
   * @returns 系统提示词文本，返回空字符串则跳过
   */
  buildSystemPrompt(): string;

  /**
   * 为即将到来的对话轮次召回相关上下文
   *
   * 在每次 API 调用前调用。返回要注入的格式化文本，
   * 或空字符串表示无相关内容。实现应保持快速——
   * 使用后台线程进行实际召回，此处返回缓存结果。
   *
   * @param query     - 查询语义（用户消息）
   * @param sessionId - 会话 ID（可选，用于多会话场景）
   * @returns 召回的上下文文本
   */
  prefetch(query: string, sessionId?: string): string;

  /**
   * 为下一轮对话排队后台召回
   *
   * 在每次轮次完成后调用。结果将在下一轮由 prefetch() 消费。
   * 默认为空操作——实现后台预取的提供者应重写此方法。
   *
   * @param query     - 查询语义
   * @param sessionId - 会话 ID
   */
  queuePrefetch(query: string, sessionId?: string): void;

  /**
   * 将已完成的对话轮次持久化到后端
   *
   * 在每次对话后调用。应是非阻塞的——如果后端有延迟，
   * 应排队进行后台处理。
   *
   * @param userContent      - 用户消息内容
   * @param assistantContent - 助手回复内容
   * @param sessionId        - 会话 ID
   */
  syncTurn(userContent: string, assistantContent: string, sessionId?: string): void;

  /**
   * 获取此提供者暴露的工具 schema
   *
   * 每个 schema 应遵循 OpenAI 函数调用格式：
   * { name: "...", description: "...", parameters: {...} }
   *
   * 如果此提供者没有工具（仅上下文），返回空数组。
   *
   * @returns 工具 schema 数组
   */
  getToolSchemas(): MemoryToolSchema[];

  /**
   * 处理此提供者工具之一的工具调用
   *
   * 必须返回 JSON 字符串（工具结果）。
   * 仅对 getToolSchemas() 返回的工具名称调用。
   *
   * @param toolName - 工具名称
   * @param args     - 工具参数
   * @returns JSON 字符串结果
   */
  handleToolCall(toolName: string, args: ToolCallArgs): string | Promise<string>;

  /**
   * 优雅关闭 - 刷新队列、关闭连接
   */
  shutdown(): void | Promise<void>;

  // ===== 可选钩子（子类可选择性实现） =====

  /**
   * 在每轮对话开始时调用
   *
   * 用于轮次计数、范围管理、定期维护。
   *
   * @param turnNumber - 当前轮次编号
   * @param message    - 用户消息
   * @param kwargs     - 额外参数（remainingTokens, model, platform, toolCount）
   */
  onTurnStart?(turnNumber: number, message: string, kwargs?: Record<string, unknown>): void;

  /**
   * 在会话结束时调用（显式退出或超时）
   *
   * 用于会话结束的事实提取、总结等。
   * messages 是完整的对话历史。
   *
   * 注意：不是在每次对话后调用，仅在真正的会话边界调用
   * （CLI 退出、/reset、网关会话过期）。
   *
   * @param messages - 完整对话历史
   */
  onSessionEnd?(messages: Array<Record<string, unknown>>): void;

  /**
   * 在上下文压缩丢弃旧消息前调用
   *
   * 用于从即将被压缩的消息中提取洞察。
   *
   * @param messages - 将被总结/丢弃的消息列表
   * @returns 要包含在压缩摘要提示中的文本
   */
  onPreCompress?(messages: Array<Record<string, unknown>>): string;

  /**
   * 在内置记忆工具写入条目时调用
   *
   * 用于将内置记忆写入镜像到此提供者的后端。
   *
   * @param action  - 'add', 'replace', 或 'remove'
   * @param target  - 'memory' 或 'user'
   * @param content - 条目内容
   */
  onMemoryWrite?(action: 'add' | 'replace' | 'remove', target: string, content: string): void;

  /**
   * 在父代理中，当子代理完成时调用
   *
   * 父代理的记忆提供者获取 task+result 对作为
   * 委托内容和返回结果的观察。子代理本身没有
   * 提供者会话（skipMemory=true）。
   *
   * @param task           - 委托提示
   * @param result         - 子代理的最终回复
   * @param childSessionId - 子代理的会话 ID
   * @param kwargs         - 额外参数
   */
  onDelegation?(task: string, result: string, childSessionId?: string, kwargs?: Record<string, unknown>): void;
}

/**
 * 工具调用路由信息
 * 用于 MemoryManager 内部工具名称到提供者的映射
 */
export interface ToolRouteInfo {
  toolName: string;
  provider: MemoryProvider;
}

/**
 * MemoryManager - 记忆管理中枢
 *
 * 统一管理内置记忆提供者（BuiltinMemoryProvider）和最多一个
 * 外部插件记忆提供者。
 *
 * 是 run_agent.ts 中的单一集成点，替代分散的每个后端的代码。
 *
 * 内置提供者（BuiltinMemoryProvider）始终首先注册且不可移除。
 * 仅允许一个外部（非内置）提供者——尝试注册第二个外部提供者
 * 将被拒绝并给出警告。这防止了工具 schema 膨胀和记忆后端冲突。
 *
 * 使用示例：
 *   const manager = new MemoryManager();
 *   manager.addProvider(new BuiltinMemoryProvider(config));
 *   // 最多只允许一个外部提供者：
 *   manager.addProvider(pluginProvider);
 *
 *   // 系统提示词
 *   const systemPrompt = manager.buildSystemPrompt();
 *
 *   // 对话前预取
 *   const context = manager.prefetchAll(userMessage);
 *
 *   // 对话后同步
 *   manager.syncAll(userMsg, assistantResponse);
 *   manager.queuePrefetchAll(userMsg);
 */
export class MemoryManager {
  /** 所有已注册的提供者列表（内置提供者始终在首位） */
  private readonly _providers: MemoryProvider[] = [];

  /** 工具名称到提供者的映射，用于路由工具调用 */
  private readonly _toolToProvider: Map<string, MemoryProvider> = new Map();

  /** 是否已注册外部提供者（非内置） */
  private _hasExternal: boolean = false;

  constructor() {
    // 初始化时不注册任何提供者，由外部显式添加
  }

  // ===== 提供者注册 =====

  /**
   * 注册记忆提供者
   *
   * 内置提供者（name 为 "builtin"）始终被接受。
   * 仅允许一个外部（非内置）提供者——第二次尝试将被拒绝并给出警告。
   *
   * @param provider - 要注册的记忆提供者
   */
  addProvider(provider: MemoryProvider): void {
    const isBuiltin = provider.name === 'builtin';

    if (!isBuiltin) {
      if (this._hasExternal) {
        // 查找已注册的外部提供者名称
        const existing = this._providers.find(p => p.name !== 'builtin')?.name ?? 'unknown';
        console.warn(
          `[MemoryManager] 拒绝注册记忆提供者 '${provider.name}' — ` +
          `外部提供者 '${existing}' 已注册。` +
          `每次只允许一个外部记忆提供者。`
        );
        return;
      }
      this._hasExternal = true;
    }

    this._providers.push(provider);

    // 索引工具名称 -> 提供者，用于路由
    for (const schema of provider.getToolSchemas()) {
      const toolName = schema.name;
      if (toolName && !this._toolToProvider.has(toolName)) {
        this._toolToProvider.set(toolName, provider);
      } else if (toolName && this._toolToProvider.has(toolName)) {
        const existingProvider = this._toolToProvider.get(toolName)!;
        console.warn(
          `[MemoryManager] 记忆工具名称冲突：'${toolName}' 已由 ` +
          `${existingProvider.name} 注册，忽略来自 ${provider.name} 的注册`
        );
      }
    }

    console.log(
      `[MemoryManager] 记忆提供者 '${provider.name}' 已注册 ` +
      `(${provider.getToolSchemas().length} 个工具)`
    );
  }

  /**
   * 获取所有已注册的提供者（按注册顺序）
   */
  get providers(): ReadonlyArray<MemoryProvider> {
    return [...this._providers];
  }

  /**
   * 按名称获取提供者
   *
   * @param name - 提供者名称
   * @returns 提供者实例，如果未找到则返回 undefined
   */
  getProvider(name: string): MemoryProvider | undefined {
    return this._providers.find(p => p.name === name);
  }

  /**
   * 检查是否已注册外部提供者
   */
  get hasExternalProvider(): boolean {
    return this._hasExternal;
  }

  // ===== 系统提示词 =====

  /**
   * 收集所有提供者的系统提示词块
   *
   * 返回组合文本，如果没有提供者贡献内容则返回空字符串。
   * 每个非空块都以提供者名称标注。
   *
   * @returns 组合的系统提示词
   */
  buildSystemPrompt(): string {
    const blocks: string[] = [];

    for (const provider of this._providers) {
      try {
        const block = provider.buildSystemPrompt();
        if (block && block.trim()) {
          blocks.push(block);
        }
      } catch (error) {
        console.warn(
          `[MemoryManager] 提供者 '${provider.name}' 的 buildSystemPrompt() 失败:`,
          error
        );
      }
    }

    return blocks.join('\n\n');
  }

  // ===== 预取 / 召回 =====

  /**
   * 从所有提供者收集预取上下文
   *
   * 返回按提供者标注的合并上下文文本。跳过空的提供者。
   * 一个提供者的失败不会阻塞其他提供者。
   *
   * @param query     - 查询语义（用户消息）
   * @param sessionId - 会话 ID
   * @returns 合并的预取上下文
   */
  prefetchAll(query: string, sessionId?: string): string {
    const parts: string[] = [];

    for (const provider of this._providers) {
      try {
        const result = provider.prefetch(query, sessionId);
        if (result && result.trim()) {
          parts.push(result);
        }
      } catch (error) {
        console.debug(
          `[MemoryManager] 提供者 '${provider.name}' 的 prefetch 失败（非致命）:`,
          error
        );
      }
    }

    return parts.join('\n\n');
  }

  /**
   * 在所有提供者上为下一轮对话排队后台预取
   *
   * @param query     - 查询语义
   * @param sessionId - 会话 ID
   */
  queuePrefetchAll(query: string, sessionId?: string): void {
    for (const provider of this._providers) {
      try {
        provider.queuePrefetch(query, sessionId);
      } catch (error) {
        console.debug(
          `[MemoryManager] 提供者 '${provider.name}' 的 queuePrefetch 失败（非致命）:`,
          error
        );
      }
    }
  }

  // ===== 同步 =====

  /**
   * 将已完成的对话轮次同步到所有提供者
   *
   * @param userContent      - 用户消息内容
   * @param assistantContent - 助手回复内容
   * @param sessionId        - 会话 ID
   */
  syncAll(userContent: string, assistantContent: string, sessionId?: string): void {
    for (const provider of this._providers) {
      try {
        provider.syncTurn(userContent, assistantContent, sessionId);
      } catch (error) {
        console.warn(
          `[MemoryManager] 提供者 '${provider.name}' 的 syncTurn 失败:`,
          error
        );
      }
    }
  }

  // ===== 工具管理 =====

  /**
   * 收集所有提供者的工具 schema
   *
   * 使用去重机制，确保工具名称不重复。
   *
   * @returns 工具 schema 数组
   */
  getAllToolSchemas(): MemoryToolSchema[] {
    const schemas: MemoryToolSchema[] = [];
    const seen = new Set<string>();

    for (const provider of this._providers) {
      try {
        for (const schema of provider.getToolSchemas()) {
          const name = schema.name;
          if (name && !seen.has(name)) {
            schemas.push(schema);
            seen.add(name);
          }
        }
      } catch (error) {
        console.warn(
          `[MemoryManager] 提供者 '${provider.name}' 的 getToolSchemas() 失败:`,
          error
        );
      }
    }

    return schemas;
  }

  /**
   * 获取所有提供者的所有工具名称集合
   */
  getAllToolNames(): Set<string> {
    return new Set(this._toolToProvider.keys());
  }

  /**
   * 检查是否有任何提供者处理此工具
   *
   * @param toolName - 工具名称
   * @returns 如果存在处理此工具的提供者则返回 true
   */
  hasTool(toolName: string): boolean {
    return this._toolToProvider.has(toolName);
  }

  /**
   * 将工具调用路由到正确的提供者
   *
   * 返回 JSON 字符串结果。如果没有提供者处理此工具则抛出错误。
   *
   * @param toolName - 工具名称
   * @param args     - 工具参数
   * @returns JSON 字符串结果
   * @throws Error 如果没有提供者处理此工具
   */
  handleToolCall(toolName: string, args: ToolCallArgs): string | Promise<string> {
    const provider = this._toolToProvider.get(toolName);
    if (!provider) {
      return JSON.stringify({
        error: `No memory provider handles tool '${toolName}'`
      });
    }

    try {
      return provider.handleToolCall(toolName, args);
    } catch (error) {
      console.error(
        `[MemoryManager] 提供者 '${provider.name}' 的 handleToolCall(${toolName}) 失败:`,
        error
      );
      return JSON.stringify({
        error: `Memory tool '${toolName}' failed: ${error instanceof Error ? error.message : String(error)}`
      });
    }
  }

  // ===== 生命周期钩子 =====

  /**
   * 通知所有提供者新轮次开始
   *
   * @param turnNumber - 当前轮次编号
   * @param message    - 用户消息
   * @param kwargs     - 额外参数（remainingTokens, model, platform, toolCount）
   */
  onTurnStart(turnNumber: number, message: string, kwargs?: Record<string, unknown>): void {
    for (const provider of this._providers) {
      try {
        provider.onTurnStart?.(turnNumber, message, kwargs);
      } catch (error) {
        console.debug(
          `[MemoryManager] 提供者 '${provider.name}' 的 onTurnStart 失败:`,
          error
        );
      }
    }
  }

  /**
   * 通知所有提供者会话结束
   *
   * @param messages - 完整对话历史
   */
  onSessionEnd(messages: Array<Record<string, unknown>>): void {
    for (const provider of this._providers) {
      try {
        provider.onSessionEnd?.(messages);
      } catch (error) {
        console.debug(
          `[MemoryManager] 提供者 '${provider.name}' 的 onSessionEnd 失败:`,
          error
        );
      }
    }
  }

  /**
   * 通知所有提供者即将进行上下文压缩
   *
   * 返回提供者贡献的要包含在压缩摘要提示中的文本。
   * 如果没有提供者贡献则返回空字符串。
   *
   * @param messages - 将被总结/丢弃的消息列表
   * @returns 组合的压缩前文本
   */
  onPreCompress(messages: Array<Record<string, unknown>>): string {
    const parts: string[] = [];

    for (const provider of this._providers) {
      try {
        const result = provider.onPreCompress?.(messages);
        if (result && result.trim()) {
          parts.push(result);
        }
      } catch (error) {
        console.debug(
          `[MemoryManager] 提供者 '${provider.name}' 的 onPreCompress 失败:`,
          error
        );
      }
    }

    return parts.join('\n\n');
  }

  /**
   * 在内置记忆工具写入时通知外部提供者
   *
   * 跳过内置提供者本身（它是写入的来源）。
   *
   * @param action  - 'add', 'replace', 或 'remove'
   * @param target  - 'memory' 或 'user'
   * @param content - 条目内容
   */
  onMemoryWrite(action: 'add' | 'replace' | 'remove', target: string, content: string): void {
    for (const provider of this._providers) {
      if (provider.name === 'builtin') {
        continue;
      }
      try {
        provider.onMemoryWrite?.(action, target, content);
      } catch (error) {
        console.debug(
          `[MemoryManager] 提供者 '${provider.name}' 的 onMemoryWrite 失败:`,
          error
        );
      }
    }
  }

  /**
   * 通知所有提供者子代理已完成
   *
   * @param task           - 委托提示
   * @param result         - 子代理的最终回复
   * @param childSessionId - 子代理的会话 ID
   * @param kwargs         - 额外参数
   */
  onDelegation(task: string, result: string, childSessionId?: string, kwargs?: Record<string, unknown>): void {
    for (const provider of this._providers) {
      try {
        provider.onDelegation?.(task, result, childSessionId, kwargs);
      } catch (error) {
        console.debug(
          `[MemoryManager] 提供者 '${provider.name}' 的 onDelegation 失败:`,
          error
        );
      }
    }
  }

  /**
   * 关闭所有提供者（逆序关闭以确保清理干净）
   */
  shutdownAll(): void | Promise<void> {
    // 逆序关闭，确保依赖关系正确处理
    const reversedProviders = [...this._providers].reverse();

    for (const provider of reversedProviders) {
      try {
        provider.shutdown();
      } catch (error) {
        console.warn(
          `[MemoryManager] 提供者 '${provider.name}' 的 shutdown 失败:`,
          error
        );
      }
    }
  }

  /**
   * 初始化所有提供者
   *
   * @param sessionId - 会话 ID
   * @param kwargs    - 额外参数
   */
  initializeAll(sessionId: string, kwargs?: Record<string, unknown>): void {
    for (const provider of this._providers) {
      try {
        provider.initialize(sessionId, kwargs);
      } catch (error) {
        console.warn(
          `[MemoryManager] 提供者 '${provider.name}' 的 initialize 失败:`,
          error
        );
      }
    }
  }
}
