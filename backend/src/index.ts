// 服务器入口文件

import express from 'express';
import cors from 'cors';
import { PORT, CORS_CONFIG, API_PREFIX } from './config';
import authRoutes from './routes/auth';
import dataRoutes from './routes/data';
import logsRoutes from './routes/logs';
import monitorRoutes from './routes/monitor';
import clearDatabaseRoutes from './routes/clearDatabase';
import siliconflowRoutes from './routes/siliconflow';
import websearchRoutes from './routes/websearch';
import { apiLogger } from './middleware/apiLogger';
import { notFoundMiddleware, errorMiddleware } from './middleware/error.middleware';
import { successResponse } from './utils/response.utils';


// 创建数据目录
import fs from 'fs';
import path from 'path';

// 确保数据目录存在
const dataDir = path.join(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
  console.log(`✅ 创建数据目录: ${dataDir}`);
}

// 创建Express应用
const app = express();

// 配置中间件
app.use(cors(CORS_CONFIG));
// 增加请求体大小限制，解决PayloadTooLargeError
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));
app.use(apiLogger);

// 配置路由
app.use(`${API_PREFIX}/auth`, authRoutes);
app.use(`${API_PREFIX}/data`, dataRoutes);
app.use(`${API_PREFIX}/logs`, logsRoutes);
app.use(`${API_PREFIX}/monitor`, monitorRoutes);
app.use(`${API_PREFIX}/database`, clearDatabaseRoutes);
app.use(`${API_PREFIX}/siliconflow`, siliconflowRoutes);
app.use(`${API_PREFIX}/websearch`, websearchRoutes);

// 健康检查路由
app.get('/health', (req, res) => {
  res.json(
    successResponse(
      {
        status: 'ok',
        timestamp: Date.now(),
        version: '1.0.0',
      },
      '服务正常'
    )
  );
});

// 详细健康检查路由
app.get('/health/detailed', (req, res) => {
  res.json(
    successResponse(
      {
        status: 'ok',
        timestamp: Date.now(),
        version: '1.0.0',
        database: {
          status: 'sqlite-enabled',
          initialized: true,
        },
      },
      '详细健康检查'
    )
  );
});

// 错误处理中间件
app.use(notFoundMiddleware);
app.use(errorMiddleware);



// 导出应用（用于测试和启动脚本）
export default app;
