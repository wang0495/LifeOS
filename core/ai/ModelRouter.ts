/**
 * SOP AI智能模型路由器
 * 
 * 本模块实现智能模型路由功能，根据任务类型、优先级和错误原因
 * 自动选择最优模型，支持降级策略和动态路由决策。
 */

import { FailoverReason } from './error/types';
import {
  TaskTypeMapping,
  TASK_TYPE_MAPPINGS,
  MODEL_CAPABILITIES,
  getTaskMapping,
  getModelCapability,
} from './modelCapabilities';

/**
 * 智能模型路由器
 * 
 * 根据任务类型、优先级和错误原因，动态选择最优模型。
 * 支持降级策略、动态扩展和优先级矩阵。
 */
export class ModelRouter {
  /** 任务类型映射缓存 */
  private mappingCache: Map<string, TaskTypeMapping>;

  constructor() {
    // 初始化映射缓存
    this.mappingCache = new Map();
    for (const mapping of TASK_TYPE_MAPPINGS) {
      this.mappingCache.set(mapping.taskType, mapping);
    }
  }

  /**
   * 路由决策 - 根据任务类型、优先级选择模型
   * 
   * @param taskType 任务类型
   * @param priority 优先级（quality质量优先/cost成本优先/speed速度优先）
   * @returns 推荐的模型名称
   */
  public route(taskType: string, priority: 'quality' | 'cost' | 'speed'): string {
    // 获取任务映射
    const mapping = this.getMapping(taskType);
    
    if (mapping) {
      // 如果找到任务映射，根据优先级决策
      return this.selectModelByPriority(mapping, priority);
    }

    // 未找到任务映射时，按优先级选择默认模型
    return this.selectDefaultModel(priority);
  }

  /**
   * 降级决策 - 根据当前模型和错误类型选择降级模型
   * 
   * @param currentModel 当前模型
   * @param reason 错误原因
   * @returns 降级模型名称，或null（无可用降级）
   */
  public fallback(currentModel: string, reason: FailoverReason): string | null {
    // 根据错误类型决定降级策略
    const strategy = this.getFallbackStrategy(reason);

    // 永久错误或无法降级时直接返回null
    if (strategy === 'abort') {
      return null;
    }

    // 需要压缩后重试的情况
    if (strategy === 'compress') {
      return this.findSmallerContextModel(currentModel);
    }

    // 降级模型选择策略
    if (strategy === 'fallback') {
      // 查找任务映射中的降级模型
      const mapping = this.findMappingByModel(currentModel);
      if (mapping?.fallbackModel) {
        return mapping.fallbackModel;
      }

      // 未找到映射时，按能力矩阵降级
      return this.selectFallbackModelByCapability(currentModel);
    }

    return null;
  }

  /**
   * 获取任务映射
   * 
   * @param taskType 任务类型
   * @returns 任务映射配置，未找到返回null
   */
  public getMapping(taskType: string): TaskTypeMapping | null {
    return this.mappingCache.get(taskType) || null;
  }

  /**
   * 添加自定义任务映射（支持动态扩展）
   * 
   * @param mapping 任务映射配置
   */
  public addMapping(mapping: TaskTypeMapping): void {
    this.mappingCache.set(mapping.taskType, mapping);
  }

  /**
   * 移除任务映射
   * 
   * @param taskType 任务类型
   */
  public removeMapping(taskType: string): void {
    this.mappingCache.delete(taskType);
  }

  /**
   * 获取所有已注册的任务映射
   * 
   * @returns 任务映射数组
   */
  public getAllMappings(): TaskTypeMapping[] {
    return Array.from(this.mappingCache.values());
  }

  /**
   * 根据优先级选择模型
   * 
   * @param mapping 任务映射
   * @param priority 优先级
   * @returns 选择的模型名称
   */
  private selectModelByPriority(
    mapping: TaskTypeMapping,
    priority: 'quality' | 'cost' | 'speed'
  ): string {
    const currentCapability = getModelCapability(mapping.primaryModel);
    const fallbackCapability = mapping.fallbackModel
      ? getModelCapability(mapping.fallbackModel)
      : null;

    // 如果未设置优先级，使用映射中的默认优先级
    const effectivePriority = priority || mapping.priority;

    switch (effectivePriority) {
      case 'quality':
        // 质量优先：选择质量评分高的模型
        if (fallbackCapability && fallbackCapability.qualityScore > (currentCapability?.qualityScore || 0)) {
          return mapping.fallbackModel!;
        }
        return mapping.primaryModel;

      case 'cost':
        // 成本优先：选择成本评分高的模型（更便宜）
        if (fallbackCapability && fallbackCapability.costScore > (currentCapability?.costScore || 0)) {
          return mapping.fallbackModel!;
        }
        return mapping.primaryModel;

      case 'speed':
        // 速度优先：选择速度评分高的模型
        if (fallbackCapability && fallbackCapability.speedScore > (currentCapability?.speedScore || 0)) {
          return mapping.fallbackModel!;
        }
        return mapping.primaryModel;

      default:
        return mapping.primaryModel;
    }
  }

  /**
   * 根据优先级选择默认模型
   * 
   * @param priority 优先级
   * @returns 默认模型名称
   */
  private selectDefaultModel(priority: 'quality' | 'cost' | 'speed'): string {
    const models = Object.values(MODEL_CAPABILITIES);

    switch (priority) {
      case 'quality':
        // 选择质量评分最高的模型
        return models.reduce((best, current) =>
          current.qualityScore > best.qualityScore ? current : best
        ).name;

      case 'cost':
        // 选择成本评分最高的模型（最便宜）
        return models.reduce((best, current) =>
          current.costScore > best.costScore ? current : best
        ).name;

      case 'speed':
        // 选择速度评分最高的模型
        return models.reduce((best, current) =>
          current.speedScore > best.speedScore ? current : best
        ).name;

      default:
        return 'claude-haiku-3-20240307';
    }
  }

  /**
   * 根据错误类型获取降级策略
   * 
   * @param reason 错误原因
   * @returns 降级策略类型
   */
  private getFallbackStrategy(reason: FailoverReason): 'abort' | 'compress' | 'fallback' {
    switch (reason) {
      // 永久错误，不可重试
      case FailoverReason.AuthPermanent:
      case FailoverReason.ModelNotFound:
      case FailoverReason.FormatError:
        return 'abort';

      // 需要压缩上下文后重试
      case FailoverReason.ContextOverflow:
      case FailoverReason.PayloadTooLarge:
      case FailoverReason.LongContextTier:
        return 'compress';

      // 可降级到其他模型重试
      case FailoverReason.RateLimit:
      case FailoverReason.Overloaded:
      case FailoverReason.ServerError:
      case FailoverReason.Timeout:
      case FailoverReason.Billing:
      case FailoverReason.Auth:
      case FailoverReason.ThinkingSignature:
      case FailoverReason.Unknown:
        return 'fallback';

      default:
        return 'fallback';
    }
  }

  /**
   * 根据模型名称查找对应的任务映射
   * 
   * @param modelName 模型名称
   * @returns 任务映射，未找到返回null
   */
  private findMappingByModel(modelName: string): TaskTypeMapping | null {
    for (const mapping of Array.from(this.mappingCache.values())) {
      if (mapping.primaryModel === modelName || mapping.fallbackModel === modelName) {
        return mapping;
      }
    }
    return null;
  }

  /**
   * 根据能力矩阵选择降级模型（选择成本更低、速度更快的模型）
   * 
   * @param currentModel 当前模型
   * @returns 降级模型名称，无可用降级返回null
   */
  private selectFallbackModelByCapability(currentModel: string): string | null {
    const currentCapability = getModelCapability(currentModel);
    if (!currentCapability) {
      return null;
    }

    // 查找成本更低且速度更快的模型
    const candidates = Object.values(MODEL_CAPABILITIES).filter(
      (m) =>
        m.name !== currentModel &&
        (m.costScore > currentCapability.costScore ||
          m.speedScore > currentCapability.speedScore)
    );

    if (candidates.length === 0) {
      return null;
    }

    // 选择综合评分最高的候选模型
    return candidates.reduce((best, current) => {
      const bestScore = best.costScore + best.speedScore;
      const currentScore = current.costScore + current.speedScore;
      return currentScore > bestScore ? current : best;
    }).name;
  }

  /**
   * 查找上下文窗口更小的模型（用于上下文溢出降级）
   * 
   * @param currentModel 当前模型
   * @returns 上下文更小的模型名称，无可用返回null
   */
  private findSmallerContextModel(currentModel: string): string | null {
    const currentCapability = getModelCapability(currentModel);
    if (!currentCapability) {
      return null;
    }

    // 查找上下文窗口更小的模型
    const smallerModels = Object.values(MODEL_CAPABILITIES).filter(
      (m) => m.contextLength < currentCapability.contextLength
    );

    if (smallerModels.length === 0) {
      return null;
    }

    // 选择质量评分最高的较小模型
    return smallerModels.reduce((best, current) =>
      current.qualityScore > best.qualityScore ? current : best
    ).name;
  }
}

/** 模型路由器单例实例 */
export const modelRouter = new ModelRouter();
