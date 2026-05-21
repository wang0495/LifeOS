#!/usr/bin/env tsx

// 后端启动脚本
import { createServer } from 'http';
import app from './src/server/index.ts';
import { PORT } from './src/server/config.ts';

const server = createServer(app);

server.listen(PORT, () => {
  console.log(`🚀 后端服务器已启动，监听端口 ${PORT}`);
  console.log(`🔗 API地址: http://localhost:${PORT}/api`);
  console.log(`💚 健康检查: http://localhost:${PORT}/health`);
});

// 处理优雅关闭
process.on('SIGINT', () => {
  console.log('\n📴 正在关闭服务器...');
  server.close(() => {
    console.log('✅ 服务器已关闭');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  console.log('\n📴 正在关闭服务器...');
  server.close(() => {
    console.log('✅ 服务器已关闭');
    process.exit(0);
  });
});
