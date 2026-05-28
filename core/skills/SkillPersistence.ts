/**
 * SkillPersistence.ts - 技能调用持久化管理器
 *
 * 功能说明：
 * - 管理技能调用记录的持久化存储
 * - 支持按 Agent 隔离技能调用历史
 * - 提供技能附件生成功能，支持预算控制
 * - 按 invokedAt 降序恢复技能调用记录
 *
 * 预算控制：
 * - 总预算: 25,000 token
 * - 单技能上限: 5,000 token
 *
 * @module core/skills
 */

import { Skill, SkillContext } from './types';
import { SkillAttachment, AttachmentFormat } from './SkillAttachment';
import { getLocalStorageItem, setLocalStorageItem, removeLocalStorageItem } from '../../services/storageService';

/**
 * 技能调用记录
 * 记录一次技能调用的完整信息
 */
export interface SkillInvocation {
  /** 技能名称 */
  skillName: string;
  /** 技能文件路径 */
  skillPath: string;
  /** 技能内容（处理后的提示词） */
  content: string;
  /** 调用时间戳 */
  invokedAt: number;
  /** Agent ID（用于隔离） */
  agentId: string;
  /** 技能 ID */
  skillId?: string;
}

/**
 * 技能附件生成选项
 */
export interface SkillAttachmentOptions {
  /** 最大 token 数 */
  maxTokens?: number;
  /** 输出格式 */
  format?: AttachmentFormat;
}

/**
 * SkillPersistenceManager 接口
 * 技能调用记录管理器
 */
export interface SkillPersistenceManager {
  /**
   * 添加技能调用记录
   * @param name - 技能名称
   * @param path - 技能文件路径
   * @param content - 技能内容
   * @param agentId - Agent ID
   */
  addInvokedSkill(name: string, path: string, content: string, agentId: string): void;

  /**
   * 获取指定 Agent 的技能调用记录
   * @param agentId - Agent ID
   * @returns 技能调用记录数组（按 invokedAt 降序）
   */
  getInvokedSkills(agentId: string): SkillInvocation[];

  /**
   * 清除指定 Agent 的技能调用记录
   * @param agentId - Agent ID
   */
  clearAgentSkills(agentId: string): void;

  /**
   * 为指定 Agent 创建技能附件
   * @param agentId - Agent ID
   * @param maxTokens - 最大 token 数（默认 25000）
   * @returns 技能附件字符串，如果为空则返回 null
   */
  createSkillAttachmentIfNeeded(agentId: string, maxTokens?: number): string | null;
}

/**
 * 预算配置常量
 */
const BUDGET_CONFIG = {
  /** 总预算 token 数 */
  TOTAL_BUDGET: 25000,
  /** 单技能最大 token 数 */
  MAX_TOKEN_PER_SKILL: 5000,
  /** 估算每字符 token 数 */
  CHARS_PER_TOKEN: 4
};

/**
 * SkillPersistence 类 - 技能调用持久化管理器
 *
 * 设计原则：
 * 1. 单例模式确保全局唯一实例
 * 2. 内存存储 + 可选 LocalStorage 持久化
 * 3. 按 Agent ID 隔离数据
 * 4. 支持预算控制的技能附件生成
 */
export class SkillPersistence {
  /** 单例实例 */
  private static instance: SkillPersistence | null = null;

  /** 技能调用记录存储：agentId -> 技能调用记录数组 */
  private invocations: Map<string, SkillInvocation[]>;

  /** LocalStorage 存储键名 */
  private static readonly STORAGE_KEY = 'sop:skill:invocations';

  /**
   * 私有构造函数（单例模式）
   */
  private constructor() {
    this.invocations = new Map();
    this.loadFromStorage();
  }

  /**
   * 获取 SkillPersistence 单例实例
   * @returns SkillPersistence 实例
   */
  public static getInstance(): SkillPersistence {
    if (!SkillPersistence.instance) {
      SkillPersistence.instance = new SkillPersistence();
    }
    return SkillPersistence.instance;
  }

  // ============================================================================
  // 一、技能调用记录管理
  // ============================================================================

  /**
   * 添加技能调用记录
   *
   * 将技能调用记录添加到指定 Agent 的记录列表中，
   * 并按 invokedAt 降序排列。
   *
   * @param name - 技能名称
   * @param path - 技能文件路径
   * @param content - 技能内容（处理后的提示词）
   * @param agentId - Agent ID
   */
  public addInvokedSkill(name: string, path: string, content: string, agentId: string): void {
    const invocation: SkillInvocation = {
      skillName: name,
      skillPath: path,
      content: content,
      invokedAt: Date.now(),
      agentId: agentId
    };

    // 获取或创建 Agent 的调用记录数组
    if (!this.invocations.has(agentId)) {
      this.invocations.set(agentId, []);
    }

    const agentInvocations = this.invocations.get(agentId)!;

    // 添加新记录并按 invokedAt 降序排列
    agentInvocations.unshift(invocation);

    // 按 invokedAt 降序排列
    agentInvocations.sort((a, b) => b.invokedAt - a.invokedAt);

    // 持久化到 LocalStorage
    this.saveToStorage();
  }

  /**
   * 获取指定 Agent 的技能调用记录
   *
   * 返回按 invokedAt 降序排列的技能调用记录列表
   *
   * @param agentId - Agent ID
   * @returns 技能调用记录数组
   */
  public getInvokedSkills(agentId: string): SkillInvocation[] {
    return this.invocations.get(agentId) || [];
  }

  /**
   * 清除指定 Agent 的技能调用记录
   *
   * 删除指定 Agent 的所有技能调用记录
   *
   * @param agentId - Agent ID
   */
  public clearAgentSkills(agentId: string): void {
    if (this.invocations.has(agentId)) {
      this.invocations.delete(agentId);
      this.saveToStorage();
    }
  }

  /**
   * 获取所有 Agent ID 列表
   *
   * @returns Agent ID 数组
   */
  public getAgentIds(): string[] {
    return Array.from(this.invocations.keys());
  }

  /**
   * 获取所有技能调用记录数量
   *
   * @returns 总记录数
   */
  public getTotalInvocationCount(): number {
    let count = 0;
    for (const invocations of this.invocations.values()) {
      count += invocations.length;
    }
    return count;
  }

  // ============================================================================
  // 二、技能附件生成
  // ============================================================================

  /**
   * 为指定 Agent 创建技能附件
   *
   * 根据预算控制，从技能调用记录中生成技能附件。
   * 使用 SkillAttachment 生成 system-reminder 格式的输出。
   *
   * 预算分配策略：
   * 1. 首先计算可用预算（总预算 - 已使用预算）
   * 2. 按 invokedAt 降序遍历技能记录
   * 3. 每条记录最多使用 MAX_TOKEN_PER_SKILL token
   * 4. 超出预算时停止添加
   *
   * @param agentId - Agent ID
   * @param maxTokens - 最大 token 数（默认 25000）
   * @returns 技能附件字符串，如果为空则返回 null
   */
  public createSkillAttachmentIfNeeded(agentId: string, maxTokens?: number): string | null {
    const invocations = this.getInvokedSkills(agentId);

    if (invocations.length === 0) {
      return null;
    }

    const budget = maxTokens || BUDGET_CONFIG.TOTAL_BUDGET;
    const maxPerSkill = BUDGET_CONFIG.MAX_TOKEN_PER_SKILL;

    // 构建技能列表条目
    const skillEntries: Array<{
      name: string;
      description: string;
      whenToUse?: string;
      content?: string;
    }> = [];

    let usedTokens = 0;

    // 按 invokedAt 降序遍历（invocations 已经是降序的）
    for (const invocation of invocations) {
      // 计算当前技能预估 token 数
      const skillContentLength = invocation.content.length;
      const estimatedTokens = Math.ceil(skillContentLength / BUDGET_CONFIG.CHARS_PER_TOKEN);

      // 检查是否超出单技能上限
      const tokensForThisSkill = Math.min(estimatedTokens, maxPerSkill);

      // 检查是否超出总预算
      if (usedTokens + tokensForThisSkill > budget) {
        break;
      }

      // 添加技能条目
      skillEntries.push({
        name: invocation.skillName,
        description: this.truncateDescription(invocation.content, tokensForThisSkill),
        whenToUse: `最近调用: ${new Date(invocation.invokedAt).toLocaleString()}`,
        content: invocation.content
      });

      usedTokens += tokensForThisSkill;
    }

    if (skillEntries.length === 0) {
      return null;
    }

    // 使用 SkillAttachment 生成输出
    // 注意：这里传入的 skillEntries 包含 content，SkillAttachment 会处理
    return SkillAttachment.buildAttachment(skillEntries as any, 'system-reminder');
  }

  /**
   * 截断描述文本以适应 token 预算
   *
   * @param content - 原始内容
   * @param maxTokens - 最大 token 数
   * @returns 截断后的描述
   */
  private truncateDescription(content: string, maxTokens: number): string {
    const maxChars = maxTokens * BUDGET_CONFIG.CHARS_PER_TOKEN;
    if (content.length <= maxChars) {
      return content;
    }
    return content.substring(0, maxChars - 3) + '...';
  }

  /**
   * 估算文本 token 数
   *
   * @param text - 要估算的文本
   * @returns 估算的 token 数
   */
  public estimateTokens(text: string): number {
    return Math.ceil(text.length / BUDGET_CONFIG.CHARS_PER_TOKEN);
  }

  /**
   * 计算技能调用的总 token 消耗
   *
   * @param agentId - Agent ID
   * @returns 总 token 数
   */
  public calculateTotalTokens(agentId: string): number {
    const invocations = this.getInvokedSkills(agentId);
    let totalTokens = 0;

    for (const invocation of invocations) {
      totalTokens += this.estimateTokens(invocation.content);
    }

    return totalTokens;
  }

  // ============================================================================
  // 三、持久化操作
  // ============================================================================

  /**
   * 保存到 LocalStorage
   */
  private saveToStorage(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        const data = this.serializeInvocations();
        setLocalStorageItem(SkillPersistence.STORAGE_KEY, data);
      }
    } catch (error) {
      console.error('[SkillPersistence] 保存到 LocalStorage 失败:', error);
    }
  }

  /**
   * 从 LocalStorage 加载
   */
  private loadFromStorage(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        const data = getLocalStorageItem<Record<string, SkillInvocation[]> | null>(SkillPersistence.STORAGE_KEY, null);
        if (data) {
          this.deserializeInvocations(data);
        }
      }
    } catch (error) {
      console.error('[SkillPersistence] 从 LocalStorage 加载失败:', error);
    }
  }

  /**
   * 序列化调用记录用于存储
   *
   * @returns 可序列化的数据
   */
  private serializeInvocations(): Record<string, SkillInvocation[]> {
    const result: Record<string, SkillInvocation[]> = {};

    for (const [agentId, invocations] of this.invocations.entries()) {
      result[agentId] = invocations;
    }

    return result;
  }

  /**
   * 反序列化调用记录
   *
   * @param data - 序列化的数据
   */
  private deserializeInvocations(data: Record<string, SkillInvocation[]>): void {
    this.invocations.clear();

    for (const [agentId, invocations] of Object.entries(data)) {
      if (Array.isArray(invocations)) {
        // 验证并排序
        const validInvocations = invocations
          .filter((inv): inv is SkillInvocation =>
            typeof inv.skillName === 'string' &&
            typeof inv.content === 'string' &&
            typeof inv.invokedAt === 'number'
          )
          .sort((a, b) => b.invokedAt - a.invokedAt);

        this.invocations.set(agentId, validInvocations);
      }
    }
  }

  /**
   * 清除所有持久化数据
   */
  public clearAll(): void {
    this.invocations.clear();
    try {
      if (typeof localStorage !== 'undefined') {
        removeLocalStorageItem(SkillPersistence.STORAGE_KEY);
      }
    } catch (error) {
      console.error('[SkillPersistence] 清除持久化数据失败:', error);
    }
  }

  /**
   * 导出所有数据为 JSON
   *
   * @returns JSON 字符串
   */
  public exportToJSON(): string {
    return JSON.stringify(this.serializeInvocations(), null, 2);
  }

  /**
   * 从 JSON 导入数据
   *
   * @param json - JSON 字符串
   * @returns 是否成功
   */
  public importFromJSON(json: string): boolean {
    try {
      const data = JSON.parse(json);
      this.deserializeInvocations(data);
      this.saveToStorage();
      return true;
    } catch (error) {
      console.error('[SkillPersistence] 从 JSON 导入失败:', error);
      return false;
    }
  }
}

// 导出单例获取方法
export const getSkillPersistence = SkillPersistence.getInstance;
