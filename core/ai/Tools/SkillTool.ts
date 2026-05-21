/**
 * SkillTool.ts - 技能执行工具
 *
 * 提供 AI Agent 调用 SOP 技能系统的工具接口。
 * 支持技能的验证、执行和延迟调用。
 */

import { z } from 'zod';
import { Tool, ToolCategory, ToolContext, ToolResult } from '../Tool';
import { SkillRegistry } from '../../skills/SkillRegistry';
import type { SkillExecutor } from '../../skills/SkillExecutor';
import { SkillContext } from '../../skills/types';

/**
 * 技能工具输入参数 Schema
 * 验证 AI 模型传来的技能调用参数
 */
const SkillInputSchema = z.object({
  /** 技能名称 */
  skill: z.string().min(1, '技能名称不能为空').describe('要执行的技能名称'),
  /** 传递给技能的参数字符串 */
  arguments: z.string().optional().default('').describe('传递给技能的参数字符串')
});

/**
 * 技能工具输入类型
 */
export type SkillToolInput = z.infer<typeof SkillInputSchema>;

/**
 * 技能工具配置
 */
export interface SkillToolConfig {
  /** 技能执行器实例（可选，默认创建新实例） */
  skillExecutor?: SkillExecutor;
  /** 是否启用延迟执行（默认 true） */
  shouldDefer?: boolean;
}

/**
 * SkillTool - 技能执行工具
 *
 * 实现 Tool 接口，用于 AI Agent 调用 SOP 技能系统。
 * 支持技能的查找、验证和执行。
 */
export class SkillTool implements Tool<typeof SkillInputSchema, unknown> {
  /** 工具名称 */
  name: string = 'Skill';

  /** 工具描述 */
  get description(): string {
    const availableSkills = this.skillRegistry.getDiscoveryInfos(100);
    const skillList = availableSkills
      .map(s => `- ${s.name}: ${s.description}`)
      .join('\n');

    return `Skill 工具用于执行 SOP 技能系统中的技能。

使用方法：
1. 指定要执行的技能名称（skill 参数）
2. 可选提供参数字符串（arguments 参数）

可用的技能列表：
${skillList || '（暂无注册的技能）'}

当用户请求执行某个技能时使用此工具。`;
  }

  /** 输入参数 Schema */
  inputSchema: typeof SkillInputSchema = SkillInputSchema;

  /** 工具分类 */
  category: ToolCategory = ToolCategory.Task;

  /** 工具安全属性 */
  security = {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: true
  };

  /** 是否延迟执行 */
  shouldDefer: boolean;

  /** 技能注册中心实例 */
  private skillRegistry: SkillRegistry;

  /** 技能执行器实例（延迟初始化） */
  private _skillExecutor: SkillExecutor | null = null;

  /** 技能执行器延迟获取 */
  private get skillExecutor(): SkillExecutor {
    if (!this._skillExecutor) {
      throw new Error('SkillExecutor not initialized. Call initialize() first.');
    }
    return this._skillExecutor;
  }

  /**
   * 初始化技能执行器（用于打破循环依赖）
   *
   * 在构造函数中不能直接创建 SkillExecutor，因为：
   * SkillTool → SkillExecutor → ToolRegistry → SkillTool 形成循环依赖
   * 所以需要在 ToolRegistry 初始化完成后再调用此方法。
   * 
   * 注意：如果不手动调用，execute() 方法会在首次执行时自动调用。
   */
  public async initialize(): Promise<void> {
    if (this._skillExecutor) {
      return;
    }
    const { SkillExecutor } = await import('../../skills/SkillExecutor');
    this._skillExecutor = new SkillExecutor();
  }

  /**
   * 构造函数
   *
   * @param config - 技能工具配置
   */
  constructor(config: SkillToolConfig = {}) {
    this.skillRegistry = SkillRegistry.getInstance();
    if (config.skillExecutor) {
      this._skillExecutor = config.skillExecutor;
    }
    this.shouldDefer = config.shouldDefer ?? true;
  }

  /**
   * 验证输入参数
   *
   * 检查技能名称是否存在。
   * 这是执行前的验证步骤。
   *
   * @param input - 经过 Zod Schema 解析后的输入数据
   * @returns 验证结果，包含错误信息（如果有）
   */
  validateInput(input: SkillToolInput): { valid: boolean; error?: string } {
    const { skill } = input;

    // 检查技能是否存在
    if (!this.skillRegistry.hasSkill(skill)) {
      return {
        valid: false,
        error: `技能 "${skill}" 不存在。请检查技能名称是否正确。`
      };
    }

    return { valid: true };
  }

  /**
   * 执行技能
   *
   * 根据输入的技能名称查找技能，然后调用 SkillExecutor 执行。
   *
   * @param input - 经过 Zod 验证后的输入数据
   * @param context - 工具执行上下文
   * @returns Promise<ToolResult<unknown>> 执行结果
   */
  async execute(
    input: SkillToolInput,
    context: ToolContext
  ): Promise<ToolResult<unknown>> {
    // 确保 SkillExecutor 已初始化（打破循环依赖的关键）
    if (!this._skillExecutor) {
      await this.initialize();
    }

    const { skill: skillName, arguments: args } = input;

    // 验证技能存在性
    const validation = this.validateInput(input);
    if (!validation.valid) {
      return {
        success: false,
        error: validation.error
      };
    }

    try {
      // 查找技能
      const skill = this.skillRegistry.findByName(skillName);
      if (!skill) {
        return {
          success: false,
          error: `技能 "${skillName}" 查找失败`
        };
      }

      // 构建技能执行上下文
      // 注意：SkillContext 的 availableTools 是可写的，但 context.availableTools 是只读的
      // 需要创建新数组来满足类型要求
      const skillContext: SkillContext = {
        userId: context.userId,
        sessionId: context.sessionId,
        availableTools: context.availableTools ? [...context.availableTools] : undefined,
        rawArgs: args
      };

      // 执行技能
      const result = await this.skillExecutor.execute(skill, args || '', skillContext);

      // 转换执行结果为 ToolResult 格式
      return {
        success: result.success,
        data: result.content || result.error,
        error: result.error,
        newMessages: result.content ? [`技能 "${skillName}" 执行完成`] : undefined
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  /**
   * 获取所有可用技能列表
   *
   * @returns 技能发现信息列表
   */
  getAvailableSkills(): Array<{
    name: string;
    description: string;
    whenToUse?: string;
  }> {
    return this.skillRegistry.getDiscoveryInfos();
  }

  /**
   * 创建 SkillTool 实例（工厂方法）
   *
   * @param config - 技能工具配置
   * @returns SkillTool 实例
   */
  static create(config?: SkillToolConfig): SkillTool {
    return new SkillTool(config);
  }
}

/**
 * 默认导出的 SkillTool 实例
 * 用于直接注册到工具注册中心
 */
export const skillTool: Tool<typeof SkillInputSchema, unknown> = new SkillTool();
