/**
 * Skill Types - 技能系统核心类型定义
 *
 * 定义技能系统的核心接口，包括技能元数据、执行上下文、执行结果等。
 */

import { Tool, ToolContext } from '../ai/Tool';

/**
 * 技能执行模式
 */
export enum SkillExecutionMode {
  /** Inline模式：技能提示词注入当前对话，共享上下文 */
  Inline = 'inline',
  /** Fork模式：创建隔离子Agent，独立执行 */
  Fork = 'fork'
}

/**
 * 技能来源类型
 * - bundled: 内置技能，随系统一起提供
 * - filesystem: 文件系统技能，存储在 .sop-skills/ 目录
 */
export type SkillSource = 'bundled' | 'filesystem';

/**
 * 技能难度级别
 */
export enum SkillEffort {
  /** 快速任务 */
  Quick = 'quick',
  /** 标准任务 */
  Standard = 'standard'
}

/**
 * 技能前置条件要求
 */
export interface SkillRequires {
  /** 需要的二进制工具 */
  bins?: string[];
  /** 任意一个可用的二进制工具 */
  anyBins?: string[];
  /** 需要的环境变量 */
  env?: string[];
  /** 需要的配置项 */
  config?: string[];
}

/**
 * 技能安装规范
 */
export interface SkillInstallSpec {
  /** 安装类型 */
  kind: 'brew' | 'node' | 'go' | 'uv' | 'download';
  /** 标签 */
  label?: string;
  /** 二进制文件列表 */
  bins?: string[];
  /** 支持的操作系统 */
  os?: string[];
  /** 安装公式 */
  formula?: string;
  /** 包名 */
  package?: string;
  /** 模块名 */
  module?: string;
  /** 下载URL */
  url?: string;
  /** 归档文件名 */
  archive?: string;
  /** 是否解压 */
  extract?: boolean;
  /** 路径层级剥离数 */
  stripComponents?: number;
  /** 目标目录 */
  targetDir?: string;
}

/**
 * 技能级Hook配置
 */
export interface SkillHookConfig {
  /** Hook匹配器 */
  matcher?: string;
  /** Hook列表 */
  hooks: Array<{
    /** Hook类型 */
    type: string;
    /** 执行命令 */
    command?: string;
    /** 其他Hook配置 */
    [key: string]: unknown;
  }>;
}

/**
 * 技能元数据（YAML frontmatter）
 */
export interface SkillMetadata {
  /** 技能名称 */
  name: string;
  /** 技能描述（影响模型自动触发判断） */
  description: string;
  /** 触发条件描述 */
  whenToUse?: string;
  /** 参数提示 */
  argumentHint?: string;
  /** 执行模式：inline|fork，默认inline */
  context?: SkillExecutionMode;
  /** 工具白名单（fork模式生效） */
  allowedTools?: string[];
  /** 模型覆盖：inherit|sonnet|haiku等 */
  model?: string;
  /** 工作量级别 */
  effort?: SkillEffort;
  /** 技能级Hook配置 */
  hooks?: {
    PreToolUse?: SkillHookConfig;
    PostToolUse?: SkillHookConfig;
    [hookType: string]: SkillHookConfig | undefined;
  };
  /** 是否始终启用 */
  always?: boolean;
  /** 主环境变量 */
  primaryEnv?: string;
  /** Emoji图标 */
  emoji?: string;
  /** 技能主页 */
  homepage?: string;
  /** 支持的操作系统 */
  os?: string[];
  /** 前置条件要求 */
  requires?: SkillRequires;
  /** 安装规范 */
  install?: SkillInstallSpec[];
  /** 版本号 */
  version?: string;
}

/**
 * 技能定义
 *
 * 代表一个完整的技能，包含元数据和提示词内容。
 */
export interface Skill {
  /** 技能ID（唯一标识） */
  id: string;
  /** 技能元数据 */
  metadata: SkillMetadata;
  /** 技能提示词内容（支持占位符替换） */
  promptTemplate: string;
  /** 技能文件路径 */
  filePath?: string;
  /** 技能来源 */
  source?: SkillSource;
  /** 创建时间戳 */
  createdAt?: number;
  /** 更新时间戳 */
  updatedAt?: number;
}

/**
 * 技能执行上下文
 *
 * 传递给技能执行器的上下文信息。
 */
export interface SkillContext {
  /** 当前用户ID */
  userId: string;
  /** 当前会话ID */
  sessionId: string;
  /** 可用的工具列表 */
  availableTools?: Tool[];
  /** 当前对话消息历史 */
  messageHistory?: Array<{
    role: string;
    content: string;
    timestamp?: number;
  }>;
  /** 用户输入的原始参数 */
  rawArgs?: string;
  /** 技能调用时间戳 */
  invokeTime?: number;
  /** 父技能ID（用于嵌套调用） */
  parentSkillId?: string;
  /** 额外的上下文数据 */
  metadata?: Record<string, unknown>;
}

/**
 * 技能执行结果
 *
 * 技能执行完成后的返回结果。
 */
export interface SkillResult {
  /** 技能ID */
  skillId: string;
  /** 技能名称 */
  skillName: string;
  /** 是否执行成功 */
  success: boolean;
  /** 执行结果内容 */
  content?: string;
  /** 工具调用结果列表 */
  toolResults?: Array<{
    toolName: string;
    toolCallId: string;
    success: boolean;
    data?: unknown;
    error?: string;
    duration?: number;
  }>;
  /** 执行耗时（毫秒） */
  duration?: number;
  /** 错误信息 */
  error?: string;
  /** 执行模式 */
  executionMode?: SkillExecutionMode;
  /** 子Agent执行结果（fork模式） */
  childResults?: SkillResult[];
  /** 执行过程中生成的消息 */
  messages?: Array<{
    role: string;
    content: string;
    timestamp: number;
  }>;
  /** 使用统计 */
  usage?: {
    totalTurns: number;
    apiCalls: number;
    estimatedTokens: number;
    toolCalls: number;
  };
  /** 额外数据 */
  metadata?: Record<string, unknown>;
}

/**
 * 技能调用请求
 *
 * 触发技能执行时传入的请求对象。
 */
export interface SkillInvokeRequest {
  /** 技能名称或ID */
  skillIdentifier: string;
  /** 传递给技能的参数 */
  args?: string;
  /** 执行模式覆盖（可选） */
  executionMode?: SkillExecutionMode;
  /** 工具白名单覆盖（fork模式） */
  allowedTools?: string[];
  /** 是否等待执行完成 */
  waitForResult?: boolean;
}

/**
 * 技能发现结果
 *
 * 技能发现时返回的结果。
 */
export interface SkillDiscoveryResult {
  /** 技能列表 */
  skills: Skill[];
  /** 是否完整加载 */
  isComplete: boolean;
  /** 预算信息 */
  budget?: {
    /** 可用token数 */
    availableTokens: number;
    /** 已使用token数 */
    usedTokens: number;
    /** 每技能描述最大字符数 */
    maxCharsPerSkill: number;
  };
}

/**
 * 技能注册信息
 * 用于技能注册中心的内部存储
 */
export interface SkillRegistration {
  skill: Skill;
  registeredAt: number;
  contentLoaded: boolean;
}

/**
 * 技能发现信息
 * 用于向AI模型展示技能列表
 */
export interface SkillDiscoveryInfo {
  name: string;
  description: string;
  whenToUse?: string;
  effort?: SkillEffort;
}
