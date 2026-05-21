import { EventEmitter } from '../utils/EventEmitter.js';

export class SOPIntelligenceSystem extends EventEmitter {
  constructor() {
    super();
    this.initialized = false;
    this.services = new Map();
    this.systemHealth = new Map();
    this.performanceMetrics = new Map();
    this.userSessions = new Map();
    this.globalContext = new Map();
    this.aiCallHistory = new Map();
    this.dataCache = new Map();

    this.config = {
      enableRealTimeProcessing: true,
      enableFaultTolerance: true,
      enablePerformanceMonitoring: true,
      enableAICallThrottling: true,
      enableDataCaching: true,
      systemCheckInterval: 30000,
      metricsRetentionTime: 24 * 60 * 60 * 1000,
      maxUserSessions: 1000,
      sessionTimeout: 30 * 60 * 1000,
      aiCallThrottleLimit: 10,
      aiCallThrottleWindow: 60000,
      dataCacheDuration: 5 * 60 * 1000,
      maxCacheSize: 100
    };

    this.initializeSubsystems();
  }

  async initializeSubsystems() {
    try {
      this.log('初始化 SOP 智能系统...');

      if (this.config.enableFaultTolerance) {
        this.startSystemHealthCheck();
      }

      if (this.config.enablePerformanceMonitoring) {
        this.startPerformanceMonitoring();
      }

      this.initialized = true;
      this.emit('initialized');
      this.log('SOP 智能系统初始化完成');

    } catch (error) {
      this.error('SOP 智能系统初始化失败:', error);
      this.emit('initializationFailed', error);
      throw error;
    }
  }

  startSystemHealthCheck() {
    this.healthCheckInterval = setInterval(() => {
      this.performSystemHealthCheck();
    }, this.config.systemCheckInterval);
  }

  async performSystemHealthCheck() {
    try {
      const healthStatus = {
        timestamp: Date.now(),
        overall: 'healthy',
        services: {}
      };

      for (const [serviceName, service] of this.services) {
        try {
          let health = 'unknown';
          if (service.getHealth) {
            health = await service.getHealth();
          } else if (service.isInitialized !== undefined) {
            health = service.isInitialized ? 'healthy' : 'unhealthy';
          }
          healthStatus.services[serviceName] = health;
          if (health === 'unhealthy' || health === 'error') {
            healthStatus.overall = 'degraded';
          }
        } catch (error) {
          healthStatus.services[serviceName] = 'error';
          healthStatus.overall = 'degraded';
          this.error(`服务 ${serviceName} 健康检查失败:`, error);
        }
      }

      this.systemHealth.set('current', healthStatus);
      this.emit('healthCheckCompleted', healthStatus);

      if (healthStatus.overall !== 'healthy') {
        await this.performSystemRecovery();
      }
    } catch (error) {
      this.error('系统健康检查失败:', error);
    }
  }

  async performSystemRecovery() {
    this.log('执行系统恢复...');
    try {
      const healthStatus = this.systemHealth.get('current');
      for (const [serviceName, status] of Object.entries(healthStatus.services)) {
        if (status === 'unhealthy' || status === 'error') {
          try {
            const service = this.services.get(serviceName);
            if (service && service.restart) {
              await service.restart();
            } else if (service && service.initialize) {
              await service.initialize();
            }
          } catch (error) {
            this.error(`服务 ${serviceName} 恢复失败:`, error);
          }
        }
      }
      this.emit('systemRecoveryCompleted');
    } catch (error) {
      this.error('系统恢复失败:', error);
      this.emit('systemRecoveryFailed', error);
    }
  }

  startPerformanceMonitoring() {
    this.performanceMonitoringInterval = setInterval(() => {
      this.collectPerformanceMetrics();
    }, 60000);
  }

  async collectPerformanceMetrics() {
    try {
      const metrics = {
        timestamp: Date.now(),
        memory: this.getMemoryUsage(),
        services: {}
      };
      for (const [serviceName, service] of this.services) {
        try {
          if (service.getMetrics) {
            metrics.services[serviceName] = await service.getMetrics();
          }
        } catch (error) {
          this.error(`收集服务 ${serviceName} 性能指标失败:`, error);
        }
      }
      this.performanceMetrics.set(`metrics_${Date.now()}`, metrics);
      this.cleanupExpiredMetrics();
      this.emit('performanceMetricsCollected', metrics);
    } catch (error) {
      this.error('收集性能指标失败:', error);
    }
  }

  getMemoryUsage() {
    if (typeof window !== 'undefined' && window.performance && window.performance.memory) {
      return {
        used: window.performance.memory.usedJSHeapSize,
        total: window.performance.memory.totalJSHeapSize,
        limit: window.performance.memory.jsHeapSizeLimit
      };
    }
    return null;
  }

  cleanupExpiredMetrics() {
    const now = Date.now();
    for (const [key, metrics] of this.performanceMetrics) {
      if (key.startsWith('metrics_')) {
        const timestamp = parseInt(key.split('_')[1]);
        if (now - timestamp > this.config.metricsRetentionTime) {
          this.performanceMetrics.delete(key);
        }
      }
    }
  }

  canMakeAICall(userId) {
    if (!this.config.enableAICallThrottling) return true;
    this.cleanupOldAICalls();
    const calls = this.aiCallHistory.get(userId) || [];
    return calls.length < this.config.aiCallThrottleLimit;
  }

  recordAICall(userId) {
    if (!this.config.enableAICallThrottling) return;
    this.cleanupOldAICalls();
    const calls = this.aiCallHistory.get(userId) || [];
    calls.push(Date.now());
    this.aiCallHistory.set(userId, calls);
  }

  cleanupOldAICalls() {
    const now = Date.now();
    const windowStart = now - this.config.aiCallThrottleWindow;
    for (const [userId, calls] of this.aiCallHistory) {
      const filteredCalls = calls.filter(timestamp => timestamp > windowStart);
      if (filteredCalls.length === 0) {
        this.aiCallHistory.delete(userId);
      } else {
        this.aiCallHistory.set(userId, filteredCalls);
      }
    }
  }

  getCachedData(key) {
    if (!this.config.enableDataCaching) return null;
    this.cleanupExpiredCache();
    const cachedItem = this.dataCache.get(key);
    return cachedItem ? cachedItem.data : null;
  }

  setCachedData(key, data) {
    if (!this.config.enableDataCaching) return;
    this.cleanupExpiredCache();
    if (this.dataCache.size >= this.config.maxCacheSize) {
      const oldestKey = this.dataCache.keys().next().value;
      this.dataCache.delete(oldestKey);
    }
    this.dataCache.set(key, { data, timestamp: Date.now() });
  }

  cleanupExpiredCache() {
    const now = Date.now();
    for (const [key, item] of this.dataCache) {
      if (now - item.timestamp > this.config.dataCacheDuration) {
        this.dataCache.delete(key);
      }
    }
  }

  getService(serviceName) {
    return this.services.get(serviceName);
  }

  async getSystemStatus() {
    return {
      initialized: this.initialized,
      health: this.systemHealth.get('current') || { overall: 'unknown' },
      services: Array.from(this.services.keys()),
      activeSessions: this.userSessions.size,
      globalContext: Array.from(this.globalContext.keys()),
      uptime: Date.now() - this.startupTime
    };
  }

  async destroy() {
    try {
      this.log('正在销毁 SOP 智能系统...');
      if (this.healthCheckInterval) clearInterval(this.healthCheckInterval);
      if (this.performanceMonitoringInterval) clearInterval(this.performanceMonitoringInterval);
      for (const [serviceName, service] of this.services) {
        try {
          if (service.destroy) await service.destroy();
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
    } catch (error) {
      this.error('销毁 SOP 智能系统失败:', error);
      throw error;
    }
  }

  log(...args) { console.log('[SOPIntelligenceSystem]', ...args); }
  error(...args) { console.error('[SOPIntelligenceSystem]', ...args); }

  get startupTime() {
    return this._startupTime || (this._startupTime = Date.now());
  }
}

let globalInstance = null;

export function getSOPIntelligenceSystem() {
  if (!globalInstance) {
    globalInstance = new SOPIntelligenceSystem();
  }
  return globalInstance;
}

export function destroySOPIntelligenceSystem() {
  if (globalInstance) {
    globalInstance.destroy();
    globalInstance = null;
  }
}
