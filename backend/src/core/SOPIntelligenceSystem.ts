/**
 * SOP智能系统
 * 核心智能系统，集成了AI、自然语言处理、智能提醒等子系统
 */
import EventEmitter from 'eventemitter3';
import { container } from 'tsyringe';
import * as Sentry from '@sentry/react';

// Sentry辅助函数：检查Sentry是否已初始化
const isSentryEnabled = (): boolean => {
  try {
    return typeof Sentry !== 'undefined' && 
           Sentry.getCurrentHub && 
           typeof Sentry.getCurrentHub === 'function' && 
           Sentry.getCurrentHub().getClient() !== undefined;
  } catch {
    console.warn('[SOPIntelligenceSystem] Sentry 检查失败，Sentry 已禁用');
    return false;
  }
};

// 导入所有智能子系统（暂时注释，等待实现）
// import { MicroserviceRegistry } from '../features/ai/MicroserviceRegistry.js';
// import { AIIntegrationManager } from '../features/ai/AIIntegrationManager.js';
// import { IntelligentReminderEngine } from '../reminders/IntelligentReminderEngine.js';
// import { NaturalLanguageProcessor } from '../features/ai/NaturalLanguageProcessor.js';
// import { BehaviorPredictionModel } from '../features/ai/BehaviorPredictionModel.js';

// 定义系统配置接口
interface SOPIntelligenceSystemConfig {
  enableMicroservices: boolean;
  enableAIIntegration: boolean;
  enableSmartReminders: boolean;
  enableNLP: boolean;
  enableMLPredictions: boolean;
  enableRealTimeProcessing: boolean;
  enableFaultTolerance: boolean;
  enablePerformanceMonitoring: boolean;
  enableAICallThrottling: boolean;
  enableDataCaching: boolean;
  systemCheckInterval: number;
  metricsRetentionTime: number;
  maxUserSessions: number;
  sessionTimeout: number;
  aiCallThrottleLimit: number;
  aiCallThrottleWindow: number;
  dataCacheDuration: number;
  maxCacheSize: number;
}

// 定义系统健康状态接口
interface SystemHealthStatus {
  timestamp: number;
  overall: 'healthy' | 'degraded' | 'error';
  services?: Record<string, 'healthy' | 'unhealthy' | 'error' | 'unknown'>;
  error?: string;
}

// 定义用户会话接口
interface UserSession {
  id: string;
  userId: string;
  createdAt: number;
  lastActivity: number;
  context: Map<string, any>;
  preferences: Record<string, any>;
  permissions: Record<string, any>;
}

// 定义性能指标接口
interface PerformanceMetrics {
  timestamp: number;
  memory: MemoryUsage | null;
  services: Record<string, any>;
}

// 定义内存使用接口
interface MemoryUsage {
  used: number;
  total: number;
  limit: number;
}

// 定义服务接口
interface Service {
  initialize?: () => Promise<void>;
  restart?: () => Promise<void>;
  destroy?: () => Promise<void>;
  getHealth?: () => Promise<'healthy' | 'unhealthy' | 'error' | 'unknown'>;
  getMetrics?: () => Promise<any>;
}

export class SOPIntelligenceSystem extends EventEmitter {
  private initialized: boolean;
  private services: Map<string, Service>;
  private systemHealth: Map<string, SystemHealthStatus>;
  private performanceMetrics: Map<string, PerformanceMetrics>;
  private userSessions: Map<string, UserSession>;
  private globalContext: Map<string, any>;
  private aiCallHistory: Map<string, number[]>;
  private dataCache: Map<string, { data: any; timestamp: number }>;
  private config: SOPIntelligenceSystemConfig;
  private healthCheckInterval?: NodeJS.Timeout;
  private performanceMonitoringInterval?: NodeJS.Timeout;
  private _startupTime?: number;

  // 子系统实例
  private microserviceRegistry?: MicroserviceRegistry;
  private aiIntegrationManager?: AIIntegrationManager;
  private intelligentReminderEngine?: IntelligentReminderEngine;
  private naturalLanguageProcessor?: NaturalLanguageProcessor;
  private behaviorPredictionModel?: BehaviorPredictionModel;

  constructor() {
    super();
    this.initialized = false;
    this.services = new Map();
    this.systemHealth = new Map();
    this.performanceMetrics = new Map();
    this.userSessions = new Map();
    this.globalContext = new Map();

    // 添加AI调用频率控制
    this.aiCallHistory = new Map();

    // 添加数据缓存
    this.dataCache = new Map();

    this.config = {
      enableMicroservices: true,
      enableAIIntegration: true,
      enableSmartReminders: true,
      enableNLP: true,
      enableMLPredictions: true,
      enableRealTimeProcessing: true,
      enableFaultTolerance: true,
      enablePerformanceMonitoring: true,
      enableAICallThrottling: true, // 启用AI调用节流
      enableDataCaching: true, // 启用数据缓存
      systemCheckInterval: 30000, // 30秒
      metricsRetentionTime: 24 * 60 * 60 * 1000, // 24小时
      maxUserSessions: 1000,
      sessionTimeout: 30 * 60 * 1000, // 30分钟
      aiCallThrottleLimit: 10, // 每分钟最大AI调用次数
      aiCallThrottleWindow: 60000, // 节流窗口大小（毫秒）
      dataCacheDuration: 5 * 60 * 1000, // 数据缓存时间（5分钟）
      maxCacheSize: 100, // 最大缓存项数量
    };

    // 注意：异步初始化方法不再在构造函数中调用，而是在外部显式调用
  }

  /**
   * 初始化子系统（简化版，暂时移除对不存在子系统的依赖）
   */
  async initializeSubsystems(): Promise<void> {
    const transaction = isSentryEnabled() ? Sentry.startTransaction({ name: 'Initialize SOP Intelligence System' }) : null;
    
    try {
      this.log('初始化 SOP 智能系统...');

      // 注册系统服务到依赖注入容器
      this.registerSystemServices();

      // 启动系统健康检查
      if (this.config.enableFaultTolerance) {
        try {
          this.startSystemHealthCheck();
        } catch (error) {
          this.error('系统健康检查启动失败:', error);
          if (isSentryEnabled()) {
            Sentry.captureException(error, { extra: { component: 'health-check' } });
          }
        }
      }

      // 启动性能监控
      if (this.config.enablePerformanceMonitoring) {
        try {
          this.startPerformanceMonitoring();
        } catch (error) {
          this.error('性能监控启动失败:', error);
          if (isSentryEnabled()) {
            Sentry.captureException(error, { extra: { component: 'performance-monitoring' } });
          }
        }
      }

      this.initialized = true;
      this.emit('initialized');
      this.log('SOP 智能系统初始化完成');
      
      if (transaction) {
        transaction.setStatus('ok');
      }
    } catch (error) {
      this.error('SOP 智能系统初始化失败:', error);
      this.emit('initializationFailed', error);
      if (isSentryEnabled()) {
        Sentry.captureException(error, { extra: { component: 'initialization' } });
      }
      if (transaction) {
        transaction.setStatus('error');
      }
      // 不再抛出错误，允许系统继续运行
    } finally {
      if (transaction) {
        transaction.finish();
      }
    }
  }

  /**
   * 注册系统服务到依赖注入容器
   */
  private registerSystemServices(): void {
    // 注册系统核心服务到依赖注入容器
    container.registerInstance('SOPIntelligenceSystem', this);
  }

  /**
   * 设置系统间通信（暂时注释，等待子系统实现）
   */
  private async setupInterSystemCommunication(): Promise<void> {
    // 系统间通信将在子系统实现后添加
  }

  private startSystemHealthCheck(): void {
    this.healthCheckInterval = setInterval(() => {
      this.performSystemHealthCheck();
    }, this.config.systemCheckInterval);
  }

  private async performSystemHealthCheck(): Promise<void> {
    const span = isSentryEnabled() ? Sentry.startSpan({ name: 'System Health Check' }) : null;
    
    try {
      const healthStatus: SystemHealthStatus = {
        timestamp: Date.now(),
        overall: 'healthy',
        services: {},
      };

      // 检查内存使用情况
      const memoryUsage = this.getMemoryUsage();
      if (memoryUsage && memoryUsage.used > memoryUsage.limit * 0.8) {
        // 内存使用率超过80%，系统状态降级
        healthStatus.overall = 'degraded';
        if (isSentryEnabled()) {
          Sentry.captureMessage('High memory usage detected', {
            level: 'warning',
            extra: { memoryUsage },
          });
        }
      }

      // 检查活跃会话数量
      if (this.userSessions.size > this.config.maxUserSessions * 0.9) {
        // 活跃会话数接近上限，系统状态降级
        healthStatus.overall = 'degraded';
        if (isSentryEnabled()) {
          Sentry.captureMessage('High number of active sessions detected', {
            level: 'warning',
            extra: { 
              activeSessions: this.userSessions.size, 
              maxSessions: this.config.maxUserSessions 
            },
          });
        }
      }

      // 检查各个子系统的健康状态
      for (const [serviceName, service] of this.services) {
        try {
          let health: 'healthy' | 'unhealthy' | 'error' | 'unknown' = 'unknown';

          if (service.getHealth) {
            const serviceSpan = isSentryEnabled() ? Sentry.startSpan({ name: `Service Health Check - ${serviceName}` }) : null;
            health = await service.getHealth();
            if (serviceSpan) serviceSpan.finish();
          } else if (service.isInitialized !== undefined) {
            health = service.isInitialized ? 'healthy' : 'unhealthy';
          }

          healthStatus.services[serviceName] = health;

          if (health === 'unhealthy' || health === 'error') {
            healthStatus.overall = 'degraded';
            if (isSentryEnabled()) {
              Sentry.captureMessage(`Service ${serviceName} is unhealthy`, {
                level: 'error',
                extra: { serviceName, healthStatus: health },
              });
            }
          }
        } catch (error) {
          healthStatus.services[serviceName] = 'error';
          healthStatus.overall = 'degraded';
          this.error(`服务 ${serviceName} 健康检查失败:`, error);
          if (isSentryEnabled()) {
            Sentry.captureException(error, {
              extra: { serviceName, component: 'health-check' },
            });
          }
        }
      }

      this.systemHealth.set('current', healthStatus);
      this.emit('healthCheckCompleted', healthStatus);

      // 更新Sentry标签
      if (isSentryEnabled()) {
        Sentry.setTags({
          systemHealth: healthStatus.overall,
          activeServices: Object.keys(healthStatus.services || {}).length,
          activeSessions: this.userSessions.size,
        });
      }

      // 如果系统状态不佳，触发恢复机制
      if (healthStatus.overall !== 'healthy') {
        await this.performSystemRecovery();
      }
      
      if (span) {
        span.setStatus('ok');
      }
    } catch (error) {
      this.error('系统健康检查失败:', error);
      if (isSentryEnabled()) {
        Sentry.captureException(error, { extra: { component: 'health-check' } });
      }
      
      this.systemHealth.set('current', {
        timestamp: Date.now(),
        overall: 'error',
        error: error instanceof Error ? error.message : '未知错误',
      });
      
      if (span) {
        span.setStatus('internal_error');
      }
    } finally {
      if (span) {
        span.finish();
      }
    }
  }

  private async performSystemRecovery(): Promise<void> {
    this.log('执行系统恢复...');

    try {
      // 尝试重启不健康的组件
      const healthStatus = this.systemHealth.get('current');

      if (healthStatus?.services) {
        for (const [serviceName, status] of Object.entries(healthStatus.services)) {
          if (status === 'unhealthy' || status === 'error') {
            try {
              const service = this.services.get(serviceName);

              if (service && service.restart) {
                await service.restart();
                this.log(`服务 ${serviceName} 重启完成`);
              } else if (service && service.initialize) {
                // 如果没有重启方法，尝试重新初始化
                await service.initialize();
                this.log(`服务 ${serviceName} 重新初始化完成`);
              }
            } catch (error) {
              this.error(`服务 ${serviceName} 恢复失败:`, error);
            }
          }
        }
      }

      this.emit('systemRecoveryCompleted');
    } catch (error) {
      this.error('系统恢复失败:', error);
      this.emit('systemRecoveryFailed', error);
    }
  }

  private startPerformanceMonitoring(): void {
    this.performanceMonitoringInterval = setInterval(() => {
      this.collectPerformanceMetrics();
    }, 60000); // 每分钟收集一次
  }

  private async collectPerformanceMetrics(): Promise<void> {
    try {
      const metrics: PerformanceMetrics = {
        timestamp: Date.now(),
        memory: this.getMemoryUsage(),
        services: {},
      };

      // 收集各个子系统的性能指标
      for (const [serviceName, service] of this.services) {
        try {
          if (service.getMetrics) {
            const serviceMetrics = await service.getMetrics();
            metrics.services[serviceName] = serviceMetrics;
          }
        } catch (error) {
          this.error(`收集服务 ${serviceName} 性能指标失败:`, error);
        }
      }

      // 存储性能指标
      this.performanceMetrics.set(`metrics_${Date.now()}`, metrics);

      // 清理过期的性能指标
      this.cleanupExpiredMetrics();

      this.emit('performanceMetricsCollected', metrics);
    } catch (error) {
      this.error('收集性能指标失败:', error);
    }
  }

  private getMemoryUsage(): MemoryUsage | null {
    if (typeof window !== 'undefined' && window.performance && (window.performance as any).memory) {
      const memory = (window.performance as any).memory;
      return {
        used: memory.usedJSHeapSize,
        total: memory.totalJSHeapSize,
        limit: memory.jsHeapSizeLimit,
      };
    }

    return null;
  }

  private cleanupExpiredMetrics(): void {
    const now = Date.now();
    const expirationTime = this.config.metricsRetentionTime;

    for (const [key, metrics] of this.performanceMetrics) {
      if (key.startsWith('metrics_')) {
        const timestamp = parseInt(key.split('_')[1]);
        if (now - timestamp > expirationTime) {
          this.performanceMetrics.delete(key);
        }
      }
    }
  }

  // 用户会话管理
  async createUserSession(
    userId: string,
    sessionData: { preferences?: Record<string, any>; permissions?: Record<string, any> } = {}
  ): Promise<string> {
    try {
      const sessionId = this.generateSessionId();
      const session: UserSession = {
        id: sessionId,
        userId,
        createdAt: Date.now(),
        lastActivity: Date.now(),
        context: new Map(),
        preferences: sessionData.preferences || {},
        permissions: sessionData.permissions || {},
      };

      this.userSessions.set(sessionId, session);

      // 为每个用户初始化个性化服务
      await this.initializeUserServices(userId, sessionId);

      this.emit('userSessionCreated', { sessionId, userId });

      return sessionId;
    } catch (error) {
      this.error('创建用户会话失败:', error);
      throw error;
    }
  }

  private async initializeUserServices(userId: string, sessionId: string): Promise<void> {
    try {
      // 为用户初始化AI助手
      if (this.aiIntegrationManager) {
        await this.aiIntegrationManager.createPersonalizedAssistant(userId, sessionId);
      }

      // 为用户初始化个性化提醒
      if (this.intelligentReminderEngine) {
        await this.intelligentReminderEngine.initializeUserReminders(userId);
      }

      // 为用户初始化行为预测
      if (this.behaviorPredictionModel) {
        await this.behaviorPredictionModel.loadUserModel(userId);
      }

      this.log(`用户 ${userId} 的个性化服务初始化完成`);
    } catch (error) {
      this.error(`初始化用户 ${userId} 的个性化服务失败:`, error);
    }
  }

  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  async updateSessionActivity(sessionId: string): Promise<void> {
    const session = this.userSessions.get(sessionId);
    if (session) {
      session.lastActivity = Date.now();
    }
  }

  async endUserSession(sessionId: string): Promise<void> {
    try {
      const session = this.userSessions.get(sessionId);
      if (!session) {
        return;
      }

      // 清理用户的个性化服务
      if (this.aiIntegrationManager) {
        await this.aiIntegrationManager.removePersonalizedAssistant(session.userId);
      }

      if (this.intelligentReminderEngine) {
        await this.intelligentReminderEngine.cleanupUserReminders(session.userId);
      }

      this.userSessions.delete(sessionId);
      this.emit('userSessionEnded', { sessionId, userId: session.userId });
    } catch (error) {
      this.error('结束用户会话失败:', error);
    }
  }

  // 全局上下文管理
  setGlobalContext(key: string, value: any): void {
    this.globalContext.set(key, value);
    this.emit('globalContextUpdated', { key, value });
  }

  getGlobalContext(key: string): any {
    return this.globalContext.get(key);
  }

  // 统一的服务访问接口
  getService<T extends Service>(serviceName: string): T | undefined {
    try {
      // 首先尝试从依赖注入容器获取服务
      return container.resolve<T>(serviceName);
    } catch (error) {
      // 如果依赖注入容器中没有，则从本地服务映射获取
      return this.services.get(serviceName) as T | undefined;
    }
  }

  // 智能功能集成接口
  async processUserInput(
    userId: string,
    input: string,
    context: Record<string, any> = {}
  ): Promise<Record<string, any>> {
    const transaction = isSentryEnabled() ? Sentry.startTransaction({ 
      name: 'Process User Input',
      data: { userId, inputLength: input.length } 
    }) : null;
    
    try {
      const results: Record<string, any> = {};

      // 自然语言处理
      if (this.naturalLanguageProcessor) {
        const nlpSpan = isSentryEnabled() ? Sentry.startSpan({ name: 'Natural Language Processing' }) : null;
        const nlpResult = await this.naturalLanguageProcessor.process(input, context);
        results.nlp = nlpResult;
        if (nlpSpan) nlpSpan.finish();
      }

      // AI助手响应
      if (this.aiIntegrationManager) {
        const aiSpan = isSentryEnabled() ? Sentry.startSpan({ name: 'AI Assistant Response' }) : null;
        const aiResult = await this.aiIntegrationManager.generateResponse(userId, input, context);
        results.ai = aiResult;
        if (aiSpan) aiSpan.finish();
      }

      // 行为预测
      if (this.behaviorPredictionModel) {
        const predictionSpan = isSentryEnabled() ? Sentry.startSpan({ name: 'Behavior Prediction' }) : null;
        const predictionResult = await this.behaviorPredictionModel.predict(userId, input);
        results.prediction = predictionResult;
        if (predictionSpan) predictionSpan.finish();
      }

      // 智能提醒
      if (this.intelligentReminderEngine) {
        const reminderSpan = isSentryEnabled() ? Sentry.startSpan({ name: 'Intelligent Reminders' }) : null;
        const reminderResult = await this.intelligentReminderEngine.processUserInput(userId, input, context);
        results.reminders = reminderResult;
        if (reminderSpan) reminderSpan.finish();
      }

      if (transaction) {
        transaction.setStatus('ok');
      }
      return results;
    } catch (error) {
      this.error('处理用户输入失败:', error);
      if (isSentryEnabled()) {
        Sentry.captureException(error, {
          extra: { userId, inputLength: input.length, context },
          tags: { component: 'user-input-processing' }
        });
      }
      if (transaction) {
        transaction.setStatus('error');
      }
      throw error;
    } finally {
      if (transaction) {
        transaction.finish();
      }
    }
  }

  async getSystemStatus(): Promise<Record<string, any>> {
    return {
      initialized: this.initialized,
      health: this.systemHealth.get('current') || { overall: 'unknown' },
      services: Array.from(this.services.keys()),
      activeSessions: this.userSessions.size,
      globalContext: Array.from(this.globalContext.keys()),
      uptime: Date.now() - this.startupTime,
    };
  }

  // AI调用频率控制
  canMakeAICall(userId: string): boolean {
    if (!this.config.enableAICallThrottling) {
      return true;
    }

    this.cleanupOldAICalls();

    const calls = this.aiCallHistory.get(userId) || [];
    return calls.length < this.config.aiCallThrottleLimit;
  }

  recordAICall(userId: string): void {
    if (!this.config.enableAICallThrottling) {
      return;
    }

    this.cleanupOldAICalls();

    const calls = this.aiCallHistory.get(userId) || [];
    calls.push(Date.now());
    this.aiCallHistory.set(userId, calls);
  }

  private cleanupOldAICalls(): void {
    const now = Date.now();
    const windowStart = now - this.config.aiCallThrottleWindow;

    for (const [userId, calls] of this.aiCallHistory) {
      const filteredCalls = calls.filter((timestamp) => timestamp > windowStart);
      if (filteredCalls.length === 0) {
        this.aiCallHistory.delete(userId);
      } else {
        this.aiCallHistory.set(userId, filteredCalls);
      }
    }
  }

  // 数据缓存管理
  getCachedData(key: string): any {
    if (!this.config.enableDataCaching) {
      return null;
    }

    this.cleanupExpiredCache();

    const cachedItem = this.dataCache.get(key);
    if (cachedItem) {
      return cachedItem.data;
    }
    return null;
  }

  setCachedData(key: string, data: any): void {
    if (!this.config.enableDataCaching) {
      return;
    }

    this.cleanupExpiredCache();

    // 如果缓存已满，移除最早的缓存项
    if (this.dataCache.size >= this.config.maxCacheSize) {
      const oldestKey = this.dataCache.keys().next().value;
      this.dataCache.delete(oldestKey);
    }

    this.dataCache.set(key, {
      data,
      timestamp: Date.now(),
    });
  }

  private cleanupExpiredCache(): void {
    const now = Date.now();
    const expirationTime = this.config.dataCacheDuration;

    for (const [key, item] of this.dataCache) {
      if (now - item.timestamp > expirationTime) {
        this.dataCache.delete(key);
      }
    }
  }

  // 系统销毁
  async destroy(): Promise<void> {
    try {
      this.log('正在销毁 SOP 智能系统...');

      // 清理定时器
      if (this.healthCheckInterval) {
        clearInterval(this.healthCheckInterval);
      }

      if (this.performanceMonitoringInterval) {
        clearInterval(this.performanceMonitoringInterval);
      }

      // 结束所有用户会话
      for (const sessionId of this.userSessions.keys()) {
        await this.endUserSession(sessionId);
      }

      // 销毁所有子系统
      for (const [serviceName, service] of this.services) {
        try {
          if (service.destroy) {
            await service.destroy();
            this.log(`服务 ${serviceName} 销毁完成`);
          }
        } catch (error) {
          this.error(`销毁服务 ${serviceName} 失败:`, error);
        }
      }

      this.services.clear();
      this.systemHealth.clear();
      this.performanceMetrics.clear();
      this.globalContext.clear();
      this.aiCallHistory.clear();
      this.dataCache.clear();
      this.removeAllListeners();

      this.initialized = false;
      this.emit('destroyed');
      this.log('SOP 智能系统已销毁');
    } catch (error) {
      this.error('销毁 SOP 智能系统失败:', error);
      throw error;
    }
  }

  private log(...args: any[]): void {
    console.log(`[SOPIntelligenceSystem]`, ...args);
  }

  private error(...args: any[]): void {
    console.error(`[SOPIntelligenceSystem]`, ...args);
  }

  // 启动时间
  get startupTime(): number {
    return this._startupTime || (this._startupTime = Date.now());
  }
}

// 创建全局实例
let globalInstance: SOPIntelligenceSystem | null = null;

export function getSOPIntelligenceSystem(): SOPIntelligenceSystem {
  if (!globalInstance) {
    globalInstance = new SOPIntelligenceSystem();
  }
  return globalInstance;
}

export function destroySOPIntelligenceSystem(): void {
  if (globalInstance) {
    globalInstance.destroy();
    globalInstance = null;
  }
}
