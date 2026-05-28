import React, { createContext, useState, useEffect, ReactNode } from 'react';
import { User, AuthState, LoginRequest, RegisterRequest } from './types';
import { authService } from './AuthService';
import { sessionManager } from './SessionManager';
import { dataManager } from '../core/data/DataManager';
import { eventBus } from '../core/EventBus';
import { syncService } from '../services/syncService';
import { wsSyncClient } from '../services/wsSyncClient';
import { migrateToUserPrefix } from '../services/storageService';

// 认证上下文类型
interface AuthContextType {
  state: AuthState;
  login: (credentials: LoginRequest) => Promise<void>;
  register: (userData: RegisterRequest) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

// 创建认证上下文
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// 认证提供者组件
interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  // 初始状态
  const [state, setState] = useState<AuthState>({
    user: null,
    token: null,
    isAuthenticated: false,
    isLoading: true
  });

  // 初始化时检查用户登录状态
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const isAuthenticated = await authService.isAuthenticated();
        if (isAuthenticated) {
          try {
            const user = await authService.getCurrentUser();
            // 恢复会话时也执行数据迁移（旧数据可能还没迁移）
            if (user?.id) migrateToUserPrefix(user.id);

            // 恢复会话时启动同步和 WebSocket
            syncService.startAutoSync();
            const session = sessionManager.getSession();
            if (session?.token) {
              wsSyncClient.connect(session.token);
            }

            setState(prev => ({
              ...prev,
              user,
              isAuthenticated: true,
              isLoading: false
            }));
          } catch (userError) {
            console.error('获取用户信息失败，使用会话状态:', userError);
            // 即使获取用户信息失败，只要会话有效，就认为用户已登录
            setState(prev => ({
              ...prev,
              isAuthenticated: true,
              isLoading: false
            }));
          }
        } else {
          setState(prev => ({
            ...prev,
            isLoading: false
          }));
        }
      } catch (error) {
        console.error('初始化认证状态失败:', error);
        setState(prev => ({
          ...prev,
          isLoading: false
        }));
      }
    };

    initializeAuth();
  }, []);

  // 登录
  const login = async (credentials: LoginRequest) => {
    setState(prev => ({ ...prev, isLoading: true }));
    try {
      const response = await authService.login(credentials);
      setState({
        user: response.user,
        token: response.token,
        isAuthenticated: true,
        isLoading: false
      });
      
      // 更新DataManager的用户ID
      if (response.user?.id) {
        await dataManager.updateUserId(response.user.id);
        // 将无前缀的旧数据迁移到带用户前缀的新 key
        migrateToUserPrefix(response.user.id);
      }

      // 发布用户登录事件
      eventBus.emit('userLoggedIn', { user: response.user });

      // 启动数据同步（先从服务器拉取，再启动自动同步）
      try {
        await syncService.syncFromServer();
      } catch (syncErr) {
        console.warn('登录后从服务器拉取数据失败:', syncErr);
      }
      syncService.startAutoSync();

      // 启动 WebSocket 实时同步
      if (response.token) {
        wsSyncClient.connect(response.token);
      }
    } catch (error) {
      console.error('登录失败:', error);
      setState(prev => ({
        ...prev,
        isLoading: false
      }));
      throw error;
    }
  };
  
  // 注册
  const register = async (userData: RegisterRequest) => {
    setState(prev => ({ ...prev, isLoading: true }));
    try {
      const response = await authService.register(userData);
      setState({
        user: response.user,
        token: response.token,
        isAuthenticated: true,
        isLoading: false
      });
      
      // 更新DataManager的用户ID
      if (response.user?.id) {
        await dataManager.updateUserId(response.user.id);
        // 将无前缀的旧数据迁移到带用户前缀的新 key
        migrateToUserPrefix(response.user.id);
      }

      // 发布用户登录事件
      eventBus.emit('userLoggedIn', { user: response.user });

      // 启动数据同步（先从服务器拉取，再启动自动同步）
      try {
        await syncService.syncFromServer();
      } catch (syncErr) {
        console.warn('注册后从服务器拉取数据失败:', syncErr);
      }
      syncService.startAutoSync();

      // 启动 WebSocket 实时同步
      if (response.token) {
        wsSyncClient.connect(response.token);
      }
    } catch (error) {
      console.error('注册失败', error);
      setState(prev => ({
        ...prev,
        isLoading: false
      }));
      throw error;
    }
  };
  
  // 登出
  const logout = () => {
    authService.logout();
    
    // 停止自动同步
    syncService.stopAutoSync();
    
    // 发布用户登出事件
    eventBus.emit('userLoggedOut');
    
    setState({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false
    });
    
    // 更新DataManager的用户ID为null
    dataManager.updateUserId(null);
  };

  // 刷新用户信息
  const refreshUser = async () => {
    try {
      const user = await authService.getCurrentUser();
      setState(prev => ({
        ...prev,
        user
      }));
    } catch (error) {
      console.error('刷新用户信息失败:', error);
      throw error;
    }
  };

  // 上下文值
  const contextValue: AuthContextType = {
    state,
    login,
    register,
    logout,
    refreshUser
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

// 导出认证上下文
export default AuthContext;
