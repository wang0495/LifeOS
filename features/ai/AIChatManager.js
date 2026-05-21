import { EventEmitter } from '../../utils/EventEmitter.js';
import { UnifiedDataService } from '../../core/unified/UnifiedDataService.js';
import { getLocalStorageItem, setLocalStorageItem } from '../../services/storageService.js';

export class AIChatManager extends EventEmitter {
  constructor() {
    super();
    this.conversations = new Map();
    this.currentModel = null;
    this.modelConfig = null;
    this.unifiedDataService = null;
    this.initialized = false;
    this.messageHistory = [];
    this.maxHistoryLength = 100;
    this.models = new Map();
  }

  async initialize() {
    try {
      this.unifiedDataService = UnifiedDataService.getInstance();
      await this.unifiedDataService.initialize();
      await this.loadConversations();
      await this.loadModels();
      this.initialized = true;
      this.emit('initialized');
      console.log('[AIChatManager] 初始化完成');
    } catch (error) {
      console.error('[AIChatManager] 初始化失败:', error);
      throw error;
    }
  }

  async loadConversations() {
    try {
      // 暂时使用localStorage，等待统一数据服务支持AI数据
      const storageKey = 'sop_aichat_conversations';
      const conversationsData = getLocalStorageItem(storageKey);
      if (conversationsData) {
        this.conversations = new Map(Object.entries(conversationsData));
      }
    } catch (error) {
      console.error('[AIChatManager] 加载对话失败:', error);
    }
  }

  async saveConversations() {
    try {
      // 暂时使用localStorage，等待统一数据服务支持AI数据
      const storageKey = 'sop_aichat_conversations';
      const conversationsData = Object.fromEntries(this.conversations);
      setLocalStorageItem(storageKey, conversationsData);
    } catch (error) {
      console.error('[AIChatManager] 保存对话失败:', error);
    }
  }

  async loadModels() {
    try {
      // 暂时使用localStorage，等待统一数据服务支持AI数据
      const storageKey = 'sop_aichat_models';
      const modelsData = getLocalStorageItem(storageKey);
      if (modelsData) {
        this.models = new Map(Object.entries(modelsData));
      }
    } catch (error) {
      console.error('[AIChatManager] 加载模型失败:', error);
    }
  }

  async saveModels() {
    try {
      // 暂时使用localStorage，等待统一数据服务支持AI数据
      const storageKey = 'sop_aichat_models';
      const modelsData = Object.fromEntries(this.models);
      setLocalStorageItem(storageKey, modelsData);
    } catch (error) {
      console.error('[AIChatManager] 保存模型失败:', error);
    }
  }

  addModel(modelConfig) {
    const model = {
      id: modelConfig.id || this.generateId(),
      name: modelConfig.name,
      type: modelConfig.type || 'ollama',
      endpoint: modelConfig.endpoint || 'http://localhost:11434',
      modelName: modelConfig.modelName,
      description: modelConfig.description || '',
      maxTokens: modelConfig.maxTokens || 2048,
      temperature: modelConfig.temperature || 0.7,
      systemPrompt: modelConfig.systemPrompt || '',
      isDefault: modelConfig.isDefault || false,
      capabilities: modelConfig.capabilities || ['chat', 'analysis'],
      createdAt: new Date().toISOString()
    };

    this.models.set(model.id, model);
    this.saveModels();
    this.emit('modelAdded', model);
    
    if (model.isDefault) {
      this.setCurrentModel(model.id);
    }
    
    return model;
  }

  setCurrentModel(modelId) {
    const model = this.models.get(modelId);
    if (!model) {
      throw new Error(`模型 ${modelId} 不存在`);
    }

    this.currentModel = model;
    this.modelConfig = model;
    this.emit('modelChanged', model);
    
    return model;
  }

  getCurrentModel() {
    return this.currentModel;
  }

  getModels() {
    return Array.from(this.models.values());
  }

  createConversation(conversationData = {}) {
    const conversation = {
      id: conversationData.id || this.generateId(),
      title: conversationData.title || '新对话',
      messages: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      modelId: this.currentModel?.id || null,
      context: conversationData.context || {},
      tags: conversationData.tags || [],
      isArchived: false,
      settings: {
        maxMessages: conversationData.maxMessages || 100,
        autoSave: conversationData.autoSave !== false,
        enableHistory: conversationData.enableHistory !== false
      }
    };

    this.conversations.set(conversation.id, conversation);
    this.saveConversations();
    this.emit('conversationCreated', conversation);
    
    return conversation;
  }

  async sendMessage(conversationId, message, options = {}) {
    const conversation = this.conversations.get(conversationId);
    if (!conversation) {
      throw new Error(`对话 ${conversationId} 不存在`);
    }

    if (!this.currentModel) {
      throw new Error('未选择AI模型');
    }

    const userMessage = {
      id: this.generateId(),
      role: 'user',
      content: message,
      timestamp: new Date().toISOString(),
      metadata: options.metadata || {}
    };

    conversation.messages.push(userMessage);
    conversation.updatedAt = new Date().toISOString();
    
    this.emit('messageSent', { conversationId, message: userMessage });

    try {
      const response = await this.generateResponse(conversation, message, options);
      
      const assistantMessage = {
        id: this.generateId(),
        role: 'assistant',
        content: response.content,
        timestamp: new Date().toISOString(),
        metadata: {
          model: this.currentModel.id,
          tokens: response.tokens,
          processingTime: response.processingTime,
          ...response.metadata
        }
      };

      conversation.messages.push(assistantMessage);
      conversation.updatedAt = new Date().toISOString();
      
      if (conversation.settings.autoSave) {
        this.saveConversations();
      }
      
      this.emit('messageReceived', { conversationId, message: assistantMessage });
      this.updateMessageHistory(assistantMessage);
      
      return {
        userMessage,
        assistantMessage,
        conversation
      };
    } catch (error) {
      console.error('[AIChatManager] 生成响应失败:', error);
      
      const errorMessage = {
        id: this.generateId(),
        role: 'assistant',
        content: '抱歉，我遇到了一个错误。请稍后再试。',
        timestamp: new Date().toISOString(),
        metadata: {
          error: error.message,
          model: this.currentModel.id
        }
      };
      
      conversation.messages.push(errorMessage);
      conversation.updatedAt = new Date().toISOString();
      
      this.emit('messageError', { conversationId, error: error.message });
      
      return {
        userMessage,
        assistantMessage: errorMessage,
        conversation
      };
    }
  }

  async generateResponse(conversation, message, options = {}) {
    const startTime = Date.now();
    
    if (this.currentModel.type === 'ollama') {
      return await this.generateOllamaResponse(conversation, message, options);
    } else if (this.currentModel.type === 'openai') {
      return await this.generateOpenAIResponse(conversation, message, options);
    } else {
      throw new Error(`不支持的模型类型: ${this.currentModel.type}`);
    }
  }

  async generateOllamaResponse(conversation, message, options = {}) {
    const messages = this.buildMessageHistory(conversation, options);
    
    const requestBody = {
      model: this.currentModel.modelName,
      messages: messages,
      stream: false,
      options: {
        temperature: options.temperature || this.currentModel.temperature,
        max_tokens: options.maxTokens || this.currentModel.maxTokens
      }
    };

    if (this.currentModel.systemPrompt) {
      requestBody.messages.unshift({
        role: 'system',
        content: this.currentModel.systemPrompt
      });
    }

    try {
      const response = await fetch(`${this.currentModel.endpoint}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        throw new Error(`HTTP错误! 状态: ${response.status}`);
      }

      const data = await response.json();
      const processingTime = Date.now() - startTime;

      return {
        content: data.message.content,
        tokens: data.message.eval_count || 0,
        processingTime,
        metadata: {
          model: data.model,
          total_duration: data.total_duration,
          load_duration: data.load_duration,
          prompt_eval_count: data.prompt_eval_count,
          eval_count: data.eval_count
        }
      };
    } catch (error) {
      console.error('[AIChatManager] Ollama API错误:', error);
      throw error;
    }
  }

  async generateOpenAIResponse(conversation, message, options = {}) {
    const messages = this.buildMessageHistory(conversation, options);
    
    if (this.currentModel.systemPrompt) {
      messages.unshift({
        role: 'system',
        content: this.currentModel.systemPrompt
      });
    }

    const requestBody = {
      model: this.currentModel.modelName,
      messages: messages,
      temperature: options.temperature || this.currentModel.temperature,
      max_tokens: options.maxTokens || this.currentModel.maxTokens,
      stream: false
    };

    try {
      const response = await fetch(`${this.currentModel.endpoint}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${options.apiKey || ''}`
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        throw new Error(`HTTP错误! 状态: ${response.status}`);
      }

      const data = await response.json();
      const processingTime = Date.now() - startTime;

      return {
        content: data.choices[0].message.content,
        tokens: data.usage?.completion_tokens || 0,
        processingTime,
        metadata: {
          model: data.model,
          usage: data.usage
        }
      };
    } catch (error) {
      console.error('[AIChatManager] OpenAI API错误:', error);
      throw error;
    }
  }

  buildMessageHistory(conversation, options = {}) {
    const maxHistory = options.maxHistory || 10;
    const recentMessages = conversation.messages.slice(-maxHistory);
    
    return recentMessages.map(msg => ({
      role: msg.role,
      content: msg.content
    }));
  }

  updateMessageHistory(message) {
    this.messageHistory.push(message);
    
    if (this.messageHistory.length > this.maxHistoryLength) {
      this.messageHistory = this.messageHistory.slice(-this.maxHistoryLength);
    }
  }

  getConversation(conversationId) {
    return this.conversations.get(conversationId);
  }

  getAllConversations() {
    return Array.from(this.conversations.values())
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  updateConversation(conversationId, updates) {
    const conversation = this.conversations.get(conversationId);
    if (!conversation) {
      throw new Error(`对话 ${conversationId} 不存在`);
    }

    const updatedConversation = {
      ...conversation,
      ...updates,
      updatedAt: new Date().toISOString()
    };

    this.conversations.set(conversationId, updatedConversation);
    this.saveConversations();
    this.emit('conversationUpdated', updatedConversation);
    
    return updatedConversation;
  }

  deleteConversation(conversationId) {
    const conversation = this.conversations.get(conversationId);
    if (!conversation) {
      throw new Error(`对话 ${conversationId} 不存在`);
    }

    this.conversations.delete(conversationId);
    this.saveConversations();
    this.emit('conversationDeleted', conversationId);
    
    return true;
  }

  clearConversation(conversationId) {
    const conversation = this.conversations.get(conversationId);
    if (!conversation) {
      throw new Error(`对话 ${conversationId} 不存在`);
    }

    conversation.messages = [];
    conversation.updatedAt = new Date().toISOString();
    
    this.saveConversations();
    this.emit('conversationCleared', conversation);
    
    return conversation;
  }

  getMessageHistory() {
    return [...this.messageHistory];
  }

  clearMessageHistory() {
    this.messageHistory = [];
    this.emit('historyCleared');
  }

  async analyzeText(text, analysisType = 'general') {
    if (!this.currentModel) {
      throw new Error('未选择AI模型');
    }

    const prompts = {
      general: `请分析以下文本并提供洞察：\n\n${text}`,
      sentiment: `请分析以下文本的情感倾向（积极/消极/中性）：\n\n${text}`,
      summary: `请总结以下文本的主要内容：\n\n${text}`,
      keywords: `请提取以下文本的关键词：\n\n${text}`,
      questions: `基于以下文本，生成一些相关的问题：\n\n${text}`
    };

    const prompt = prompts[analysisType] || prompts.general;

    try {
      const response = await this.generateResponse(
        { messages: [] },
        prompt,
        { maxTokens: 500 }
      );
      
      return {
        type: analysisType,
        content: response.content,
        metadata: response.metadata
      };
    } catch (error) {
      console.error('[AIChatManager] 文本分析失败:', error);
      throw error;
    }
  }

  generateId() {
    return 'chat_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  exportConversations(format = 'json') {
    const conversations = Array.from(this.conversations.values());
    
    if (format === 'json') {
      return JSON.stringify(conversations, null, 2);
    } else if (format === 'csv') {
      const headers = ['ID', '标题', '消息数', '模型', '创建时间', '更新时间'];
      const rows = conversations.map(conv => [
        conv.id,
        conv.title,
        conv.messages.length,
        conv.modelId,
        conv.createdAt,
        conv.updatedAt
      ]);
      
      return [headers, ...rows].map(row => 
        row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(',')
      ).join('\n');
    }
    
    throw new Error(`不支持的导出格式: ${format}`);
  }

  importConversations(data, format = 'json') {
    try {
      let conversations;
      
      if (format === 'json') {
        conversations = JSON.parse(data);
      } else {
        throw new Error(`不支持的导入格式: ${format}`);
      }
      
      if (!Array.isArray(conversations)) {
        throw new Error('无效的对话数据格式');
      }
      
      conversations.forEach(conv => {
        if (conv.id && conv.title) {
          this.conversations.set(conv.id, conv);
        }
      });
      
      this.saveConversations();
      this.emit('conversationsImported', { count: conversations.length });
      
      return conversations.length;
    } catch (error) {
      console.error('[AIChatManager] 导入对话失败:', error);
      throw error;
    }
  }
}