import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// 连接状态枚举
export enum ConnectionStatus {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  ERROR = 'error',
}

// 连接配置类型
export interface ConnectionConfig {
  serverUrl: string;
  httpPort: number;
  wsPort: number;
  protocol: 'http' | 'https';
}

// 连接状态类型
export interface ConnectionState {
  status: ConnectionStatus;
  latency: number | null;
  error: string | null;
}

// Store状态类型
export interface ConnectionStore extends ConnectionConfig, ConnectionState {
  // 配置更新方法
  updateConfig: (config: Partial<ConnectionConfig>) => void;
  // 连接状态更新方法
  updateStatus: (status: Partial<ConnectionState>) => void;
  // 重置配置到默认值
  resetConfig: () => void;
  // 获取完整的HTTP URL
  getHttpUrl: () => string;
  // 获取完整的WebSocket URL
  getWsUrl: () => string;
  // 测试连接并更新状态
  testConnection: () => Promise<boolean>;
}

// 默认配置
const DEFAULT_CONFIG: ConnectionConfig = {
  serverUrl: 'localhost',
  httpPort: 3001,
  wsPort: 3002,
  protocol: 'http',
};

// 默认状态
const DEFAULT_STATE: ConnectionState = {
  status: ConnectionStatus.DISCONNECTED,
  latency: null,
  error: null,
};

// 创建连接配置store
export const useConnectionStore = create<ConnectionStore>()(
  persist(
    (set, get) => ({
      ...DEFAULT_CONFIG,
      ...DEFAULT_STATE,

      updateConfig: (config) => set(config),

      updateStatus: (status) => set(status),

      resetConfig: () =>
        set({
          ...DEFAULT_CONFIG,
          ...DEFAULT_STATE,
        }),

      getHttpUrl: () => {
        const { protocol, serverUrl, httpPort } = get();
        return `${protocol}://${serverUrl}:${httpPort}`;
      },

      getWsUrl: () => {
        const { protocol, serverUrl, httpPort, wsPort } = get();
        const wsProtocol = protocol === 'https' ? 'wss' : 'ws';
        const actualWsPort = wsPort || httpPort + 1;
        console.log('🌐 WebSocket URL生成:', {
          protocol,
          serverUrl,
          httpPort,
          wsPort,
          actualWsPort,
        });
        return `${wsProtocol}://${serverUrl}:${actualWsPort}`;
      },

      testConnection: async () => {
        const { getHttpUrl } = get();
        const url = getHttpUrl();
        
        try {
          console.log('🔍 测试连接:', url);
          const startTime = Date.now();
          
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 5000);
          
          const response = await fetch(`${url}/health`, {
            method: 'GET',
            signal: controller.signal,
          });
          
          clearTimeout(timeoutId);
          const latency = Date.now() - startTime;
          
          if (response.ok) {
            console.log('✅ 连接测试成功:', response.status);
            set({
              status: ConnectionStatus.CONNECTED,
              latency,
              error: null,
            });
            return true;
          } else {
            console.warn('⚠️ 连接测试响应异常:', response.status);
            set({
              status: ConnectionStatus.ERROR,
              latency,
              error: `服务器响应异常: ${response.status}`,
            });
            return false;
          }
        } catch (error) {
          console.error('❌ 连接测试失败:', error);
          const errorMessage = error instanceof Error ? error.message : '连接失败';
          set({
            status: ConnectionStatus.ERROR,
            latency: null,
            error: errorMessage,
          });
          return false;
        }
      },
    }),
    {
      name: 'sop-connection-config',
      version: 1,
      onRehydrateStorage: () => (state) => {
        if (state && state.httpPort === 3030) {
          console.log('🔄 检测到旧端口配置，自动更新为3001');
          state.httpPort = 3001;
          state.wsPort = 3002;
        }
        if (state) {
          console.log('🔄 连接配置已恢复:', state.getHttpUrl());
          state.testConnection();
        }
      },
    }
  )
);
