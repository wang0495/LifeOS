/**
 * SkillAttachment.ts - 技能附件生成器
 *
 * 功能说明：
 * - 生成system-reminder格式的技能列表
 * - 生成不同格式的附件内容
 * - 支持simple格式和system-reminder格式输出
 *
 * @module core/skills
 */

import { SkillListingItem } from './SkillDiscovery';

/**
 * 附件格式类型
 */
export type AttachmentFormat = 'system-reminder' | 'simple';

/**
 * SkillAttachment 类 - 技能附件生成器
 *
 * 设计原则：
 * 1. 静态方法无需实例化即可调用
 * 2. system-reminder格式遵循标准格式规范
 * 3. simple格式适用于日志和调试场景
 * 4. 输出内容经过格式化处理，便于AI模型解析
 */
export class SkillAttachment {
  /**
   * 生成system-reminder格式的技能列表
   *
   * @param skills - 技能列表条目
   * @returns system-reminder格式的字符串
   */
  public static formatAsSystemReminder(skills: SkillListingItem[]): string {
    if (!skills || skills.length === 0) {
      return '';
    }

    const lines: string[] = [
      '<system-reminder>',
      '',
      'The following skills are available for use with the Skill tool:',
      ''
    ];

    for (const skill of skills) {
      const entry = SkillAttachment.formatSkillEntry(skill);
      lines.push(`- ${entry}`);
    }

    lines.push('');
    lines.push('</system-reminder>');

    return lines.join('\n');
  }

  /**
   * 格式化单个技能条目
   *
   * @param skill - 技能列表条目
   * @returns 格式化后的技能字符串
   */
  private static formatSkillEntry(skill: SkillListingItem): string {
    const parts: string[] = [skill.name];

    if (skill.description) {
      parts.push(`: ${skill.description}`);
    }

    if (skill.whenToUse) {
      parts.push(` (${skill.whenToUse})`);
    }

    return parts.join('');
  }

  /**
   * 生成simple格式的技能列表
   *
   * @param skills - 技能列表条目
   * @returns simple格式的字符串
   */
  public static formatAsSimple(skills: SkillListingItem[]): string {
    if (!skills || skills.length === 0) {
      return 'No skills available.';
    }

    const lines: string[] = ['Available Skills:', ''];

    for (const skill of skills) {
      lines.push(`- ${skill.name}`);
      if (skill.description) {
        lines.push(`  Description: ${skill.description}`);
      }
      if (skill.whenToUse) {
        lines.push(`  When to use: ${skill.whenToUse}`);
      }
      lines.push('');
    }

    return lines.join('\n').trim();
  }

  /**
   * 生成完整附件内容
   *
   * @param skills - 技能列表条目
   * @param format - 输出格式，默认为system-reminder
   * @returns 格式化后的附件字符串
   */
  public static buildAttachment(
    skills: SkillListingItem[],
    format: AttachmentFormat = 'system-reminder'
  ): string {
    switch (format) {
      case 'system-reminder':
        return SkillAttachment.formatAsSystemReminder(skills);
      case 'simple':
        return SkillAttachment.formatAsSimple(skills);
      default:
        return SkillAttachment.formatAsSystemReminder(skills);
    }
  }

  /**
   * 解析system-reminder格式的技能列表
   *
   * @param content - system-reminder格式的字符串
   * @returns 解析后的技能列表条目数组
   */
  public static parseFromSystemReminder(content: string): SkillListingItem[] {
    const result: SkillListingItem[] = [];

    const skillPattern = /^- (\w+)(?::\s*(.+?))?(?:\s*\((.+?)\))?$/gm;

    let match;
    while ((match = skillPattern.exec(content)) !== null) {
      const [, name, description, whenToUse] = match;
      result.push({
        name,
        description: description || '',
        whenToUse: whenToUse || undefined
      });
    }

    return result;
  }

  /**
   * 生成带分隔符的技能列表（用于日志记录）
   *
   * @param skills - 技能列表条目
   * @returns 带分隔符的字符串
   */
  public static formatWithDelimiter(
    skills: SkillListingItem[],
    delimiter: string = '---'
  ): string {
    if (!skills || skills.length === 0) {
      return '';
    }

    const lines: string[] = [];

    for (const skill of skills) {
      lines.push(`[${skill.name}]`);
      if (skill.description) {
        lines.push(`  ${skill.description}`);
      }
      if (skill.whenToUse) {
        lines.push(`  Use: ${skill.whenToUse}`);
      }
      lines.push(delimiter);
    }

    return lines.join('\n');
  }

  /**
   * 生成紧凑格式的技能列表（用于token节省场景）
   *
   * @param skills - 技能列表条目
   * @returns 紧凑格式的字符串
   */
  public static formatCompact(skills: SkillListingItem[]): string {
    if (!skills || skills.length === 0) {
      return '';
    }

    return skills
      .map(s => {
        const base = s.name;
        const desc = s.description ? `:${s.description}` : '';
        return `${base}${desc}`;
      })
      .join(' | ');
  }
}
