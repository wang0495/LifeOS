/**
 * ToolRegistry.ts - 工具注册中心
 * 
 * 负责管理所有 AI 工具的注册、查询和分类。
 * 采用单例模式，确保全局只有一个工具注册中心实例。
 */

import { Tool, ToolCategory, ToolRegistration } from './Tool';
import { TaskCreateTool, TaskGetTool, TaskListTool, TaskUpdateTool } from '../tasks/tools';

/**
 * 将 Zod v4 schema 转换为 OpenAI 兼容的 JSON Schema
 * 
 * Zod v4 自带 toJSONSchema() 方法，直接使用即可。
 * 只需去掉 $schema 和 additionalProperties（OpenAI 不接受这些字段）。
 */
function schemaToJsonSchema(schema: any): Record<string, unknown> {
  if (!schema) return { type: 'object', properties: {} };
  try {
    if (typeof schema.toJSONSchema === 'function') {
      const raw = schema.toJSONSchema();
      // 清理 OpenAI 不兼容的字段
      const { $schema, additionalProperties, ...rest } = raw;
      return rest;
    }
  } catch { /* fallback */ }
  return { type: 'object', properties: {} };
}

/**
 * 工具注册中心
 * 
 * 提供工具的注册、查询、分类等功能。
 * 所有工具在使用前必须先注册到此中心。
 */
export class ToolRegistry {
  /** 单例实例 */
  private static instance: ToolRegistry;
  
  /** 工具存储映射：工具名称 -> 工具注册信息 */
  private tools: Map<string, ToolRegistration> = new Map();
  
  /** 工具分类映射：分类名称 -> 工具名称列表 */
  private toolsByCategory: Map<ToolCategory, string[]> = new Map();
  
  /** 私有构造函数，防止外部直接实例化 */
  private constructor() {
    // 初始化所有分类的空数组
    Object.values(ToolCategory).forEach(category => {
      this.toolsByCategory.set(category, []);
    });

    // 注册内置工具
    this.registerBuiltinTools();
  }

  /**
   * 注册内置工具
   *
   * 包括任务工具等系统内置工具。
   * 注意：SkillTool 不在这里注册，因为它依赖 SkillExecutor，存在循环依赖问题。
   * SkillTool 的注册通过 registerSkillTool() 延迟执行。
   */
  private registerBuiltinTools(): void {
    // 注册任务工具
    this.register(TaskCreateTool);
    console.log('[ToolRegistry] TaskCreateTool 已注册');
    this.register(TaskGetTool);
    console.log('[ToolRegistry] TaskGetTool 已注册');
    this.register(TaskListTool);
    console.log('[ToolRegistry] TaskListTool 已注册');
    this.register(TaskUpdateTool);
    console.log('[ToolRegistry] TaskUpdateTool 已注册');
  }

  /**
   * 延迟注册 SkillTool
   *
   * 打破循环依赖：ToolRegistry → SkillTool → SkillExecutor → ToolRegistry
   * 当 SkillTool 首次被请求时才进行注册。
   */
  public async registerSkillTool(): Promise<void> {
    if (this.tools.has('Skill')) {
      return;
    }
    const { SkillTool } = await import('./tools/SkillTool');
    const skillTool = new SkillTool();
    this.register(skillTool);
    console.log('[ToolRegistry] SkillTool 已注册（延迟加载），shouldDefer=true');
  }

  /**
   * 获取工具注册中心单例实例
   * @returns ToolRegistry 单例实例
   */
  static getInstance(): ToolRegistry {
    if (!ToolRegistry.instance) {
      ToolRegistry.instance = new ToolRegistry();
    }
    return ToolRegistry.instance;
  }

  /**
   * 创建新的工具注册中心实例
   *
   * 用于需要隔离工具注册的场景（如Fork模式）。
   * @returns ToolRegistry 新实例
   */
  static createInstance(): ToolRegistry {
    return new ToolRegistry();
  }

  /**
   * 注册一个工具
   * 
   * @param tool - 要注册的工具实例
   * @returns boolean - 注册是否成功
   * @throws Error - 如果工具名称已存在
   * 
   * @example
   * registry.register(createTaskTool);
   */
  register(tool: Tool): boolean {
    const { name, category } = tool;
    
    // 检查工具名称是否已存在
    if (this.tools.has(name)) {
      console.warn(`[ToolRegistry] 工具 "${name}" 已存在，跳过注册`);
      return false;
    }
    
    // 存储工具注册信息
    this.tools.set(name, {
      tool,
      registeredAt: Date.now(),
      enabled: true
    });
    
    // 更新分类索引
    const categoryTools = this.toolsByCategory.get(category) || [];
    if (!categoryTools.includes(name)) {
      categoryTools.push(name);
      this.toolsByCategory.set(category, categoryTools);
    }
    
    console.log(`[ToolRegistry] 工具 "${name}" 已注册到分类 "${category}"`);
    return true;
  }

  /**
   * 注销一个工具
   * 
   * @param name - 工具名称
   * @returns boolean - 注销是否成功
   */
  unregister(name: string): boolean {
    const registration = this.tools.get(name);
    if (!registration) {
      return false;
    }
    
    // 从分类索引中移除
    const { category } = registration.tool;
    const categoryTools = this.toolsByCategory.get(category) || [];
    this.toolsByCategory.set(
      category,
      categoryTools.filter(n => n !== name)
    );
    
    // 从工具映射中移除
    this.tools.delete(name);
    
    console.log(`[ToolRegistry] 工具 "${name}" 已注销`);
    return true;
  }

  /**
   * 根据名称获取工具
   *
   * @param name - 工具名称
   * @returns Tool | undefined - 工具实例，如果不存在则返回 undefined
   */
  getTool(name: string): Tool | undefined {
    const registration = this.tools.get(name);
    if (!registration || !registration.enabled) {
      return undefined;
    }
    return registration.tool;
  }

  /**
   * 获取工具（异步版本，支持延迟加载SkillTool）
   *
   * @param name - 工具名称
   * @returns Promise<Tool | undefined> - 工具实例
   */
  async getToolAsync(name: string): Promise<Tool | undefined> {
    // 延迟加载 SkillTool：打破 SkillTool → SkillExecutor → ToolRegistry → SkillTool 循环
    if (name === 'Skill' && !this.tools.has('Skill')) {
      await this.registerSkillTool();
    }
    return this.getTool(name);
  }

  /**
   * 获取所有已注册的工具
   * 
   * @returns readonly Tool[] - 所有启用的工具列表
   */
  getAllTools(): readonly Tool[] {
    return Array.from(this.tools.values())
      .filter(reg => reg.enabled)
      .map(reg => reg.tool);
  }

  /**
   * 根据分类获取工具
   * 
   * @param category - 工具分类
   * @returns Tool[] - 该分类下的所有工具列表
   */
  getByCategory(category: ToolCategory | string): Tool[] {
    // 如果传入的是字符串，尝试转换为 ToolCategory 枚举
    const categoryEnum = typeof category === 'string'
      ? ToolCategory[category as keyof typeof ToolCategory]
      : category;
    
    if (!categoryEnum) {
      console.warn(`[ToolRegistry] 无效的工具分类: ${category}`);
      return [];
    }
    
    const toolNames = this.toolsByCategory.get(categoryEnum) || [];
    return toolNames
      .map(name => this.getTool(name))
      .filter((tool): tool is Tool => tool !== undefined);
  }

  /**
   * 获取所有可用的分类
   * 
   * @returns ToolCategory[] - 所有包含工具的分类列表
   */
  getAvailableCategories(): ToolCategory[] {
    return Array.from(this.toolsByCategory.entries())
      .filter(([, names]) => names.length > 0)
      .map(([category]) => category);
  }

  /**
   * 检查工具是否存在
   * 
   * @param name - 工具名称
   * @returns boolean - 工具是否存在且启用
   */
  hasTool(name: string): boolean {
    const registration = this.tools.get(name);
    return registration?.enabled ?? false;
  }

  /**
   * 启用或禁用工具
   * 
   * @param name - 工具名称
   * @param enabled - 是否启用
   * @returns boolean - 操作是否成功
   */
  setToolEnabled(name: string, enabled: boolean): boolean {
    const registration = this.tools.get(name);
    if (!registration) {
      return false;
    }
    registration.enabled = enabled;
    console.log(`[ToolRegistry] 工具 "${name}" 已${enabled ? '启用' : '禁用'}`);
    return true;
  }

  /**
   * 获取工具数量
   * 
   * @returns number - 已注册的工具总数
   */
  getToolCount(): number {
    return this.tools.size;
  }

  /**
   * 清空所有已注册的工具
   * 主要用于测试场景
   */
  clear(): void {
    this.tools.clear();
    this.toolsByCategory.forEach((_, category) => {
      this.toolsByCategory.set(category, []);
    });
    console.log('[ToolRegistry] 所有工具已清空');
  }

  /**
   * 批量注册工具
   * 
   * @param tools - 工具数组
   * @returns number - 成功注册的工具数量
   */
  registerBatch(tools: Tool[]): number {
    let successCount = 0;
    for (const tool of tools) {
      if (this.register(tool)) {
        successCount++;
      }
    }
    return successCount;
  }

  /**
   * 将工具转换为 OpenAI 函数调用格式
   * 用于发送给 AI 模型
   * 
   * @returns Array - OpenAI 兼容的工具定义数组
   */
  toOpenAIFormat(): Array<{
    type: 'function';
    function: {
      name: string;
      description: string;
      parameters: Record<string, unknown>;
    };
  }> {
    return this.getAllTools().map(tool => ({
      type: 'function' as const,
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.inputSchema ? schemaToJsonSchema(tool.inputSchema) : { type: 'object', properties: {} }
      }
    }));
  }
}
