// AceBaseServer配置测试
// 用于测试AceBaseServer的基本配置和功能

import { AceBaseServer } from 'acebase-server';
import fs from 'fs';
import path from 'path';

console.log('🚀 AceBaseServer配置测试启动...');

// 配置
const config = {
  dbname: 'sop_db',
  host: '0.0.0.0',
  port: 3031,
  path: './data/sop_acebase',
  logLevel: 'verbose' as const, // 使用允许的值'verbose'|'log'|'warn'|'error'
};

// 创建数据目录
const dataDir = './data';
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// 测试AceBaseServer配置
async function testAceBaseServer() {
  console.log('📋 配置信息:');
  console.log(`   - 数据库名: ${config.dbname}`);
  console.log(`   - 主机: ${config.host}`);
  console.log(`   - 端口: ${config.port}`);
  console.log(`   - 存储路径: ${config.path}`);
  console.log(`   - 日志级别: ${config.logLevel}`);

  try {
    // 创建AceBaseServer实例
    const server = new AceBaseServer(config.dbname, {
      host: config.host,
      port: config.port,
      path: config.path,
      logLevel: config.logLevel,
      // 添加详细的配置选项
      enableSocketIO: true,
      enableAuth: false,
      cors: {
        origin: '*',
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
      },
    });

    // 服务器就绪事件
    server.on('ready', () => {
      console.log(`✅ AceBaseServer已成功启动，监听端口 ${config.port}`);
      console.log(`🔗 WebSocket地址: ws://localhost:${config.port}`);
      console.log(`🌐 HTTP地址: http://localhost:${config.port}`);

      // 打印服务器配置
      console.log('\n📋 服务器配置:');
      console.log(`   - 启用WebSocket: true`);
      console.log(`   - 启用认证: false`);
      console.log(`   - CORS: 允许所有来源`);

      // 等待5秒后关闭服务器
      setTimeout(() => {
        console.log('\n⏹️  正在关闭AceBaseServer...');
        // AceBaseServer没有close方法，直接结束进程
        process.exit(0);
      }, 5000);
    });

    // 服务器错误事件
    server.on('error', (error) => {
      console.error('❌ AceBaseServer启动失败:', error);
      process.exit(1);
    });

    // 连接事件
    server.on('connect', (client) => {
      console.log(`📡 新客户端连接: ${client.id}`);
    });

    // 断开连接事件
    server.on('disconnect', (client) => {
      console.log(`📡 客户端断开连接: ${client.id}`);
    });
  } catch (error) {
    console.error('❌ 测试过程中发生错误:', error);
    process.exit(1);
  }
}

// 运行测试
testAceBaseServer();
