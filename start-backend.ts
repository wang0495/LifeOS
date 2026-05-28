#!/usr/bin/env tsx

// 后端启动脚本（Express + Socket.IO 共用端口）
import { createHTTPServerWithWS } from './server/index.ts';
import { PORT } from './server/config.ts';

const { httpServer: server } = createHTTPServerWithWS();

server.listen(PORT, () => {
  console.log(`Express + Socket.IO 已启动: http://localhost:${PORT}`);
  console.log(`WS 同步服务: ws://localhost:${PORT}`);
  console.log(`API地址: http://localhost:${PORT}/api`);
  console.log(`健康检查: http://localhost:${PORT}/health`);
});

// 处理优雅关闭
process.on('SIGINT', () => {
  console.log('\n正在关闭服务器...');
  server.close(() => {
    console.log('服务器已关闭');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  console.log('\n正在关闭服务器...');
  server.close(() => {
    console.log('服务器已关闭');
    process.exit(0);
  });
});
