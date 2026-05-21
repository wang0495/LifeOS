/**
 * SkillDiscovery.ts - 技能发现器
 *
 * 功能说明：
 * - 实现技能列表的智能发现机制
 * - Token预算三阶段分配算法
 * - 增量注入：返回尚未发送的技能
 * - 支持bundled技能优先展示
 *
 * @module core/skills
 */

import { Skill, SkillSource } from './types';

/**
 * 技能列表条目
 * 用于system-reminder注入的简化技能信息
 */
export interface SkillListingItem {
  /** 技能名称 */
  name: string;
  /** 技能描述 */
  description: string;
  /** 使用场景提示 */
  whenToUse?: string;
}

/**
 * Token预算分配结果
 */
interface BudgetAllocation {
  /** Phase 1: 初始预算（1%上下文窗口） */
  initialBudget: number;
  /** Phase 2: bundled技能保留的描述长度 */
  bundledDescriptionLength: number;
  /** Phase 2: 非bundled技能均分后的描述长度 */
  nonBundledDescriptionLength: number;
  /** 最终使用的预算 */
  finalBudget: number;
  /** 当前阶段 */
  phase: 1 | 2 | 3;
  /** 是否使用极端模式 */
  extremeMode: boolean;
}

/**
 * 技能发送记录
 * 用于增量注入追踪
 */
interface SentSkillRecord {
  /** 技能名称 */
  skillName: string;
  /** 发送时间戳 */
  sentAt: number;
  /** 发送内容长度 */
  contentLength: number;
}

/**
 * SkillDiscovery 类 - 技能发现器
 *
 * 设计原则：
 * 1. 三阶段Token预算分配确保技能列表始终符合上下文窗口限制
 * 2. bundled技能优先展示，保证核心功能可用性
 * 3. 增量注入机制避免重复发送已展示技能
 * 4. 硬上限250字符保护单技能描述长度
 */
export class SkillDiscovery {
  /** 已发送技能记录映射（agentId -> 记录列表） */
  private sentSkillsCache: Map<string, SentSkillRecord[]>;

  /** 默认Token预算比例（1%） */
  private static readonly BUDGET_RATIO = 0.01;

  /** 默认每Token字符数 */
  private static readonly CHARS_PER_TOKEN = 4;

  /** 每技能描述硬上限 */
  private static readonly MAX_CHARS_PER_SKILL = 250;

  /** 极端模式阈值（每技能最小字符数） */
  private static readonly EXTREME_MODE_THRESHOLD = 20;

  /** 构造函数 */
  constructor() {
    this.sentSkillsCache = new Map();
  }

  /**
   * 获取技能列表（用于system-reminder注入）
   *
   * @param skills - 完整技能列表
   * @param contextWindow - 上下文窗口大小（token数），默认200000
   * @param maxCharsPerSkill - 单技能最大字符数，默认250
   * @returns 格式化后的技能列表条目
   */
  public getSkillListing(
    skills: Skill[],
    contextWindow: number = 200000,
    maxCharsPerSkill: number = 250
  ): SkillListingItem[] {
    if (!skills || skills.length === 0) {
      return [];
    }

    const effectiveMaxChars = Math.min(maxCharsPerSkill, SkillDiscovery.MAX_CHARS_PER_SKILL);

    const allocation = this.allocateBudget(skills, contextWindow, effectiveMaxChars);

    return this.buildSkillListing(skills, allocation, effectiveMaxChars);
  }

  /**
   * Token预算三阶段分配算法
   *
   * Phase 1 - 全量尝试：
   * - 计算初始预算 = 1% × 上下文窗口 × 4字符/token
   * - 检查所有技能完整描述是否在预算内
   *
   * Phase 2 - 分区处理：
   * - bundled技能：保留完整描述
   * - 非bundled技能：均分剩余预算
   *
   * Phase 3 - 极端模式：
   * - 若非bundled技能平均描述 < 20字符，非bundled仅显示名称
   *
   * @param skills - 技能列表
   * @param contextWindow - 上下文窗口token数
   * @param maxCharsPerSkill - 每技能最大字符数
   * @returns 预算分配结果
   */
  private allocateBudget(
    skills: Skill[],
    contextWindow: number,
    maxCharsPerSkill: number
  ): BudgetAllocation {
    const initialBudget = Math.floor(
      contextWindow * SkillDiscovery.BUDGET_RATIO * SkillDiscovery.CHARS_PER_TOKEN
    );

    const bundledSkills = skills.filter(s => s.source === 'bundled');
    const nonBundledSkills = skills.filter(s => s.source !== 'bundled');

    let bundledTotalChars = 0;
    for (const skill of bundledSkills) {
      const fullDescription = this.getFullDescription(skill);
      bundledTotalChars += fullDescription.length;
    }

    const nonBundledTotalChars = this.estimateNonBundledTotalChars(nonBundledSkills);

    const phase1Fits = bundledTotalChars + nonBundledTotalChars <= initialBudget;

    if (phase1Fits) {
      return {
        initialBudget,
        bundledDescriptionLength: maxCharsPerSkill,
        nonBundledDescriptionLength: maxCharsPerSkill,
        finalBudget: bundledTotalChars + nonBundledTotalChars,
        phase: 1,
        extremeMode: false
      };
    }

    const remainingBudget = Math.max(0, initialBudget - bundledTotalChars);
    const nonBundledCount = nonBundledSkills.length;
    const perNonBundledBudget = nonBundledCount > 0 ? Math.floor(remainingBudget / nonBundledCount) : 0;

    if (perNonBundledBudget >= SkillDiscovery.EXTREME_MODE_THRESHOLD) {
      return {
        initialBudget,
        bundledDescriptionLength: maxCharsPerSkill,
        nonBundledDescriptionLength: Math.min(perNonBundledBudget, maxCharsPerSkill),
        finalBudget: initialBudget,
        phase: 2,
        extremeMode: false
      };
    }

    return {
      initialBudget,
      bundledDescriptionLength: maxCharsPerSkill,
      nonBundledDescriptionLength: SkillDiscovery.EXTREME_MODE_THRESHOLD,
      finalBudget: bundledTotalChars + (SkillDiscovery.EXTREME_MODE_THRESHOLD * nonBundledCount),
      phase: 3,
      extremeMode: true
    };
  }

  /**
   * 估算非bundled技能的总字符数
   *
   * @param skills - 非bundled技能列表
   * @returns 估算的总字符数
   */
  private estimateNonBundledTotalChars(skills: Skill[]): number {
    let total = 0;
    for (const skill of skills) {
      total += this.getFullDescription(skill).length;
    }
    return total;
  }

  /**
   * 获取技能的完整描述
   *
   * @param skill - 技能对象
   * @returns 完整描述字符串
   */
  private getFullDescription(skill: Skill): string {
    const parts: string[] = [];
    if (skill.metadata.description) {
      parts.push(skill.metadata.description);
    }
    if (skill.metadata.whenToUse) {
      parts.push(skill.metadata.whenToUse);
    }
    return parts.join(' - ');
  }

  /**
   * 构建技能列表
   *
   * @param skills - 技能列表
   * @param allocation - 预算分配结果
   * @param maxChars - 最大字符数限制
   * @returns 格式化后的技能列表条目
   */
  private buildSkillListing(
    skills: Skill[],
    allocation: BudgetAllocation,
    maxChars: number
  ): SkillListingItem[] {
    const result: SkillListingItem[] = [];

    const sortedSkills = this.sortSkillsByPriority(skills);

    for (const skill of sortedSkills) {
      const isBundled = skill.source === 'bundled';
      const charLimit = isBundled
        ? allocation.bundledDescriptionLength
        : allocation.nonBundledDescriptionLength;

      const description = this.truncateDescription(skill, charLimit);

      result.push({
        name: skill.metadata.name,
        description: description,
        whenToUse: skill.metadata.whenToUse
          ? this.truncateWhenToUse(skill.metadata.whenToUse, charLimit)
          : undefined
      });
    }

    return result;
  }

  /**
   * 按优先级排序技能
   *
   * 优先级规则：
   * 1. bundled 技能优先
   * 2. 同来源按名称字母序
   *
   * @param skills - 技能列表
   * @returns 排序后的技能列表
   */
  private sortSkillsByPriority(skills: Skill[]): Skill[] {
    const sourcePriority: Record<SkillSource, number> = {
      bundled: 0,
      filesystem: 1
    };

    return [...skills].sort((a, b) => {
      const priorityDiff = sourcePriority[a.source] - sourcePriority[b.source];
      if (priorityDiff !== 0) {
        return priorityDiff;
      }
      return a.metadata.name.localeCompare(b.metadata.name);
    });
  }

  /**
   * 截断技能描述
   *
   * @param skill - 技能对象
   * @param maxChars - 最大字符数
   * @returns 截断后的描述
   */
  private truncateDescription(skill: Skill, maxChars: number): string {
    const fullDesc = this.getFullDescription(skill);
    if (fullDesc.length <= maxChars) {
      return fullDesc;
    }
    return fullDesc.substring(0, maxChars - 3) + '...';
  }

  /**
   * 截断whenToUse字段
   *
   * @param whenToUse - 使用场景描述
   * @param maxChars - 最大字符数
   * @returns 截断后的描述
   */
  private truncateWhenToUse(whenToUse: string, maxChars: number): string {
    if (whenToUse.length <= maxChars) {
      return whenToUse;
    }
    return whenToUse.substring(0, maxChars - 3) + '...';
  }

  /**
   * 增量注入：返回尚未发送的技能
   *
   * @param skillNames - 要检查的技能名称列表
   * @param agentId - Agent标识符
   * @returns 尚未发送的技能名称列表
   */
  public getUnsentSkills(skillNames: string[], agentId: string): string[] {
    const sentRecords = this.sentSkillsCache.get(agentId) || [];
    const sentSkillNames = new Set(sentRecords.map(r => r.skillName));

    return skillNames.filter(name => !sentSkillNames.has(name));
  }

  /**
   * 标记技能为已发送
   *
   * @param skillNames - 已发送的技能名称列表
   * @param agentId - Agent标识符
   */
  public markSkillsAsSent(skillNames: string[], agentId: string): void {
    const existingRecords = this.sentSkillsCache.get(agentId) || [];
    const existingNames = new Set(existingRecords.map(r => r.skillName));

    const newRecords: SentSkillRecord[] = skillNames
      .filter(name => !existingNames.has(name))
      .map(name => ({
        skillName: name,
        sentAt: Date.now(),
        contentLength: 0
      }));

    const allRecords = [...existingRecords, ...newRecords];
    this.sentSkillsCache.set(agentId, allRecords);
  }

  /**
   * 清除指定Agent的发送记录
   *
   * @param agentId - Agent标识符
   */
  public clearSentSkills(agentId: string): void {
    this.sentSkillsCache.delete(agentId);
  }

  /**
   * 清除所有发送记录
   */
  public clearAllSentSkills(): void {
    this.sentSkillsCache.clear();
  }

  /**
   * 获取指定Agent的发送记录
   *
   * @param agentId - Agent标识符
   * @returns 发送记录列表
   */
  public getSentSkills(agentId: string): SentSkillRecord[] {
    return this.sentSkillsCache.get(agentId) || [];
  }

  /**
   * 估算技能列表的字符数
   *
   * @param items - 技能列表条目
   * @returns 估算的总字符数
   */
  public static estimateListingCharCount(items: SkillListingItem[]): number {
    let total = 0;
    for (const item of items) {
      total += item.name.length + 2;
      total += item.description.length;
      if (item.whenToUse) {
        total += item.whenToUse.length + 10;
      }
    }
    return total;
  }
}

/** 导出单例实例 */
export const skillDiscovery = new SkillDiscovery();
