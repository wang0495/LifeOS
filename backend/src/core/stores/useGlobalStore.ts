import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// 全局状态类型定义
export interface GlobalState {
  // 应用状态
  isLoading: boolean;
  activeTab: string;
  theme: 'light' | 'dark' | 'system';
  language: 'zh' | 'en';

  // 用户状态
  isLoggedIn: boolean;
  userId: string | null;
  username: string | null;

  // UI状态
  showSidebar: boolean;
  showNotification: boolean;
  notificationMessage: string;
  notificationType: 'success' | 'error' | 'warning' | 'info';

  // 配置状态
  autoSave: boolean;
  syncInterval: number;

  // 方法
  setLoading: (isLoading: boolean) => void;
  setActiveTab: (tab: string) => void;
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  setLanguage: (language: 'zh' | 'en') => void;
  setLoggedIn: (isLoggedIn: boolean) => void;
  setUserInfo: (userId: string | null, username: string | null) => void;
  toggleSidebar: () => void;
  showNotification: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
  hideNotification: () => void;
  setAutoSave: (autoSave: boolean) => void;
  setSyncInterval: (interval: number) => void;
  resetState: () => void;
}

// 创建全局状态store
export const useGlobalStore = create<GlobalState>()(
  persist(
    (set) => ({
      // 初始状态
      isLoading: false,
      activeTab: 'dashboard',
      theme: 'system',
      language: 'zh',
      isLoggedIn: false,
      userId: null,
      username: null,
      showSidebar: true,
      showNotification: false,
      notificationMessage: '',
      notificationType: 'info',
      autoSave: true,
      syncInterval: 60000,

      // 方法实现
      setLoading: (isLoading) => set({ isLoading }),
      setActiveTab: (activeTab) => set({ activeTab }),
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
      setLoggedIn: (isLoggedIn) => set({ isLoggedIn }),
      setUserInfo: (userId, username) => set({ userId, username }),
      toggleSidebar: () => set((state) => ({ showSidebar: !state.showSidebar })),
      showNotification: (message, type) =>
        set({ showNotification: true, notificationMessage: message, notificationType: type }),
      hideNotification: () => set({ showNotification: false, notificationMessage: '', notificationType: 'info' }),
      setAutoSave: (autoSave) => set({ autoSave }),
      setSyncInterval: (syncInterval) => set({ syncInterval }),
      resetState: () =>
        set({
          isLoading: false,
          activeTab: 'dashboard',
          theme: 'system',
          language: 'zh',
          isLoggedIn: false,
          userId: null,
          username: null,
          showSidebar: true,
          showNotification: false,
          notificationMessage: '',
          notificationType: 'info',
          autoSave: true,
          syncInterval: 60000,
        }),
    }),
    {
      name: 'sop-global-state',
      version: 1,
    }
  )
);
