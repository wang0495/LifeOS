// 简单WebSocket服务器测试
// 用于测试基本的WebSocket服务器功能

import http from 'http';
import { Server } from 'socket.io';

const PORT = 3033;
console.log(`🚀 简单WebSocket服务器测试启动，监听端口 ${PORT}`);

// 创建HTTP服务器
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('简单WebSocket服务器\n');
});

// 创建Socket.IO服务器
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

// 监听连接事件
io.on('connection', (socket) => {
  console.log(`📡 客户端已连接: ${socket.id}`);

  // 发送欢迎消息
  socket.emit('welcome', 'Hello from simple WebSocket server!');

  // 监听消息
  socket.on('message', (data) => {
    console.log(`📨 收到消息: ${data}`);
    socket.emit('reply', `服务器已收到: ${data}`);
  });

  // 监听断开连接
  socket.on('disconnect', () => {
    console.log(`📡 客户端已断开: ${socket.id}`);
  });
});

// 启动服务器
server.listen(PORT, () => {
  console.log(`✅ 简单WebSocket服务器已启动，监听端口 ${PORT}`);
  console.log(`🌐 HTTP地址: http://localhost:${PORT}`);
  console.log(`🔗 WebSocket地址: ws://localhost:${PORT}`);
  console.log('📝 测试方法:');
  console.log(`   - 使用wscat测试: wscat -c ws://localhost:${PORT}`);
  console.log(`   - 发送消息: 在wscat中输入任意消息`);
});
