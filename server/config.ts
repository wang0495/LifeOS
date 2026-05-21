// 服务器配置文件
import { randomBytes } from 'crypto';

// 服务器端口
export const PORT = Number(process.env.PORT) || 3030;

// 数据库配置
export const DATABASE_CONFIG = {
  path: './data/sop.db',
  sync: true, // 启用数据同步
  // AceBase配置
  acebase: {
    enabled: true, // 启用AceBase服务器
    port: PORT + 1, // 使用不同端口避免冲突
    storagePath: './data/sop_acebase',
    logLevel: 'error',
    auth: {
      enabled: false
    }
  }
};

/**
 * 生成随机JWT密钥（仅在未配置环境变量时使用）
 * 生成32字节（256位）的随机密钥，转换为十六进制字符串
 */
const generateRandomSecret = (): string => {
  return randomBytes(32).toString('hex');
};

// JWT密钥 - 从环境变量读取，如果未设置则生成随机密钥并警告
const jwtSecret = process.env.JWT_SECRET || generateRandomSecret();
if (!process.env.JWT_SECRET) {
  console.warn('⚠️ 警告: 未设置 JWT_SECRET 环境变量，使用随机密钥（服务重启后所有已颁发的令牌将失效）');
  console.warn('⚠️ 建议: 在生产环境中设置 JWT_SECRET 环境变量以保持令牌持久性');
}

// JWT配置
export const JWT_CONFIG = {
  secret: jwtSecret,
  expiresIn: '30d',
  refreshExpiresIn: '90d',
};

/**
 * 解析CORS允许的来源列表
 * 优先从环境变量读取，支持逗号分隔的多个来源
 * 默认仅允许本地开发地址
 */
const parseCorsOrigins = (): string[] => {
  if (process.env.CORS_ORIGINS) {
    return process.env.CORS_ORIGINS.split(',').map(s => s.trim()).filter(Boolean);
  }
  // 默认仅允许本地开发地址
  return ['http://localhost:5173', 'http://localhost:3000'];
};

// CORS配置 - 使用白名单模式替代通配符
export const CORS_CONFIG = {
  origin: parseCorsOrigins(),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

// 数据同步配置
export const SYNC_CONFIG = {
  enabled: true,
  interval: 60 * 1000, // 1分钟
  batchSize: 100,
};

// API路径前缀
export const API_PREFIX = '/api';

// AceBase客户端配置
export const ACEBASE_CLIENT_CONFIG = {
  url: `ws://localhost:${PORT + 1}`,
  retryDelay: 1000,
  maxRetries: 5,
  offlineMode: true
};
