/**
 * FileSystemSkillLoader.ts - 文件系统技能加载器
 *
 * 从文件系统加载SOP技能，支持 .sop-skills/ 目录结构。
 * 实现懒加载：只解析frontmatter，内容按需加载。
 */

import { Skill, SkillMetadata, SkillSource } from '../types';

/**
 * Frontmatter解析结果
 */
interface ParsedFrontmatter {
  metadata: SkillMetadata;
  rawContent: string;
}

/**
 * 文件系统技能加载器
 *
 * 从指定目录加载技能文件，支持多级目录结构。
 * 技能文件格式为Markdown，包含YAML frontmatter和提示词内容。
 */
export class FileSystemSkillLoader {
  /** 默认技能目录名称 */
  private static readonly DEFAULT_SKILLS_DIR = '.sop-skills';

  /**
   * 解析YAML frontmatter
   *
   * 简单的手动解析实现，处理常见的frontmatter格式。
   * 如果解析失败，返回空对象并记录警告。
   *
   * @param frontmatterContent - frontmatter的YAML内容
   * @returns SkillMetadata - 解析后的技能元数据
   */
  parseFrontmatter(frontmatterContent: string): SkillMetadata {
    const lines = frontmatterContent.trim().split('\n');
    const metadata: Record<string, unknown> = {};
    let currentKey: string | null = null;
    let currentArray: string[] | null = null;

    for (const line of lines) {
      const trimmedLine = line.trim();

      if (trimmedLine.startsWith('#')) {
        continue;
      }

      const keyValueMatch = trimmedLine.match(/^(\w+):\s*(.*)$/);

      if (keyValueMatch) {
        if (currentArray && currentKey) {
          metadata[currentKey] = currentArray;
          currentArray = null;
        }

        currentKey = keyValueMatch[1];
        const value = keyValueMatch[2].trim();

        if (value === '' || value === '[]') {
          currentArray = [];
          metadata[currentKey] = currentArray;
        } else if (value.startsWith('[') && value.endsWith(']')) {
          const arrayContent = value.slice(1, -1);
          metadata[currentKey] = arrayContent.split(',').map(s => s.trim().replace(/['"]/g, ''));
        } else {
          metadata[currentKey] = value.replace(/^['"]|['"]$/g, '');
        }
      } else if (trimmedLine.startsWith('-') && currentArray !== null) {
        const item = trimmedLine.slice(1).trim().replace(/^['"]|['"]$/g, '');
        currentArray.push(item);
      } else if (trimmedLine.startsWith('hooks:')) {
        currentKey = 'hooks';
        currentArray = null;
      } else if (trimmedLine.match(/^\w/) && currentArray !== null && !trimmedLine.includes(':')) {
        const item = trimmedLine.replace(/^['"]|['"]$/g, '');
        currentArray.push(item);
      }
    }

    if (currentArray && currentKey) {
      metadata[currentKey] = currentArray;
    }

    const requiredFields = ['name', 'description', 'whenToUse'];
    for (const field of requiredFields) {
      if (!metadata[field]) {
        console.warn(`[FileSystemSkillLoader] Frontmatter缺少必需字段: ${field}`);
      }
    }

    return metadata as SkillMetadata;
  }

  /**
   * 解析技能文件
   *
   * 从文件内容中提取frontmatter和正文内容。
   *
   * @param fileContent - 文件完整内容
   * @returns ParsedFrontmatter - 解析结果，包含元数据和原文
   */
  parseSkillFile(fileContent: string): ParsedFrontmatter {
    const frontmatterMatch = fileContent.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);

    if (!frontmatterMatch) {
      console.warn('[FileSystemSkillLoader] 文件不包含有效的frontmatter格式');
      return {
        metadata: { name: '', description: '', whenToUse: '' },
        rawContent: fileContent
      };
    }

    const frontmatterContent = frontmatterMatch[1];
    const rawContent = frontmatterMatch[2].trim();
    const metadata = this.parseFrontmatter(frontmatterContent);

    return { metadata, rawContent };
  }

  /**
   * 生成唯一技能ID
   */
  private generateSkillId(name: string, filePath: string): string {
    return `filesystem-${name}-${filePath}`;
  }

  /**
   * 扫描目录获取所有技能文件路径
   *
   * 支持多级目录结构，只查找SKILL.md文件。
   *
   * @param basePath - 基础目录路径
   * @returns string[] - 技能文件路径列表
   */
  async scanSkillFiles(basePath: string): Promise<string[]> {
    const skillFiles: string[] = [];

    try {
      const entries = await this.readDirectory(basePath);

      for (const entry of entries) {
        if (entry.isDirectory) {
          const subFiles = await this.scanSkillFiles(entry.path);
          skillFiles.push(...subFiles);
        } else if (entry.name === 'SKILL.md' || entry.name.endsWith('.md')) {
          skillFiles.push(entry.path);
        }
      }
    } catch (error) {
      console.log(`[FileSystemSkillLoader] 技能目录不存在或无法访问: ${basePath}`);
    }

    return skillFiles;
  }

  /**
   * 读取目录内容
   *
   * 抽象方法，便于测试和扩展。
   *
   * @param dirPath - 目录路径
   * @returns Promise<Array<{name: string, path: string, isDirectory: boolean}>> - 目录条目
   */
  private async readDirectory(dirPath: string): Promise<Array<{name: string; path: string; isDirectory: boolean}>> {
    const fs = await import('fs/promises');
    const pathModule = await import('path');

    const entries = await fs.readdir(dirPath, { withFileTypes: true });

    return entries.map(entry => ({
      name: entry.name,
      path: pathModule.join(dirPath, entry.name),
      isDirectory: entry.isDirectory()
    }));
  }

  /**
   * 加载单个技能文件
   *
   * @param filePath - 技能文件路径
   * @returns Promise<Skill> - 解析后的技能对象
   */
  async loadSkill(filePath: string): Promise<Skill> {
    const fs = await import('fs/promises');
    const pathModule = await import('path');

    const fileContent = await fs.readFile(filePath, 'utf-8');
    const { metadata, rawContent } = this.parseSkillFile(fileContent);

    if (!metadata.name) {
      metadata.name = pathModule.basename(pathModule.dirname(filePath));
    }

    return {
      id: this.generateSkillId(metadata.name, filePath),
      metadata,
      promptTemplate: rawContent,
      source: 'user' as const,
      filePath
    };
  }

  /**
   * 加载技能文件内容
   *
   * 用于懒加载场景，只读取文件内容，不解析frontmatter。
   *
   * @param filePath - 技能文件路径
   * @returns Promise<string> - 技能内容
   */
  async loadContent(filePath: string): Promise<string> {
    const fs = await import('fs/promises');

    const fileContent = await fs.readFile(filePath, 'utf-8');
    const { rawContent } = this.parseSkillFile(fileContent);

    return rawContent;
  }

  /**
   * 加载所有技能
   *
   * 从基础目录扫描所有技能文件并加载。
   * 这个方法会加载所有技能的frontmatter，但不加载content。
   *
   * @param basePath - 技能目录基础路径
   * @returns Promise<Skill[]> - 技能列表（不包含promptTemplate）
   */
  async loadAllSkills(basePath?: string): Promise<Skill[]> {
    const skills: Skill[] = [];
    const skillFiles = await this.scanSkillFiles(basePath || FileSystemSkillLoader.DEFAULT_SKILLS_DIR);

    for (const filePath of skillFiles) {
      try {
        const skill = await this.loadSkill(filePath);
        skill.promptTemplate = '';
        skills.push(skill);
      } catch (error) {
        console.warn(`[FileSystemSkillLoader] 加载技能文件失败: ${filePath}`, error);
      }
    }

    return skills;
  }

  /**
   * 检查技能目录是否存在
   *
   * @param basePath - 技能目录路径
   * @returns Promise<boolean> - 是否存在
   */
  async skillsDirectoryExists(basePath?: string): Promise<boolean> {
    try {
      const fs = await import('fs/promises');
      const stat = await fs.stat(basePath || FileSystemSkillLoader.DEFAULT_SKILLS_DIR);
      return stat.isDirectory();
    } catch {
      return false;
    }
  }

  /**
   * 获取技能目录中的技能数量
   *
   * @param basePath - 技能目录路径
   * @returns Promise<number> - 技能数量
   */
  async getSkillCount(basePath?: string): Promise<number> {
    const skillFiles = await this.scanSkillFiles(basePath || FileSystemSkillLoader.DEFAULT_SKILLS_DIR);
    return skillFiles.length;
  }
}
