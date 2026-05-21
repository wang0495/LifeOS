/**
 * SOP AI模型能力矩阵
 * 
 * 本模块定义了AI模型的能力矩阵和任务类型映射，
 * 为智能模型路由提供基础数据支持。
 */

/** 模型能力接口 */
export interface ModelCapability {
  /** 模型名称 */
  name: string;
  /** 提供商 */
  provider: string;
  /** 上下文窗口大小 */
  contextLength: number;
  /** 质量评分 (1-10) */
  qualityScore: number;
  /** 成本评分 (1-10, 10最便宜) */
  costScore: number;
  /** 速度评分 (1-10, 10最快) */
  speedScore: number;
  /** 支持的功能 */
  features: string[];
}

/** 任务类型映射 */
export interface TaskTypeMapping {
  /** 任务类型 */
  taskType: string;
  /** 首选模型 */
  primaryModel: string;
  /** 降级模型 */
  fallbackModel: string | null;
  /** 优先级 */
  priority: 'quality' | 'cost' | 'speed';
}

/** 模型能力矩阵 - 预定义的模型配置 */
export const MODEL_CAPABILITIES: Record<string, ModelCapability> = {
  'claude-opus-4-20250514': {
    name: 'claude-opus-4-20250514',
    provider: 'anthropic',
    contextLength: 200000,
    qualityScore: 10,
    costScore: 2,
    speedScore: 4,
    features: ['complex_reasoning', 'code_generation', 'creative_writing', 'analysis'],
  },
  'claude-sonnet-4-20250514': {
    name: 'claude-sonnet-4-20250514',
    provider: 'anthropic',
    contextLength: 200000,
    qualityScore: 9,
    costScore: 6,
    speedScore: 7,
    features: ['complex_reasoning', 'code_generation', 'analysis', 'summarization'],
  },
  'claude-haiku-3-20240307': {
    name: 'claude-haiku-3-20240307',
    provider: 'anthropic',
    contextLength: 100000,
    qualityScore: 6,
    costScore: 9,
    speedScore: 10,
    features: ['summarization', 'simple_extraction', 'classification'],
  },
  'claude-3.5-sonnet': {
    name: 'claude-3.5-sonnet',
    provider: 'anthropic',
    contextLength: 200000,
    qualityScore: 8,
    costScore: 7,
    speedScore: 8,
    features: ['complex_reasoning', 'code_generation', 'analysis', 'summarization'],
  },
};

/** 预定义任务类型映射 */
export const TASK_TYPE_MAPPINGS: TaskTypeMapping[] = [
  {
    taskType: 'diary_analysis',
    primaryModel: 'claude-sonnet-4-20250514',
    fallbackModel: 'claude-haiku-3-20240307',
    priority: 'quality',
  },
  {
    taskType: 'habit_summary',
    primaryModel: 'claude-haiku-3-20240307',
    fallbackModel: null,
    priority: 'cost',
  },
  {
    taskType: 'goal_planning',
    primaryModel: 'claude-sonnet-4-20250514',
    fallbackModel: 'claude-3.5-sonnet',
    priority: 'quality',
  },
  {
    taskType: 'finance_audit',
    primaryModel: 'claude-opus-4-20250514',
    fallbackModel: 'claude-sonnet-4-20250514',
    priority: 'quality',
  },
  {
    taskType: 'quick_query',
    primaryModel: 'claude-haiku-3-20240307',
    fallbackModel: null,
    priority: 'speed',
  },
  {
    taskType: 'health_analysis',
    primaryModel: 'claude-sonnet-4-20250514',
    fallbackModel: 'claude-haiku-3-20240307',
    priority: 'quality',
  },
];

/**
 * 根据任务类型获取任务映射
 * @param taskType 任务类型
 * @returns 任务映射配置，未找到返回null
 */
export function getTaskMapping(taskType: string): TaskTypeMapping | null {
  return TASK_TYPE_MAPPINGS.find((m) => m.taskType === taskType) || null;
}

/**
 * 根据模型名称获取模型能力
 * @param modelName 模型名称
 * @returns 模型能力配置，未找到返回null
 */
export function getModelCapability(modelName: string): ModelCapability | null {
  return MODEL_CAPABILITIES[modelName] || null;
}
