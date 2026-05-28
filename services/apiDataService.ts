// API 数据服务 — API 后端同步层
// 职责单一：只负责跟后端 API 通信
// localStorage 的读写（含用户数据隔离前缀）由 storageService.ts 统一管理

import { getLocalStorageItem } from './storageService';
// 注意：不 import setLocalStorageItem / removeLocalStorageItem，避免循环调用

const API_BASE_URL = '/lifeos/api/data';

// 获取当前 token
const getToken = (): string | null => {
  try {
    const sessionStr = localStorage.getItem('sop-session');
    if (sessionStr) {
      const session = JSON.parse(sessionStr);
      return session?.token || null;
    }
  } catch { /* ignore */ }
  return null;
};

// API 请求封装
const apiRequest = async <T>(endpoint: string, options: RequestInit = {}): Promise<T | null> => {
  const token = getToken();
  if (!token) return null;

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...options.headers,
    },
  });

  if (response.status === 401) {
    // Token 过期，清除会话
    console.warn('[ApiDataService] Token 过期，需要重新登录');
    localStorage.removeItem('sop-session');
    return null;
  }

  if (!response.ok) {
    console.warn(`[ApiDataService] API 请求失败: ${response.status}`);
    return null;
  }

  return response.json();
};

// 获取数据 — 先查缓存，未命中则调 API
export const apiGet = async <T>(key: string, defaultValue: T): Promise<T> => {
  // 1. 先查 localStorage 缓存（走 storageService 的用户前缀逻辑）
  const cached = getLocalStorageItem<T | null>(key, null);
  if (cached !== null) return cached;

  // 2. 缓存未命中，调 API
  try {
    const result = await apiRequest<{ success: boolean; data: any }>(`/get/${encodeURIComponent(key)}`);
    if (result?.success && result.data !== undefined && result.data !== null) {
      // 写入缓存：直接用带用户前缀的 key 写 localStorage，不回调 apiSet
      try {
        const sessionStr = localStorage.getItem('sop-session');
        let prefix = '';
        if (sessionStr) {
          const session = JSON.parse(sessionStr);
          if (session?.userId) prefix = `user-${session.userId}-`;
        }
        localStorage.setItem(prefix + key, JSON.stringify(result.data));
      } catch { /* ignore */ }
      return result.data as T;
    }
  } catch (err) {
    console.warn(`[ApiDataService] 获取 ${key} 失败:`, err);
  }

  return defaultValue;
};

// 保存数据 — localStorage 已由调用方（setLocalStorageItem）写入，
// 这里只负责同步到 API 后端，不再操作 localStorage（避免绕过用户数据隔离前缀）
export const apiSet = (key: string, value: any): void => {
  apiRequest('/save', {
    method: 'POST',
    body: JSON.stringify({ key, value }),
  }).catch(err => {
    console.warn(`[ApiDataService] 保存 ${key} 到 API 失败:`, err);
  });
};

// 删除数据 — localStorage 已由调用方（removeLocalStorageItem）删除，
// 这里只负责同步到 API 后端
export const apiRemove = (key: string): void => {
  apiRequest(`/delete/${encodeURIComponent(key)}`, {
    method: 'DELETE',
  }).catch(err => {
    console.warn(`[ApiDataService] 删除 ${key} 从 API 失败:`, err);
  });
};

// 批量保存 — 用于数据迁移
export const apiBulkSave = async (data: Record<string, any>): Promise<boolean> => {
  try {
    const result = await apiRequest<{ success: boolean }>('/bulk-save', {
      method: 'POST',
      body: JSON.stringify({ data }),
    });
    return result?.success === true;
  } catch {
    return false;
  }
};

// 从服务器全量拉取 — 用于登录后的初始同步
export const apiPullAll = async (): Promise<Record<string, any> | null> => {
  try {
    const result = await apiRequest<{ success: boolean; data: Record<string, any> }>('/all');
    return result?.data || null;
  } catch {
    return null;
  }
};
