// 数据同步服务

import { sessionManager } from '../auth/SessionManager';
import { saveData, getData, getAllData, removeData, setLocalStorageItem, getLocalStorageItem } from './storageService';
import { BaseDataItem } from '../core/data/types';
import { UnifiedDataService } from '../core/unified/UnifiedDataService';
import { dataManager } from '../core/data/DataManager';
import { wsSyncClient } from './wsSyncClient';

// API基础URL
const API_BASE_URL = '/lifeos/api';

// 同步状态类型
export type SyncStatus = 'idle' | 'syncing' | 'success' | 'error' | 'conflict';

// 同步结果接口
export interface SyncResult {
  success: boolean;
  syncedItems: number;
  updatedItems: number;
  conflictItems: number;
  failedItems: number;
  message: string;
  timestamp: number;
}

// 同步统计信息
export interface SyncStats {
  totalSyncs: number;
  successfulSyncs: number;
  failedSyncs: number;
  lastSyncTime: number | null;
  lastSyncResult: SyncResult | null;
}

// 同步配置接口
export interface SyncConfig {
  autoSync: boolean;
  syncInterval: number; // 毫秒
  syncOnLogin: boolean;
  syncOnDataChange: boolean;
  conflictResolution: 'server_wins' | 'client_wins' | 'manual';
}

// 数据同步服务

// 缓存项接口
interface CacheItem {
  data: any;
  timestamp: number;
  expiresAt: number;
}

// 缓存配置
const CACHE_CONFIG = {
  defaultExpiration: 5 * 60 * 1000, // 默认5分钟
  maxItems: 50 // 最大缓存项数量
};

export class SyncService {
  private syncInterval: number | null = null;
  private isSyncing = false;
  private syncStatus: SyncStatus = 'idle';
  private syncStats: SyncStats = {
    totalSyncs: 0,
    successfulSyncs: 0,
    failedSyncs: 0,
    lastSyncTime: null,
    lastSyncResult: null
  };
  // 上次同步时间戳，用于增量同步
  private lastSyncTimestamp: number = 0;
  // 删除的键列表，用于跟踪需要同步到服务器的删除操作
  private deletedKeys: Set<string> = new Set();
  private syncConfig: SyncConfig = {
    autoSync: true,
    syncInterval: 60 * 1000, // 默认1分钟
    syncOnLogin: true,
    syncOnDataChange: true,
    conflictResolution: 'server_wins'
  };
  private dataChangeHandlers: Array<() => void> = [];
  private syncListeners: Array<(status: SyncStatus, result?: SyncResult) => void> = [];
  // 添加缓存机制，减少重复的API调用和数据处理
  private cache: Map<string, CacheItem> = new Map();
  // 缓存清理定时器引用
  private cacheCleanupTimer: ReturnType<typeof setInterval> | null = null;
  // 防抖定时器引用
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;

  // 构造函数，初始化上次同步时间戳
  constructor() {
    this.loadLastSyncTimestamp();
    // 从本地存储加载删除的键列表
    this.loadDeletedKeys();
    // 监听数据变更事件
    this.setupDataChangeListeners();
    // 初始化缓存
    this.setupCacheCleanup();
  }

  // 设置缓存清理定时器
  private setupCacheCleanup(): void {
    // 每10分钟清理一次过期缓存
    this.cacheCleanupTimer = setInterval(() => {
      this.cleanupCache();
    }, 10 * 60 * 1000);
  }

  // 清理过期缓存
  private cleanupCache(): void {
    const now = Date.now();
    let removedCount = 0;
    
    for (const [key, item] of this.cache.entries()) {
      if (item.expiresAt < now) {
        this.cache.delete(key);
        removedCount++;
      }
    }
    
    // 如果缓存项数量超过最大值，删除最旧的项
    while (this.cache.size > CACHE_CONFIG.maxItems) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
      removedCount++;
    }
    
    if (removedCount > 0) {
      console.log(`📝 [缓存管理] 清理了 ${removedCount} 个过期或多余的缓存项`);
    }
  }

  // 添加缓存项
  private setCache(key: string, data: any, expiration: number = CACHE_CONFIG.defaultExpiration): void {
    const now = Date.now();
    this.cache.set(key, {
      data,
      timestamp: now,
      expiresAt: now + expiration
    });
    console.log(`📝 [缓存管理] 添加缓存项: ${key}`);
  }

  // 获取缓存项
  private getCache(key: string): any | null {
    const item = this.cache.get(key);
    if (!item) {
      return null;
    }
    
    // 检查缓存是否过期
    if (item.expiresAt < Date.now()) {
      this.cache.delete(key);
      console.log(`📝 [缓存管理] 缓存项已过期: ${key}`);
      return null;
    }
    
    console.log(`📝 [缓存管理] 命中缓存项: ${key}`);
    return item.data;
  }

  // 清除缓存项
  private clearCache(key?: string): void {
    if (key) {
      this.cache.delete(key);
      console.log(`📝 [缓存管理] 清除缓存项: ${key}`);
    } else {
      this.cache.clear();
      console.log(`📝 [缓存管理] 清除所有缓存项`);
    }
  }

  // 保存上次同步时间戳到本地存储
  private saveLastSyncTimestamp(): void {
    try {
      setLocalStorageItem('sop-last-sync-timestamp', this.lastSyncTimestamp);
      console.log(`📝 [同步时间戳] 保存成功: ${this.lastSyncTimestamp}`);
    } catch (error) {
      console.error('❌ [同步时间戳] 保存失败:', error);
    }
  }

  // 从本地存储加载上次同步时间戳
  private loadLastSyncTimestamp(): void {
    try {
      const savedTimestamp = getLocalStorageItem<number>('sop-last-sync-timestamp', 0);
      this.lastSyncTimestamp = savedTimestamp;
      console.log(`📝 [同步时间戳] 加载成功: ${this.lastSyncTimestamp}`);
    } catch (error) {
      console.error('❌ [同步时间戳] 加载失败:', error);
      this.lastSyncTimestamp = 0;
    }
  }

  // 保存删除的键列表到本地存储
  private saveDeletedKeys(): void {
    try {
      setLocalStorageItem('sop-deleted-keys', Array.from(this.deletedKeys));
      console.log(`📝 [删除键列表] 保存成功: ${Array.from(this.deletedKeys).join(', ')}`);
    } catch (error) {
      console.error('❌ [删除键列表] 保存失败:', error);
    }
  }

  // 从本地存储加载删除的键列表
  private loadDeletedKeys(): void {
    try {
      const savedKeys = getLocalStorageItem<string[]>('sop-deleted-keys', []);
      this.deletedKeys = new Set(savedKeys);
      console.log(`📝 [删除键列表] 加载成功: ${Array.from(this.deletedKeys).join(', ')}`);
    } catch (error) {
      console.error('❌ [删除键列表] 加载失败:', error);
      this.deletedKeys = new Set();
    }
  }

  // 防抖触发同步（500ms 内多次数据变更只触发一次同步）
  private debouncedSync(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      this.syncData();
    }, 500);
  }

  // 设置数据变更监听器
  private setupDataChangeListeners(): void {
    try {
      // 监听数据变更事件 - 处理所有数据变更
      dataManager.on('dataChanged', (event: any) => {
        console.log(`📝 [数据变更事件] 收到数据变更事件:`, event);
        if (event.operation === 'delete') {
          let storageKey = event.storageKey;
          if (!storageKey && event.type) {
            const typeToKeyMap: Record<string, string> = {
              'task': 'sop-tasks',
              'calendar': 'sop-calendar-events',
              'pomodoro': 'sop-pomodoro-sessions'
            };
            storageKey = typeToKeyMap[event.type] || `sop-${event.type}s`;
          }
          if (storageKey) {
            this.deletedKeys.add(storageKey);
            this.saveDeletedKeys();
          }
        }
        if (this.syncConfig.syncOnDataChange) {
          this.debouncedSync();
        }
      });

      // 监听数据删除事件
      dataManager.on('dataDeleted', (event: any) => {
        console.log(`📝 [数据删除事件] 收到数据删除事件:`, event);
        let storageKey = event.storageKey;
        if (!storageKey && event.type) {
          const typeToKeyMap: Record<string, string> = {
            'task': 'sop-tasks',
            'calendar': 'sop-calendar-events',
            'pomodoro': 'sop-pomodoro-sessions'
          };
          storageKey = typeToKeyMap[event.type] || `sop-${event.type}s`;
        }
        if (storageKey) {
          this.deletedKeys.add(storageKey);
          this.saveDeletedKeys();
        }
        if (this.syncConfig.syncOnDataChange) {
          this.debouncedSync();
        }
      });
      
      dataManager.on('dataCreated', (event: any) => {
        console.log(`📝 [数据创建事件] 收到数据创建事件:`, event);
        if (this.syncConfig.syncOnDataChange) {
          this.debouncedSync();
        }
      });
      
      dataManager.on('dataUpdated', (event: any) => {
        console.log(`📝 [数据更新事件] 收到数据更新事件:`, event);
        if (this.syncConfig.syncOnDataChange) {
          this.debouncedSync();
        }
      });
      
      console.log(`📝 [数据变更监听器] 已设置数据变更监听器`);
    } catch (error) {
      console.error('❌ [数据变更监听器] 设置失败:', error);
    }
  }

  // 注册数据变更处理函数
  onDataChange(handler: () => void): void {
    this.dataChangeHandlers.push(handler);
  }

  // 注册同步状态监听函数
  onSyncStatusChange(listener: (status: SyncStatus, result?: SyncResult) => void): void {
    this.syncListeners.push(listener);
  }

  // 触发数据变更
  triggerDataChange(): void {
    this.dataChangeHandlers.forEach(handler => handler());
  }

  // 更新同步状态
  private updateSyncStatus(status: SyncStatus, result?: SyncResult): void {
    this.syncStatus = status;
    if (result) {
      this.syncStats.lastSyncResult = result;
    }
    this.syncListeners.forEach(listener => listener(status, result));
  }

  // 获取当前同步状态
  getSyncStatus(): SyncStatus {
    return this.syncStatus;
  }

  // 获取同步统计信息
  getSyncStats(): SyncStats {
    return { ...this.syncStats };
  }

  // 获取同步配置
  getSyncConfig(): SyncConfig {
    return { ...this.syncConfig };
  }

  // 更新同步配置
  updateSyncConfig(config: Partial<SyncConfig>): void {
    this.syncConfig = { ...this.syncConfig, ...config };
    
    // 如果启用了自动同步，重新设置同步间隔
    if (this.syncConfig.autoSync) {
      this.startAutoSync(this.syncConfig.syncInterval);
    } else {
      this.stopAutoSync();
    }
  }

  // 从服务器同步数据到本地，支持指数退避重试
  async syncFromServer(): Promise<SyncResult> {
    const result: SyncResult = {
      success: false,
      syncedItems: 0,
      updatedItems: 0,
      conflictItems: 0,
      failedItems: 0,
      message: '',
      timestamp: Date.now()
    };

    try {
      this.isSyncing = true;
      this.updateSyncStatus('syncing');
      
      // 1. 开始同步日志
      console.log(`📝 [同步开始] 从服务器拉取数据，类型: ${this.lastSyncTimestamp > 0 ? '增量同步' : '完整同步'}`);
      console.log(`📝 [同步开始] 上次同步时间戳: ${this.lastSyncTimestamp}`);

      // 使用指数退避重试机制执行同步逻辑
      await this.retryWithExponentialBackoff(async () => {
        const session = sessionManager.getSession();
        if (!session) {
          console.log('📝 [同步信息] 未登录，跳过数据同步');
          return;
        }

        // 如果是首次同步，获取所有数据；否则，使用增量同步
        let syncData;
        let response;
        let deletedKeys: string[] = [];
        let serverKeys: Set<string>;
        
        if (this.lastSyncTimestamp === 0) {
          // 首次同步，获取服务器上的所有数据，使用 /data/sync API 确保获取完整的同步数据格式
          response = await fetch(`${API_BASE_URL}/data/sync`, {
            headers: {
              Authorization: `Bearer ${session.token}`,
            },
          });
          
          if (!response.ok) {
            throw new Error(`获取所有数据失败: ${response.status}`);
          }
          
          syncData = await response.json();
          
          // 获取服务器上的所有数据键，用于检测删除操作
          serverKeys = new Set(Object.keys(syncData.data));
          
          // 2. 服务器数据日志
          console.log(`📝 [服务器数据] 服务器上的键数量: ${serverKeys.size}`);
          console.log(`📝 [服务器数据] 服务器键列表: ${Array.from(serverKeys).join(', ')}`);
        } else {
          // 使用增量同步API，只获取自上次同步以来变化的数据
          response = await fetch(`${API_BASE_URL}/data/incremental-sync?since=${this.lastSyncTimestamp}`, {
            headers: {
              Authorization: `Bearer ${session.token}`,
            },
          });
          
          if (!response.ok) {
            throw new Error(`同步数据失败: ${response.status}`);
          }
          
          syncData = await response.json();
          // 获取删除的键列表
          deletedKeys = syncData.deletedKeys || [];
          
          // 对于增量同步，不需要获取所有服务器键，因为删除操作已经通过deletedKeys返回
          serverKeys = new Set(Object.keys(syncData.data));
          
          // 2. 服务器数据日志
          console.log(`📝 [服务器数据] 服务器上新增/修改的键数量: ${serverKeys.size}`);
          console.log(`📝 [服务器数据] 服务器新增/修改键列表: ${Array.from(serverKeys).join(', ')}`);
        }

        // 放宽数据格式验证，确保能够处理不同格式的服务器响应
        if (!syncData.data || typeof syncData.data !== 'object') {
          // 如果没有data字段，创建一个空对象，确保后续逻辑能够正常执行
          syncData.data = {};
        }
        
        // 验证数据完整性
        if (Object.keys(syncData.data).length === 0 && deletedKeys.length === 0) {
          console.log('📝 [同步完成] 没有需要同步的数据');
          result.success = true;
          result.message = '没有需要同步的数据';
          return;
        }

        // 获取本地数据
        const localData = await getAllData();
        
        // 3. 本地数据日志
        console.log(`📝 [本地数据] 本地数据键数量: ${Object.keys(localData).length}`);
        console.log(`📝 [本地数据] 本地键列表: ${Object.keys(localData).join(', ')}`);

        // 4. 处理增量同步返回的删除键
        console.log(`📝 [删除处理] 服务器返回的删除键数量: ${deletedKeys.length}`);
        console.log(`📝 [删除处理] 服务器返回的删除键列表: ${deletedKeys.join(', ')}`);

        // 5. 处理删除操作
        for (const key of deletedKeys) {
          console.log(`📝 [删除处理] 删除本地数据: ${key}`);
          await removeData(key);
          result.updatedItems++;
        }

        // 6. 数据比较日志 - 找出需要删除的数据键（仅首次同步时需要）
        let keysToDelete: string[] = [];
        if (this.lastSyncTimestamp === 0) {
          const localKeys = new Set(Object.keys(localData));
          const serverKeys = new Set(Object.keys(syncData.data));
          keysToDelete = Array.from(localKeys).filter(key => !serverKeys.has(key));
          console.log(`📝 [数据比较] 需要删除的键数量: ${keysToDelete.length}`);
          console.log(`📝 [数据比较] 需要删除的键列表: ${keysToDelete.join(', ')}`);
          
          // 处理首次同步时的删除操作
          for (const key of keysToDelete) {
            console.log(`📝 [删除处理] 首次同步删除本地数据: ${key}`);
            await removeData(key);
            result.updatedItems++;
          }
        }

        // 遍历服务器数据，与本地数据进行比较和合并
        console.log(`📝 [数据同步] 开始处理更新的数据，共 ${Object.keys(syncData.data).length} 项`);
          let conflictCount = 0;
          
          for (const [key, serverValue] of Object.entries(syncData.data)) {
            console.log(`📝 [数据同步] 处理数据: ${key}`);
            
            if (!localData[key]) {
              // 本地不存在该数据，直接保存
              console.log(`📝 [数据同步] 新增数据: ${key}`);
              await saveData(key, serverValue);
              result.syncedItems++;
            } else {
              // 本地已存在该数据，进行冲突检测和解决
              console.log(`📝 [冲突检测] 检测到冲突: ${key}`);
              if (Array.isArray(serverValue) && Array.isArray(localData[key])) {
                // 数组类型数据处理
                const mergedResult = this.resolveArrayConflict(localData[key] as BaseDataItem[], serverValue as BaseDataItem[], key);
                if (mergedResult) {
                  await saveData(key, mergedResult.merged);
                  result.updatedItems++;
                  conflictCount += mergedResult.conflicts;
                }
              } else if (typeof serverValue === 'object' && typeof localData[key] === 'object' && serverValue !== null && localData[key] !== null) {
                // 对象类型数据处理
                const mergedData = this.resolveObjectConflict(localData[key] as BaseDataItem, serverValue as BaseDataItem);
                if (mergedData) {
                  await saveData(key, mergedData.data);
                  if (mergedData.conflict) {
                    conflictCount++;
                  }
                  result.updatedItems++;
                }
              } else {
                // 其他类型数据，直接使用服务器数据
                await saveData(key, serverValue);
                result.updatedItems++;
              }
            }
          }
          
          result.conflictItems = conflictCount;

          result.success = true;
          result.message = `从服务器同步数据完成，共同步 ${result.syncedItems} 项，更新 ${result.updatedItems} 项，解决 ${result.conflictItems} 个冲突`;
          
          // 6. 同步完成日志
          console.log(`📝 [同步完成] 同步结果: ${result.success ? '成功' : '失败'}`);
          console.log(`📝 [同步完成] 新增项: ${result.syncedItems}, 更新项: ${result.updatedItems}, 删除项: ${keysToDelete.length}, 冲突项: ${result.conflictItems}`);
          console.log(`📝 [同步完成] 同步耗时: ${Date.now() - result.timestamp}ms`);
          
          // 通知UnifiedDataService数据已更新
          try {
            const unifiedDataService = UnifiedDataService.getInstance();
            await unifiedDataService.initialize();
            console.log(`📝 [同步完成] 已通知UnifiedDataService数据更新`);
          } catch (error) {
            console.error('❌ [同步完成] 通知UnifiedDataService失败:', error);
          }
      }, 3, 1000); // 最多3次重试，初始延迟1秒
      
      this.updateSyncStatus('success', result);
    } catch (error) {
      console.error('❌ [同步失败] 从服务器同步数据失败:', error);
      result.success = false;
      result.message = `从服务器同步数据失败: ${error instanceof Error ? error.message : String(error)}`;
      result.failedItems = 1;
      this.updateSyncStatus('error', result);
      // 同步失败后，更新同步状态，但不更新lastSyncTimestamp，以便下次同步可以重试
    } finally {
      this.isSyncing = false;
      this.updateSyncStats(result);
      // 更新上次同步时间戳，只有成功时才更新
      if (result.success) {
        this.lastSyncTimestamp = Date.now();
        this.saveLastSyncTimestamp();
        console.log(`📝 [同步完成] 更新上次同步时间戳: ${this.lastSyncTimestamp}`);
      }
    }

    return result;
  }

  // 指数退避重试辅助函数
  private async retryWithExponentialBackoff<T>(
    fn: () => Promise<T>,
    maxRetries: number = 3,
    initialDelay: number = 1000 // 初始延迟1秒
  ): Promise<T> {
    let lastError: any;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        
        if (attempt < maxRetries) {
          // 计算退避时间：initialDelay * (2 ^ attempt) + jitter
          const delay = initialDelay * Math.pow(2, attempt) + Math.random() * 1000;
          console.log(`📝 [重试机制] 尝试 ${attempt + 1}/${maxRetries + 1} 失败，${delay}ms 后重试`);
          await new Promise(resolve => setTimeout(resolve, delay));
        } else {
          console.error(`📝 [重试机制] 所有 ${maxRetries + 1} 次尝试都失败了`);
        }
      }
    }
    
    throw lastError;
  }

  // 向服务器推送本地数据，支持指数退避重试
  async syncToServer(): Promise<SyncResult> {
    const result: SyncResult = {
      success: false,
      syncedItems: 0,
      updatedItems: 0,
      conflictItems: 0,
      failedItems: 0,
      message: '',
      timestamp: Date.now()
    };

    try {
      this.isSyncing = true;
      this.updateSyncStatus('syncing');
      console.log(`📝 [同步开始] 向服务器推送本地数据，类型: ${this.lastSyncTimestamp > 0 ? '增量同步' : '完整同步'}`);
      console.log(`📝 [同步开始] 上次同步时间戳: ${this.lastSyncTimestamp}`);
      console.log(`📝 [同步开始] 删除键列表: ${Array.from(this.deletedKeys).join(', ')}`);

      // 使用指数退避重试机制执行同步逻辑
      await this.retryWithExponentialBackoff(async () => {
        const session = sessionManager.getSession();
        if (!session) {
          console.log('📝 [同步信息] 未登录，跳过数据同步');
          return;
        }

        // 获取本地所有数据
        let localData = await getAllData();
        
        // 从UnifiedDataService获取数据，确保最新数据被同步
        try {
          const unifiedDataService = UnifiedDataService.getInstance();
          await unifiedDataService.initialize();
          const unifiedData = unifiedDataService.getData();
          
          // 将UnifiedDataService的数据与localData合并，确保数据一致性
          if (unifiedData) {
            // 总是使用UnifiedDataService的数据，确保最新数据优先被同步
            localData['sop-unified-data'] = unifiedData;
            
            // 保持向后兼容，确保关键数据单独同步
            const keyMappings = [
              { unifiedKey: 'tasks', localKey: 'sop-tasks' },
              { unifiedKey: 'calendarEvents', localKey: 'sop-calendar-events' },
              { unifiedKey: 'pomodoroSessions', localKey: 'sop-pomodoro-sessions' }
            ];
            
            // 总是使用UnifiedDataService的数据，确保最新数据被同步
            for (const mapping of keyMappings) {
              if (unifiedData[mapping.unifiedKey]) {
                localData[mapping.localKey] = unifiedData[mapping.unifiedKey];
              }
            }
            
            console.log(`📝 [数据同步] 从UnifiedDataService获取到数据，已与localData合并`);
          }
        } catch (error) {
          console.error('❌ [数据同步] 获取UnifiedDataService数据失败:', error);
          // 继续执行，不中断同步
        }
        
        // 筛选出需要同步的数据
        const dataToSync: Record<string, any> = {};
        
        // 添加调试日志，查看本地数据的完整内容
        console.log(`📝 [数据同步] 本地数据完整内容:`, Object.keys(localData));
        
        // 只排除系统配置和临时数据，所有业务数据都同步
        const syncBlacklist = [
          'sop-session',
          'sop-last-sync-timestamp',
          'sop-deleted-keys',
          'sop-user-preferences',
          'sop-theme',
          'sop-settings'
        ];
        
        console.log(`📝 [数据同步] 同步黑名单:`, syncBlacklist);
        
        // 简化数据筛选逻辑：除了黑名单中的数据，所有业务数据都同步
        for (const [key, value] of Object.entries(localData)) {
          // 跳过黑名单中的键
          console.log(`📝 [数据同步] 检查数据: ${key}, 类型: ${typeof value}, 值:`, value);
          if (!syncBlacklist.includes(key) && value !== undefined && value !== null && typeof value !== 'function') {
            console.log(`📝 [数据同步] 数据不在黑名单中，准备同步: ${key}`);
            dataToSync[key] = value;
            console.log(`📝 [数据同步] 准备同步数据: ${key}, 数据大小: ${JSON.stringify(value).length} bytes`);
          } else {
            console.log(`📝 [数据同步] 数据在黑名单中或值为空，跳过同步: ${key}, 黑名单包含: ${syncBlacklist.includes(key)}, 值:`, value);
          }
        }

        // 构建完整的同步数据，包括数据和删除的键
        const syncPayload = {
          data: dataToSync,
          deletedKeys: Array.from(this.deletedKeys)
        };

        // 总是发送数据到服务器，确保所有数据都能被同步
        console.log(`📝 [数据同步] 最终准备同步的数据:`, Object.keys(syncPayload.data));
        console.log(`📝 [数据同步] 最终准备同步的删除键:`, syncPayload.deletedKeys);
        console.log(`📝 [数据同步] 发送POST请求到 /api/data/bulk-save，数据大小: ${JSON.stringify(syncPayload).length} bytes`);
        
        // 向服务器发送数据 - 使用bulk-save端点，该端点会自动处理删除操作
        const response = await fetch(`${API_BASE_URL}/data/bulk-save`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(syncPayload),
        });

        if (!response.ok) {
          throw new Error(`向服务器同步数据失败: ${response.status}`);
        }

        const responseData = await response.json();
        console.log(`📝 [数据同步] 服务器响应:`, responseData);
        
        // 放宽响应验证，只要服务器返回响应即可
        if (!responseData) {
          console.warn(`📝 [数据同步] 服务器返回的响应数据为空，但同步请求成功`);
        }

        // 成功同步后，清除删除的键列表
        const deletedKeysCount = this.deletedKeys.size;
        if (deletedKeysCount > 0) {
          console.log(`📝 [同步完成] 清除删除键列表: ${Array.from(this.deletedKeys).join(', ')}`);
          this.deletedKeys.clear();
          this.saveDeletedKeys();
          result.updatedItems += deletedKeysCount;
        }

        result.success = true;
        result.syncedItems = Object.keys(dataToSync).length;
        result.message = `向服务器同步数据完成，共同步 ${result.syncedItems} 项，删除 ${deletedKeysCount} 项`;
        console.log(`📝 [同步完成] 向服务器同步成功，同步项数: ${result.syncedItems}, 删除项数: ${deletedKeysCount}`);
        console.log(`📝 [同步完成] 同步耗时: ${Date.now() - result.timestamp}ms`);
        
        // 通知UnifiedDataService数据已更新
        try {
          const unifiedDataService = UnifiedDataService.getInstance();
          await unifiedDataService.initialize();
          console.log(`📝 [同步完成] 已通知UnifiedDataService数据更新`);
        } catch (error) {
          console.error('❌ [同步完成] 通知UnifiedDataService失败:', error);
        }
      }, 3, 1000); // 最多3次重试，初始延迟1秒
      
      this.updateSyncStatus('success', result);
    } catch (error) {
      console.error('❌ [同步失败] 向服务器同步数据失败:', error);
      result.success = false;
      result.message = `向服务器同步数据失败: ${error instanceof Error ? error.message : String(error)}`;
      result.failedItems = 1;
      this.updateSyncStatus('error', result);
      // 同步失败后，更新同步状态，但不更新lastSyncTimestamp，以便下次同步可以重试
    } finally {
      this.isSyncing = false;
      this.updateSyncStats(result);
      // 更新上次同步时间戳，只有成功时才更新
      if (result.success) {
        this.lastSyncTimestamp = Date.now();
        this.saveLastSyncTimestamp();
        console.log(`📝 [同步完成] 更新上次同步时间戳: ${this.lastSyncTimestamp}`);
      }
    }

    return result;
  }

  // 双向同步数据
  async syncData(): Promise<SyncResult> {
    // 未登录时跳过同步
    const session = sessionManager.getSession();
    if (!session) {
      return {
        success: true,
        syncedItems: 0,
        updatedItems: 0,
        conflictItems: 0,
        failedItems: 0,
        message: '未登录，跳过同步',
        timestamp: Date.now()
      };
    }

    this.syncStats.totalSyncs++;
    
    // 检查是否正在同步，防止并发同步
    if (this.isSyncing) {
      console.log('📝 [同步跳过] 同步已在进行中，跳过本次同步');
      return {
        success: true,
        syncedItems: 0,
        updatedItems: 0,
        conflictItems: 0,
        failedItems: 0,
        message: '同步已在进行中，跳过本次同步',
        timestamp: Date.now()
      };
    }
    
    // 设置同步状态为true
    this.isSyncing = true;
    
    console.log('📝 [双向同步] 开始双向数据同步');
    
    try {
      // 1. 先向服务器推送本地数据，确保本地变更优先被同步
      console.log('📝 [双向同步] 步骤1: 向服务器推送本地数据');
      const pushResult = await this.syncToServer();
      
      // 2. 再从服务器拉取最新数据，确保本地数据是最新的
      console.log('📝 [双向同步] 步骤2: 从服务器拉取最新数据');
      const pullResult = await this.syncFromServer();
      
      // 3. 合并结果
      console.log('📝 [双向同步] 步骤3: 合并同步结果');
      const finalResult: SyncResult = {
        success: pushResult.success && (pullResult.success || pullResult.failedItems === 0),
        syncedItems: pushResult.syncedItems + pullResult.syncedItems,
        updatedItems: pushResult.updatedItems + pullResult.updatedItems,
        conflictItems: pushResult.conflictItems + pullResult.conflictItems,
        failedItems: pushResult.failedItems + pullResult.failedItems,
        message: `双向同步完成: 向服务器推送 ${pushResult.syncedItems} 项，从服务器拉取 ${pullResult.syncedItems + pullResult.updatedItems} 项${!pullResult.success ? '，拉取部分失败' : ''}`,
        timestamp: Date.now()
      };
      
      console.log(`📝 [双向同步] 完成，结果: ${finalResult.success ? '成功' : '失败'}`);
      console.log(`📝 [双向同步] 同步项数: ${finalResult.syncedItems}，更新项数: ${finalResult.updatedItems}，冲突项数: ${finalResult.conflictItems}，失败项数: ${finalResult.failedItems}`);
      
      return finalResult;
    } catch (error) {
      console.error('❌ [双向同步] 双向同步数据失败:', error);
      const result: SyncResult = {
        success: false,
        syncedItems: 0,
        updatedItems: 0,
        conflictItems: 0,
        failedItems: 1,
        message: `双向同步失败: ${error instanceof Error ? error.message : String(error)}`,
        timestamp: Date.now()
      };
      this.syncStats.failedSyncs++;
      this.updateSyncStatus('error', result);
      return result;
    } finally {
      // 无论同步成功还是失败，都将同步状态重置为false
      this.isSyncing = false;
    }
  }

  // 解决数组数据冲突
  private resolveArrayConflict(localArray: BaseDataItem[], serverArray: BaseDataItem[], key: string): { merged: BaseDataItem[], conflicts: number } {
    const merged: BaseDataItem[] = [];
    let conflicts = 0;
    
    // 创建本地和服务器数组项的映射
    const localIdMap = new Map(localArray.map(item => [item.id, item]));
    const serverIdMap = new Map(serverArray.map(item => [item.id, item]));
    
    console.log(`📝 [数组冲突解决] 开始处理数组冲突: ${key}, 冲突解决策略: ${this.syncConfig.conflictResolution}`);
    console.log(`📝 [数组冲突解决] 本地数组长度: ${localArray.length}`);
    console.log(`📝 [数组冲突解决] 服务器数组长度: ${serverArray.length}`);
    
    // 处理服务器数组项
    for (const serverItem of serverArray) {
      const localItem = localIdMap.get(serverItem.id);
      
      if (localItem) {
        // 本地存在相同ID的项，先检查版本号
        const localVersion = localItem.version || 1;
        const serverVersion = serverItem.version || 1;
        
        // 检查更新时间
        const localUpdatedAt = new Date(localItem.updatedAt).getTime();
        const serverUpdatedAt = new Date(serverItem.updatedAt).getTime();
        
        console.log(`📝 [数组冲突解决] 比较项: ${serverItem.id}`);
        console.log(`📝 [数组冲突解决] 本地版本: ${localVersion}, 服务器版本: ${serverVersion}`);
        console.log(`📝 [数组冲突解决] 本地时间: ${localUpdatedAt}, 服务器时间: ${serverUpdatedAt}`);
        
        // 基于版本号和时间戳的冲突检测
        const isConflict = localVersion !== serverVersion || localUpdatedAt !== serverUpdatedAt || JSON.stringify(localItem) !== JSON.stringify(serverItem);
        
        // 根据冲突解决策略处理
        if (this.syncConfig.conflictResolution === 'client_wins') {
          // 客户端优先策略：总是使用本地项
          console.log(`📝 [数组冲突解决] 客户端优先策略，使用本地项: ${serverItem.id}`);
          merged.push({
            ...localItem,
            version: Math.max(localVersion, serverVersion) + 1 // 增加版本号
          });
          if (isConflict) {
            conflicts++;
          }
        } else if (this.syncConfig.conflictResolution === 'server_wins') {
          // 服务器优先策略：总是使用服务器项
          console.log(`📝 [数组冲突解决] 服务器优先策略，使用服务器项: ${serverItem.id}`);
          merged.push({
            ...serverItem,
            version: Math.max(localVersion, serverVersion) + 1 // 增加版本号
          });
          if (isConflict) {
            conflicts++;
          }
        } else {
          // 基于版本号和时间戳的策略（默认）
          if (localVersion > serverVersion) {
            // 本地版本更新，使用本地项
            console.log(`📝 [数组冲突解决] 本地版本更新，使用本地项: ${serverItem.id}`);
            merged.push({
              ...localItem,
              version: localVersion + 1 // 增加版本号
            });
            conflicts++;
          } else if (serverVersion > localVersion) {
            // 服务器版本更新，使用服务器项
            console.log(`📝 [数组冲突解决] 服务器版本更新，使用服务器项: ${serverItem.id}`);
            merged.push({
              ...serverItem,
              version: serverVersion + 1 // 增加版本号
            });
          } else if (localUpdatedAt > serverUpdatedAt) {
            // 版本相同，本地时间更新，使用本地项
            console.log(`📝 [数组冲突解决] 本地时间更新，使用本地项: ${serverItem.id}`);
            merged.push({
              ...localItem,
              version: localVersion + 1 // 增加版本号
            });
            conflicts++;
          } else if (serverUpdatedAt > localUpdatedAt) {
            // 版本相同，服务器时间更新，使用服务器项
            console.log(`📝 [数组冲突解决] 服务器时间更新，使用服务器项: ${serverItem.id}`);
            merged.push({
              ...serverItem,
              version: serverVersion + 1 // 增加版本号
            });
          } else {
            // 版本和时间都相同，检查内容是否相同
            if (JSON.stringify(localItem) !== JSON.stringify(serverItem)) {
              // 内容不同，根据策略选择
              console.log(`📝 [数组冲突解决] 内容冲突`);
              if (this.syncConfig.conflictResolution === 'manual') {
                // 手动解决：将冲突标记为需要手动处理
                console.log(`📝 [数组冲突解决] 手动解决冲突，添加双方数据`);
                // 添加冲突标记，供UI层处理
                merged.push({
                  ...localItem,
                  _conflict: true, 
                  _conflictServerItem: serverItem,
                  version: localVersion + 1 // 增加版本号
                });
                conflicts++;
              } else {
                // 默认使用服务器项，增加版本号
                console.log(`📝 [数组冲突解决] 使用服务器项，增加版本号: ${serverItem.id}`);
                merged.push({
                  ...serverItem,
                  version: localVersion + 1 // 增加版本号
                });
                conflicts++;
              }
            } else {
              // 内容相同，使用服务器项，版本号不变
              console.log(`📝 [数组冲突解决] 内容相同，使用服务器项: ${serverItem.id}`);
              merged.push(serverItem);
            }
          }
        }
        
        // 从映射中移除已处理的项
        localIdMap.delete(serverItem.id);
        serverIdMap.delete(serverItem.id);
      } else {
        // 本地不存在，添加服务器项，确保有版本号
        console.log(`📝 [数组冲突解决] 添加服务器项: ${serverItem.id}`);
        merged.push({
          ...serverItem,
          version: serverItem.version || 1 // 确保有版本号
        });
      }
    }
    
    // 处理本地存在但服务器不存在的项
    // 注意：对于本地新增的项，我们需要保留并同步到服务器
    // 这确保了本地新增的数据能正确同步
    for (const [id, localItem] of localIdMap) {
      console.log(`📝 [数组冲突解决] 本地新增项: ${id} (服务器上不存在，保留并同步)`);
      // 添加到合并结果，保留本地新增的项，确保有版本号
      merged.push({
        ...localItem,
        version: localItem.version || 1 // 确保有版本号
      });
      // 本地新增项不属于冲突，不增加冲突计数
    }
    
    console.log(`📝 [数组冲突解决] 合并后数组长度: ${merged.length}`);
    console.log(`📝 [数组冲突解决] 冲突数量: ${conflicts}`);
    
    return { merged, conflicts };
  }

  // 解决对象数据冲突
  private resolveObjectConflict(localObj: BaseDataItem, serverObj: BaseDataItem): { data: BaseDataItem, conflict: boolean } {
    // 获取版本号
    const localVersion = localObj.version || 1;
    const serverVersion = serverObj.version || 1;
    
    // 获取更新时间
    const localUpdatedAt = new Date(localObj.updatedAt).getTime();
    const serverUpdatedAt = new Date(serverObj.updatedAt).getTime();
    
    let conflict = false;
    
    // 使用最新的ISO格式时间戳
    const now = new Date().toISOString();
    
    console.log(`📝 [对象冲突解决] 开始处理对象冲突，策略: ${this.syncConfig.conflictResolution}`);
    console.log(`📝 [对象冲突解决] 本地版本: ${localVersion}, 服务器版本: ${serverVersion}`);
    console.log(`📝 [对象冲突解决] 本地更新时间: ${localUpdatedAt}`);
    console.log(`📝 [对象冲突解决] 服务器更新时间: ${serverUpdatedAt}`);
    
    // 基于冲突解决策略选择合并方式
    let mergedData: BaseDataItem;
    
    if (this.syncConfig.conflictResolution === 'client_wins') {
      // 客户端优先策略：直接使用本地对象，合并服务器新增字段
      console.log(`📝 [对象冲突解决] 客户端优先策略，使用本地对象为基础`);
      mergedData = { ...localObj };
      // 合并服务器新增字段
      for (const [field, serverValue] of Object.entries(serverObj)) {
        if (!(field in mergedData) && field !== 'id') {
          console.log(`📝 [对象冲突解决] 添加服务器新增字段: ${field}`);
          mergedData[field as keyof BaseDataItem] = serverValue;
        }
      }
      // 检查是否有真正的冲突
      const isConflict = localVersion !== serverVersion || localUpdatedAt !== serverUpdatedAt || JSON.stringify(localObj) !== JSON.stringify(serverObj);
      if (isConflict) {
        conflict = true;
      }
      // 增加版本号
      mergedData.version = Math.max(localVersion, serverVersion) + 1;
    } else if (this.syncConfig.conflictResolution === 'server_wins') {
      // 服务器优先策略：直接使用服务器对象
      console.log(`📝 [对象冲突解决] 服务器优先策略，使用服务器对象`);
      mergedData = { ...serverObj };
      // 检查是否有真正的冲突
      const isConflict = localVersion !== serverVersion || localUpdatedAt !== serverUpdatedAt || JSON.stringify(localObj) !== JSON.stringify(serverObj);
      if (isConflict) {
        conflict = true;
      }
      // 增加版本号
      mergedData.version = Math.max(localVersion, serverVersion) + 1;
    } else {
      // 基于字段的冲突解决（默认）或手动解决
      mergedData = { ...localObj };
      
      // 遍历服务器对象的所有字段
      for (const [field, serverValue] of Object.entries(serverObj)) {
        // 跳过id字段，避免覆盖
        if (field === 'id') continue;
        
        if (field in localObj) {
          // 字段在本地和服务器都存在
          const localValue = localObj[field as keyof BaseDataItem];
          console.log(`📝 [对象冲突解决] 处理字段: ${field}`);
          console.log(`📝 [对象冲突解决] 本地值: ${JSON.stringify(localValue)}`);
          console.log(`📝 [对象冲突解决] 服务器值: ${JSON.stringify(serverValue)}`);
          
          // 检查字段是否为对象，且都有updatedAt字段
          if (typeof localValue === 'object' && localValue !== null && 
              typeof serverValue === 'object' && serverValue !== null &&
              'updatedAt' in localValue && 'updatedAt' in serverValue) {
            // 递归解决嵌套对象冲突
            console.log(`📝 [对象冲突解决] 递归解决嵌套对象冲突: ${field}`);
            const nestedConflict = this.resolveObjectConflict(
              localValue as BaseDataItem,
              serverValue as BaseDataItem
            );
            mergedData[field as keyof BaseDataItem] = nestedConflict.data;
            conflict = conflict || nestedConflict.conflict;
          } else {
            // 简单字段，基于版本号和时间戳的冲突检测
            const fieldConflict = localVersion !== serverVersion || localUpdatedAt !== serverUpdatedAt || JSON.stringify(localValue) !== JSON.stringify(serverValue);
            
            if (fieldConflict) {
              conflict = true;
              
              // 根据策略处理字段冲突
              if (this.syncConfig.conflictResolution === 'manual') {
                // 手动解决：标记冲突，保留双方值
                console.log(`📝 [对象冲突解决] 手动解决冲突，标记字段: ${field}`);
                // 添加冲突标记，供UI层处理
                mergedData[`${field}_conflict` as keyof BaseDataItem] = {
                  localValue,
                  serverValue,
                  timestamp: now
                } as any;
              } else if (serverVersion > localVersion) {
                // 服务器版本更新，使用服务器字段值
                console.log(`📝 [对象冲突解决] 服务器版本更新，使用服务器字段值: ${field}`);
                mergedData[field as keyof BaseDataItem] = serverValue;
              } else if (localVersion > serverVersion) {
                // 本地版本更新，保持本地字段值
                console.log(`📝 [对象冲突解决] 本地版本更新，保持本地字段值: ${field}`);
                // 不做任何操作，mergedData已经包含本地值
              } else if (serverUpdatedAt > localUpdatedAt) {
                // 版本相同，服务器时间更新，使用服务器字段值
                console.log(`📝 [对象冲突解决] 服务器时间更新，使用服务器字段值: ${field}`);
                mergedData[field as keyof BaseDataItem] = serverValue;
              } else if (localUpdatedAt > serverUpdatedAt) {
                // 版本相同，本地时间更新，保持本地字段值
                console.log(`📝 [对象冲突解决] 本地时间更新，保持本地字段值: ${field}`);
                // 不做任何操作，mergedData已经包含本地值
              } else {
                // 版本和时间都相同，内容不同，默认使用服务器值
                console.log(`📝 [对象冲突解决] 版本和时间相同，内容不同，使用服务器值: ${field}`);
                mergedData[field as keyof BaseDataItem] = serverValue;
              }
            } else {
              console.log(`📝 [对象冲突解决] 字段无冲突，保持原样: ${field}`);
            }
          }
        } else {
          // 字段只在服务器存在，添加到本地对象
          console.log(`📝 [对象冲突解决] 字段只在服务器存在，添加到本地对象: ${field}`);
          mergedData[field as keyof BaseDataItem] = serverValue;
        }
      }
      
      // 增加版本号
      mergedData.version = Math.max(localVersion, serverVersion) + 1;
    }
    
    // 确保mergedData有updatedAt字段，使用ISO格式
    mergedData.updatedAt = now;
    console.log(`📝 [对象冲突解决] 冲突解决完成，是否有冲突: ${conflict}`);
    
    return { data: mergedData, conflict };
  }

  // 更新同步统计信息
  private updateSyncStats(result: SyncResult): void {
    this.syncStats.lastSyncTime = Date.now();
    this.syncStats.lastSyncResult = result;
    
    if (result.success) {
      this.syncStats.successfulSyncs++;
    } else {
      this.syncStats.failedSyncs++;
    }
  }

  // WS 活跃时的轮询兜底间隔（5 分钟）
  private static WS_ACTIVE_INTERVAL = 5 * 60 * 1000;
  // WS 断开时的轮询间隔（60 秒）
  private static WS_DOWN_INTERVAL = 60 * 1000;

  // 启动自动同步
  startAutoSync(interval: number = 60 * 1000): void {
    // 清除现有的同步间隔
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
    }

    // 启动 WebSocket 实时同步
    const session = sessionManager.getSession();
    if (session?.token) {
      // 登录后立即从服务器拉取一次数据，避免空本地数据覆盖服务器
      this.syncFromServer().catch(e => console.warn("[同步] 初始拉取失败:", e.message));
      wsSyncClient.connect(session.token);
    }

    // 设置轮询间隔（WS 连接后会在 connect 事件中拉长间隔）
    const effectiveInterval = wsSyncClient.connected
      ? SyncService.WS_ACTIVE_INTERVAL
      : interval;
    this.syncInterval = window.setInterval(() => {
      this.syncData();
    }, effectiveInterval);

    console.debug(`自动同步已启动，间隔: ${effectiveInterval}ms, WS: ${wsSyncClient.connected ? '已连接' : '未连接'}`);
  }

  // WS 状态变化时动态调整轮询间隔
  adjustPollingForWS(wsConnected: boolean): void {
    if (!this.syncInterval) return; // 未启动自动同步则忽略
    const newInterval = wsConnected
      ? SyncService.WS_ACTIVE_INTERVAL
      : SyncService.WS_DOWN_INTERVAL;
    clearInterval(this.syncInterval);
    this.syncInterval = window.setInterval(() => {
      this.syncData();
    }, newInterval);
    console.debug(`轮询间隔已调整: ${newInterval}ms (WS ${wsConnected ? '已连接' : '已断开'})`);
  }

  // 停止自动同步
  stopAutoSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
      console.debug('自动同步已停止');
    }
    // 断开 WebSocket
    wsSyncClient.disconnect();
    if (this.cacheCleanupTimer) {
      clearInterval(this.cacheCleanupTimer);
      this.cacheCleanupTimer = null;
    }
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
  }

  // 检查是否正在同步
  isSyncingData(): boolean {
    return this.isSyncing;
  }

  // 重置同步统计信息
  resetSyncStats(): void {
    this.syncStats = {
      totalSyncs: 0,
      successfulSyncs: 0,
      failedSyncs: 0,
      lastSyncTime: null,
      lastSyncResult: null
    };
  }
  
  // 验证数据一致性，支持自动修复
  async validateDataConsistency(options?: {
    autoFix?: boolean;
    useDynamicWhitelist?: boolean;
  }): Promise<{
    consistent: boolean;
    mismatchedKeys: string[];
    missingKeys: string[];
    extraKeys: string[];
    fixedKeys?: string[];
    fixResult?: boolean;
  }> {
    console.log('📝 [数据一致性] 开始验证数据一致性');
    
    const {
      autoFix = false,
      useDynamicWhitelist = true
    } = options || {};
    
    const session = sessionManager.getSession();
    if (!session) {
      console.log('📝 [数据一致性] 未登录，跳过数据一致性验证');
      return {
        consistent: true,
        mismatchedKeys: [],
        missingKeys: [],
        extraKeys: [],
        fixedKeys: [],
        fixResult: true
      };
    }
    
    try {
      // 获取本地所有数据
      const localData = await getAllData();
      
      // 获取同步白名单
      let syncWhitelist: string[];
      if (useDynamicWhitelist) {
        // 动态获取白名单：从本地数据中提取所有可能需要同步的数据键
        // 排除系统配置和临时数据
        const syncBlacklist = [
          'sop-session',
          'sop-last-sync-timestamp',
          'sop-deleted-keys',
          'sop-user-preferences',
          'sop-theme',
          'sop-settings'
        ];
        
        syncWhitelist = Object.keys(localData).filter(key => !syncBlacklist.includes(key));
        console.log(`📝 [数据一致性] 动态生成白名单:`, syncWhitelist);
      } else {
        // 使用静态白名单
        syncWhitelist = [
          'sop-tasks',
          'sop-test-items',
          'sop-setting-items',
          'sop-wishlist-items'
        ];
        console.log(`📝 [数据一致性] 使用静态白名单:`, syncWhitelist);
      }
      
      // 筛选本地白名单数据
      const localWhitelistData: Record<string, any> = {};
      for (const [key, value] of Object.entries(localData)) {
        if (syncWhitelist.includes(key)) {
          localWhitelistData[key] = value;
        }
      }
      
      // 获取服务器所有数据
      const response = await fetch(`${API_BASE_URL}/data/all`, {
        headers: {
          Authorization: `Bearer ${session.token}`,
        },
      });
      
      if (!response.ok) {
        throw new Error(`获取服务器数据失败: ${response.status}`);
      }
      
      const serverData = await response.json();
      const serverWhitelistData = serverData.data || {};
      
      // 比较本地和服务器数据
      const localKeys = new Set(Object.keys(localWhitelistData));
      const serverKeys = new Set(Object.keys(serverWhitelistData));
      
      // 找出不匹配的键
      const mismatchedKeys: string[] = [];
      // 找出本地缺失的键
      const missingKeys: string[] = [];
      // 找出本地多余的键
      const extraKeys: string[] = [];
      
      // 检查本地数据与服务器数据是否一致
      for (const key of localKeys) {
        if (serverKeys.has(key)) {
          // 键存在于服务器，比较值
          const localValue = JSON.stringify(localWhitelistData[key]);
          const serverValue = JSON.stringify(serverWhitelistData[key]);
          
          if (localValue !== serverValue) {
            mismatchedKeys.push(key);
            console.log(`📝 [数据一致性] 键 ${key} 值不匹配，本地: ${localValue.substring(0, 100)}..., 服务器: ${serverValue.substring(0, 100)}...`);
          }
        } else {
          // 键不存在于服务器
          extraKeys.push(key);
          console.log(`📝 [数据一致性] 键 ${key} 存在于本地但不存在于服务器`);
        }
      }
      
      // 检查服务器数据中本地缺失的键
      for (const key of serverKeys) {
        if (!localKeys.has(key)) {
          missingKeys.push(key);
          console.log(`📝 [数据一致性] 键 ${key} 存在于服务器但不存在于本地`);
        }
      }
      
      let consistent = mismatchedKeys.length === 0 && missingKeys.length === 0 && extraKeys.length === 0;
      const fixedKeys: string[] = [];
      let fixResult = true;
      
      // 自动修复数据不一致
      if (!consistent && autoFix) {
        console.log('📝 [数据一致性] 开始自动修复数据不一致');
        
        // 修复本地缺失的键
        for (const key of missingKeys) {
          if (serverWhitelistData[key]) {
            console.log(`📝 [数据一致性] 修复本地缺失的键: ${key}`);
            await saveData(key, serverWhitelistData[key]);
            fixedKeys.push(key);
          }
        }
        
        // 修复不匹配的键
        for (const key of mismatchedKeys) {
          if (serverWhitelistData[key]) {
            console.log(`📝 [数据一致性] 修复不匹配的键: ${key}`);
            await saveData(key, serverWhitelistData[key]);
            fixedKeys.push(key);
          }
        }
        
        // 对于本地多余的键，根据冲突解决策略处理
        if (this.syncConfig.conflictResolution === 'server_wins') {
          // 服务器优先策略：删除本地多余的键
          for (const key of extraKeys) {
            console.log(`📝 [数据一致性] 服务器优先策略，删除本地多余的键: ${key}`);
            await removeData(key);
            fixedKeys.push(key);
          }
        } else {
          // 客户端优先或手动策略：保留本地多余的键，下次同步时会推送到服务器
          console.log(`📝 [数据一致性] 客户端优先策略，保留本地多余的键:`, extraKeys);
        }
        
        // 重新验证数据一致性
        console.log('📝 [数据一致性] 自动修复完成，重新验证数据一致性');
        const reValidationResult = await this.validateDataConsistency({ autoFix: false, useDynamicWhitelist });
        consistent = reValidationResult.consistent;
        fixResult = consistent;
        
        console.log(`📝 [数据一致性] 自动修复结果: ${fixResult ? '成功' : '失败'}`);
        if (fixResult) {
          console.log(`📝 [数据一致性] 修复的键:`, fixedKeys);
        }
      }
      
      console.log(`📝 [数据一致性] 验证完成，结果: ${consistent ? '一致' : '不一致'}`);
      if (!consistent) {
        console.log(`📝 [数据一致性] 不匹配键: ${mismatchedKeys.length}, 缺失键: ${missingKeys.length}, 多余键: ${extraKeys.length}`);
      }
      
      return {
        consistent,
        mismatchedKeys,
        missingKeys,
        extraKeys,
        fixedKeys,
        fixResult
      };
    } catch (error) {
      console.error('❌ [数据一致性] 验证数据一致性失败:', error);
      return {
        consistent: false,
        mismatchedKeys: [],
        missingKeys: [],
        extraKeys: [],
        fixedKeys: [],
        fixResult: false
      };
    }
  }
}

export const syncService = new SyncService();

// 同步设置项到愿望清单
export const syncSettingToWishlist = async (settingId: string): Promise<SyncResult> => {
  try {
    // 获取所有设置项和愿望清单项
    const settingItems = await getData<any[]>('sop-setting-items', []);
    const wishlistItems = await getData<any[]>('sop-wishlist-items', []);
    
    // 查找要同步的设置项
    const settingItem = settingItems.find(item => item.id === settingId);
    if (!settingItem) {
      return {
        success: false,
        syncedItems: 0,
        updatedItems: 0,
        conflictItems: 0,
        failedItems: 1,
        message: '设置项不存在',
        timestamp: Date.now()
      };
    }
    
    // 检查是否已存在于愿望清单中
    const isDuplicate = wishlistItems.some(item => item.title === settingItem.title);
    if (isDuplicate) {
      return {
        success: true,
        syncedItems: 0,
        updatedItems: 0,
        conflictItems: 1,
        failedItems: 0,
        message: '设置项已存在于愿望清单',
        timestamp: Date.now()
      };
    }
    
    // 创建愿望清单项
    const newWishlistItem = {
      ...settingItem,
      status: 'pending',
      updatedAt: new Date().toISOString(),
    };
    
    // 保存到愿望清单
    const updatedWishlistItems = [...wishlistItems, newWishlistItem];
    await saveData('sop-wishlist-items', updatedWishlistItems);
    
    return {
      success: true,
      syncedItems: 1,
      updatedItems: 0,
      conflictItems: 0,
      failedItems: 0,
      message: '设置项已成功同步到愿望清单',
      timestamp: Date.now()
    };
  } catch (error) {
    console.error('同步设置项到愿望清单失败:', error);
    return {
      success: false,
      syncedItems: 0,
      updatedItems: 0,
      conflictItems: 0,
      failedItems: 1,
      message: `同步失败: ${error instanceof Error ? error.message : String(error)}`,
      timestamp: Date.now()
    };
  }
};

// 同步愿望清单项到设置项
export const syncWishlistToSetting = async (wishlistId: string): Promise<SyncResult> => {
  try {
    // 获取所有愿望清单项和设置项
    const wishlistItems = await getData<any[]>('sop-wishlist-items', []);
    const settingItems = await getData<any[]>('sop-setting-items', []);
    
    // 查找要同步的愿望清单项
    const wishlistItem = wishlistItems.find(item => item.id === wishlistId);
    if (!wishlistItem) {
      return {
        success: false,
        syncedItems: 0,
        updatedItems: 0,
        conflictItems: 0,
        failedItems: 1,
        message: '愿望清单项不存在',
        timestamp: Date.now()
      };
    }
    
    // 检查是否已存在于设置项中
    const isDuplicate = settingItems.some(item => item.title === wishlistItem.title);
    if (isDuplicate) {
      return {
        success: true,
        syncedItems: 0,
        updatedItems: 0,
        conflictItems: 1,
        failedItems: 0,
        message: '愿望清单项已存在于设置项',
        timestamp: Date.now()
      };
    }
    
    // 创建设置项
    const newSettingItem = {
      ...wishlistItem,
      status: 'pending',
      updatedAt: new Date().toISOString(),
    };
    
    // 保存到设置项
    const updatedSettingItems = [...settingItems, newSettingItem];
    await saveData('sop-setting-items', updatedSettingItems);
    
    return {
      success: true,
      syncedItems: 1,
      updatedItems: 0,
      conflictItems: 0,
      failedItems: 0,
      message: '愿望清单项已成功同步到设置项',
      timestamp: Date.now()
    };
  } catch (error) {
    console.error('同步愿望清单项到设置项失败:', error);
    return {
      success: false,
      syncedItems: 0,
      updatedItems: 0,
      conflictItems: 0,
      failedItems: 1,
      message: `同步失败: ${error instanceof Error ? error.message : String(error)}`,
      timestamp: Date.now()
    };
  }
};

// 批量同步
export const batchSync = async (direction: 'settingToWishlist' | 'wishlistToSetting'): Promise<SyncResult> => {
  try {
    let syncedCount = 0;
    let conflictCount = 0;
    
    if (direction === 'settingToWishlist') {
      // 同步所有设置项到愿望清单
      const settingItems = await getData<any[]>('sop-setting-items', []);
      const wishlistItems = await getData<any[]>('sop-wishlist-items', []);
      
      // 获取愿望清单中已有的标题
      const wishlistTitles = new Set(wishlistItems.map(item => item.title));
      
      // 筛选出要同步的设置项
      const itemsToSync = settingItems.filter(item => !wishlistTitles.has(item.title));
      
      // 同步设置项
      for (const item of itemsToSync) {
        const newWishlistItem = {
          ...item,
          status: 'pending',
          updatedAt: new Date().toISOString(),
        };
        wishlistItems.push(newWishlistItem);
        syncedCount++;
      }
      
      // 保存到愿望清单
      await saveData('sop-wishlist-items', wishlistItems);
      
      conflictCount = settingItems.length - syncedCount;
    } else {
      // 同步所有愿望清单项到设置项
      const wishlistItems = await getData<any[]>('sop-wishlist-items', []);
      const settingItems = await getData<any[]>('sop-setting-items', []);
      
      // 获取设置项中已有的标题
      const settingTitles = new Set(settingItems.map(item => item.title));
      
      // 筛选出要同步的愿望清单项
      const itemsToSync = wishlistItems.filter(item => !settingTitles.has(item.title));
      
      // 同步愿望清单项
      for (const item of itemsToSync) {
        const newSettingItem = {
          ...item,
          status: 'pending',
          updatedAt: new Date().toISOString(),
        };
        settingItems.push(newSettingItem);
        syncedCount++;
      }
      
      // 保存到设置项
      await saveData('sop-setting-items', settingItems);
      
      conflictCount = wishlistItems.length - syncedCount;
    }
    
    return {
      success: true,
      syncedItems: syncedCount,
      updatedItems: 0,
      conflictItems: conflictCount,
      failedItems: 0,
      message: `批量同步完成，成功同步 ${syncedCount} 项，跳过 ${conflictCount} 项`,
      timestamp: Date.now()
    };
  } catch (error) {
    console.error('批量同步失败:', error);
    return {
      success: false,
      syncedItems: 0,
      updatedItems: 0,
      conflictItems: 0,
      failedItems: 1,
      message: `批量同步失败: ${error instanceof Error ? error.message : String(error)}`,
      timestamp: Date.now()
    };
  }
};

