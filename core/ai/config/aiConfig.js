/**
 * AI模型配置模块
 * 
 * 提供统一的AI模型配置管理，包括：
 * - API密钥管理（通过环境变量）
 * - 多模型路由配置
 * - 模型能力定义
 * - 请求参数默认值
 * - 重试和超时策略
 * 
 * 注意：所有API密钥必须通过环境变量设置，禁止硬编码
 */

/**
 * @typedef {Object} ModelConfig
 * @property {string} model - 模型标识符
 * @property {string} provider - 服务提供商（openai, anthropic, siliconflow等）
 * @property {string} [baseURL] - API基础URL
 * @property {number} contextWindow - 上下文窗口大小（token数）
 * @property {string[]} capabilities - 模型能力列表
 * @property {Object} defaultParams - 默认请求参数
 * @property {number} defaultParams.temperature - 温度参数
 * @property {number} defaultParams.max_tokens - 最大token数
 * @property {number} defaultParams.top_p - top_p参数
 * @property {number} [timeout] - 超时时间（毫秒）
 * @property {number} [maxRetries] - 最大重试次数
 */

/**
 * @typedef {Object} RouteConfig
 * @property {string} taskType - 任务类型
 * @property {string} primaryModel - 主要模型
 * @property {string[]} fallbackModels - 备用模型列表
 * @property {number} [maxTokens] - 最大token限制
 * @property {Object} [overrideParams] - 覆盖参数
 */

// 从环境变量获取API密钥（支持 Vite、浏览器和Node.js环境）
function getEnvVar(name, defaultValue = '') {
  // Vite 注入的环境变量（.env 文件中 VITE_ 前缀的变量）
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    const val = import.meta.env[name];
    if (val) return val;
  }
  // 浏览器环境
  if (typeof window !== 'undefined' && window.__ENV__) {
    return window.__ENV__[name] || defaultValue;
  }
  // Node.js环境
  if (typeof process !== 'undefined' && process.env) {
    return process.env[name] || defaultValue;
  }
  return defaultValue;
}

/**
 * 模型配置映射表
 * 
 * 支持多种LLM提供商：
 * - OpenAI（GPT系列）
 * - Anthropic（Claude系列）
 * - SiliconFlow（国产模型）
 * - 其他OpenAI兼容API
 */
export const MODEL_CONFIGS = {
  // ========== DeepSeek（主力对话模型） ==========
  'deepseek-v4-flash': {
    model: 'deepseek-v4-flash',
    provider: 'openai',  // DeepSeek 兼容 OpenAI 协议
    baseURL: import.meta.env.PROD ? '/lifeos/api/ai/deepseek' : 'https://api.deepseek.com',
    contextWindow: 64000,
    capabilities: ['chat', 'classification', 'extraction', 'tool_use'],
    defaultParams: {
      temperature: 0.8,
      max_tokens: 4096,
      top_p: 0.9,
    },
    timeout: 60000,
    maxRetries: 4,
  },

  // ========== 轻量模型（用于意图分类、实体提取等简单任务） ==========
  'gpt-4o-mini': {
    model: 'gpt-4o-mini',
    provider: 'openai',
    baseURL: import.meta.env.PROD ? '/lifeos/api/ai/openai' : 'https://api.openai.com/v1',
    contextWindow: 128000,
    capabilities: ['chat', 'classification', 'extraction', 'translation'],
    defaultParams: {
      temperature: 0.3,
      max_tokens: 1024,
      top_p: 0.9,
    },
    timeout: 30000,
    maxRetries: 3,
  },

  'glm-4-flash': {
    model: 'THUDM/glm-4-9b-chat',
    provider: 'siliconflow',
    baseURL: import.meta.env.PROD ? '/lifeos/api/ai/siliconflow' : 'https://api.siliconflow.cn/v1',
    contextWindow: 8192,
    capabilities: ['chat', 'classification', 'extraction', 'translation'],
    defaultParams: {
      temperature: 0.3,
      max_tokens: 1024,
      top_p: 0.9,
    },
    timeout: 30000,
    maxRetries: 3,
  },

  'qwen2.5-7b': {
    model: 'Qwen/Qwen2.5-7B-Instruct',
    provider: 'siliconflow',
    baseURL: import.meta.env.PROD ? '/lifeos/api/ai/siliconflow' : 'https://api.siliconflow.cn/v1',
    contextWindow: 32768,
    capabilities: ['chat', 'classification', 'extraction', 'summarization'],
    defaultParams: {
      temperature: 0.1,
      max_tokens: 256,
      top_p: 0.9,
    },
    timeout: 30000,
    maxRetries: 2,
  },

  // ========== 标准模型（用于日常对话、内容生成） ==========
  'gpt-4o': {
    model: 'gpt-4o',
    provider: 'openai',
    baseURL: import.meta.env.PROD ? '/lifeos/api/ai/openai' : 'https://api.openai.com/v1',
    contextWindow: 128000,
    capabilities: ['chat', 'analysis', 'reasoning', 'code', 'vision', 'tool_use'],
    defaultParams: {
      temperature: 0.7,
      max_tokens: 4096,
      top_p: 0.9,
    },
    timeout: 60000,
    maxRetries: 3,
  },

  'glm-4-plus': {
    model: 'THUDM/glm-4-plus',
    provider: 'siliconflow',
    baseURL: import.meta.env.PROD ? '/lifeos/api/ai/siliconflow' : 'https://api.siliconflow.cn/v1',
    contextWindow: 32768,
    capabilities: ['chat', 'analysis', 'reasoning', 'code', 'tool_use'],
    defaultParams: {
      temperature: 0.7,
      max_tokens: 4096,
      top_p: 0.9,
    },
    timeout: 60000,
    maxRetries: 3,
  },

  // ========== 高级模型（用于复杂分析、深度推理） ==========
  'claude-sonnet': {
    model: 'claude-sonnet-4-20250514',
    provider: 'anthropic',
    baseURL: import.meta.env.PROD ? '/lifeos/api/ai/anthropic' : 'https://api.anthropic.com',
    contextWindow: 200000,
    capabilities: ['chat', 'analysis', 'reasoning', 'code', 'tool_use', 'long_context'],
    defaultParams: {
      temperature: 0.7,
      max_tokens: 8192,
      top_p: 0.9,
    },
    timeout: 120000,
    maxRetries: 3,
  },

  'qwen-plus': {
    model: 'Qwen/Qwen2.5-72B-Instruct',
    provider: 'siliconflow',
    baseURL: import.meta.env.PROD ? '/lifeos/api/ai/siliconflow' : 'https://api.siliconflow.cn/v1',
    contextWindow: 32768,
    capabilities: ['chat', 'analysis', 'reasoning', 'code', 'translation'],
    defaultParams: {
      temperature: 0.7,
      max_tokens: 4096,
      top_p: 0.9,
    },
    timeout: 60000,
    maxRetries: 3,
  },

  // ========== 视觉模型 ==========
  'glm-4v': {
    model: 'THUDM/GLM-4.1V-9B-Thinking',
    provider: 'siliconflow',
    baseURL: import.meta.env.PROD ? '/lifeos/api/ai/siliconflow' : 'https://api.siliconflow.cn/v1',
    contextWindow: 32768,
    capabilities: ['chat', 'vision', 'analysis', 'reasoning'],
    defaultParams: {
      temperature: 0.7,
      max_tokens: 4096,
      top_p: 0.9,
    },
    timeout: 60000,
    maxRetries: 3,
  },
};

/**
 * 任务路由策略配置
 * 
 * 根据任务类型自动选择合适的模型：
 * - 简单任务使用轻量模型（更快、更便宜）
 * - 复杂任务使用高级模型（更准确、更强推理能力）
 */
export const ROUTE_CONFIGS = [
  {
    taskType: 'classification',
    description: '意图分类、文本分类',
    primaryModel: 'glm-4-flash',
    fallbackModels: ['gpt-4o-mini', 'glm-4-plus'],
    overrideParams: {
      temperature: 0.1,
      max_tokens: 256,
    },
  },
  {
    taskType: 'extraction',
    description: '实体提取、信息抽取',
    primaryModel: 'glm-4-flash',
    fallbackModels: ['gpt-4o-mini', 'glm-4-plus'],
    overrideParams: {
      temperature: 0.1,
      max_tokens: 512,
    },
  },
  {
    taskType: 'summarization',
    description: '文本摘要、记忆抽象、矛盾检测',
    primaryModel: 'qwen2.5-7b',
    fallbackModels: ['glm-4-flash', 'gpt-4o-mini'],
    overrideParams: {
      temperature: 0.1,
      max_tokens: 256,
    },
  },
  {
    taskType: 'translation',
    description: '文本翻译',
    primaryModel: 'glm-4-plus',
    fallbackModels: ['gpt-4o', 'qwen-plus'],
    overrideParams: {
      temperature: 0.3,
      max_tokens: 2048,
    },
  },
  {
    taskType: 'chat',
    description: '日常对话',
    primaryModel: 'deepseek-v4-flash',
    fallbackModels: ['glm-4-flash'],
    overrideParams: {},
  },
  {
    taskType: 'analysis',
    description: '数据分析、文本分析',
    primaryModel: 'qwen-plus',
    fallbackModels: ['gpt-4o', 'claude-sonnet'],
    overrideParams: {
      temperature: 0.5,
      max_tokens: 4096,
    },
  },
  {
    taskType: 'reasoning',
    description: '复杂推理、逻辑分析',
    primaryModel: 'claude-sonnet',
    fallbackModels: ['gpt-4o', 'qwen-plus'],
    overrideParams: {
      temperature: 0.6,
      max_tokens: 8192,
    },
  },
  {
    taskType: 'code',
    description: '代码生成、代码解释',
    primaryModel: 'gpt-4o',
    fallbackModels: ['claude-sonnet', 'qwen-plus'],
    overrideParams: {
      temperature: 0.2,
      max_tokens: 4096,
    },
  },
  {
    taskType: 'vision',
    description: '图像理解、视觉分析',
    primaryModel: 'glm-4v',
    fallbackModels: ['gpt-4o'],
    overrideParams: {
      temperature: 0.5,
      max_tokens: 2048,
    },
  },
  {
    taskType: 'tool_use',
    description: '工具调用、函数调用',
    primaryModel: 'deepseek-v4-flash',
    fallbackModels: ['glm-4-flash'],
    overrideParams: {
      temperature: 0.3,
      max_tokens: 4096,
    },
  },
];

/**
 * 全局AI配置
 */
export const AI_CONFIG = {
  /**
   * 默认模型（用于未指定模型的请求）
   * 注意：此值可通过环境变量 AI_DEFAULT_MODEL 覆盖
   */
  defaultModel: getEnvVar('AI_DEFAULT_MODEL', 'deepseek-v4-flash'),

  /**
   * 备用模型（当主模型不可用时使用）
   * 注意：此值可通过环境变量 AI_FALLBACK_MODEL 覆盖
   */
  fallbackModel: getEnvVar('AI_FALLBACK_MODEL', 'glm-4-flash'),

  /**
   * API密钥配置
   * 注意：必须通过环境变量设置，禁止硬编码
   */
  apiKeys: {
    openai: import.meta.env.PROD ? 'backend-proxy' : (getEnvVar('VITE_OPENAI_API_KEY', '') || getEnvVar('VITE_DEEPSEEK_API_KEY', '')),
    anthropic: import.meta.env.PROD ? 'backend-proxy' : getEnvVar('VITE_ANTHROPIC_API_KEY', ''),
    siliconflow: import.meta.env.PROD ? 'backend-proxy' : getEnvVar('VITE_SILICONFLOW_API_KEY', ''),
  },

  /**
   * 全局请求配置
   */
  requestConfig: {
    timeout: 60000,          // 默认超时60秒
    maxRetries: 3,           // 最大重试次数
    retryBaseDelay: 1000,    // 重试基础延迟（毫秒）
    retryMaxDelay: 30000,    // 重试最大延迟（毫秒）
    enableStreaming: true,   // 默认启用流式响应
  },

  /**
   * 缓存配置
   */
  cacheConfig: {
    enabled: true,
    maxSize: 500,
    ttl: 3600000,            // 缓存1小时
    evictionPolicy: 'LRU',   // 最近最少使用策略
  },

  /**
   * 模型选择策略
   */
  modelSelection: {
    strategy: 'auto',        // auto: 根据任务类型自动选择
    enableFallback: true,    // 启用备用模型
    enableLoadBalancing: false, // 启用负载均衡
  },
};

/**
 * 获取指定模型的完整配置
 * 
 * @param {string} modelName - 模型名称
 * @param {Object} [overrides] - 覆盖配置
 * @returns {Object} 完整模型配置
 */
export function getModelConfig(modelName, overrides = {}) {
  const baseConfig = MODEL_CONFIGS[modelName];
  if (!baseConfig) {
    throw new Error(`模型配置不存在: ${modelName}`);
  }

  return {
    ...baseConfig,
    defaultParams: {
      ...baseConfig.defaultParams,
      ...(overrides.params || {}),
    },
    timeout: overrides.timeout || baseConfig.timeout,
    maxRetries: overrides.maxRetries || baseConfig.maxRetries,
  };
}

/**
 * 根据任务类型获取路由配置
 * 
 * @param {string} taskType - 任务类型
 * @returns {Object} 路由配置
 */
export function getRouteConfig(taskType) {
  const route = ROUTE_CONFIGS.find(r => r.taskType === taskType);
  if (!route) {
    // 如果没有匹配的路由，返回默认聊天路由
    return ROUTE_CONFIGS.find(r => r.taskType === 'chat') || ROUTE_CONFIGS[0];
  }
  return route;
}

/**
 * 根据任务类型选择最佳模型
 * 
 * @param {string} taskType - 任务类型
 * @returns {string} 推荐的模型名称
 */
export function selectModelForTask(taskType) {
  const route = getRouteConfig(taskType);
  return route.primaryModel;
}

/**
 * 验证API密钥是否已配置
 * 
 * @param {string} provider - 服务提供商
 * @returns {boolean} 是否已配置
 */
export function isApiKeyConfigured(provider) {
  const apiKey = AI_CONFIG.apiKeys[provider.toLowerCase()];
  return !!apiKey && apiKey !== '';
}

/**
 * 获取所有可用模型列表（已配置API密钥的）
 * 
 * @returns {string[]} 可用模型名称列表
 */
export function getAvailableModels() {
  return Object.entries(MODEL_CONFIGS)
    .filter(([_, config]) => isApiKeyConfigured(config.provider))
    .map(([name]) => name);
}

export default AI_CONFIG;
