/**
 * BundledSkillLoader.ts - 内置技能加载器
 *
 * 提供系统内置的SOP技能集合。
 * 这些技能随系统一起提供，无需额外的文件系统支持。
 */

import { Skill, SkillMetadata, SkillSource } from '../types';

/**
 * 内置技能元数据定义
 */
interface BundledSkillDefinition {
  metadata: SkillMetadata;
  promptTemplate: string;
}

/**
 * 内置技能加载器
 *
 * 提供以下内置技能：
 * - daily-review: 日回顾技能
 * - weekly-report: 周报技能
 * - goal-check: 目标检查技能
 * - finance-audit: 财务审计技能
 * - health-trend: 健康趋势技能
 * - habit-insight: 习惯洞察技能
 */
export class BundledSkillLoader {
  /** 内置技能存储 */
  private bundledSkills: Map<string, BundledSkillDefinition> = new Map();

  constructor() {
    this.initializeBundledSkills();
  }

  /**
   * 初始化所有内置技能
   */
  private initializeBundledSkills(): void {
    this.bundledSkills.set('daily-review', {
      metadata: {
        name: 'daily-review',
        description: '每日回顾技能，汇总今日任务完成情况、日记内容、习惯打卡记录，生成简洁的每日总结报告',
        whenToUse: '用户说"回顾今天"、"今天怎么样"、"帮我总结今天"或每天晚上需要回顾当日进展时使用',
        argumentHint: '可选：指定日期，格式YYYY-MM-DD',
        context: 'inline',
        effort: 'quick'
      },
      promptTemplate: `你是每日回顾助手。请根据以下指引帮助用户回顾今天。

## 数据收集
请调用以下工具获取今日数据：
1. 任务工具 - 获取今日任务列表及完成状态
2. 日记工具 - 获取今日日记内容
3. 习惯工具 - 获取今日习惯打卡记录

## 回顾维度
请从以下维度进行分析：
1. **任务完成度**：今日计划任务数量 vs 完成数量，完成率分析
2. **情感状态**：日记中体现的情绪关键词和整体情绪倾向
3. **习惯坚持**：习惯打卡完成情况，连续坚持天数
4. **重要事件**：日记中记录的重要事件或决策

## 输出格式
请生成简洁的回顾报告，包含：
- 一句话总结今日整体状态
- 任务完成亮点与待改进点
- 情感状态变化
- 明日建议（1-2条）

$ARGUMENTS`
    });

    this.bundledSkills.set('weekly-report', {
      metadata: {
        name: 'weekly-report',
        description: '周报技能，汇总本周数据生成结构化的周报，支持工作复盘和下周计划',
        whenToUse: '每周五、用户说"生成周报"、"本周总结"、"一周回顾"时使用',
        argumentHint: '可选：指定周范围，格式YYYY-WXX（如2024-W15）',
        context: 'inline',
        effort: 'standard'
      },
      promptTemplate: `你是周报生成助手。请根据以下指引帮助用户生成周报。

## 数据收集
请调用以下工具获取本周数据：
1. 任务工具 - 获取本周所有任务列表及完成状态
2. 日记工具 - 获取本周日记内容摘要
3. 习惯工具 - 获取本周习惯打卡统计
4. 财务工具 - 获取本周支出分类汇总

## 周报结构
请生成结构化的周报，包含以下部分：

### 1. 本周概览
- 本周任务总数、完成数、完成率
- 本周情绪状态分布（平静/愉悦/焦虑等）
- 习惯坚持得分（0-100）

### 2. 成就亮点
列出本周最重要的3个成就或突破

### 3. 问题分析
分析本周未达成目标的原因（如果有）

### 4. 下周计划
根据本周表现，提出下周重点任务建议（2-4条）

## 输出要求
- 使用清晰的Markdown格式
- 数据驱动，客观呈现
- 突出重点，避免流水账

$ARGUMENTS`
    });

    this.bundledSkills.set('goal-check', {
      metadata: {
        name: 'goal-check',
        description: '目标检查技能，对比用户设定的目标与实际完成度，提供进度分析和改进建议',
        whenToUse: '用户问"我目标进展如何"、"目标完成了吗"、"目标达成情况"时使用',
        argumentHint: '可选：指定目标名称或类别',
        context: 'inline',
        effort: 'quick'
      },
      promptTemplate: `你是目标检查助手。请根据以下指引帮助用户检查目标进展。

## 数据收集
请调用以下工具获取目标数据：
1. 任务工具 - 获取所有目标相关任务及其与目标的关联
2. 日记工具 - 获取用户记录的目标进展日记
3. 习惯工具 - 获取与目标相关的习惯打卡记录

## 分析维度
请从以下维度进行分析：
1. **目标完成率**：已达成目标数量 / 设置的目标总数
2. **时间进度**：目标计划时间 vs 实际用时
3. **行动一致性**：日常行动与目标的一致程度
4. **障碍识别**：阻碍目标达成的主要因素

## 输出格式
请生成目标检查报告：
- 总体完成率评分（百分比）
- 各目标详情卡片（目标名、进度条、状态）
- 主要障碍分析
- 加速达成建议（2-3条）

$ARGUMENTS`
    });

    this.bundledSkills.set('finance-audit', {
      metadata: {
        name: 'finance-audit',
        description: '财务审计技能，分析用户财务数据，提供消费洞察和理财建议',
        whenToUse: '用户说"看看我花了多少"、"财务分析"、"消费报告"、"预算执行情况"时使用',
        argumentHint: '可选：指定时间范围（本月/上月/指定月份YYYY-MM）',
        context: 'inline',
        effort: 'standard'
      },
      promptTemplate: `你是财务审计助手。请根据以下指引帮助用户分析财务状况。

## 数据收集
请调用以下工具获取财务数据：
1. 财务工具 - 获取记账记录、支出分类统计

## 分析维度
请从以下维度进行分析：
1. **支出概览**：总支出、各分类占比、与上期对比
2. **消费模式**：高频消费类别、时间分布规律
3. **异常检测**：识别超常规支出项目
4. **预算执行**：各分类预算使用情况

## 输出格式
请生成财务分析报告：
- 本期财务摘要（总收入/支出/结余）
- 支出分类饼图/柱状图描述
- TOP 3 支出类别分析
- 可优化支出建议
- 下期预算建议

$ARGUMENTS`
    });

    this.bundledSkills.set('health-trend', {
      metadata: {
        name: 'health-trend',
        description: '健康趋势技能，分析健康数据趋势，识别异常并提供健康建议',
        whenToUse: '用户问"我最近健康怎么样"、"健康报告"、"身体状况分析"时使用',
        argumentHint: '可选：指定时间范围（最近7天/30天/90天）',
        context: 'inline',
        effort: 'standard'
      },
      promptTemplate: `你是健康趋势分析助手。请根据以下指引帮助用户分析健康状况。

## 数据收集
请调用以下工具获取健康数据：
1. 健康工具 - 获取体重、心率、血压、睡眠等健康指标
2. 习惯工具 - 获取运动、饮食相关习惯打卡

## 分析维度
请从以下维度进行分析：
1. **体征趋势**：体重、血压、心率等指标变化趋势
2. **睡眠质量**：睡眠时长、睡眠质量评分、规律性
3. **运动情况**：运动频率、时长、类型分布
4. **异常预警**：识别超出正常范围的指标

## 输出格式
请生成健康趋势报告：
- 健康指标摘要卡片
- 关键指标趋势描述
- 异常指标预警（如有）
- 健康建议（饮食/运动/作息各1条）

$ARGUMENTS`
    });

    this.bundledSkills.set('habit-insight', {
      metadata: {
        name: 'habit-insight',
        description: '习惯洞察技能，识别用户习惯模式，发现习惯坚持规律并提供改进建议',
        whenToUse: '用户说"分析我的习惯"、"习惯报告"、"习惯规律"、"习惯洞察"时使用',
        argumentHint: '可选：指定分析的时间范围',
        context: 'inline',
        effort: 'quick'
      },
      promptTemplate: `你是习惯洞察助手。请根据以下指引帮助用户分析习惯模式。

## 数据收集
请调用以下工具获取习惯数据：
1. 习惯工具 - 获取所有习惯打卡记录及完成率

## 分析维度
请从以下维度进行分析：
1. **坚持率排行**：各习惯坚持率排名
2. **时间规律**：哪些习惯倾向于在特定时间段完成
3. **连续打卡**：最长的连续打卡天数记录
4. **放弃模式**：哪些习惯容易被中断，分析中断原因
5. **习惯关联**：不同习惯之间的完成关联性

## 输出格式
请生成习惯洞察报告：
- 习惯完成率总览
- TOP 3 最强习惯 & TOP 3 待改进习惯
- 连续打卡记录展示
- 习惯养成建议（针对薄弱习惯）
- 习惯组合优化建议

$ARGUMENTS`
    });
  }

  /**
   * 生成唯一技能ID
   */
  private generateSkillId(name: string): string {
    return `bundled-${name}`;
  }

  /**
   * 获取所有内置技能的元数据
   *
   * @returns SkillMetadata[] - 所有内置技能的frontmatter元数据
   */
  getAllSkillMetadata(): SkillMetadata[] {
    return Array.from(this.bundledSkills.values()).map(skill => skill.metadata);
  }

  /**
   * 根据名称获取技能元数据
   *
   * @param name - 技能名称
   * @returns SkillMetadata | undefined - 技能元数据
   */
  getSkillMetadata(name: string): SkillMetadata | undefined {
    return this.bundledSkills.get(name)?.metadata;
  }

  /**
   * 加载技能内容
   *
   * @param name - 技能名称
   * @returns string - 技能提示词内容
   * @throws Error - 如果技能不存在
   */
  loadContent(name: string): string {
    const skill = this.bundledSkills.get(name);
    if (!skill) {
      throw new Error(`[BundledSkillLoader] 内置技能 "${name}" 不存在`);
    }
    return skill.promptTemplate;
  }

  /**
   * 获取所有内置技能的完整信息
   *
   * @returns Skill[] - 所有内置技能（包含完整内容）
   */
  getAllSkills(): Skill[] {
    return Array.from(this.bundledSkills.entries()).map(([name, skill]) => ({
      id: this.generateSkillId(name),
      metadata: skill.metadata,
      promptTemplate: skill.promptTemplate,
      source: 'builtin' as const
    }));
  }

  /**
   * 获取内置技能数量
   *
   * @returns number - 内置技能总数
   */
  getSkillCount(): number {
    return this.bundledSkills.size;
  }

  /**
   * 检查内置技能是否存在
   *
   * @param name - 技能名称
   * @returns boolean - 是否存在
   */
  hasSkill(name: string): boolean {
    return this.bundledSkills.has(name);
  }
}
