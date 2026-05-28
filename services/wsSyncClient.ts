// WebSocket 实时同步客户端 — 接收服务端数据变更推送

import { io, Socket } from 'socket.io-client';
import { syncService } from './syncService';
import { saveData, getData } from './storageService';

class WSSyncClient {
  private socket: Socket | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;

  connect(token: string): void {
    // 已连接则跳过
    if (this.socket?.connected) return;

    this.socket = io('/lifeos', {
      path: '/lifeos/socket.io',
      transports: ['websocket', 'polling'],
      transports: ['websocket'],
      auth: { token: `Bearer ${token}` },
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 30000,
      reconnectionAttempts: Infinity,
    });

    this.socket.on('connect', () => {
      console.log('[WS] 已连接, socketId:', this.socket?.id);
      // 重连后触发一次增量同步，追赶离线期间的数据
      this.debouncedSync();
    });

    this.socket.on('data:changed', () => {
      // 收到推送，300ms 防抖后触发增量拉取
      this.debouncedSync();
    });

    // 消息已读状态即时更新（不等增量同步）
    this.socket.on('message:read', (info: { messageIds: string[]; readAt: number }) => {
      this.handleMessageRead(info);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('[WS] 已断开, 原因:', reason, '— 轮询兜底生效');
    });

    this.socket.on('connect_error', (err) => {
      console.warn('[WS] 连接失败:', err.message);
    });
  }

  disconnect(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.socket?.disconnect();
    this.socket = null;
  }

  get connected(): boolean {
    return this.socket?.connected ?? false;
  }

  private debouncedSync(): void {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      syncService.syncFromServer();
    }, 300);
  }

  // 消息已读状态即时更新 — 直接修改本地 socialMessages 数据
  private async handleMessageRead(info: { messageIds: string[]; readAt: number }): Promise<void> {
    try {
      const messages = await getData<any[]>('socialMessages', []);
      if (!Array.isArray(messages)) return;

      const idSet = new Set(info.messageIds);
      let changed = false;
      for (const msg of messages) {
        if (idSet.has(msg.id) && !msg.read) {
          msg.read = true;
          msg.readAt = info.readAt;
          changed = true;
        }
      }

      if (changed) {
        await saveData('socialMessages', messages);
        console.log(`[WS] 消息已读状态更新: ${info.messageIds.length} 条`);
      }
    } catch (err) {
      console.warn('[WS] 消息已读状态更新失败:', err);
    }
  }
}

export const wsSyncClient = new WSSyncClient();
