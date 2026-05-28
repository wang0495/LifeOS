// 数据变更广播服务 — 向同用户的其他端推送变更通知

import { Server } from 'socket.io';

let io: Server | null = null;

export interface DataChangeInfo {
  type: 'update' | 'delete' | 'bulk';
  keys: string[];
  deletedKeys?: string[];
  timestamp: number;
}

export interface MessageReadInfo {
  messageIds: string[];
  readAt: number;
}

// 初始化，传入 Socket.IO Server 实例
export function initBroadcast(socketIo: Server): void {
  io = socketIo;
  console.log('[WS] 广播服务已初始化');
}

// 广播数据变更通知给同用户的所有连接
export function notifyDataChange(userId: string, info: DataChangeInfo): void {
  if (!io) return;
  const room = `user:${userId}`;
  io.to(room).emit('data:changed', info);
}

// 广播消息已读状态给同用户的其他连接
export function notifyMessageRead(userId: string, info: MessageReadInfo): void {
  if (!io) return;
  const room = `user:${userId}`;
  io.to(room).emit('message:read', info);
}
