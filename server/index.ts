// 服务器入口文件

import express from 'express';
import cors from 'cors';
import { PORT, CORS_CONFIG, API_PREFIX, DATABASE_CONFIG } from './config';
import authRoutes from './routes/auth';
import dataRoutes from './routes/data';
import logsRoutes from './routes/logs';
import apiLogger from './middleware/apiLogger.js';
import { AceBaseServer } from 'acebase-server';

// 创建数据目录
import fs from 'fs';
import path from 'path';

const dataDir = './data';
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// 创建Express应用
const app = express();

// 配置中间件
app.use(cors(CORS_CONFIG));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(apiLogger);

// 配置路由
app.use(`${API_PREFIX}/auth`, authRoutes);
app.use(`${API_PREFIX}/data`, dataRoutes);
app.use(`${API_PREFIX}/logs`, logsRoutes);

// 健康检查路由
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// 启动AceBase服务器（用于云同步）
let acebaseServer: AceBaseServer | null = null;
if (DATABASE_CONFIG.sync) {
  try {
    console.log('🚀 正在启动AceBase服务器...');
    
    // 创建AceBase存储目录
    const acebaseDir = path.dirname(DATABASE_CONFIG.acebase.storagePath);
    if (!fs.existsSync(acebaseDir)) {
      fs.mkdirSync(acebaseDir, { recursive: true });
    }
    
    // 初始化AceBaseServer，使用配置中的参数
    acebaseServer = new AceBaseServer('sop_db', {
      host: '0.0.0.0',
      port: DATABASE_CONFIG.acebase.port,
      path: DATABASE_CONFIG.acebase.storagePath.replace('.db', ''), // 移除.db后缀
      logLevel: DATABASE_CONFIG.acebase.logLevel as any
    });
    
    acebaseServer.on('ready', () => {
      console.log(`✅ AceBase服务器已启动，监听端口 ${DATABASE_CONFIG.acebase.port}`);
      console.log(`🔗 AceBase WebSocket地址: ws://localhost:${DATABASE_CONFIG.acebase.port}`);
      console.log(`🌐 AceBase HTTP地址: http://localhost:${DATABASE_CONFIG.acebase.port}`);
    });
    
    acebaseServer.on('error', (error) => {
      console.error('❌ AceBase服务器启动失败:', error);
    });
  } catch (error) {
    console.error('❌ AceBase服务器初始化失败:', error);
  }
}

// 导出应用（用于测试和启动脚本）
export default app;
