// 服务器配置文件

export const PORT = parseInt(process.env.PORT || '3001', 10);

export const DATABASE_CONFIG = {
  type: 'sqlite',
  database: process.env.DATABASE_PATH || './data/sop.db',
};

export const JWT_CONFIG = {
  secret: process.env.JWT_SECRET || 'your-secret-key',
  expiresIn: process.env.JWT_EXPIRES_IN || '7d',
};

export const CORS_CONFIG = {
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true,
};

export const SYNC_CONFIG = {
  enabled: process.env.SYNC_ENABLED === 'true',
  interval: parseInt(process.env.SYNC_INTERVAL || '30000', 10),
};

export const API_PREFIX = '/api';

export const CONFIG = {
  environment: process.env.NODE_ENV || 'development',
  debug: process.env.DEBUG === 'true',
};

export const unifiedConfigManager = {
  getConfig: () => ({
    port: PORT,
    database: DATABASE_CONFIG,
    jwt: JWT_CONFIG,
    cors: CORS_CONFIG,
    sync: SYNC_CONFIG,
    api: API_PREFIX,
  }),
  updateConfig: (config: any) => {
    console.log('Config updated:', config);
  },
};