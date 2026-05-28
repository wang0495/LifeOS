// Socket.IO 同步服务 — 实时数据变更推送

import { Server } from 'socket.io';
import { verifyToken } from '../utils/authUtils';
import { CORS_CONFIG } from '../config';

export function createSyncSocketServer(httpServer: any): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: CORS_CONFIG.origin,
      credentials: CORS_CONFIG.credentials,
      methods: CORS_CONFIG.methods,
    },
    transports: ['websocket', 'polling'],
  });

  // JWT 认证中间件
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('未提供认证令牌'));
    }
    const bareToken = token.replace('Bearer ', '');
    const payload = verifyToken(bareToken);
    if (!payload) {
      return next(new Error('认证失败'));
    }
    socket.data.userId = payload.userId;
    next();
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;
    const room = `user:${userId}`;
    socket.join(room);

    console.log(`[WS] 客户端已连接: ${socket.id}, 用户: ${userId}, room: ${room}`);

    socket.on('disconnect', (reason) => {
      socket.leave(room);
      console.log(`[WS] 客户端已断开: ${socket.id}, 用户: ${userId}, 原因: ${reason}`);
    });
  });

  console.log('[WS] Socket.IO 同步服务已初始化');
  return io;
}
