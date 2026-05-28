import { EventEmitter } from '../../utils/EventEmitter.js';
import {
  AI_CONFIG,
  MODEL_CONFIGS,
  ROUTE_CONFIGS,
  getModelConfig,
  getRouteConfig,
  selectModelForTask,
  isApiKeyConfigured,
  getAvailableModels,
} from './config/aiConfig.js';

/**
 * AI模型管理器
 * 
 * 负责管理多种AI模型的生命周期、调用路由、缓存和性能监控。
 * 
 * 核心功能：
 * - 多模型管理：支持OpenAI兼容API、Anthropic Claude API等多种提供商
 * - 智能路由：根据任务类型自动选择最佳模型
 * - 流式响应：支持SSE流式输出，提升用户体验
 * - Tool Use：支持工具调用和函数调用格式
 * - 容错机制：指数退避重试、自动fallback、超时控制
 * - 缓存优化：LRU缓存、TTL过期控制
 * - 性能监控：请求统计、响应时间追踪、缓存命中率
 * 
 * 向后兼容：保留所有原有方法和接口，确保现有调用不受影响
 */
export class AIModelManager extends EventEmitter {
  constructor() {
    super();
    this.models = new Map();
    this.modelConfigs = new Map();
    this.activeModel = null;
    this.modelCache = new Map();
    this.modelLoadQueue = [];
    this.isProcessingQueue = false;
    this.initialized = false;
    
    // 全局配置
    this.config = {
      defaultModel: AI_CONFIG.defaultModel,
      fallbackModel: AI_CONFIG.fallbackModel,
      maxCacheSize: AI_CONFIG.cacheConfig.maxSize,
      modelTimeout: AI_CONFIG.requestConfig.timeout,
      retryAttempts: AI_CONFIG.requestConfig.maxRetries,
      retryDelay: AI_CONFIG.requestConfig.retryBaseDelay,
      enableCaching: AI_CONFIG.cacheConfig.enabled,
      enableFallback: AI_CONFIG.modelSelection.enableFallback,
      enableLoadBalancing: AI_CONFIG.modelSelection.enableLoadBalancing,
      performanceTracking: true,
      // 资源优化配置
      enableModelAutoScaling: true,
      enableModelLazyLoading: true,
      enableModelPooling: true,
      modelIdleTimeout: 300000,     // 5分钟空闲超时
      maxConcurrentModels: 3,       // 最大并发模型数
      // 缓存优化配置
      cacheTTL: AI_CONFIG.cacheConfig.ttl,
      cacheEvictionPolicy: AI_CONFIG.cacheConfig.evictionPolicy,
      // 模型选择优化
      modelSelectionStrategy: AI_CONFIG.modelSelection.strategy,
      performanceTarget: 1000,      // 目标响应时间（毫秒）
    };
    
    // 支持的模型类型（保留原有集合）
    this.supportedModels = new Set([
      'ollama/llama2', 'ollama/mistral', 'ollama/codellama',
      'ollama/gemma', 'ollama/phi3', 'ollama/qwen2', 'ollama/qwen3:0.6b',
      'openai/GLM-4.1V-9B-Thinking',
      // 新增：LLM API兼容模型
      ...Object.keys(MODEL_CONFIGS),
    ]);

    // 模型性能配置
    this.modelPerformance = new Map();
    
    // 性能指标
    this.performanceMetrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      averageResponseTime: 0,
      modelUsageStats: new Map(),
      cacheHitRate: 0,
      loadBalancingStats: new Map(),
      activeModelCount: 0,
      memoryUsage: 0,
      cpuUsage: 0,
      cacheSize: 0,
      cacheHitCount: 0,
      cacheMissCount: 0,
    };
    
    // 模型池管理
    this.modelPool = new Map();
    this.idleTimers = new Map();
    this.modelMemoryUsage = new Map();
    
    // 缓存管理
    this.cacheMetadata = new Map();
  }

  // ============================================================================
  // 初始化与配置
  // ============================================================================

  /**
   * 初始化AI模型管理器
   * 
   * 执行流程：
   * 1. 初始化模型配置（兼容旧版Ollama配置和新版LLM API配置）
   * 2. 加载默认模型
   * 3. 启动模型加载队列处理器
   * 4. 启动性能监控（如果启用）
   * 
   * @returns {Promise<boolean>} 初始化是否成功
   */
  async initialize() {
    try {
      this.log('初始化AI模型管理器...');
      
      // 初始化模型配置（包括Ollama和LLM API）
      await this.initializeModelConfigs();
      
      // 加载默认模型
      await this.loadModel(this.config.defaultModel);
      
      // 启动模型加载队列处理器
      this.startModelLoadQueue();
      
      // 启动性能监控
      if (this.config.performanceTracking) {
        this.startPerformanceMonitoring();
      }
      
      this.initialized = true;
      this.emit('initialized');
      this.log('AI模型管理器初始化完成');
      
      return true;
    } catch (error) {
      this.error('初始化AI模型管理器失败:', error);
      throw error;
    }
  }

  /**
   * 初始化所有模型配置
   * 
   * 包含两类配置：
   * 1. 旧版Ollama本地模型配置（向后兼容）
   * 2. 新版LLM API远程模型配置（通过配置文件）
   */
  async initializeModelConfigs() {
    // === 旧版Ollama配置（向后兼容） ===
    const ollamaConfigs = {
      'ollama/llama2': {
        type: 'ollama',
        name: 'llama2',
        endpoint: 'http://localhost:11434/api/generate',
        parameters: {
          temperature: 0.7,
          top_p: 0.9,
          max_tokens: 2048,
          stream: false
        },
        capabilities: ['chat', 'completion', 'analysis', 'reasoning'],
        contextWindow: 4096,
        maxConcurrent: 5,
        timeout: 30000
      },
      'ollama/mistral': {
        type: 'ollama',
        name: 'mistral',
        endpoint: 'http://localhost:11434/api/generate',
        parameters: {
          temperature: 0.8,
          top_p: 0.95,
          max_tokens: 2048,
          stream: false
        },
        capabilities: ['chat', 'completion', 'code', 'analysis'],
        contextWindow: 8192,
        maxConcurrent: 3,
        timeout: 30000
      },
      'ollama/codellama': {
        type: 'ollama',
        name: 'codellama',
        endpoint: 'http://localhost:11434/api/generate',
        parameters: {
          temperature: 0.3,
          top_p: 0.9,
          max_tokens: 4096,
          stream: false
        },
        capabilities: ['code', 'completion', 'debugging', 'explanation'],
        contextWindow: 16384,
        maxConcurrent: 2,
        timeout: 45000
      },
      'ollama/qwen3:0.6b': {
        type: 'ollama',
        name: 'qwen3:0.6b',
        endpoint: 'http://localhost:11434/api/generate',
        parameters: {
          temperature: 0.6,
          top_p: 0.85,
          max_tokens: 2048,
          stream: false
        },
        capabilities: ['chat', 'completion', 'analysis', 'reasoning', 'data-analysis'],
        contextWindow: 4096,
        maxConcurrent: 5,
        timeout: 30000
      },
      'openai/GLM-4.1V-9B-Thinking': {
        type: 'openai',
        name: 'THUDM/GLM-4.1V-9B-Thinking',
        endpoint: import.meta.env.PROD
          ? '/lifeos/api/ai/siliconflow' : 'https://api.siliconflow.cn/v1',
        apiKey: AI_CONFIG.apiKeys.siliconflow || '',
        baseURL: import.meta.env.PROD
          ? '/lifeos/api/ai/siliconflow' : 'https://api.siliconflow.cn/v1',
        parameters: {
          temperature: 0.7,
          top_p: 0.9,
          max_tokens: 2048,
          presence_penalty: 0.1,
          frequency_penalty: 0.1
        },
        capabilities: ['chat', 'completion', 'analysis', 'reasoning', 'translation', 'code', 'vision'],
        contextWindow: 32768,
        maxConcurrent: 10,
        timeout: 60000
      }
    };

    for (const [modelName, config] of Object.entries(ollamaConfigs)) {
      this.modelConfigs.set(modelName, config);
    }

    // === 新版LLM API配置（从配置文件导入） ===
    for (const [modelName, modelConfig] of Object.entries(MODEL_CONFIGS)) {
      const apiKey = AI_CONFIG.apiKeys[modelConfig.provider.toLowerCase()];
      
      this.modelConfigs.set(modelName, {
        type: 'llm-api',              // 标记为新版LLM API类型
        name: modelConfig.model,
        provider: modelConfig.provider,
        endpoint: modelConfig.baseURL,
        apiKey: apiKey || '',
        parameters: {
          ...modelConfig.defaultParams,
        },
        capabilities: modelConfig.capabilities,
        contextWindow: modelConfig.contextWindow,
        maxConcurrent: 10,
        timeout: modelConfig.timeout,
        maxRetries: modelConfig.maxRetries,
      });
    }
  }

  // ============================================================================
  // 模型加载与管理
  // ============================================================================

  /**
   * 加载指定模型
   * 
   * 支持懒加载和模型池管理：
   * - 如果模型已加载，直接返回并更新访问时间
   * - 如果模型在池中，从池中取出
   * - 否则创建加载任务加入队列
   * 
   * @param {string} modelName - 模型名称
   * @param {string} [priority='normal'] - 加载优先级（high/normal/low）
   * @returns {Promise<Object>} 模型实例
   */
  async loadModel(modelName, priority = 'normal') {
    if (!this.supportedModels.has(modelName)) {
      throw new Error(`不支持的模型: ${modelName}`);
    }

    const config = this.modelConfigs.get(modelName);
    if (!config) {
      throw new Error(`模型配置不存在: ${modelName}`);
    }

    // 如果模型已在加载队列中，返回现有任务
    const existingJob = this.modelLoadQueue.find(job => job.modelName === modelName);
    if (existingJob) {
      return existingJob.promise;
    }

    // 如果模型已加载，更新访问时间并返回
    if (this.models.has(modelName) && this.models.get(modelName).status === 'loaded') {
      const model = this.models.get(modelName);
      model.lastAccessed = Date.now();
      this.resetIdleTimer(modelName);
      return model;
    }

    // 如果启用了模型池，尝试从池中获取
    if (this.config.enableModelPooling && this.modelPool.has(modelName)) {
      const pooledModel = this.modelPool.get(modelName);
      this.modelPool.delete(modelName);
      this.models.set(modelName, pooledModel);
      this.resetIdleTimer(modelName);
      return pooledModel;
    }

    // 检查并发模型限制
    if (this.config.enableModelAutoScaling) {
      const activeModels = Array.from(this.models.values())
        .filter(model => model.status === 'loaded').length;
      
      if (activeModels >= this.config.maxConcurrentModels) {
        await this.releaseIdleModels();
        return this.getAlternativeModel(modelName);
      }
    }

    // 创建加载任务
    const loadJob = {
      modelName,
      priority,
      promise: this.performModelLoad(modelName),
      timestamp: Date.now()
    };

    this.modelLoadQueue.push(loadJob);
    this.modelLoadQueue.sort((a, b) => {
      const priorityOrder = { high: 3, normal: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });

    return loadJob.promise;
  }
  
  /**
   * 获取替代模型（当目标模型资源不足时）
   * 
   * @param {string} preferredModel - 首选模型
   * @returns {Promise<Object>} 替代模型实例
   */
  async getAlternativeModel(preferredModel) {
    const alternativeModels = [
      'ollama/qwen3:0.6b',
      'ollama/phi3',
      'glm-4-flash',
      'gpt-4o-mini'
    ];
    
    for (const modelName of alternativeModels) {
      if (this.supportedModels.has(modelName) && this.modelConfigs.has(modelName)) {
        return this.loadModel(modelName, 'high');
      }
    }
    
    return this.loadModel(this.config.defaultModel, 'high');
  }
  
  /**
   * 释放空闲模型到模型池或直接卸载
   */
  async releaseIdleModels() {
    const now = Date.now();
    const idleModels = Array.from(this.models.entries())
      .filter(([_, model]) => {
        return model.status === 'loaded' && 
               model.lastAccessed && 
               (now - model.lastAccessed > this.config.modelIdleTimeout);
      });
    
    for (const [modelName, model] of idleModels) {
      if (this.config.enableModelPooling) {
        this.modelPool.set(modelName, model);
      } else {
        await this.unloadModel(modelName);
      }
    }
  }
  
  /**
   * 重置模型空闲计时器
   * 
   * @param {string} modelName - 模型名称
   */
  resetIdleTimer(modelName) {
    if (this.idleTimers.has(modelName)) {
      clearTimeout(this.idleTimers.get(modelName));
      this.idleTimers.delete(modelName);
    }
    
    const timer = setTimeout(async () => {
      if (this.models.has(modelName)) {
        const model = this.models.get(modelName);
        if (Date.now() - model.lastAccessed > this.config.modelIdleTimeout) {
          if (this.config.enableModelPooling) {
            this.modelPool.set(modelName, model);
            this.models.delete(modelName);
          } else {
            await this.unloadModel(modelName);
          }
        }
      }
    }, this.config.modelIdleTimeout);
    
    this.idleTimers.set(modelName, timer);
  }

  /**
   * 执行模型加载
   * 
   * 根据模型类型创建对应的客户端：
   * - ollama: 本地Ollama服务
   * - openai: OpenAI兼容API（包括SiliconFlow等第三方）
   * - llm-api: 新版LLM API（支持流式、tool_use等）
   * 
   * @param {string} modelName - 模型名称
   * @returns {Promise<Object>} 模型实例
   */
  async performModelLoad(modelName) {
    try {
      this.log(`开始加载模型: ${modelName}`);
      
      const startTime = Date.now();
      const config = this.modelConfigs.get(modelName);
      
      const modelInstance = {
        name: modelName,
        config: config,
        status: 'loading',
        loadedAt: null,
        lastUsed: null,
        usageCount: 0,
        errorCount: 0,
        consecutiveErrors: 0,
        client: null
      };

      this.models.set(modelName, modelInstance);

      // 根据模型类型创建客户端
      let client;
      switch (config.type) {
        case 'ollama':
          client = await this.createOllamaClient(config);
          break;
        case 'openai':
          client = await this.createOpenAIClient(config);
          break;
        case 'llm-api':
          client = await this.createLLMApiClient(config);
          break;
        default:
          throw new Error(`不支持的模型类型: ${config.type}`);
      }

      modelInstance.client = client;
      modelInstance.status = 'loaded';
      modelInstance.loadedAt = Date.now();
      
      const loadTime = Date.now() - startTime;
      this.log(`模型加载成功: ${modelName} (${loadTime}ms)`);
      
      this.updateModelUsageStats(modelName, 'load', loadTime);
      this.emit('modelLoaded', { modelName, loadTime });
      
      return modelInstance;
    } catch (error) {
      this.error(`模型加载失败: ${modelName}`, error);
      
      if (this.models.has(modelName)) {
        this.models.get(modelName).status = 'failed';
        this.models.get(modelName).errorCount++;
      }
      
      this.emit('modelLoadFailed', { modelName, error });
      throw error;
    }
  }

  // ============================================================================
  // 客户端创建
  // ============================================================================

  /**
   * 创建Ollama客户端（保留原有实现）
   * 
   * @param {Object} config - Ollama配置
   * @returns {Object} Ollama客户端实例
   */
  async createOllamaClient(config) {
    return {
      type: 'ollama',
      endpoint: config.endpoint,
      model: config.name,
      generate: async (prompt, options = {}) => {
        const requestData = {
          model: config.name,
          prompt: prompt,
          stream: options.stream || config.parameters.stream,
          options: {
            temperature: options.temperature || config.parameters.temperature,
            top_p: options.top_p || config.parameters.top_p,
            num_predict: options.max_tokens || config.parameters.max_tokens
          }
        };
        
        if (typeof window !== 'undefined' && window.logAIDebug) {
          window.logAIDebug('request', requestData, config.endpoint, 'POST');
        }
        
        try {
          const response = await fetch(config.endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestData)
          });
          
          const responseData = await response.json();
          
          if (typeof window !== 'undefined' && window.logAIDebug) {
            window.logAIDebug('response', responseData, config.endpoint, 'POST', response.status);
          }

          if (!response.ok) {
            throw new Error(`Ollama API错误: ${response.status}`);
          }

          return responseData.response;
        } catch (error) {
          if (typeof window !== 'undefined' && window.logAIDebug) {
            window.logAIDebug('error', { error: error.message }, config.endpoint, 'POST');
          }
          throw error;
        }
      },
      chat: async (messages, options = {}) => {
        const prompt = messages.map(msg => `${msg.role}: ${msg.content}`).join('\n');
        return this.generate(prompt, options);
      }
    };
  }

  /**
   * 创建OpenAI兼容客户端（保留原有实现）
   * 
   * @param {Object} config - OpenAI配置
   * @returns {Object} OpenAI客户端实例
   */
  async createOpenAIClient(config) {
    if (!config.apiKey) {
      throw new Error('OpenAI API密钥未配置');
    }

    const timeout = config.timeout || 30000;
    const chatEndpoint = `${config.endpoint}/chat/completions`;

    return {
      type: 'openai',
      endpoint: config.endpoint,
      apiKey: config.apiKey,
      generate: async (prompt, options = {}) => {
        const startTime = Date.now();
        this.log(`开始调用AI生成，模型: ${config.name}`);
        
        const requestData = {
          model: config.name,
          messages: [{ role: 'user', content: prompt }],
          temperature: options.temperature || config.parameters.temperature,
          top_p: options.top_p || config.parameters.top_p,
          max_tokens: options.max_tokens || config.parameters.max_tokens,
          presence_penalty: options.presence_penalty || config.parameters.presence_penalty,
          frequency_penalty: options.frequency_penalty || config.parameters.frequency_penalty
        };
        
        if (typeof window !== 'undefined' && window.logAIDebug) {
          window.logAIDebug('request', requestData, chatEndpoint, 'POST');
        }
        
        try {
          const response = await fetch(chatEndpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${config.apiKey}`
            },
            body: JSON.stringify(requestData)
          });

          const fetchTime = Date.now() - startTime;
          this.log(`AI API请求耗时: ${fetchTime}ms，状态码: ${response.status}`);
          
          const responseData = await response.json();
          
          if (typeof window !== 'undefined' && window.logAIDebug) {
            window.logAIDebug('response', responseData, chatEndpoint, 'POST', response.status);
          }

          if (!response.ok) {
            throw new Error(`OpenAI API错误: ${response.status} - ${responseData.error?.message || '未知错误'}`);
          }

          const totalTime = Date.now() - startTime;
          this.log(`AI生成完成，总耗时: ${totalTime}ms`);
          
          return responseData.choices[0].message.content;
        } catch (error) {
          const totalTime = Date.now() - startTime;
          
          if (typeof window !== 'undefined' && window.logAIDebug) {
            window.logAIDebug('error', { error: error.message, stack: error.stack, name: error.name }, chatEndpoint, 'POST');
          }
          
          if (error.name === 'AbortError') {
            this.log(`AI调用超时，总耗时: ${totalTime}ms`);
            throw new Error(`AI调用超时 (${timeout}ms)`);
          } else {
            this.log(`AI调用失败，总耗时: ${totalTime}ms，错误: ${error.message}`);
            throw error;
          }
        }
      },
      chat: async (messages, options = {}) => {
        const startTime = Date.now();
        this.log(`开始AI聊天，模型: ${config.name}`);
        
        const requestData = {
          model: config.name,
          messages: messages,
          temperature: options.temperature || config.parameters.temperature,
          top_p: options.top_p || config.parameters.top_p,
          max_tokens: options.max_tokens || config.parameters.max_tokens,
          presence_penalty: options.presence_penalty || config.parameters.presence_penalty,
          frequency_penalty: options.frequency_penalty || config.parameters.frequency_penalty
        };
        
        if (typeof window !== 'undefined' && window.logAIDebug) {
          window.logAIDebug('request', requestData, chatEndpoint, 'POST');
        }
        
        try {
          const response = await fetch(chatEndpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${config.apiKey}`
            },
            body: JSON.stringify(requestData)
          });

          const fetchTime = Date.now() - startTime;
          this.log(`AI API请求耗时: ${fetchTime}ms，状态码: ${response.status}`);
          
          const responseData = await response.json();
          
          if (typeof window !== 'undefined' && window.logAIDebug) {
            window.logAIDebug('response', responseData, chatEndpoint, 'POST', response.status);
          }

          if (!response.ok) {
            throw new Error(`OpenAI API错误: ${response.status} - ${responseData.error?.message || '未知错误'}`);
          }

          const totalTime = Date.now() - startTime;
          this.log(`AI聊天完成，总耗时: ${totalTime}ms`);
          
          return responseData.choices[0].message.content;
        } catch (error) {
          const totalTime = Date.now() - startTime;
          
          if (typeof window !== 'undefined' && window.logAIDebug) {
            window.logAIDebug('error', { error: error.message, stack: error.stack, name: error.name }, chatEndpoint, 'POST');
          }
          
          if (error.name === 'AbortError') {
            this.log(`AI聊天超时，总耗时: ${totalTime}ms`);
            throw new Error(`AI聊天超时 (${timeout}ms)`);
          } else {
            this.log(`AI聊天失败，总耗时: ${totalTime}ms，错误: ${error.message}`);
            throw error;
          }
        }
      }
    };
  }

  /**
   * 创建新版LLM API客户端
   * 
   * 支持以下功能：
   * - OpenAI兼容格式的消息传递
   * - 流式响应（Server-Sent Events）
   * - Tool Use / Tool Result 格式
   * - 多提供商支持（OpenAI、Anthropic、SiliconFlow等）
   * 
   * @param {Object} config - LLM API配置
   * @returns {Object} LLM API客户端实例
   */
  async createLLMApiClient(config) {
    if (!config.apiKey) {
      throw new Error(`${config.provider} API密钥未配置`);
    }

    const timeout = config.timeout || AI_CONFIG.requestConfig.timeout;
    const maxRetries = config.maxRetries || AI_CONFIG.requestConfig.maxRetries;

    // 根据不同提供商构建API端点和请求格式
    const isAnthropic = config.provider.toLowerCase() === 'anthropic';
    const baseURL = config.endpoint;
    const chatEndpoint = isAnthropic 
      ? `${baseURL}/v1/messages` 
      : `${baseURL}/chat/completions`;

    return {
      type: 'llm-api',
      provider: config.provider,
      endpoint: config.endpoint,
      apiKey: config.apiKey,
      model: config.name,

      /**
       * 核心调用方法：callModel
       * 
       * 统一的模型调用接口，支持：
       * - 普通文本响应
       * - 流式响应
       * - Tool Use
       * 
       * @param {Array<Object>} messages - 消息历史 [{role, content}]
       * @param {Object} options - 调用选项
       * @param {boolean} [options.stream=false] - 是否启用流式响应
       * @param {Array<Object>} [options.tools] - 工具定义列表
       * @param {string} [options.toolChoice] - 工具选择策略（auto/required/none）
       * @param {number} [options.temperature] - 温度参数
       * @param {number} [options.maxTokens] - 最大token数
       * @param {number} [options.topP] - top_p参数
       * @param {AbortSignal} [options.signal] - 中止信号
       * @param {Function} [options.onChunk] - 流式响应回调函数(chunk: string) => void
       * @returns {Promise<Object>} 调用结果
       */
      callModel: async (messages, options = {}) => {
        const {
          stream = false,
          tools = null,
          toolChoice = 'auto',
          temperature,
          maxTokens,
          topP,
          signal,
          onChunk,
        } = options;

        const startTime = Date.now();
        this.log(`开始LLM API调用，模型: ${config.name}, 流式: ${stream}`);

        // 构建请求体
        const requestBody = this._buildRequestBody(config, messages, {
          stream,
          tools,
          toolChoice,
          temperature,
          maxTokens,
          topP,
        });

        // 调试日志
        if (typeof window !== 'undefined' && window.logAIDebug) {
          window.logAIDebug('request', { ...requestBody, messages: messages.length + '条消息' }, chatEndpoint, 'POST');
        }

        // 执行调用（带重试和超时）
        const executeCall = async () => {
          return await this._executeLLMRequest(
            chatEndpoint,
            config.apiKey,
            isAnthropic,
            requestBody,
            {
              timeout,
              stream,
              signal,
              onChunk,
            }
          );
        };

        try {
          const result = await this.executeWithRetry(executeCall, maxRetries);
          
          const totalTime = Date.now() - startTime;
          this.log(`LLM API调用完成，总耗时: ${totalTime}ms`);

          // 调试日志
          if (typeof window !== 'undefined' && window.logAIDebug) {
            window.logAIDebug('response', { 
              content: result.content?.substring(0, 200),
              toolCalls: result.toolCalls?.length || 0,
              finishReason: result.finishReason,
            }, chatEndpoint, 'POST', 200);
          }

          return {
            content: result.content,
            toolCalls: result.toolCalls || [],
            finishReason: result.finishReason || 'stop',
            usage: result.usage || null,
            model: config.name,
            responseTime: totalTime,
            reasoning_content: result.reasoning_content,
          };
        } catch (error) {
          const totalTime = Date.now() - startTime;
          this.error(`LLM API调用失败，总耗时: ${totalTime}ms，错误: ${error.message}`);
          throw error;
        }
      },

      /**
       * 兼容旧版chat方法
       * 
       * @param {Array<Object>} messages - 消息历史
       * @param {Object} options - 选项
       * @returns {Promise<string>} 响应文本
       */
      chat: async (messages, options = {}) => {
        const result = await this.callModel(messages, {
          ...options,
          stream: false,
        });
        return result.content;
      },

      /**
       * 兼容旧版generate方法
       * 
       * @param {string} prompt - 提示词
       * @param {Object} options - 选项
       * @returns {Promise<string>} 响应文本
       */
      generate: async (prompt, options = {}) => {
        const messages = [{ role: 'user', content: prompt }];
        return this.chat(messages, options);
      },

      /**
       * 流式聊天方法
       * 
       * @param {Array<Object>} messages - 消息历史
       * @param {Object} options - 选项
       * @param {Function} [options.onChunk] - 流式块回调
       * @returns {Promise<Object>} 完整结果
       */
      chatStream: async (messages, options = {}) => {
        return this.callModel(messages, {
          ...options,
          stream: true,
        });
      },
    };
  }

  /**
   * 清理 tool_calls 完整性（终极防线）
   *
   * 确保：每个 assistant(tool_calls) 的每个 tool_call_id 都有对应的 tool 响应。
   * 如果没有响应，移除该 tool_call 或整个 tool_calls 数组。
   * 同时移除末尾孤立的 tool 响应消息。
   *
   * @param {Array} messages - 原始消息数组
   * @returns {Array} 清理后的消息数组
   * @private
   */
  _sanitizeToolMessages(messages) {
    const result = messages.map(m => ({ ...m }));

    // 1. 收集所有有 tool 响应的 tool_call_id
    const respondedIds = new Set();
    for (const msg of result) {
      if (msg.role === 'tool' && msg.tool_call_id) {
        respondedIds.add(msg.tool_call_id);
      }
    }

    // 2. 对每个 assistant(tool_calls)，过滤掉没有响应的 tool_call
    for (const msg of result) {
      if (msg.role === 'assistant' && Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0) {
        const validCalls = msg.tool_calls.filter(tc => respondedIds.has(tc.id));
        if (validCalls.length < msg.tool_calls.length) {
          if (validCalls.length === 0) {
            // 全部没有响应，移除整个 tool_calls
            delete msg.tool_calls;
            if (!msg.content) msg.content = '';
          } else {
            // 部分没有响应，保留有效的
            msg.tool_calls = validCalls;
          }
        }
      }
    }

    // 3. 移除孤儿 tool 消息（其 tool_call_id 不在任何 assistant(tool_calls) 中）
    //    注意：不能盲目移除末尾所有 tool 消息，正常配对的也要保留
    const remainingCallIds = new Set();
    for (const msg of result) {
      if (msg.role === 'assistant' && Array.isArray(msg.tool_calls)) {
        for (const tc of msg.tool_calls) remainingCallIds.add(tc.id);
      }
    }
    for (let i = result.length - 1; i >= 0; i--) {
      if (result[i].role === 'tool' && result[i].tool_call_id && !remainingCallIds.has(result[i].tool_call_id)) {
        result.splice(i, 1);
      }
    }

    return result;
  }

  /**
   * 构建LLM API请求体
   *
   * 根据不同提供商的API格式构建请求体：
   * - OpenAI兼容格式：messages, tools, stream等
   * - Anthropic格式：messages, system, tools, max_tokens等
   * 
   * @param {Object} config - 模型配置
   * @param {Array<Object>} messages - 消息历史
   * @param {Object} options - 调用选项
   * @returns {Object} 请求体
   * @private
   */
  _buildRequestBody(config, messages, options) {
    const { stream, tools, toolChoice, temperature, maxTokens, topP } = options;

    // 合并参数：模型默认值 -> 用户覆盖
    const params = {
      temperature: temperature ?? config.parameters.temperature,
      max_tokens: maxTokens ?? config.parameters.max_tokens,
      top_p: topP ?? config.parameters.top_p,
    };

    const isAnthropic = config.provider.toLowerCase() === 'anthropic';

    // ========== 终极清理：确保 tool_calls 完整性 ==========
    // DeepSeek 要求每个 assistant(tool_calls) 的每个 tool_call_id 都有对应的 tool 响应
    const sanitizedMessages = this._sanitizeToolMessages(messages);

    if (isAnthropic) {
      // Anthropic Claude API格式
      // 提取system消息
      const systemMessage = sanitizedMessages.find(m => m.role === 'system');
      const nonSystemMessages = sanitizedMessages.filter(m => m.role !== 'system');

      const requestBody = {
        model: config.name,
        messages: this._convertToAnthropicMessages(nonSystemMessages),
        max_tokens: params.max_tokens,
        temperature: params.temperature,
        top_p: params.top_p,
        stream: stream,
      };

      if (systemMessage) {
        requestBody.system = systemMessage.content;
      }

      if (tools && tools.length > 0) {
        requestBody.tools = this._convertToAnthropicTools(tools);
        if (toolChoice === 'required') {
          requestBody.tool_choice = { type: 'any' };
        } else if (toolChoice === 'none') {
          requestBody.tool_choice = { type: 'auto' };
        }
      }

      return requestBody;
    } else {
      // OpenAI兼容格式
      const requestBody = {
        model: config.name,
        messages: sanitizedMessages,
        temperature: params.temperature,
        max_tokens: params.max_tokens,
        top_p: params.top_p,
        stream: stream,
      };

      // DeepSeek V4 关闭思考模式（默认开启，需显式关闭）
      if (config.name && config.name.startsWith('deepseek')) {
        requestBody.thinking = { type: 'disabled' };
      }

      if (tools && tools.length > 0) {
        requestBody.tools = this._convertToOpenAITools(tools);
        if (toolChoice === 'required') {
          requestBody.tool_choice = 'required';
        } else if (toolChoice === 'none') {
          requestBody.tool_choice = 'none';
        } else {
          requestBody.tool_choice = 'auto';
        }
      }

      return requestBody;
    }
  }

  /**
   * 将标准消息格式转换为Anthropic格式
   * 
   * Anthropic要求消息角色只能是 'user' 或 'assistant'，
   * 需要将连续的相同角色消息合并。
   * 
   * @param {Array<Object>} messages - 标准消息数组
   * @returns {Array<Object>} Anthropic格式消息
   * @private
   */
  _convertToAnthropicMessages(messages) {
    const converted = [];
    
    for (const msg of messages) {
      if (msg.role === 'tool' || msg.role === 'tool_result') {
        // 工具结果转换为用户消息中的tool_result块
        const lastMsg = converted[converted.length - 1];
        if (lastMsg && lastMsg.role === 'user') {
          // 追加到现有用户消息
          if (!Array.isArray(lastMsg.content)) {
            lastMsg.content = [{ type: 'text', text: lastMsg.content }];
          }
          lastMsg.content.push({
            type: 'tool_result',
            tool_use_id: msg.tool_call_id || msg.tool_use_id,
            content: msg.content,
          });
        } else {
          converted.push({
            role: 'user',
            content: [{
              type: 'tool_result',
              tool_use_id: msg.tool_call_id || msg.tool_use_id,
              content: msg.content,
            }],
          });
        }
      } else if (msg.role === 'tool_use' || (msg.role === 'assistant' && msg.tool_calls)) {
        // 工具调用转换为assistant消息
        const assistantMsg = { role: 'assistant', content: [] };
        
        if (msg.role === 'assistant' && msg.tool_calls) {
          // OpenAI格式tool_calls
          for (const tc of msg.tool_calls) {
            assistantMsg.content.push({
              type: 'tool_use',
              id: tc.id,
              name: tc.function.name,
              input: JSON.parse(tc.function.arguments || '{}'),
            });
          }
          if (msg.content) {
            assistantMsg.content.push({ type: 'text', text: msg.content });
          }
        } else if (msg.tool_calls) {
          // 直接tool_calls格式
          for (const tc of msg.tool_calls) {
            assistantMsg.content.push({
              type: 'tool_use',
              id: tc.id,
              name: tc.name,
              input: typeof tc.input === 'string' ? JSON.parse(tc.input) : tc.input,
            });
          }
        } else {
          // 纯文本assistant消息
          assistantMsg.content = msg.content || '';
        }
        
        converted.push(assistantMsg);
      } else {
        // 普通user/assistant消息
        converted.push({
          role: msg.role === 'system' ? 'user' : msg.role,
          content: msg.content,
        });
      }
    }

    // 确保第一条消息是user角色（Anthropic要求）
    if (converted.length > 0 && converted[0].role !== 'user') {
      converted.unshift({ role: 'user', content: '你好' });
    }

    return converted;
  }

  /**
   * 将工具定义转换为Anthropic格式
   * 
   * @param {Array<Object>} tools - 工具定义列表
   * @returns {Array<Object>} Anthropic格式工具
   * @private
   */
  _convertToAnthropicTools(tools) {
    return tools.map(tool => ({
      name: tool.function?.name || tool.name,
      description: tool.function?.description || tool.description || '',
      input_schema: tool.function?.parameters || tool.input_schema || { type: 'object', properties: {} },
    }));
  }

  /**
   * 将工具定义转换为OpenAI格式
   * 
   * @param {Array<Object>} tools - 工具定义列表
   * @returns {Array<Object>} OpenAI格式工具
   * @private
   */
  _convertToOpenAITools(tools) {
    return tools.map(tool => ({
      type: 'function',
      function: {
        name: tool.function?.name || tool.name,
        description: tool.function?.description || tool.description || '',
        parameters: tool.function?.parameters || tool.input_schema || { type: 'object', properties: {} },
      },
    }));
  }

  /**
   * 执行LLM API请求
   * 
   * 支持：
   * - 超时控制（AbortController）
   * - 流式响应解析（SSE）
   * - 错误处理
   * 
   * @param {string} endpoint - API端点
   * @param {string} apiKey - API密钥
   * @param {boolean} isAnthropic - 是否为Anthropic提供商
   * @param {Object} requestBody - 请求体
   * @param {Object} options - 请求选项
   * @param {number} options.timeout - 超时时间（毫秒）
   * @param {boolean} options.stream - 是否流式
   * @param {AbortSignal} [options.signal] - 中止信号
   * @param {Function} [options.onChunk] - 流式回调
   * @returns {Promise<Object>} 解析后的响应结果
   * @private
   */
  async _executeLLMRequest(endpoint, apiKey, isAnthropic, requestBody, options) {
    const { timeout, stream, signal: externalSignal, onChunk } = options;

    // 构建请求头
    const headers = {
      'Content-Type': 'application/json',
    };

    if (isAnthropic) {
      headers['x-api-key'] = apiKey;
      headers['anthropic-version'] = '2023-06-01';
      if (stream) {
        headers['anthropic-beta'] = 'prompt-caching-2024-07-31';
      }
    } else {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    // 流式模式：使用更宽松的超时策略
    // thinking 模型可能思考很久才输出首个 token，总超时容易误杀
    const effectiveTimeout = stream ? timeout * 2 : timeout;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), effectiveTimeout);

    const combinedSignal = this._mergeSignals(controller.signal, externalSignal);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody),
        signal: combinedSignal,
      });

      // 处理非流式响应
      if (!stream) {
        clearTimeout(timeoutId);

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(
            `API错误: ${response.status} - ${errorData.error?.message || errorData.message || '未知错误'}`
          );
        }

        const data = await response.json();
        return this._parseNonStreamResponse(data, isAnthropic);
      }

      // 处理流式响应
      if (!response.ok) {
        clearTimeout(timeoutId);
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          `API错误: ${response.status} - ${errorData.error?.message || errorData.message || '未知错误'}`
        );
      }

      // 流式读活超时：每次收到数据就重置，防止 thinking 等长思考阶段被误杀
      const streamReadTimeout = 60000; // 读活超时：60秒内必须收到数据
      let streamTimeoutId = setTimeout(() => controller.abort(), streamReadTimeout);
      const resetStreamTimeout = () => {
        clearTimeout(streamTimeoutId);
        streamTimeoutId = setTimeout(() => controller.abort(), streamReadTimeout);
      };

      return await this._parseStreamResponse(response, isAnthropic, onChunk, timeoutId, resetStreamTimeout);
    } catch (error) {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        throw new Error(`API调用超时 (${effectiveTimeout}ms)`);
      }
      throw error;
    }
  }

  /**
   * 合并多个中止信号
   * 
   * @param {AbortSignal} signal1 - 第一个信号
   * @param {AbortSignal} [signal2] - 第二个信号（可选）
   * @returns {AbortSignal} 合并后的信号
   * @private
   */
  _mergeSignals(signal1, signal2) {
    if (!signal2) return signal1;

    const controller = new AbortController();
    
    const abortHandler = () => controller.abort();
    signal1.addEventListener('abort', abortHandler, { once: true });
    signal2.addEventListener('abort', abortHandler, { once: true });

    return controller.signal;
  }

  /**
   * 解析非流式响应
   * 
   * @param {Object} data - API响应数据
   * @param {boolean} isAnthropic - 是否为Anthropic
   * @returns {Object} 解析结果 {content, toolCalls, finishReason, usage}
   * @private
   */
  _parseNonStreamResponse(data, isAnthropic) {
    if (isAnthropic) {
      return this._parseAnthropicMessage(data);
    } else {
      return this._parseOpenAIMessage(data);
    }
  }

  /**
   * 解析OpenAI格式响应
   * 
   * @param {Object} data - OpenAI API响应
   * @returns {Object} 解析结果
   * @private
   */
  _parseOpenAIMessage(data) {
    const choice = data.choices?.[0];
    if (!choice) {
      throw new Error('OpenAI响应中没有choices');
    }

    const message = choice.message;
    const content = message.content || '';
    const toolCalls = [];

    // 提取tool_calls
    if (message.tool_calls && message.tool_calls.length > 0) {
      for (const tc of message.tool_calls) {
        toolCalls.push({
          id: tc.id,
          name: tc.function.name,
          input: tc.function.arguments,
          type: 'function',
        });
      }
    }

    return {
      content,
      toolCalls,
      finishReason: choice.finish_reason || 'stop',
      usage: data.usage || null,
      reasoning_content: message.reasoning_content || undefined,
    };
  }

  /**
   * 解析Anthropic格式响应
   * 
   * @param {Object} data - Anthropic API响应
   * @returns {Object} 解析结果
   * @private
   */
  _parseAnthropicMessage(data) {
    const content = data.content || [];
    let textContent = '';
    const toolCalls = [];

    for (const block of content) {
      if (block.type === 'text') {
        textContent += block.text;
      } else if (block.type === 'tool_use') {
        toolCalls.push({
          id: block.id,
          name: block.name,
          input: block.input,
          type: 'tool_use',
        });
      }
    }

    return {
      content: textContent,
      toolCalls,
      finishReason: data.stop_reason || data.stop_sequence ? 'stop' : 'stop',
      usage: data.usage || null,
    };
  }

  /**
   * 解析流式响应（SSE）
   * 
   * Server-Sent Events格式：
   * data: {...}
   * data: {...}
   * data: [DONE]
   * 
   * @param {Response} response - fetch响应
   * @param {boolean} isAnthropic - 是否为Anthropic
   * @param {Function} [onChunk] - 流式块回调
   * @param {number} timeoutId - 超时ID（用于清除）
   * @returns {Promise<Object>} 完整结果
   * @private
   */
  async _parseStreamResponse(response, isAnthropic, onChunk, timeoutId, resetTimeout) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullContent = '';
    let fullReasoning = '';
    let finishReason = 'stop';
    // 工具调用累积器：按 index 累积 delta
    const toolCallAccumulators = new Map();

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          clearTimeout(timeoutId);
          break;
        }

        // 每收到数据就重置超时（读活超时），防止 thinking 长时间思考被误杀
        if (resetTimeout) resetTimeout();

        // 解码并追加到缓冲区
        buffer += decoder.decode(value, { stream: true });

        // 按行处理SSE数据
        const lines = buffer.split('\n');
        buffer = lines.pop() || ''; // 保留最后一个不完整的行

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine || !trimmedLine.startsWith('data:')) continue;

          const dataStr = trimmedLine.slice(5).trim();
          if (dataStr === '[DONE]') {
            clearTimeout(timeoutId);
            // 组装最终的工具调用列表
            const allToolCalls = [];
            for (const [idx, acc] of toolCallAccumulators) {
              allToolCalls.push({
                id: acc.id || `tc_${idx}`,
                name: acc.name,
                input: acc.argsStr,
                type: 'function',
              });
            }
            return {
              content: fullContent,
              toolCalls: allToolCalls,
              finishReason,
              usage: null,
              reasoning_content: fullReasoning || undefined,
            };
          }

          try {
            const data = JSON.parse(dataStr);

            if (isAnthropic) {
              const parsed = this._parseAnthropicStreamEvent(data);
              if (parsed) {
                if (parsed.content) {
                  fullContent += parsed.content;
                  onChunk?.(parsed.content);
                }
                if (parsed.toolCall) {
                  const idx = parsed.toolCall.index ?? 0;
                  if (!toolCallAccumulators.has(idx)) {
                    toolCallAccumulators.set(idx, {
                      id: parsed.toolCall.id,
                      name: parsed.toolCall.name,
                      argsStr: parsed.toolCall.input || '',
                    });
                  } else {
                    const acc = toolCallAccumulators.get(idx);
                    if (parsed.toolCall.id) acc.id = parsed.toolCall.id;
                    if (parsed.toolCall.name) acc.name = parsed.toolCall.name;
                    if (parsed.toolCall.input) acc.argsStr += parsed.toolCall.input;
                  }
                }
                if (parsed.finishReason) {
                  finishReason = parsed.finishReason;
                }
              }
            } else {
              const parsed = this._parseOpenAIStreamEvent(data);
              if (parsed) {
                if (parsed.content) {
                  fullContent += parsed.content;
                  onChunk?.(parsed.content);
                }
                if (parsed.reasoning_content) {
                  fullReasoning += parsed.reasoning_content;
                }
                if (parsed.toolCall) {
                  // 按 index 累积工具调用 delta
                  const idx = parsed.toolCall.index ?? 0;
                  if (!toolCallAccumulators.has(idx)) {
                    toolCallAccumulators.set(idx, {
                      id: parsed.toolCall.id,
                      name: parsed.toolCall.name,
                      argsStr: parsed.toolCall.input || '',
                    });
                  } else {
                    const acc = toolCallAccumulators.get(idx);
                    if (parsed.toolCall.id) acc.id = parsed.toolCall.id;
                    if (parsed.toolCall.name) acc.name = parsed.toolCall.name;
                    if (parsed.toolCall.input) acc.argsStr += parsed.toolCall.input;
                  }
                }
                if (parsed.finishReason) {
                  finishReason = parsed.finishReason;
                }
              }
            }
          } catch (parseError) {
            // 忽略JSON解析错误（可能是空行或不完整数据）
            this.log(`流式数据解析警告: ${parseError.message}`);
          }
        }
      }

      // 流结束但未收到 [DONE]，组装结果
      const allToolCalls = [];
      for (const [idx, acc] of toolCallAccumulators) {
        allToolCalls.push({
          id: acc.id || `tc_${idx}`,
          name: acc.name,
          input: acc.argsStr,
          type: 'function',
        });
      }
      return {
        content: fullContent,
        toolCalls: allToolCalls,
        finishReason,
        usage: null,
        reasoning_content: fullReasoning || undefined,
      };
    } catch (error) {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        throw new Error('流式响应被中断');
      }
      throw error;
    }
  }

  /**
   * 解析Anthropic流式事件
   * 
   * Anthropic流式事件类型：
   * - message_start
   * - content_block_start
   * - content_block_delta
   * - content_block_stop
   * - message_delta
   * - message_stop
   * 
   * @param {Object} data - 流式事件数据
   * @returns {Object|null} 解析结果
   * @private
   */
  _parseAnthropicStreamEvent(data) {
    const eventType = data.type;

    if (eventType === 'content_block_delta') {
      const delta = data.delta;
      if (delta?.type === 'text_delta') {
        return { content: delta.text };
      }
      if (delta?.type === 'input_json_delta') {
        // 工具调用参数增量（需要在外部累积处理）
        return null;
      }
    }

    if (eventType === 'content_block_start') {
      const contentBlock = data.content_block;
      if (contentBlock?.type === 'tool_use') {
        return {
          toolCall: {
            id: contentBlock.id,
            name: contentBlock.name,
            input: contentBlock.input || {},
            type: 'tool_use',
          },
        };
      }
    }

    if (eventType === 'message_delta') {
      const stopReason = data.delta?.stop_reason;
      if (stopReason) {
        return { finishReason: stopReason };
      }
    }

    return null;
  }

  /**
   * 解析OpenAI流式事件
   * 
   * @param {Object} data - 流式事件数据
   * @returns {Object|null} 解析结果
   * @private
   */
  _parseOpenAIStreamEvent(data) {
    const choice = data.choices?.[0];
    if (!choice) return null;

    const delta = choice.delta;
    const result = {};

    if (delta?.content) {
      result.content = delta.content;
    }

    // DeepSeek 思考模式的推理内容
    if (delta?.reasoning_content) {
      result.reasoning_content = delta.reasoning_content;
    }

    if (delta?.tool_calls && delta.tool_calls.length > 0) {
      for (const tc of delta.tool_calls) {
        result.toolCall = {
          id: tc.id || null,  // id只在第一次出现时有值
          name: tc.function?.name || null,
          input: tc.function?.arguments || null,
          type: 'function',
          index: tc.index,
        };
      }
    }

    if (choice.finish_reason) {
      result.finishReason = choice.finish_reason;
    }

    return result;
  }

  // ============================================================================
  // 核心调用方法：callModel（带模型路由）
  // ============================================================================

  /**
   * 智能模型调用方法
   * 
   * 统一的入口方法，支持：
   * - 自动模型路由（根据任务类型选择最佳模型）
   * - 流式响应
   * - Tool Use / Tool Result
   * - 重试和fallback
   * 
   * @param {Array<Object>} messages - 消息历史
   * @param {Object} options - 调用选项
   * @param {string} [options.model] - 指定模型（可选，不指定则自动路由）
   * @param {string} [options.taskType] - 任务类型（用于自动路由）
   * @param {boolean} [options.stream=false] - 是否启用流式响应
   * @param {Array<Object>} [options.tools] - 工具定义列表
   * @param {string} [options.toolChoice] - 工具选择策略
   * @param {number} [options.temperature] - 温度参数
   * @param {number} [options.maxTokens] - 最大token数
   * @param {number} [options.topP] - top_p参数
   * @param {AbortSignal} [options.signal] - 中止信号
   * @param {Function} [options.onChunk] - 流式响应回调
   * @returns {Promise<Object>} 调用结果
   */
  async callModel(messages, options = {}) {
    if (!this.initialized) {
      await this.initialize();
    }

    const {
      model,
      taskType = 'chat',
      ...callOptions
    } = options;

    // 1. 确定使用哪个模型
    let targetModel = model;
    if (!targetModel) {
      // 自动路由：根据任务类型选择最佳模型
      targetModel = selectModelForTask(taskType);
      this.log(`自动选择模型: ${targetModel} (任务类型: ${taskType})`);
    }

    // 2. 确保模型已加载
    let modelInstance = this.models.get(targetModel);
    if (!modelInstance || modelInstance.status !== 'loaded') {
      try {
        await this.loadModel(targetModel);
        modelInstance = this.models.get(targetModel);
      } catch (loadError) {
        this.error(`加载模型 ${targetModel} 失败，尝试fallback:`, loadError);
        // fallback到默认备用模型
        targetModel = this.config.fallbackModel;
        await this.loadModel(targetModel);
        modelInstance = this.models.get(targetModel);
      }
    }

    // 3. 更新模型访问时间和使用统计
    modelInstance.lastAccessed = Date.now();
    modelInstance.lastUsed = Date.now();
    this.resetIdleTimer(targetModel);

    // 4. 检查缓存（非流式、无工具调用时可缓存）
    const cacheKey = this.generateCacheKey(targetModel, JSON.stringify(messages), callOptions);
    if (this.config.enableCaching && !callOptions.stream && !callOptions.tools && this.modelCache.has(cacheKey)) {
      const cached = this.modelCache.get(cacheKey);
      this.performanceMetrics.cacheHitCount++;
      this.updatePerformanceMetrics('cache_hit');
      this.log(`缓存命中: ${cacheKey.substring(0, 50)}...`);
      return cached;
    }

    // 5. 执行调用（带重试）
    const startTime = Date.now();
    let result;
    let lastError;

    try {
      result = await this.executeWithRetry(async () => {
        return await modelInstance.client.callModel(messages, callOptions);
      }, modelInstance.config.maxRetries || this.config.retryAttempts);

      // 调用成功
      const responseTime = Date.now() - startTime;
      modelInstance.usageCount++;
      modelInstance.consecutiveErrors = 0;

      this.updateModelUsageStats(targetModel, 'callModel', responseTime);
      this.updatePerformanceMetrics('success', responseTime);

      // 更新缓存
      if (this.config.enableCaching && !callOptions.stream && !callOptions.tools) {
        this.updateCache(cacheKey, result);
      }

      this.emit('modelCallCompleted', {
        model: targetModel,
        taskType,
        responseTime,
        hasToolCalls: result.toolCalls?.length > 0,
      });

      return result;
    } catch (error) {
      lastError = error;
      modelInstance.errorCount++;
      modelInstance.consecutiveErrors++;

      this.updatePerformanceMetrics('failure');

      // 6. 不降级：重试全部失败直接报错
      this.log(`模型 ${targetModel} 重试全部失败: ${error.message}`);

      this.emit('modelCallFailed', { model: targetModel, error });
      throw error;
    }
  }

  /**
   * Fallback执行：当主模型失败时尝试备用模型
   * 
   * @param {Array<Object>} messages - 消息历史
   * @param {Object} options - 调用选项
   * @param {string} failedModel - 失败的模型
   * @param {Object} callOptions - 调用选项
   * @param {Error} lastError - 最后一次错误
   * @returns {Promise<Object>} 调用结果
   * @private
   */
  async _executeWithFallback(messages, options, failedModel, callOptions, lastError) {
    const route = getRouteConfig(options.taskType || 'chat');
    const fallbackModels = route.fallbackModels || [this.config.fallbackModel];

    for (const fallbackModel of fallbackModels) {
      if (fallbackModel === failedModel) continue;

      try {
        this.log(`尝试fallback模型: ${fallbackModel}`);
        let fallbackInstance = this.models.get(fallbackModel);
        
        if (!fallbackInstance || fallbackInstance.status !== 'loaded') {
          await this.loadModel(fallbackModel);
          fallbackInstance = this.models.get(fallbackModel);
        }

        const result = await fallbackInstance.client.callModel(messages, callOptions);
        
        this.log(`fallback成功，模型: ${fallbackModel}`);
        return result;
      } catch (error) {
        this.error(`fallback模型 ${fallbackModel} 也失败:`, error.message);
        // 继续尝试下一个fallback模型
      }
    }

    // 所有fallback都失败
    throw lastError || new Error(`所有fallback模型都失败，主模型: ${failedModel}`);
  }

  // ============================================================================
  // 兼容旧版方法
  // ============================================================================

  async generate(modelName, prompt, options = {}) {
    if (!this.initialized) {
      throw new Error('AI模型管理器未初始化');
    }

    const startTime = Date.now();
    
    try {
      const validatedOptions = this.validateGenerateOptions(options);
      const validatedPrompt = this.validatePrompt(prompt);
      
      let model = this.models.get(modelName);
      if (!model || model.status !== 'loaded') {
        await this.loadModel(modelName);
        model = this.models.get(modelName);
      }

      const cacheKey = this.generateCacheKey(modelName, validatedPrompt, validatedOptions);
      if (this.config.enableCaching && this.modelCache.has(cacheKey)) {
        const cached = this.modelCache.get(cacheKey);
        this.updatePerformanceMetrics('cache_hit');
        return cached;
      }

      const response = await this.executeWithRetry(async () => {
        // 优先使用callModel（如果客户端支持）
        if (model.client.callModel) {
          const messages = [{ role: 'user', content: validatedPrompt }];
          const result = await model.client.callModel(messages, {
            temperature: validatedOptions.temperature,
            maxTokens: validatedOptions.max_tokens,
            topP: validatedOptions.top_p,
          });
          return result.content;
        }
        return await model.client.generate(validatedPrompt, validatedOptions);
      }, this.config.retryAttempts);

      if (this.config.enableCaching) {
        this.updateCache(cacheKey, response);
      }

      const responseTime = Date.now() - startTime;
      this.updateModelUsageStats(modelName, 'generate', responseTime);
      this.updatePerformanceMetrics('success', responseTime);

      model.lastUsed = Date.now();
      model.usageCount++;
      model.consecutiveErrors = 0;

      this.emit('generationCompleted', { 
        modelName, 
        prompt: validatedPrompt.substring(0, 100), 
        responseTime,
        responseLength: response.length 
      });

      return response;
    } catch (error) {
      this.updatePerformanceMetrics('failure');
      
      if (this.models.has(modelName)) {
        const model = this.models.get(modelName);
        model.errorCount++;
        model.consecutiveErrors++;
        
        if (model.consecutiveErrors >= 3 && this.config.enableFallback) {
          this.log(`模型 ${modelName} 连续错误过多，切换到备用模型`);
          return this.generate(this.config.fallbackModel, prompt, options);
        }
      }

      this.emit('generationFailed', { modelName, error });
      throw error;
    }
  }

  async generateResponse(prompt, options = {}) {
    if (!this.initialized) {
      await this.initialize();
    }

    const modelName = options.model || this.config.defaultModel;
    return await this.generate(modelName, prompt, options);
  }

  async chat(modelName, messages, options = {}) {
    if (!this.initialized) {
      throw new Error('AI模型管理器未初始化');
    }

    const startTime = Date.now();
    
    try {
      const validatedOptions = this.validateGenerateOptions(options);
      const validatedMessages = this.validateChatMessages(messages);
      
      let model = this.models.get(modelName);
      if (!model || model.status !== 'loaded') {
        await this.loadModel(modelName);
        model = this.models.get(modelName);
      }

      const cacheKey = this.generateCacheKey(modelName, JSON.stringify(validatedMessages), validatedOptions);
      if (this.config.enableCaching && this.modelCache.has(cacheKey)) {
        const cached = this.modelCache.get(cacheKey);
        this.updatePerformanceMetrics('cache_hit');
        return cached;
      }

      const response = await this.executeWithRetry(async () => {
        // 优先使用callModel（如果客户端支持）
        if (model.client.callModel) {
          const result = await model.client.callModel(validatedMessages, {
            temperature: validatedOptions.temperature,
            maxTokens: validatedOptions.max_tokens,
            topP: validatedOptions.top_p,
          });
          return result.content;
        }
        return await model.client.chat(validatedMessages, validatedOptions);
      }, this.config.retryAttempts);

      if (this.config.enableCaching) {
        this.updateCache(cacheKey, response);
      }

      const responseTime = Date.now() - startTime;
      this.updateModelUsageStats(modelName, 'chat', responseTime);
      this.updatePerformanceMetrics('success', responseTime);

      model.lastUsed = Date.now();
      model.usageCount++;
      model.consecutiveErrors = 0;

      this.emit('chatCompleted', { 
        modelName, 
        messageCount: validatedMessages.length, 
        responseTime,
        responseLength: response.length 
      });

      return response;
    } catch (error) {
      this.updatePerformanceMetrics('failure');
      
      if (this.models.has(modelName)) {
        const model = this.models.get(modelName);
        model.errorCount++;
        model.consecutiveErrors++;
        
        if (model.consecutiveErrors >= 3 && this.config.enableFallback) {
          this.log(`模型 ${modelName} 连续错误过多，切换到备用模型`);
          return this.chat(this.config.fallbackModel, messages, options);
        }
      }

      this.emit('chatFailed', { modelName, error });
      throw error;
    }
  }

  // ============================================================================
  // 输入验证
  // ============================================================================

  validateGenerateOptions(options = {}) {
    const defaultOptions = {
      temperature: 0.7,
      max_tokens: 2048,
      top_p: 0.9,
      stream: false
    };
    
    const mergedOptions = { ...defaultOptions, ...options };
    
    mergedOptions.temperature = Math.max(0, Math.min(1, mergedOptions.temperature));
    mergedOptions.top_p = Math.max(0, Math.min(1, mergedOptions.top_p));
    mergedOptions.max_tokens = Math.max(1, Math.min(8192, mergedOptions.max_tokens));
    
    return mergedOptions;
  }

  validatePrompt(prompt) {
    if (typeof prompt !== 'string') {
      throw new Error('提示词必须是字符串');
    }
    
    const trimmedPrompt = prompt.trim();
    
    if (trimmedPrompt.length === 0) {
      throw new Error('提示词不能为空');
    }
    
    if (trimmedPrompt.length > 10000) {
      this.log('提示词过长，已截断至10000字符');
      return trimmedPrompt.substring(0, 10000);
    }
    
    return trimmedPrompt;
  }

  validateChatMessages(messages) {
    if (!Array.isArray(messages)) {
      throw new Error('聊天消息必须是数组');
    }
    
    if (messages.length === 0) {
      throw new Error('聊天消息不能为空');
    }
    
    const validatedMessages = messages.map((message, index) => {
      if (typeof message !== 'object' || message === null) {
        throw new Error(`第 ${index} 条消息必须是对象`);
      }
      
      if (!message.role) {
        throw new Error(`第 ${index} 条消息缺少角色`);
      }
      
      const validRoles = ['system', 'user', 'assistant', 'tool', 'tool_result', 'tool_use'];
      if (!validRoles.includes(message.role)) {
        throw new Error(`第 ${index} 条消息的角色无效，必须是 ${validRoles.join(', ')} 之一`);
      }
      
      if (!message.content && !message.tool_calls && !message.tool_use_id) {
        throw new Error(`第 ${index} 条消息缺少内容`);
      }
      
      return {
        role: message.role,
        content: typeof message.content === 'string' ? message.content.trim() : message.content,
        ...(message.tool_calls ? { tool_calls: message.tool_calls } : {}),
        ...(message.tool_call_id ? { tool_call_id: message.tool_call_id } : {}),
        ...(message.tool_use_id ? { tool_use_id: message.tool_use_id } : {}),
      };
    });
    
    return validatedMessages;
  }

  // ============================================================================
  // 重试机制
  // ============================================================================

  /**
   * 带指数退避重试
   * 
   * 重试策略：
   * - 第1次失败：等待 baseDelay * 2^0 = 1秒
   * - 第2次失败：等待 baseDelay * 2^1 = 2秒
   * - 第3次失败：等待 baseDelay * 2^2 = 4秒
   * 
   * @param {Function} fn - 要执行的异步函数
   * @param {number} maxAttempts - 最大重试次数
   * @returns {Promise<*>} 执行结果
   */
  async executeWithRetry(fn, maxAttempts) {
    let lastError;
    
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        
        // 429限流/408超时可以重试，其他4xx不重试（参数错误、密钥无效等）
        if (error.message && /4\d{2}/.test(error.message) && !/429|408/.test(error.message)) {
          this.log();
          throw error;
        }

        if (attempt < maxAttempts) {
          // 不等待，立即重试
        }
      }
    }
    
    throw lastError;
  }

  // ============================================================================
  // 缓存管理
  // ============================================================================

  generateCacheKey(modelName, input, options) {
    const inputStr = typeof input === 'string' ? input : JSON.stringify(input);
    const optionsStr = JSON.stringify(options);
    return `${modelName}:${this.hash(inputStr)}:${this.hash(optionsStr)}`;
  }

  updateCache(key, value) {
    if (this.modelCache.size >= this.config.maxCacheSize) {
      this.evictCache();
    }
    
    this.modelCache.set(key, value);
    this.cacheMetadata.set(key, {
      createdAt: Date.now(),
      accessedAt: Date.now(),
      ttl: this.config.cacheTTL
    });
    
    this.performanceMetrics.cacheSize = this.modelCache.size;
  }

  evictCache() {
    if (this.config.cacheEvictionPolicy === 'LRU') {
      let oldestKey = null;
      let oldestTime = Infinity;
      
      for (const [key, metadata] of this.cacheMetadata.entries()) {
        if (metadata.accessedAt < oldestTime) {
          oldestTime = metadata.accessedAt;
          oldestKey = key;
        }
      }
      
      if (oldestKey) {
        this.modelCache.delete(oldestKey);
        this.cacheMetadata.delete(oldestKey);
      }
    } else if (this.config.cacheEvictionPolicy === 'FIFO') {
      const firstKey = this.modelCache.keys().next().value;
      this.modelCache.delete(firstKey);
      this.cacheMetadata.delete(firstKey);
    } else if (this.config.cacheEvictionPolicy === 'LFU') {
      const firstKey = this.modelCache.keys().next().value;
      this.modelCache.delete(firstKey);
      this.cacheMetadata.delete(firstKey);
    }
  }

  cleanupExpiredCaches() {
    const now = Date.now();
    
    for (const [key, metadata] of this.cacheMetadata.entries()) {
      if (now - metadata.createdAt > metadata.ttl) {
        this.modelCache.delete(key);
        this.cacheMetadata.delete(key);
      }
    }
    
    this.performanceMetrics.cacheSize = this.modelCache.size;
  }

  // ============================================================================
  // 性能监控
  // ============================================================================

  updateModelUsageStats(modelName, operation, responseTime) {
    if (!this.performanceMetrics.modelUsageStats.has(modelName)) {
      this.performanceMetrics.modelUsageStats.set(modelName, {
        totalRequests: 0,
        successfulRequests: 0,
        failedRequests: 0,
        averageResponseTime: 0,
        operations: new Map()
      });
    }

    const stats = this.performanceMetrics.modelUsageStats.get(modelName);
    stats.totalRequests++;
    stats.successfulRequests++;
    stats.averageResponseTime = (stats.averageResponseTime + responseTime) / 2;

    if (!stats.operations.has(operation)) {
      stats.operations.set(operation, { count: 0, totalTime: 0 });
    }
    
    const opStats = stats.operations.get(operation);
    opStats.count++;
    opStats.totalTime += responseTime;
  }

  updatePerformanceMetrics(type, value) {
    switch (type) {
      case 'success':
        this.performanceMetrics.successfulRequests++;
        this.performanceMetrics.averageResponseTime = 
          (this.performanceMetrics.averageResponseTime + value) / 2;
        break;
      case 'failure':
        this.performanceMetrics.failedRequests++;
        break;
      case 'cache_hit':
        const total = this.performanceMetrics.successfulRequests + this.performanceMetrics.failedRequests;
        this.performanceMetrics.cacheHitRate = 
          (this.performanceMetrics.cacheHitRate * (total - 1) + 1) / total;
        break;
    }
    
    this.performanceMetrics.totalRequests = 
      this.performanceMetrics.successfulRequests + this.performanceMetrics.failedRequests;
  }

  // ============================================================================
  // 队列处理
  // ============================================================================

  startModelLoadQueue() {
    this.isProcessingQueue = true;
    this.processModelLoadQueue();
  }

  async processModelLoadQueue() {
    while (this.isProcessingQueue) {
      if (this.modelLoadQueue.length > 0) {
        const job = this.modelLoadQueue.shift();
        try {
          await job.promise;
        } catch (error) {
          this.error('模型加载任务失败:', error);
        }
      }
      
      await this.sleep(100);
    }
  }

  startPerformanceMonitoring() {
    setInterval(() => {
      this.emit('performanceUpdate', this.getPerformanceMetrics());
    }, 60000);
  }

  getPerformanceMetrics() {
    return {
      ...this.performanceMetrics,
      successRate: this.performanceMetrics.totalRequests > 0 ? 
        this.performanceMetrics.successfulRequests / this.performanceMetrics.totalRequests : 0,
      modelUsageStats: Object.fromEntries(
        Array.from(this.performanceMetrics.modelUsageStats.entries()).map(([model, stats]) => [
          model,
          {
            ...stats,
            operations: Object.fromEntries(stats.operations)
          }
        ])
      )
    };
  }

  // ============================================================================
  // 公共接口
  // ============================================================================

  getLoadedModels() {
    return Array.from(this.models.entries())
      .filter(([_, model]) => model.status === 'loaded')
      .map(([name, model]) => ({
        name,
        usageCount: model.usageCount,
        lastUsed: model.lastUsed,
        errorCount: model.errorCount,
        config: model.config
      }));
  }

  async unloadModel(modelName) {
    if (this.models.has(modelName)) {
      const model = this.models.get(modelName);
      model.status = 'unloaded';
      model.client = null;
      this.models.delete(modelName);
      
      this.emit('modelUnloaded', { modelName });
      this.log(`模型已卸载: ${modelName}`);
    }
  }

  async switchModel(newModelName) {
    try {
      await this.loadModel(newModelName);
      this.activeModel = newModelName;
      this.emit('modelSwitched', { from: this.activeModel, to: newModelName });
      this.log(`切换到模型: ${newModelName}`);
    } catch (error) {
      this.error(`切换模型失败: ${newModelName}`, error);
      throw error;
    }
  }

  /**
   * 获取可用的模型列表
   * 
   * @returns {string[]} 可用模型名称数组
   */
  getAvailableModels() {
    return getAvailableModels();
  }

  /**
   * 根据任务类型获取推荐模型
   * 
   * @param {string} taskType - 任务类型
   * @returns {string} 推荐模型名称
   */
  getModelForTask(taskType) {
    return selectModelForTask(taskType);
  }

  /**
   * 检查API密钥是否已配置
   * 
   * @param {string} provider - 服务提供商
   * @returns {boolean} 是否已配置
   */
  isConfigured(provider) {
    return isApiKeyConfigured(provider);
  }

  // ============================================================================
  // 工具方法
  // ============================================================================

  hash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(36);
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  log(...args) {
    console.log(`[AIModelManager]`, ...args);
  }

  error(...args) {
    console.error(`[AIModelManager]`, ...args);
  }

  destroy() {
    this.isProcessingQueue = false;
    
    // 清除所有空闲计时器
    for (const timer of this.idleTimers.values()) {
      clearTimeout(timer);
    }
    this.idleTimers.clear();
    
    // 卸载所有模型
    for (const modelName of this.models.keys()) {
      this.unloadModel(modelName);
    }
    
    this.models.clear();
    this.modelCache.clear();
    this.cacheMetadata.clear();
    this.modelLoadQueue = [];
    this.removeAllListeners();
    
    this.log('AI模型管理器已销毁');
  }
}
