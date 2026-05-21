/**
 * SkillRegistry.ts - 技能注册中心
 *
 * 负责管理所有SOP技能的注册、查询和加载。
 * 采用单例模式，确保全局只有一个技能注册中心实例。
 * 支持frontmatter懒加载，只在需要时才加载完整的技能内容。
 */

import { Skill, SkillMetadata, SkillSource, SkillRegistration, SkillDiscoveryInfo } from './types';
import { BundledSkillLoader } from './loaders/BundledSkillLoader';
import { FileSystemSkillLoader } from './loaders/FileSystemSkillLoader';

/**
 * 技能注册中心
 *
 * 提供技能的注册、查询、分类和懒加载等功能。
 * 所有技能在使用前必须先注册到此中心。
 */
export class SkillRegistry {
  /** 单例实例 */
  private static instance: SkillRegistry;

  /** 技能存储映射：技能名称 -> 技能注册信息 */
  private skills: Map<string, SkillRegistration> = new Map();

  /** 懒加载的内容缓存：技能名称 -> 技能内容 */
  private contentCache: Map<string, string> = new Map();

  /** 内置技能加载器实例 */
  private bundledLoader: BundledSkillLoader;

  /** 文件系统技能加载器实例 */
  private fileSystemLoader: FileSystemSkillLoader;

  /** 私有构造函数，防止外部直接实例化 */
  private constructor() {
    this.bundledLoader = new BundledSkillLoader();
    this.fileSystemLoader = new FileSystemSkillLoader();
  }

  /**
   * 获取技能注册中心单例实例
   * @returns SkillRegistry 单例实例
   */
  static getInstance(): SkillRegistry {
    if (!SkillRegistry.instance) {
      SkillRegistry.instance = new SkillRegistry();
    }
    return SkillRegistry.instance;
  }

  /**
   * 注册一个技能
   *
   * @param skill - 要注册的技能实例
   * @throws Error - 如果技能名称已存在
   */
  register(skill: Skill): void {
    const skillName = skill.metadata.name;

    if (this.skills.has(skillName)) {
      throw new Error(`[SkillRegistry] 技能 "${skillName}" 已存在，无法重复注册`);
    }

    this.skills.set(skillName, {
      skill,
      registeredAt: Date.now(),
      contentLoaded: false
    });

    console.log(`[SkillRegistry] 技能 "${skillName}" 已注册，来源: ${skill.source}`);
  }

  /**
   * 按名称查找技能
   *
   * @param name - 技能名称
   * @returns Skill | undefined - 技能实例（不包含完整内容），如果不存在则返回 undefined
   */
  findByName(name: string): Skill | undefined {
    const registration = this.skills.get(name);
    if (!registration) {
      return undefined;
    }

    const { skill } = registration;
    return {
      ...skill,
      promptTemplate: ''
    };
  }

  /**
   * 获取所有技能
   *
   * 返回的技能列表只包含frontmatter元数据，promptTemplate字段为空字符串。
   * 这是为了实现懒加载，避免一次性加载所有技能内容。
   *
   * @returns Skill[] - 所有已注册的技能列表（不包含完整内容）
   */
  getAllSkills(): Skill[] {
    return Array.from(this.skills.values()).map(({ skill }) => ({
      ...skill,
      promptTemplate: ''
    }));
  }

  /**
   * 按来源获取技能
   *
   * @param source - 技能来源类型
   * @returns Skill[] - 该来源下的所有技能列表（不包含完整内容）
   */
  getSkillsBySource(source: SkillSource): Skill[] {
    return Array.from(this.skills.values())
      .filter(({ skill }) => skill.source === source)
      .map(({ skill }) => ({
        ...skill,
        promptTemplate: ''
      }));
  }

  /**
   * 加载完整技能内容
   *
   * 如果技能内容尚未加载，则从相应的加载器获取。
   * 加载后的内容会被缓存。
   *
   * @param name - 技能名称
   * @returns Promise<string> - 技能完整提示词内容
   * @throws Error - 如果技能不存在
   */
  async loadSkillContent(name: string): Promise<string> {
    const registration = this.skills.get(name);
    if (!registration) {
      throw new Error(`[SkillRegistry] 技能 "${name}" 不存在`);
    }

    if (this.contentCache.has(name)) {
      return this.contentCache.get(name)!;
    }

    let content: string;

    if (registration.skill.source === 'builtin') {
      content = this.bundledLoader.loadContent(name);
    } else if (registration.skill.source === 'user' && registration.skill.filePath) {
      content = await this.fileSystemLoader.loadContent(registration.skill.filePath);
    } else {
      content = registration.skill.promptTemplate;
    }

    this.contentCache.set(name, content);
    registration.contentLoaded = true;

    return content;
  }

  /**
   * 注册内置技能
   *
   * 从BundledSkillLoader获取所有内置技能的frontmatter并注册。
   */
  registerBundledSkills(): void {
    const bundledSkills = this.bundledLoader.getAllSkills();

    for (const skill of bundledSkills) {
      try {
        this.register(skill);
      } catch (error) {
        console.warn(`[SkillRegistry] 注册内置技能 "${skill.metadata.name}" 失败:`, error);
      }
    }

    console.log(`[SkillRegistry] 已注册 ${bundledSkills.length} 个内置技能`);
  }

  /**
   * 注册文件系统技能
   *
   * 从指定目录扫描所有技能文件，解析frontmatter并注册。
   * 支持多级目录结构。
   *
   * @param basePath - 技能文件的基础目录路径
   */
  async registerFileSystemSkills(basePath: string): Promise<void> {
    try {
      const skills = await this.fileSystemLoader.loadAllSkills(basePath);

      for (const skill of skills) {
        try {
          this.register(skill);
        } catch (error) {
          console.warn(`[SkillRegistry] 注册文件系统技能 "${skill.metadata.name}" 失败:`, error);
        }
      }

      console.log(`[SkillRegistry] 已注册 ${skills.length} 个文件系统技能`);
    } catch (error) {
      console.error(`[SkillRegistry] 注册文件系统技能失败:`, error);
    }
  }

  /**
   * 获取技能发现信息列表
   *
   * 用于向AI模型展示技能列表，支持token预算控制。
   *
   * @param maxDescriptionLength - 最大描述长度，默认250字符
   * @returns SkillDiscoveryInfo[] - 技能发现信息列表
   */
  getDiscoveryInfos(maxDescriptionLength: number = 250): SkillDiscoveryInfo[] {
    return Array.from(this.skills.values()).map(({ skill }) => ({
      name: skill.metadata.name,
      description: skill.metadata.description.slice(0, maxDescriptionLength),
      whenToUse: skill.metadata.whenToUse,
      effort: skill.metadata.effort
    }));
  }

  /**
   * 检查技能是否存在
   *
   * @param name - 技能名称
   * @returns boolean - 技能是否存在
   */
  hasSkill(name: string): boolean {
    return this.skills.has(name);
  }

  /**
   * 获取技能数量
   *
   * @returns number - 已注册的技能总数
   */
  getSkillCount(): number {
    return this.skills.size;
  }

  /**
   * 清空所有已注册的技能
   * 主要用于测试场景
   */
  clear(): void {
    this.skills.clear();
    this.contentCache.clear();
    console.log('[SkillRegistry] 所有技能已清空');
  }

  /**
   * 获取已加载内容的技能数量
   *
   * @returns number - 已加载完整内容的技能数量
   */
  getLoadedContentCount(): number {
    return Array.from(this.skills.values()).filter(reg => reg.contentLoaded).length;
  }

  /**
   * 预加载指定技能的内容
   *
   * @param names - 要预加载的技能名称数组
   */
  async preloadSkills(names: string[]): Promise<void> {
    await Promise.all(names.map(name => this.loadSkillContent(name)));
  }
}
