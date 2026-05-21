/**
 * 统一配置管理器
 * 基于zod实现配置验证，支持从环境变量加载配置
 */
import { z } from 'zod';

// 浏览器环境检测
const isBrowser = typeof window !== 'undefined';

// 从环境获取变量
const getEnvVars = () => {
  if (isBrowser) {
    // 浏览器环境
    console.log('[UnifiedConfigManager] 浏览器环境变量:', {
      VITE_AI_SILICONFLOW_API_KEY: import.meta.env.VITE_AI_SILICONFLOW_API_KEY ? '已设置' : '未设置',
      VITE_AI_SILICONFLOW_API_URL: import.meta.env.VITE_AI_SILICONFLOW_API_URL,
      AI_SILICONFLOW_API_KEY: import.meta.env.AI_SILICONFLOW_API_KEY ? '已设置' : '未设置',
      AI_SILICONFLOW_API_URL: import.meta.env.AI_SILICONFLOW_API_URL
    });
    return import.meta.env || {};
  } else {
    // Node.js环境
    console.log('[UnifiedConfigManager] Node.js环境变量:', {
      VITE_AI_SILICONFLOW_API_KEY: process.env.VITE_AI_SILICONFLOW_API_KEY ? '已设置' : '未设置',
      VITE_AI_SILICONFLOW_API_URL: process.env.VITE_AI_SILICONFLOW_API_URL,
      AI_SILICONFLOW_API_KEY: process.env.AI_SILICONFLOW_API_KEY ? '已设置' : '未设置',
      AI_SILICONFLOW_API_URL: process.env.AI_SILICONFLOW_API_URL
    });
    return process.env || {};
  }
};

// 使用zod定义配置schema
const configSchema = z.object({
  // 通用配置
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  VITE_PORT: z.coerce.number().int().min(1).max(65535).optional(),

  // 日志配置
  LOG_ENABLED: z.boolean().default(true),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  LOG_FORMAT: z.enum(['json', 'text']).default('json'),

  // JWT配置
  JWT_SECRET: z.string().default('your-secret-key-here'),
  JWT_EXPIRES_IN: z.string().default('30d'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('90d'),

  // 数据库配置
  DB_PATH: z.string().default('./data/sop.db'),
  DB_SYNC: z.boolean().default(true),

  // CORS配置
  CORS_ORIGIN: z.string().default('*'),

  // 数据同步配置
  SYNC_ENABLED: z.boolean().default(true),
  SYNC_INTERVAL: z.coerce.number().int().min(0).default(60 * 1000),
  SYNC_BATCH_SIZE: z.coerce.number().int().min(1).default(100),

  // API配置
  API_PREFIX: z.string().default('/api'),

  // AI配置
  AI_ENABLED: z.boolean().default(true),
  AI_DEFAULT_MODEL: z.string().default('THUDM/GLM-4.1V-9B-Thinking'),
  AI_API_BASE_URL: z.string().default('http://localhost:11434'),
  AI_API_KEY: z.string().default(''),
  AI_MODEL_MAX_TOKENS: z.coerce.number().int().min(1).default(4096),
  AI_MODEL_TEMPERATURE: z.coerce.number().min(0).max(1).default(0.7),
  AI_MODEL_TOP_P: z.coerce.number().min(0).max(1).default(0.9),
  AI_SILICONFLOW_API_URL: z.string().default('https://api.siliconflow.cn/v1'),
  AI_SILICONFLOW_API_KEY: z.string().default(''),
  VITE_AI_SILICONFLOW_API_KEY: z.string().default(''),
  // AI日志配置
  AI_LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  AI_LOG_DETAILED: z.boolean().default(true),
  AI_LOG_REQUEST: z.boolean().default(true),
  AI_LOG_RESPONSE: z.boolean().default(true),
});

// 加载环境变量
const envVars = getEnvVars();

// 解析配置
let parsedConfig;
try {
  parsedConfig = configSchema.parse(envVars);
  console.log('✅ [UnifiedConfigManager] 配置解析成功');
} catch (error) {
  if (error instanceof z.ZodError) {
    console.error('❌ [UnifiedConfigManager] 配置解析失败:', error.errors.map(err => err.message).join(', '));
  } else {
    console.error('❌ [UnifiedConfigManager] 配置解析失败:', error);
  }
  // 使用默认配置
  parsedConfig = configSchema.parse({});
  console.log('📋 [UnifiedConfigManager] 使用默认配置');
}

// 计算动态配置
const port = parsedConfig.VITE_PORT || parsedConfig.PORT;

console.log('🔢 [UnifiedConfigManager] 端口计算:', { 
  vitePort: parsedConfig.VITE_PORT,
  defaultPort: parsedConfig.PORT,
  finalPort: port 
});

// 合并最终配置
const finalConfig = {
  ...parsedConfig,
  PORT: port, // 使用计算后的端口
  isBrowser, // 添加环境标识
};

console.log('📋 [UnifiedConfigManager] 最终配置:', finalConfig);

// 导出配置
export const CONFIG = finalConfig;

// 服务器端口
export const PORT = finalConfig.PORT;

// 数据库配置
export const DATABASE_CONFIG = {
  path: finalConfig.DB_PATH,
  sync: finalConfig.DB_SYNC,
};

// JWT配置
export const JWT_CONFIG = {
  secret: finalConfig.JWT_SECRET,
  expiresIn: finalConfig.JWT_EXPIRES_IN,
  refreshExpiresIn: finalConfig.JWT_REFRESH_EXPIRES_IN,
};

// CORS配置
export const CORS_CONFIG = {
  origin: finalConfig.CORS_ORIGIN,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

// 数据同步配置
export const SYNC_CONFIG = {
  enabled: finalConfig.SYNC_ENABLED,
  interval: finalConfig.SYNC_INTERVAL,
  batchSize: finalConfig.SYNC_BATCH_SIZE,
};

// API配置
export const API_PREFIX = finalConfig.API_PREFIX;



// AI配置
export const AI_CONFIG = {
  enabled: finalConfig.AI_ENABLED,
  defaultModel: finalConfig.AI_DEFAULT_MODEL,
  apiBaseUrl: finalConfig.AI_API_BASE_URL,
  apiKey: finalConfig.AI_API_KEY,
  modelMaxTokens: finalConfig.AI_MODEL_MAX_TOKENS,
  modelTemperature: finalConfig.AI_MODEL_TEMPERATURE,
  modelTopP: finalConfig.AI_MODEL_TOP_P,
  siliconflowApiUrl: finalConfig.AI_SILICONFLOW_API_URL,
  siliconflowApiKey: finalConfig.VITE_AI_SILICONFLOW_API_KEY || finalConfig.AI_SILICONFLOW_API_KEY,
  // AI日志配置
  logLevel: finalConfig.AI_LOG_LEVEL,
  logDetailed: finalConfig.AI_LOG_DETAILED,
  logRequest: finalConfig.AI_LOG_REQUEST,
  logResponse: finalConfig.AI_LOG_RESPONSE,
};

// 日志配置
export const LOG_CONFIG = {
  enabled: finalConfig.LOG_ENABLED,
  level: finalConfig.LOG_LEVEL,
  format: finalConfig.LOG_FORMAT,
};

/**
 * 配置管理器类
 * 提供配置的获取、更新、监听等功能
 */
export class UnifiedConfigManager {
  private static instance: UnifiedConfigManager;
  private config: typeof finalConfig;
  private listeners: Map<string, Array<(newConfig: typeof finalConfig, oldConfig: typeof finalConfig) => void>>;

  private constructor() {
    this.config = { ...finalConfig };
    this.listeners = new Map();
  }

  static getInstance(): UnifiedConfigManager {
    if (!UnifiedConfigManager.instance) {
      UnifiedConfigManager.instance = new UnifiedConfigManager();
    }
    return UnifiedConfigManager.instance;
  }

  /**
   * 获取配置
   * @param key 配置键（可选）
   * @returns 配置值
   */
  get<T = any>(key?: string): T {
    if (!key) {
      return this.config as T;
    }
    return (this.config as any)[key] as T;
  }

  /**
   * 更新配置
   * @param key 配置键或完整配置对象
   * @param value 配置值
   */
  set(key: string | Partial<typeof finalConfig>, value?: any): void {
    const oldConfig = { ...this.config };

    if (typeof key === 'object' && value === undefined) {
      // 更新多个配置项
      this.config = { ...this.config, ...key };
    } else {
      // 更新单个配置项
      (this.config as any)[key as string] = value;
    }

    // 触发配置变更事件
    this.emitChange(this.config, oldConfig);
  }

  /**
   * 监听配置变更
   * @param listener 监听器函数
   * @returns 取消监听函数
   */
  onChange(listener: (newConfig: typeof finalConfig, oldConfig: typeof finalConfig) => void): () => void {
    const listeners = this.listeners.get('*') || [];
    listeners.push(listener);
    this.listeners.set('*', listeners);

    return () => {
      const currentListeners = this.listeners.get('*') || [];
      this.listeners.set(
        '*',
        currentListeners.filter((l) => l !== listener)
      );
    };
  }

  /**
   * 触发配置变更事件
   * @param newConfig 新配置
   * @param oldConfig 旧配置
   */
  private emitChange(newConfig: typeof finalConfig, oldConfig: typeof finalConfig): void {
    const listeners = this.listeners.get('*') || [];
    listeners.forEach((listener) => {
      try {
        listener(newConfig, oldConfig);
      } catch (error) {
        console.error('[UnifiedConfigManager] 配置变更监听器执行失败:', error);
      }
    });
  }

  /**
   * 重置配置为默认值
   */
  reset(): void {
    const oldConfig = { ...this.config };
    this.config = { ...finalConfig };
    this.emitChange(this.config, oldConfig);
  }
}

// 创建全局实例
export const unifiedConfigManager = UnifiedConfigManager.getInstance();