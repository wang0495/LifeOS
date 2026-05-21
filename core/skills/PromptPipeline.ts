/**
 * PromptPipeline.ts - 提示词处理管道
 *
 * 负责对技能提示词进行预处理和转换：
 * 1. 基础目录前缀注入
 * 2. 参数替换（$ARGUMENTS、${var}等）
 * 3. 环境变量替换
 * 4. 内联命令执行（可选）
 */

import { Skill, SkillContext } from './types';

/**
 * 提示词处理配置
 */
export interface PromptPipelineConfig {
  /** 基础数据目录 */
  baseDataDir?: string;
  /** 技能目录 */
  skillsDir?: string;
  /** 是否执行内联命令 */
  enableInlineCommands?: boolean;
  /** 最大递归深度 */
  maxRecursionDepth?: number;
}

/**
 * 默认配置
 */
const DEFAULT_CONFIG: Required<PromptPipelineConfig> = {
  baseDataDir: './data',
  skillsDir: './.sop-skills',
  enableInlineCommands: false,
  maxRecursionDepth: 3
};

/**
 * 提示词管道
 *
 * 将技能提示词模板转换为可执行的最终提示词。
 */
export class PromptPipeline {
  private config: Required<PromptPipelineConfig>;

  constructor(config: Partial<PromptPipelineConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * 处理技能提示词
   *
   * 执行完整的提示词处理流程：
   * 1. 注入基础目录前缀
   * 2. 替换参数占位符
   * 3. 替换环境变量
   * 4. 执行内联命令（可选）
   *
   * @param skill - 技能对象
   * @param args - 用户传入的参数
   * @param context - 技能执行上下文
   * @returns 处理后的提示词
   */
  async process(
    skill: Skill,
    args: string,
    context: SkillContext
  ): Promise<string> {
    let prompt = skill.promptTemplate;

    prompt = this.injectBaseDirs(prompt, skill);
    prompt = this.replaceArguments(prompt, args, context);
    prompt = this.replaceEnvironmentVars(prompt);
    prompt = this.replaceContextVars(prompt, context);

    if (this.config.enableInlineCommands) {
      prompt = await this.executeInlineCommands(prompt, 0);
    }

    return prompt;
  }

  /**
   * 注入基础目录前缀
   *
   * @param prompt - 原始提示词
   * @param skill - 技能对象
   * @returns 处理后的提示词
   */
  private injectBaseDirs(prompt: string, skill: Skill): string {
    const substitutions: Record<string, string> = {
      '${SOP_DATA_DIR}': this.config.baseDataDir,
      '${SOP_SKILLS_DIR}': this.config.skillsDir,
      '${SKILL_NAME}': skill.metadata.name,
      '${SKILL_ID}': skill.id
    };

    let result = prompt;
    for (const [placeholder, value] of Object.entries(substitutions)) {
      result = result.replace(new RegExp(this.escapeRegex(placeholder), 'g'), value);
    }

    return result;
  }

  /**
   * 替换参数占位符
   *
   * 支持的占位符格式：
   * - $ARGUMENTS 或 $1：用户传入的原始参数
   * - ${1:default}：带默认值的参数
   * - ${file:path}：文件内容占位符
   *
   * @param prompt - 原始提示词
   * @param args - 用户传入的参数
   * @param context - 技能执行上下文
   * @returns 处理后的提示词
   */
  private replaceArguments(prompt: string, args: string, context: SkillContext): string {
    let result = prompt;

    result = result.replace(/\$ARGUMENTS/g, args);
    result = result.replace(/\$1/g, args);

    result = result.replace(/\$\{1:([^}]+)\}/g, (_, defaultValue) => {
      return args.trim() || defaultValue;
    });

    result = result.replace(/\$\{file:([^}]+)\}/g, (match, filePath) => {
      try {
        const fs = require('fs');
        const content = fs.readFileSync(filePath, 'utf-8');
        return content;
      } catch {
        return `[无法读取文件: ${filePath}]`;
      }
    });

    if (context.rawArgs) {
      result = result.replace(/\$\{RAW_ARGS\}/g, context.rawArgs);
    }

    return result;
  }

  /**
   * 替换环境变量
   *
   * 支持 ${ENV_VAR_NAME} 格式的环境变量引用。
   *
   * @param prompt - 原始提示词
   * @returns 处理后的提示词
   */
  private replaceEnvironmentVars(prompt: string): string {
    const envPattern = /\$\{ENV:([A-Z_][A-Z0-9_]*)\}/g;

    return prompt.replace(envPattern, (_, varName) => {
      const value = process.env[varName];
      return value !== undefined ? value : `[环境变量未设置: ${varName}]`;
    });
  }

  /**
   * 替换上下文变量
   *
   * 支持的上下文变量：
   * - ${USER_ID}：当前用户ID
   * - ${SESSION_ID}：当前会话ID
   * - ${INVOKE_TIME}：技能调用时间
   * - ${PARENT_SKILL_ID}：父技能ID
   *
   * @param prompt - 原始提示词
   * @param context - 技能执行上下文
   * @returns 处理后的提示词
   */
  private replaceContextVars(prompt: string, context: SkillContext): string {
    const substitutions: Record<string, string> = {
      '${USER_ID}': context.userId,
      '${SESSION_ID}': context.sessionId,
      '${INVOKE_TIME}': context.invokeTime ? new Date(context.invokeTime).toISOString() : new Date().toISOString(),
      '${PARENT_SKILL_ID}': context.parentSkillId || 'none'
    };

    let result = prompt;
    for (const [placeholder, value] of Object.entries(substitutions)) {
      result = result.replace(new RegExp(this.escapeRegex(placeholder), 'g'), value);
    }

    result = result.replace(/\$\{CONTEXT:([a-zA-Z_][a-zA-Z0-9_]*)\}/g, (match, key) => {
      const contextValue = context.metadata?.[key];
      return contextValue !== undefined ? String(contextValue) : `[上下文变量未设置: ${key}]`;
    });

    return result;
  }

  /**
   * 执行内联命令
   *
   * 支持 {{command}} 格式的内联命令。
   *
   * @param prompt - 原始提示词
   * @param depth - 当前递归深度
   * @returns 处理后的提示词
   */
  private async executeInlineCommands(prompt: string, depth: number): Promise<string> {
    if (depth >= this.config.maxRecursionDepth) {
      return prompt;
    }

    const commandPattern = /\{\{([^}]+)\}\}/g;
    const matches = Array.from(prompt.matchAll(commandPattern));

    if (matches.length === 0) {
      return prompt;
    }

    let result = prompt;
    for (const match of matches) {
      const [fullMatch, command] = match;
      try {
        const output = await this.executeCommand(command.trim());
        result = result.replace(fullMatch, output);
      } catch (error) {
        result = result.replace(fullMatch, `[命令执行失败: ${command}]`);
      }
    }

    if (result.includes('{{') && result.includes('}}')) {
      result = await this.executeInlineCommands(result, depth + 1);
    }

    return result;
  }

  /**
   * 执行命令（仅用于可信输入）
   *
   * @param command - 要执行的命令
   * @returns 命令输出
   */
  private executeCommand(command: string): string {
    const { execSync } = require('child_process');
    try {
      return execSync(command, { encoding: 'utf-8', timeout: 5000 }).trim();
    } catch (error) {
      throw new Error(`命令执行失败: ${command}`);
    }
  }

  /**
   * 读取文件内容
   *
   * @param filePath - 文件路径
   * @returns 文件内容
   */
  private async readFile(filePath: string): Promise<string> {
    const fs = require('fs').promises;
    return fs.readFile(filePath, 'utf-8');
  }

  /**
   * 转义正则表达式特殊字符
   *
   * @param str - 待转义字符串
   * @returns 转义后的字符串
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * 更新配置
   *
   * @param config - 新配置
   */
  updateConfig(config: Partial<PromptPipelineConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 获取当前配置
   *
   * @returns 当前配置
   */
  getConfig(): Readonly<Required<PromptPipelineConfig>> {
    return { ...this.config };
  }
}
