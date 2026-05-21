import { getData, saveData } from '../../services/storageService';
import { apiClient } from '../../services/api/client';
import { db } from '../database/db';

interface SyncResult {
  success: boolean;
  pushed: number;
  pulled: number;
  errors: string[];
}

interface PendingSync {
  id?: number;
  entity: string;
  operation: 'create' | 'update' | 'delete';
  data: any;
  timestamp: number;
  retryCount: number;
}

class SyncManager {
  private isSyncing = false;
  private lastSyncTime: number | null = null;
  private syncInterval = 60000;
  private offlineQueue: PendingSync[] = [];
  private isInitialized = false;
  private initializationPromise: Promise<void> | null = null;
  private currentSyncPromise: Promise<SyncResult> | null = null;
  private syncEventTarget: EventTarget;

  constructor() {
    this.syncEventTarget = new EventTarget();
    this.initializationPromise = this.initializeSync();
    this.startAutoSync();
  }

  // 添加事件监听方法
  addSyncListener(callback: (event: CustomEvent<SyncResult>) => void) {
    this.syncEventTarget.addEventListener('syncComplete', callback as EventListener);
  }

  removeSyncListener(callback: (event: CustomEvent<SyncResult>) => void) {
    this.syncEventTarget.removeEventListener('syncComplete', callback as EventListener);
  }

  private notifySyncComplete(result: SyncResult) {
    console.log('[SyncManager] 广播同步完成事件, pulled:', result.pulled);
    const event = new CustomEvent<SyncResult>('syncComplete', { detail: result });
    this.syncEventTarget.dispatchEvent(event);
  }

  private async initializeSync() {
    await this.loadOfflineQueue();
    await this.loadLastSyncTime();
    this.isInitialized = true;
    console.log('[SyncManager] 初始化完成, lastSyncTime:', this.lastSyncTime);
  }

  private async ensureInitialized() {
    if (this.initializationPromise) {
      await this.initializationPromise;
    }
  }

  private async loadLastSyncTime() {
    const stored = await getData<number | null>('last_sync_time', null);
    this.lastSyncTime = stored;
    console.log('[SyncManager] 加载lastSyncTime:', this.lastSyncTime);
  }

  private async saveLastSyncTime() {
    if (this.lastSyncTime) {
      await saveData('last_sync_time', this.lastSyncTime);
    }
  }

  private async loadOfflineQueue() {
    const stored = await getData<PendingSync[]>('offline_queue', []);
    this.offlineQueue = stored;
  }

  private async saveOfflineQueue() {
    await saveData('offline_queue', this.offlineQueue);
  }

  private async addToOfflineQueue(entity: string, operation: 'create' | 'update' | 'delete', data: any) {
    this.offlineQueue.push({
      entity,
      operation,
      data,
      timestamp: Date.now(),
      retryCount: 0,
    });
    await this.saveOfflineQueue();
  }

  private startAutoSync() {
    setInterval(() => this.sync(), this.syncInterval);
    window.addEventListener('online', () => this.sync());
  }

  private getTaskKey(task: any): string {
    return `tasks_${task.uuid || task.id || Date.now()}`;
  }

  private getEventKey(event: any): string {
    return `events_${event.uuid || event.id || Date.now()}`;
  }

  async sync(): Promise<SyncResult> {
    await this.ensureInitialized();

    if (this.currentSyncPromise) {
      console.log('[SyncManager] sync - 同步已在进行中，返回同一Promise');
      return this.currentSyncPromise;
    }

    this.currentSyncPromise = this.performSync();
    const result = await this.currentSyncPromise;
    this.currentSyncPromise = null;
    return result;
  }

  private getAuthToken(): string | null {
    // 尝试多种方式获取 token
    const tokenKeys = ['auth_token', 'sop-session', 'sop-token'];
    
    for (const key of tokenKeys) {
      const token = localStorage.getItem(key);
      if (!token || token === '[object Object]' || token === 'undefined' || token === 'null') {
        continue;
      }
      
      // 情况1: token 是双重序列化的 JSON 字符串
      // 例如: "{\"token\":\"eyJ...\",\"refreshToken\":\"...\"}"
      if (token.startsWith('{') && token.includes('\\"')) {
        try {
          const parsed = JSON.parse(token);
          if (parsed.token) {
            console.log('[SyncManager] Token 解析成功 (双重序列化格式)');
            return parsed.token;
          }
        } catch (e) {
          // 继续尝试其他解析方式
        }
      }
      
      // 情况2: token 是普通的 JSON 对象字符串
      // 例如: {"token":"eyJ...","refreshToken":"..."}
      if (token.startsWith('{')) {
        try {
          const parsed = JSON.parse(token);
          if (parsed.token) {
            console.log('[SyncManager] Token 解析成功 (JSON对象格式)');
            return parsed.token;
          }
        } catch (e) {
          // 继续尝试其他解析方式
        }
      }
      
      // 情况3: token 本身就是 JWT 字符串
      if (token.startsWith('eyJ')) {
        console.log('[SyncManager] Token 解析成功 (原始JWT格式)');
        return token;
      }
    }
    
    console.warn('[SyncManager] 无法解析认证令牌');
    return null;
  }

  private async performSync(): Promise<SyncResult> {
    this.isSyncing = true;
    console.log('[SyncManager] performSync - 开始同步');
    const result: SyncResult = {
      success: true,
      pushed: 0,
      pulled: 0,
      errors: [],
    };

    // 检查用户是否已登录
    const authToken = this.getAuthToken();
    if (!authToken) {
      console.warn('[SyncManager] 用户未登录，跳过同步');
      result.errors.push('用户未登录，无法同步');
      result.success = false;
      this.isSyncing = false;
      return result;
    }

    try {
      const pushResult = await this.pushChanges();
      result.pushed = pushResult.count;
      result.errors.push(...pushResult.errors);

      const pullResult = await this.pullChanges();
      result.pulled = pullResult.count;
      result.errors.push(...pullResult.errors);

      this.lastSyncTime = Date.now();
      await this.saveLastSyncTime();
      console.log('[SyncManager] performSync - 同步完成, pulled:', result.pulled);
      this.notifySyncComplete(result);
    } catch (error) {
      console.error('[SyncManager] performSync - 同步错误:', error);
      result.success = false;
      result.errors.push(String(error));
    } finally {
      this.isSyncing = false;
    }

    return result;
  }

  private async pushChanges(): Promise<{ success: boolean; count: number; errors: string[] }> {
    const result = { success: true, count: 0, errors: [] as string[] };

    try {
      // 获取需要同步的任务
      // 逻辑: 如果 lastSyncTime 为 null，推送所有未同步的任务 (syncedAt 为 undefined/null)
      //       如果 lastSyncTime 有值，只推送上次同步后修改的任务
      let unsyncedTasks: Task[] = [];
      let unsyncedEvents: CalendarEvent[] = [];

      if (this.lastSyncTime === null) {
        // 首次同步：推送所有 syncedAt 为 undefined 或 null 的任务
        const allTasks = await db.tasks.toArray();
        unsyncedTasks = allTasks.filter(item => !item.deleted && (item.syncedAt === undefined || item.syncedAt === null));
        
        const allEvents = await db.calendarEvents.toArray();
        unsyncedEvents = allEvents.filter(item => !item.deleted && (item.syncedAt === undefined || item.syncedAt === null));
        
        console.log(`[SyncManager] 首次同步: 发现 ${unsyncedTasks.length} 个未同步任务, ${unsyncedEvents.length} 个未同步事件`);
      } else {
        // 增量同步：推送 syncedAt 小于 lastSyncTime 的任务
        unsyncedTasks = await db.tasks
          .where('syncedAt')
          .below(this.lastSyncTime)
          .and((item) => !item.deleted)
          .toArray();
          
        unsyncedEvents = await db.calendarEvents
          .where('syncedAt')
          .below(this.lastSyncTime)
          .and((item) => !item.deleted)
          .toArray();
          
        console.log(`[SyncManager] 增量同步: 发现 ${unsyncedTasks.length} 个待同步任务`);
      }

      const bulkData: Record<string, any> = {};

      for (const task of unsyncedTasks) {
        const key = this.getTaskKey(task);
        bulkData[key] = {
          ...task,
          userId: task.userId || 'user1',
          type: 'task',
        };
      }

      for (const event of unsyncedEvents) {
        const key = this.getEventKey(event);
        bulkData[key] = {
          ...event,
          userId: event.userId || 'user1',
          type: 'event',
        };
      }

      if (Object.keys(bulkData).length > 0) {
        try {
          await apiClient.post('/data/bulk-save', { data: bulkData });
        } catch (bulkError: any) {
          // 处理网络错误和认证错误
          const errorMessage = bulkError?.message || '';
          const errorStatus = bulkError?.response?.status;
          
          if (errorStatus === 401 || 
               errorMessage.includes('401') || 
               errorMessage.includes('UNAUTHORIZED') ||
               errorMessage.includes('认证失败') ||
               errorMessage.includes('net::ERR_FAILED') ||
               errorMessage.includes('Failed to connect') ||
               errorMessage.includes('Network Error')) {
             console.warn('[SyncManager] pushChanges - 网络或认证问题，跳过推送');
             return result;
           }
          throw bulkError;
        }

        // 批量更新已同步的任务
        const now = Date.now();
        const taskUpdates = unsyncedTasks.map(t => ({ id: t.id!, changes: { syncedAt: now } }));
        const eventUpdates = unsyncedEvents.map(e => ({ id: e.id!, changes: { syncedAt: now } }));
        
        await db.transaction('rw', db.tasks, db.calendarEvents, async () => {
          for (const update of taskUpdates) {
            await db.tasks.update(update.id, update.changes);
          }
          for (const update of eventUpdates) {
            await db.calendarEvents.update(update.id, update.changes);
          }
        });
        
        result.count += taskUpdates.length + eventUpdates.length;
      }

      const deletedTasks = await db.tasks
        .where('deleted')
        .equals(1)
        .and((item) => !item.syncedAt || item.syncedAt < Date.now() - 60000)
        .toArray();

      for (const item of deletedTasks) {
        try {
          const key = this.getTaskKey(item);
          await apiClient.delete(`/data/delete/${key}`);
          await db.tasks.delete(item.id!);
          result.count++;
        } catch (error) {
          const deleteKey = this.getTaskKey(item);
          result.errors.push(`Failed to delete ${deleteKey}: ${String(error)}`);
        }
      }
    } catch (error) {
      result.errors.push(String(error));
    }

    return result;
  }

  private async pullChanges(): Promise<{ success: boolean; count: number; errors: string[] }> {
    const result = { success: true, count: 0, errors: [] as string[] };

    try {
      const sinceTime = this.lastSyncTime || 0;
      console.log('[SyncManager] pullChanges - 请求同步, since:', sinceTime);
      
      let apiResponse: any;
      try {
        apiResponse = await apiClient.get<any>('/data/sync', { since: sinceTime });
        console.log('[SyncManager] pullChanges - API响应类型:', typeof apiResponse);
      } catch (apiError: any) {
        const errorMessage = apiError?.message || apiError?.toString() || 'Unknown error';
        const errorStatus = apiError?.response?.status;
        const errorData = apiError?.response?.data;
        
        console.log('[SyncManager] pullChanges - 错误诊断:', {
          errorMessage,
          errorStatus,
          errorData,
          isAxiosError: apiError?.isAxiosError,
          code: apiError?.code,
          name: apiError?.name,
          stack: apiError?.stack?.substring(0, 200)
        });
        
        const isNetworkError = apiError?.code === 'ERR_NETWORK' ||
                               apiError?.code === 'ECONNABORTED' ||
                               errorMessage.includes('Network Error') ||
                               errorMessage.includes('net::ERR_FAILED') ||
                               errorMessage.includes('Failed to connect');
        
        const isAuthError = errorStatus === 401 ||
                           errorMessage.includes('401') ||
                           errorMessage.includes('UNAUTHORIZED') ||
                           errorMessage.includes('认证失败');
        
        const isHeaderTooLarge = errorStatus === 431;
        
        if (isNetworkError || isAuthError || isHeaderTooLarge) {
          console.warn('[SyncManager] pullChanges - 跳过同步 (状态码:', errorStatus, ')');
          return result;
        }
        
        console.error('[SyncManager] pullChanges - API错误详情:', {
          message: errorMessage,
          status: errorStatus,
          data: errorData
        });
        
        throw apiError;
      }
      
      let syncData: Record<string, any> | null = null;
      
      if (apiResponse && typeof apiResponse === 'object') {
        if ('success' in apiResponse && (apiResponse as any).data) {
          const innerData = (apiResponse as any).data;
          if (innerData && typeof innerData === 'object') {
            if ('data' in innerData) {
              syncData = (innerData as any).data;
            } else {
              syncData = innerData;
            }
          } else if (typeof innerData === 'object') {
            syncData = innerData;
          }
        } else if (!('success' in apiResponse)) {
          syncData = apiResponse as any;
        }
      }
      
      console.log('[SyncManager] pullChanges - syncData:', syncData ? `对象 (${Object.keys(syncData).length} 条)` : 'null');

      if (!syncData || Object.keys(syncData).length === 0) {
        console.log('[SyncManager] pullChanges - 无数据需要同步');
        return result;
      }

      // 批量处理数据
      const tasksToAdd: any[] = [];
      const tasksToUpdate: Array<{ id: number; changes: any }> = [];
      const eventsToAdd: any[] = [];
      const eventsToUpdate: Array<{ id: number; changes: any }> = [];

      for (const [key, data] of Object.entries(syncData)) {
        const item = data as any;
        if (!item || typeof item !== 'object') continue;

        if (item.type === 'task' || key.startsWith('task_') || key.startsWith('tasks_')) {
          const uuidValue = item?.uuid ?? null;
          if (!uuidValue || typeof uuidValue !== 'string' || uuidValue.trim() === '') continue;

          const validPriorities = ['low', 'medium', 'high', 'urgent'] as const;
          const priorityValue = item.priority || 'medium';
          const taskData = {
            uuid: String(uuidValue),
            title: String(item.title || 'Untitled'),
            description: String(item.description || ''),
            priority: validPriorities.includes(priorityValue as any) ? priorityValue as 'low' | 'medium' | 'high' | 'urgent' : 'medium',
            status: String(item.status || 'pending'),
            dueDate: item.dueDate || null,
            estimatedTime: Number(item.estimatedTime || 0),
            actualTime: Number(item.actualTime || 0),
            completedAt: item.completedAt || null,
            isCalendarEvent: Boolean(item.isCalendarEvent || false),
            startDate: item.startDate || undefined,
            endDate: item.endDate || undefined,
            allDay: Boolean(item.allDay || false),
            color: item.color || undefined,
            location: item.location || undefined,
            reminderMinutes: item.reminderMinutes || undefined,
            parentId: item.parentId || null,
            isExpanded: item.isExpanded ?? true,
            level: item.level ?? 0,
            progress: item.progress ?? 0,
            projectId: item.projectId || null,
            createdAt: String(item.createdAt || new Date().toISOString()),
            updatedAt: new Date().toISOString(),
            syncedAt: Date.now(),
            deleted: false
          };
          tasksToAdd.push(taskData);
          result.count++;

        } else if (item.type === 'event' || key.startsWith('event_') || key.startsWith('events_')) {
          const uuidValue = item?.uuid ?? null;
          if (!uuidValue || typeof uuidValue !== 'string' || uuidValue.trim() === '') continue;

          const eventData = {
            uuid: uuidValue,
            title: item.title || 'Untitled Event',
            description: item.description || '',
            startDate: item.startDate || new Date().toISOString(),
            endDate: item.endDate || new Date().toISOString(),
            allDay: item.allDay || false,
            color: item.color || '#1890ff',
            location: item.location || undefined,
            reminderMinutes: item.reminderMinutes || undefined,
            relatedTaskId: item.relatedTaskId || undefined,
            createdAt: item.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            syncedAt: Date.now(),
            deleted: false
          };
          eventsToAdd.push(eventData);
          result.count++;
        }
      }

      // 批量插入任务
      if (tasksToAdd.length > 0) {
        console.log(`[SyncManager] 批量添加 ${tasksToAdd.length} 个任务`);
        await db.tasks.bulkAdd(tasksToAdd);
        console.log(`[SyncManager] 批量添加任务完成`);
      }

      // 批量插入事件
      if (eventsToAdd.length > 0) {
        console.log(`[SyncManager] 批量添加 ${eventsToAdd.length} 个事件`);
        await db.calendarEvents.bulkAdd(eventsToAdd);
        console.log(`[SyncManager] 批量添加事件完成`);
      }
    } catch (error) {
      console.error('[SyncManager] pullChanges错误:', error);
      result.errors.push(String(error));
    }

    return result;
  }

  async pushNow(entity: string, operation: 'create' | 'update' | 'delete', data: any) {
    await this.ensureInitialized();

    if (navigator.onLine) {
      try {
        let key: string;
        let value: any;

        if (entity === 'tasks') {
          key = this.getTaskKey(data);
        } else if (entity === 'events') {
          key = this.getEventKey(data);
        } else {
          key = `${entity}_${data.uuid || data.id || Date.now()}`;
        }

        value = {
          ...data,
          userId: data.userId || 'user1',
          type: entity === 'tasks' ? 'task' : entity === 'events' ? 'event' : entity,
        };

        if (operation === 'delete') {
          await apiClient.delete(`/data/delete/${key}`);
          if (entity === 'tasks' && data.uuid) {
            const existing = await db.tasks.where('uuid').equals(data.uuid).first();
            if (existing?.id) {
              await db.tasks.delete(existing.id);
            }
          }
        } else {
          await apiClient.post('/data/save', { key, value });

          if (entity === 'tasks') {
            const validPriorities = ['low', 'medium', 'high', 'urgent'] as const;
            const priorityValue = data.priority || 'medium';
            const taskData = {
              uuid: String(data.uuid || key),
              title: String(data.title || 'Untitled'),
              description: String(data.description || ''),
              priority: validPriorities.includes(priorityValue as any) ? priorityValue as 'low' | 'medium' | 'high' | 'urgent' : 'medium',
              status: String(data.status || 'pending'),
              dueDate: data.dueDate || null,
              estimatedTime: Number(data.estimatedTime || 0),
              actualTime: Number(data.actualTime || 0),
              completedAt: data.completedAt || null,
              isCalendarEvent: Boolean(data.isCalendarEvent || false),
              startDate: data.startDate || undefined,
              endDate: data.endDate || undefined,
              allDay: Boolean(data.allDay || false),
              color: data.color || undefined,
              location: data.location || undefined,
              reminderMinutes: data.reminderMinutes || undefined,
              parentId: data.parentId || null,
              isExpanded: data.isExpanded ?? true,
              level: data.level ?? 0,
              progress: data.progress ?? 0,
              projectId: data.projectId || null,
              createdAt: String(data.createdAt || new Date().toISOString()),
              updatedAt: new Date().toISOString(),
              syncedAt: Date.now(),
              deleted: false
            };

            const existing = await db.tasks.where('uuid').equals(taskData.uuid).first();
            if (existing?.id) {
              await db.tasks.update(existing.id, taskData);
            } else {
              await db.tasks.add(taskData);
            }
          } else if (entity === 'events') {
            const eventData = {
              uuid: String(data.uuid || key),
              title: String(data.title || 'Untitled Event'),
              description: String(data.description || ''),
              startDate: data.startDate || new Date().toISOString(),
              endDate: data.endDate || new Date().toISOString(),
              allDay: data.allDay || false,
              color: data.color || '#1890ff',
              location: data.location || undefined,
              reminderMinutes: data.reminderMinutes || undefined,
              relatedTaskId: data.relatedTaskId || undefined,
              createdAt: data.createdAt || new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              syncedAt: Date.now(),
              deleted: false
            };

            const existing = await db.calendarEvents.where('uuid').equals(eventData.uuid).first();
            if (existing?.id) {
              await db.calendarEvents.update(existing.id, eventData);
            } else {
              await db.calendarEvents.add(eventData);
            }
          }
        }

        return { success: true };
      } catch (error) {
        this.addToOfflineQueue(entity, operation, data);
        return { success: false, error: String(error) };
      }
    } else {
      this.addToOfflineQueue(entity, operation, data);
      return { success: false, error: 'Offline' };
    }
  }

  getStatus() {
    return {
      isSyncing: this.isSyncing,
      lastSyncTime: this.lastSyncTime,
      pendingCount: this.offlineQueue.length,
      isOnline: navigator.onLine,
    };
  }

  async processOfflineQueue() {
    await this.ensureInitialized();

    const remaining: PendingSync[] = [];

    for (const item of this.offlineQueue) {
      try {
        const result = await this.pushNow(item.entity, item.operation, item.data);
        if (!result.success) {
          item.retryCount++;
          if (item.retryCount < 3) {
            remaining.push(item);
          }
        }
      } catch {
        item.retryCount++;
        if (item.retryCount < 3) {
          remaining.push(item);
        }
      }
    }

    this.offlineQueue = remaining;
    await this.saveOfflineQueue();
  }
}

export const syncManager = new SyncManager();

// 暴露到window对象以便测试
if (typeof window !== 'undefined') {
  (window as any).syncManager = syncManager;
}
