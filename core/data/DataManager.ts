import { IDataManager, DataTypeConfig, DataResult, DataError, BaseDataItem, DataOperationType } from './types';
import { Validator } from './Validator';
import { Migrator } from './Migrator';
import { FileProcessor, FileFormat, ProgressCallback } from './FileProcessor';
import { sessionManager } from '../../auth/SessionManager';

// 存储适配器实现
class LocalStorageAdapter {
  private storage: Storage;
  
  constructor() {
    this.storage = localStorage;
  }
  
  async initialize(): Promise<void> {
    // 检查localStorage是否可用
    try {
      const testKey = '__data_manager_test__';
      this.storage.setItem(testKey, 'test');
      this.storage.removeItem(testKey);
    } catch (error) {
      throw new Error('localStorage is not available');
    }
  }
  
  async save(key: string, data: any, options?: {
    compress?: boolean;
    ttl?: number;
  }): Promise<void> {
    // 生成带用户ID的键名
    const userKey = this.generateUserKey(key);
    const serialized = JSON.stringify(data);
    this.storage.setItem(userKey, serialized);
  }
  
  async get(key: string, options?: {
    decompress?: boolean;
  }): Promise<any | null> {
    // 生成带用户ID的键名
    const userKey = this.generateUserKey(key);
    const data = this.storage.getItem(userKey);
    if (data === null) {
      return null;
    }
    return JSON.parse(data);
  }
  
  async delete(key: string): Promise<void> {
    // 生成带用户ID的键名
    const userKey = this.generateUserKey(key);
    this.storage.removeItem(userKey);
  }
  
  async listKeys(prefix?: string): Promise<string[]> {
    const keys: string[] = [];
    const basePrefix = prefix ? `${this.generateUserKey('')}${prefix}` : this.generateUserKey('');
    
    for (let i = 0; i < this.storage.length; i++) {
      const key = this.storage.key(i);
      if (key && key.startsWith(basePrefix)) {
        // 去除用户ID前缀，返回原始键名
        const originalKey = key.replace(this.generateUserKey(''), '');
        keys.push(originalKey);
      }
    }
    return keys;
  }
  
  async clear(prefix?: string): Promise<void> {
    if (prefix) {
      const keys = await this.listKeys(prefix);
      keys.forEach(key => {
        const userKey = this.generateUserKey(key);
        this.storage.removeItem(userKey);
      });
    } else {
      // 只清除当前用户的数据
      const prefix = this.generateUserKey('');
      const keysToRemove: string[] = [];
      
      for (let i = 0; i < this.storage.length; i++) {
        const key = this.storage.key(i);
        if (key && key.startsWith(prefix)) {
          keysToRemove.push(key);
        }
      }
      
      for (const key of keysToRemove) {
        this.storage.removeItem(key);
      }
    }
  }
  
  async getSize(prefix?: string): Promise<number> {
    let size = 0;
    const basePrefix = prefix ? `${this.generateUserKey('')}${prefix}` : this.generateUserKey('');
    
    for (let i = 0; i < this.storage.length; i++) {
      const key = this.storage.key(i);
      if (key && key.startsWith(basePrefix)) {
        const value = this.storage.getItem(key);
        if (value) {
          size += key.length + value.length;
        }
      }
    }
    return size;
  }
  
  async exists(key: string): Promise<boolean> {
    const userKey = this.generateUserKey(key);
    return this.storage.getItem(userKey) !== null;
  }
  
  async batch(operations: Array<{
    type: 'save' | 'get' | 'delete';
    key: string;
    data?: any;
  }>): Promise<any[]> {
    const results: any[] = [];
    
    for (const op of operations) {
      switch (op.type) {
        case 'save':
          await this.save(op.key, op.data!);
          results.push(null);
          break;
        case 'get':
          results.push(await this.get(op.key));
          break;
        case 'delete':
          await this.delete(op.key);
          results.push(null);
          break;
      }
    }
    
    return results;
  }
  
  async close(): Promise<void> {
    // localStorage不需要关闭
  }
  
  // 生成带用户ID的键名
  private generateUserKey(key: string): string {
    // 避免循环依赖，直接读取session数据
    const getCurrentUserId = (): string | null => {
      try {
        const sessionStr = localStorage.getItem('sop-session');
        if (sessionStr) {
          const session = JSON.parse(sessionStr);
          return session?.userId || null;
        }
      } catch (error) {
        console.error('获取用户ID失败:', error);
      }
      return null;
    };
    
    const userId = getCurrentUserId();
    return userId ? `user-${userId}-${key}` : key;
  }
}

// 事件总线
class EventBus {
  private listeners: Map<string, Array<(event: any) => void>> = new Map();
  
  on(event: string, listener: (event: any) => void): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(listener);
  }
  
  off(event: string, listener: (event: any) => void): void {
    const listeners = this.listeners.get(event);
    if (listeners) {
      const index = listeners.indexOf(listener);
      if (index > -1) {
        listeners.splice(index, 1);
      }
    }
  }
  
  emit(event: string, data: any): void {
    const listeners = this.listeners.get(event);
    if (listeners) {
      listeners.forEach(listener => {
        try {
          listener(data);
        } catch (error) {
          console.error(`Error in event listener for '${event}':`, error);
        }
      });
    }
  }
}

// 数据变更日志接口
  interface DataChangeLog {
    id: string;
    type: string;
    operation: DataOperationType;
    dataId: string;
    dataType: string;
    changes: any;
    timestamp: number;
    userId: string | null;
  }
  
  // 数据管理器实现
  export class DataManager implements IDataManager {
    private static instance: DataManager;
    private adapters: Map<string, LocalStorageAdapter> = new Map();
    private typeConfigs: Map<string, DataTypeConfig> = new Map();
    private eventBus = new EventBus();
    private validator = new Validator();
    private migrator = new Migrator();
    private isInitialized = false;
    private metrics = {
      cacheHits: 0,
      cacheMisses: 0,
      operations: {
        create: 0,
        read: 0,
        update: 0,
        delete: 0,
        batch: 0
      } as Record<DataOperationType, number>,
      errors: {} as Record<string, number>
    };
    private changeLogs: DataChangeLog[] = [];
    private maxChangeLogs = 1000; // 最大变更日志数量
    
    private constructor() {
      // 初始化默认适配器
      this.adapters.set('localStorage', new LocalStorageAdapter());
      // 加载变更日志
      this.loadChangeLogs();
    }
    
    static getInstance(): DataManager {
      if (!DataManager.instance) {
        DataManager.instance = new DataManager();
      }
      return DataManager.instance;
    }
    
    async initialize(options?: {
      defaultBackend?: 'localStorage' | 'indexedDB' | 'remote';
      logLevel?: 'debug' | 'info' | 'warn' | 'error';
      enableMetrics?: boolean;
    }): Promise<void> {
      if (this.isInitialized) return;
      
      // 初始化所有适配器
      for (const adapter of this.adapters.values()) {
        await adapter.initialize();
      }
      
      this.isInitialized = true;
      this.eventBus.emit('initialized', { timestamp: Date.now() });
    }
    
    registerType(config: DataTypeConfig): void {
      this.typeConfigs.set(config.type, config);
    }
    
    unregisterType(type: string): void {
      this.typeConfigs.delete(type);
    }
    
    getTypeConfig(type: string): DataTypeConfig | null {
      return this.typeConfigs.get(type) || null;
    }
    
    // 保存变更日志
    private saveChangeLog(log: DataChangeLog): void {
      this.changeLogs.push(log);
      
      // 限制变更日志数量
      if (this.changeLogs.length > this.maxChangeLogs) {
        this.changeLogs = this.changeLogs.slice(-this.maxChangeLogs);
      }
      
      // 保存到本地存储
      this.adapters.get('localStorage')?.save('dataChangeLogs', this.changeLogs);
    }
    
    // 加载变更日志
    private loadChangeLogs(): void {
      try {
        const logs = this.adapters.get('localStorage')?.get('dataChangeLogs');
        if (logs && Array.isArray(logs)) {
          this.changeLogs = logs;
        }
      } catch (error) {
        console.error('加载变更日志失败:', error);
        this.changeLogs = [];
      }
    }
    
    // 获取变更日志
    getChangeLogs(options?: {
      limit?: number;
      offset?: number;
      types?: string[];
      operations?: DataOperationType[];
    }): DataChangeLog[] {
      let logs = [...this.changeLogs];
      
      // 按时间倒序排列
      logs.sort((a, b) => b.timestamp - a.timestamp);
      
      // 应用过滤条件
      if (options?.types) {
        logs = logs.filter(log => options.types?.includes(log.dataType));
      }
      
      if (options?.operations) {
        logs = logs.filter(log => options.operations?.includes(log.operation));
      }
      
      // 应用分页
      if (options?.offset !== undefined) {
        logs = logs.slice(options.offset);
      }
      
      if (options?.limit !== undefined) {
        logs = logs.slice(0, options.limit);
      }
      
      return logs;
    }
    
    // 清除变更日志
    clearChangeLogs(): void {
      this.changeLogs = [];
      this.adapters.get('localStorage')?.save('dataChangeLogs', []);
    }
    
    // 获取当前用户ID
    private getCurrentUserId(): string | null {
      try {
        const sessionStr = localStorage.getItem('sop-session');
        if (sessionStr) {
          const session = JSON.parse(sessionStr);
          return session?.userId || null;
        }
      } catch (error) {
        console.error('获取用户ID失败:', error);
      }
      return null;
    }

  getRegisteredTypes(): string[] {
    return Array.from(this.typeConfigs.keys());
  }

  /**
   * 获取数据统计信息
   */
  async getDataStats(): Promise<Record<string, number>> {
    try {
      const stats: Record<string, number> = {};
      const registeredTypes = this.getRegisteredTypes();
      
      // 获取所有注册数据类型的统计
      for (const type of registeredTypes) {
        const result = await this.list(type);
        if (result.success && result.data) {
          stats[type] = result.data.length;
        } else {
          stats[type] = 0;
        }
      }
      
      return stats;
    } catch (error: any) {
      console.error('获取数据统计失败:', error);
      return {};
    }
  }
  
  async create<T extends BaseDataItem>(type: string, data: Omit<T, 'id' | 'createdAt' | 'updatedAt' | 'type'>, options?: {
    skipValidation?: boolean;
    skipHooks?: boolean;
  }): Promise<DataResult<T>> {
    const startTime = Date.now();
    this.metrics.operations.create++;
    
    try {
      const config = this.typeConfigs.get(type);
      if (!config) {
        return this.errorResult<T>('TYPE_NOT_REGISTERED', `Data type '${type}' is not registered`);
      }
      
      // 应用前置钩子
      let processedData = { ...data };
      if (config.hooks?.beforeCreate && !options?.skipHooks) {
        processedData = await config.hooks.beforeCreate(processedData);
      }
      
      // 验证数据
      if (!options?.skipValidation) {
        const validation = this.validator.validate(config.schema, processedData);
        if (!validation.valid) {
          return this.errorResult<T>('VALIDATION_ERROR', 'Data validation failed', validation.errors);
        }
      }
      
      // 创建完整数据对象
      const now = new Date().toISOString();
      const newData: T = {
        ...processedData,
        id: this.generateId(),
        type,
        createdAt: now,
        updatedAt: now,
        version: config.migration?.version || 1
      } as T;
      
      // 保存数据
      const adapter = this.adapters.get(config.storage.backend) || this.adapters.get('localStorage');
      const storageKey = config.storage.key;
      
      // 获取现有数据
      const existingData = await adapter.get(storageKey) || [];
      existingData.push(newData);
      
      // 保存更新后的数据
      await adapter.save(storageKey, existingData, {
        compress: config.storage.compress
      });
      
      // 应用后置钩子
      if (config.hooks?.afterCreate && !options?.skipHooks) {
        await config.hooks.afterCreate(newData);
      }
      
      // 保存变更日志
      this.saveChangeLog({
        id: this.generateId(),
        type: 'data_change',
        operation: 'create',
        dataId: newData.id,
        dataType: type,
        changes: newData,
        timestamp: Date.now(),
        userId: this.getCurrentUserId()
      });
      
      // 触发事件
      this.eventBus.emit('dataCreated', {
        type,
        data: newData,
        timestamp: Date.now()
      });
      
      // 触发数据变更事件，用于同步
      this.eventBus.emit('dataChanged', {
        type,
        operation: 'create',
        data: newData,
        timestamp: Date.now()
      });
      
      return this.successResult<T>(newData, {
        took: Date.now() - startTime
      });
    } catch (error: any) {
      return this.handleError<T>('CREATE_FAILED', 'Failed to create data', error);
    }
  }
  
  async read<T extends BaseDataItem>(type: string, id: string, options?: {
    includeMetadata?: boolean;
    forceRefresh?: boolean;
  }): Promise<DataResult<T>> {
    const startTime = Date.now();
    this.metrics.operations.read++;
    
    try {
      const config = this.typeConfigs.get(type);
      if (!config) {
        return this.errorResult<T>('TYPE_NOT_REGISTERED', `Data type '${type}' is not registered`);
      }
      
      // 获取数据
      const adapter = this.adapters.get(config.storage.backend) || this.adapters.get('localStorage');
      const storageKey = config.storage.key;
      
      const dataList = await adapter.get(storageKey) || [];
      const data = dataList.find((item: any) => item.id === id && item.type === type);
      
      if (!data) {
        return this.errorResult<T>('NOT_FOUND', `Data with id '${id}' not found`);
      }
      
      return this.successResult<T>(data as T, {
        took: Date.now() - startTime
      });
    } catch (error: any) {
      return this.handleError<T>('READ_FAILED', 'Failed to read data', error);
    }
  }
  
  async update<T extends BaseDataItem>(type: string, id: string, updates: Partial<T>, options?: {
    skipValidation?: boolean;
    skipHooks?: boolean;
  }): Promise<DataResult<T>> {
    const startTime = Date.now();
    this.metrics.operations.update++;
    
    try {
      const config = this.typeConfigs.get(type);
      if (!config) {
        return this.errorResult<T>('TYPE_NOT_REGISTERED', `Data type '${type}' is not registered`);
      }
      
      // 获取数据
      const adapter = this.adapters.get(config.storage.backend) || this.adapters.get('localStorage');
      const storageKey = config.storage.key;
      
      const dataList = await adapter.get(storageKey) || [];
      const dataIndex = dataList.findIndex((item: any) => item.id === id && item.type === type);
      
      if (dataIndex === -1) {
        return this.errorResult<T>('NOT_FOUND', `Data with id '${id}' not found`);
      }
      
      const existingData = dataList[dataIndex];
      
      // 应用前置钩子
      let processedUpdates = { ...updates };
      if (config.hooks?.beforeUpdate && !options?.skipHooks) {
        processedUpdates = await config.hooks.beforeUpdate(id, processedUpdates);
      }
      
      // 合并更新
      const updatedData = {
        ...existingData,
        ...processedUpdates,
        updatedAt: new Date().toISOString()
      };
      
      // 验证数据
      if (!options?.skipValidation) {
        const validation = this.validator.validate(config.schema, updatedData);
        if (!validation.valid) {
          return this.errorResult<T>('VALIDATION_ERROR', 'Data validation failed', validation.errors);
        }
      }
      
      // 保存更新后的数据
      dataList[dataIndex] = updatedData;
      await adapter.save(storageKey, dataList, {
        compress: config.storage.compress
      });
      
      // 应用后置钩子
      if (config.hooks?.afterUpdate && !options?.skipHooks) {
        await config.hooks.afterUpdate(id, updatedData);
      }
      
      // 保存变更日志
      this.saveChangeLog({
        id: this.generateId(),
        type: 'data_change',
        operation: 'update',
        dataId: id,
        dataType: type,
        changes: { previous: existingData, current: updatedData },
        timestamp: Date.now(),
        userId: this.getCurrentUserId()
      });
      
      // 触发事件
      this.eventBus.emit('dataUpdated', {
        type,
        id,
        data: updatedData,
        timestamp: Date.now()
      });
      
      // 触发数据变更事件，用于同步
      this.eventBus.emit('dataChanged', {
        type,
        operation: 'update',
        data: updatedData,
        timestamp: Date.now()
      });
      
      return this.successResult<T>(updatedData as T, {
        took: Date.now() - startTime
      });
    } catch (error: any) {
      return this.handleError<T>('UPDATE_FAILED', 'Failed to update data', error);
    }
  }
  
  async delete(type: string, id: string, options?: {
    skipHooks?: boolean;
  }): Promise<DataResult<boolean>> {
    const startTime = Date.now();
    this.metrics.operations.delete++;
    
    try {
      const config = this.typeConfigs.get(type);
      if (!config) {
        return this.errorResult<boolean>('TYPE_NOT_REGISTERED', `Data type '${type}' is not registered`);
      }
      
      // 获取数据
      const adapter = this.adapters.get(config.storage.backend) || this.adapters.get('localStorage');
      const storageKey = config.storage.key;
      
      const dataList = await adapter.get(storageKey) || [];
      const initialLength = dataList.length;
      
      // 查找要删除的数据
      const deletedItem = dataList.find((item: any) => item.id === id && item.type === type);
      
      // 应用前置钩子
      if (config.hooks?.beforeDelete && !options?.skipHooks) {
        await config.hooks.beforeDelete(id);
      }
      
      // 删除数据
      const updatedData = dataList.filter((item: any) => !(item.id === id && item.type === type));
      
      if (updatedData.length === initialLength) {
        return this.errorResult<boolean>('NOT_FOUND', `Data with id '${id}' not found`);
      }
      
      // 保存更新后的数据
      await adapter.save(storageKey, updatedData, {
        compress: config.storage.compress
      });
      
      // 应用后置钩子
      if (config.hooks?.afterDelete && !options?.skipHooks) {
        await config.hooks.afterDelete(id);
      }
      
      // 保存变更日志
      this.saveChangeLog({
        id: this.generateId(),
        type: 'data_change',
        operation: 'delete',
        dataId: id,
        dataType: type,
        changes: deletedItem,
        timestamp: Date.now(),
        userId: this.getCurrentUserId()
      });
      
      // 触发事件
      this.eventBus.emit('dataDeleted', {
        type,
        id,
        timestamp: Date.now(),
        deletedItem: deletedItem,
        storageKey: storageKey
      });
      
      // 触发数据变更事件，用于同步
      this.eventBus.emit('dataChanged', {
        type,
        operation: 'delete',
        data: { id },
        timestamp: Date.now(),
        deletedItem: deletedItem,
        storageKey: storageKey
      });
      
      return this.successResult<boolean>(true, {
        took: Date.now() - startTime
      });
    } catch (error: any) {
      return this.handleError<boolean>('DELETE_FAILED', 'Failed to delete data', error);
    }
  }
  
  async list<T extends BaseDataItem>(type: string, options?: {
    filters?: Record<string, any>;
    sort?: Record<string, 'asc' | 'desc'>;
    page?: number;
    pageSize?: number;
    includeMetadata?: boolean;
    forceRefresh?: boolean;
  }): Promise<DataResult<T[]>> {
    const startTime = Date.now();
    this.metrics.operations.read++;
    
    try {
      const config = this.typeConfigs.get(type);
      if (!config) {
        return this.errorResult<T[]>('TYPE_NOT_REGISTERED', `Data type '${type}' is not registered`);
      }
      
      // 获取数据
      const adapter = this.adapters.get(config.storage.backend) || this.adapters.get('localStorage');
      const storageKey = config.storage.key;
      
      let dataList = await adapter.get(storageKey) || [];
      
      // 过滤数据类型
      dataList = dataList.filter((item: any) => item.type === type);
      
      // 执行数据迁移
      dataList = this.migrator.migrate(type, dataList, config);
      
      // 如果数据有变化，保存迁移后的数据
      await adapter.save(storageKey, dataList, {
        compress: config.storage.compress
      });
      
      // 应用过滤条件
      if (options?.filters) {
        dataList = dataList.filter((item: any) => {
          for (const [key, value] of Object.entries(options.filters!)) {
            if (item[key] !== value) {
              return false;
            }
          }
          return true;
        });
      }
      
      // 应用排序
      if (options?.sort) {
        dataList.sort((a: any, b: any) => {
          for (const [key, direction] of Object.entries(options.sort!)) {
            if (a[key] < b[key]) {
              return direction === 'asc' ? -1 : 1;
            }
            if (a[key] > b[key]) {
              return direction === 'asc' ? 1 : -1;
            }
          }
          return 0;
        });
      }
      
      // 应用分页
      let total = dataList.length;
      let paginatedData = dataList;
      
      if (options?.page && options?.pageSize) {
        const start = (options.page - 1) * options.pageSize;
        const end = start + options.pageSize;
        paginatedData = dataList.slice(start, end);
      }
      
      return this.successResult<T[]>(paginatedData as T[], {
        took: Date.now() - startTime,
        total,
        page: options?.page,
        pageSize: options?.pageSize
      });
    } catch (error: any) {
      return this.handleError<T[]>('LIST_FAILED', 'Failed to list data', error);
    }
  }
  
  async batch<T extends BaseDataItem>(operations: Array<{
    type: DataOperationType;
    dataType: string;
    data?: Omit<T, 'id' | 'createdAt' | 'updatedAt' | 'type'>;
    id?: string;
    updates?: Partial<T>;
    filters?: Record<string, any>;
  }>, options?: {
    skipValidation?: boolean;
    skipHooks?: boolean;
    transactional?: boolean;
  }): Promise<DataResult<Array<DataResult<T>>>> {
    const startTime = Date.now();
    this.metrics.operations.batch++;
    
    try {
      const results: Array<DataResult<T>> = [];
      
      for (const op of operations) {
        let result: DataResult<T>;
        
        switch (op.type) {
          case 'create':
            result = await this.create(op.dataType, op.data!, options);
            break;
          case 'read':
            if (!op.id) {
              result = this.errorResult<T>('INVALID_OPERATION', 'ID is required for read operation');
            } else {
              // 为read操作创建正确的options类型
              const readOptions = {
                includeMetadata: options?.skipValidation || false,
                forceRefresh: false
              };
              result = await this.read(op.dataType, op.id, readOptions);
            }
            break;
          case 'update':
            if (!op.id || !op.updates) {
              result = this.errorResult<T>('INVALID_OPERATION', 'ID and updates are required for update operation');
            } else {
              result = await this.update(op.dataType, op.id, op.updates, options);
            }
            break;
          case 'delete':
            if (!op.id) {
              result = this.errorResult<T>('INVALID_OPERATION', 'ID is required for delete operation');
            } else {
              // 正确的类型转换：先转换为unknown，再转换为目标类型
              result = (await this.delete(op.dataType, op.id, options)) as unknown as DataResult<T>;
            }
            break;
          default:
            result = this.errorResult<T>('INVALID_OPERATION', `Invalid operation type '${op.type}'`);
        }
        
        results.push(result);
        
        // 事务模式下，如果有一个操作失败，回滚（简单实现，实际需要更复杂的回滚逻辑）
        if (options?.transactional && !result.success) {
          return this.errorResult<Array<DataResult<T>>>('TRANSACTION_FAILED', 'Batch transaction failed', results);
        }
      }
      
      return this.successResult<Array<DataResult<T>>>(results, {
        took: Date.now() - startTime
      });
    } catch (error: any) {
      return this.handleError<Array<DataResult<T>>>('BATCH_FAILED', 'Failed to execute batch operations', error);
    }
  }
  
  async query<T extends BaseDataItem>(type: string, query: {
    filters?: {
      $and?: Array<Record<string, any>>;
      $or?: Array<Record<string, any>>;
      [key: string]: any;
    };
    sort?: Record<string, 'asc' | 'desc'>;
    limit?: number;
    offset?: number;
    projections?: string[];
  }, options?: {
    includeMetadata?: boolean;
    forceRefresh?: boolean;
  }): Promise<DataResult<T[]>> {
    // 简单实现，实际可以使用更复杂的查询引擎
    const startTime = Date.now();
    this.metrics.operations.read++;
    
    try {
      const config = this.typeConfigs.get(type);
      if (!config) {
        return this.errorResult<T[]>('TYPE_NOT_REGISTERED', `Data type '${type}' is not registered`);
      }
      
      // 获取数据
      const adapter = this.adapters.get(config.storage.backend) || this.adapters.get('localStorage');
      const storageKey = config.storage.key;
      
      let dataList = await adapter.get(storageKey) || [];
      
      // 过滤数据类型
      dataList = dataList.filter((item: any) => item.type === type);
      
      // 应用查询过滤（简单实现）
      if (query.filters) {
        dataList = dataList.filter((item: any) => {
          // 处理简单键值对过滤
          for (const [key, value] of Object.entries(query.filters!)) {
            if (key === '$and' || key === '$or') continue;
            if (item[key] !== value) {
              return false;
            }
          }
          return true;
        });
      }
      
      // 应用排序
      if (query.sort) {
        dataList.sort((a: any, b: any) => {
          for (const [key, direction] of Object.entries(query.sort!)) {
            if (a[key] < b[key]) {
              return direction === 'asc' ? -1 : 1;
            }
            if (a[key] > b[key]) {
              return direction === 'asc' ? 1 : -1;
            }
          }
          return 0;
        });
      }
      
      // 应用偏移和限制
      let paginatedData = dataList;
      if (query.offset !== undefined) {
        paginatedData = paginatedData.slice(query.offset);
      }
      if (query.limit !== undefined) {
        paginatedData = paginatedData.slice(0, query.limit);
      }
      
      return this.successResult<T[]>(paginatedData as T[], {
        took: Date.now() - startTime,
        total: dataList.length
      });
    } catch (error: any) {
      return this.handleError<T[]>('QUERY_FAILED', 'Failed to query data', error);
    }
  }
  
  async exportData(options?: {
    types?: string[];
    format?: FileFormat;
    scope?: 'all' | 'selected' | 'filtered';
    compress?: boolean;
    progressCallback?: ProgressCallback;
  }): Promise<DataResult<{
    version: string;
    exportTime: string;
    data: Record<string, any[]>;
    fileContent: string | ArrayBuffer;
    metadata: {
      totalItems: number;
      types: string[];
      format: string;
    };
  }>> {
    try {
      const exportTime = new Date().toISOString();
      const types = options?.types || Array.from(this.typeConfigs.keys());
      const format = options?.format || 'json';
      const scope = options?.scope || 'all';
      const progressCallback = options?.progressCallback;
      
      progressCallback?.(0, '准备导出数据...');
      
      const data: Record<string, any[]> = {};
      let totalItems = 0;
      
      // 收集数据
      for (let i = 0; i < types.length; i++) {
        const type = types[i];
        
        // 根据导出范围收集数据
        let listOptions = {};
        if (scope === 'filtered') {
          // 对于筛选后的数据，这里可以添加筛选逻辑
          // 目前暂不实现具体筛选，后续可以扩展
          listOptions = {};
        }
        
        const result = await this.list(type, listOptions);
        if (result.success && result.data) {
          let items = result.data;
          
          // 对于特定范围的导出，可以添加额外处理
          if (scope === 'selected') {
            // 已选择的数据导出逻辑需要结合具体页面实现
            // 目前暂不实现，后续可以通过添加selectedIds参数来支持
            items = result.data;
          } else if (scope === 'filtered') {
            // 筛选后的数据导出逻辑需要结合具体页面实现
            // 目前暂不实现，后续可以通过添加filters参数来支持
            items = result.data;
          }
          
          data[type] = items;
          totalItems += items.length;
        }
        progressCallback?.(Math.round((i + 1) / types.length * 50), `正在收集${type}数据...`);
      }
      
      // 导入存储服务，获取旧存储方式中的数据
      try {
        const { getAllData } = await import('../../services/storageService');
        const allData = await getAllData();
        
        // 合并旧存储方式中的数据
        for (const [key, value] of Object.entries(allData)) {
          // 只添加 dataManager 中没有的数据
          if (!data[key]) {
            data[key] = value;
            if (Array.isArray(value)) {
              totalItems += value.length;
            } else if (typeof value === 'object' && value !== null) {
              // 对象类型数据，计数为1
              totalItems += 1;
            } else if (value !== undefined && value !== null) {
              // 其他类型数据，计数为1
              totalItems += 1;
            }
          }
        }
        
        progressCallback?.(60, '正在生成导出文件...');
      } catch (error: any) {
        console.error('获取旧存储方式数据失败:', error);
      }
      
      // 生成完整的导出对象
      const fullExportObject = {
        version: '1.0',
        exportTime,
        data,
        metadata: {
          totalItems,
          types,
          format
        }
      };
      
      // 生成导出内容
      progressCallback?.(60, '正在生成导出文件...');
      
      const exportResult = await FileProcessor.exportData(fullExportObject, {
        format,
        includeHeaders: true,
        encoding: 'utf-8'
      }, (progress, message) => {
        progressCallback?.(60 + Math.round(progress * 0.4), message);
      });
      
      if (!exportResult.success || !exportResult.data) {
        return this.errorResult('EXPORT_FAILED', 'Failed to generate export file', exportResult.error);
      }
      
      return this.successResult({
        version: '1.0',
        exportTime,
        data,
        fileContent: exportResult.data,
        metadata: {
          totalItems,
          types,
          format
        }
      });
    } catch (error: any) {
      return this.handleError('EXPORT_FAILED', 'Failed to export data', error);
    }
  }
  
  async importData(fileContent: string | ArrayBuffer, fileFormat: FileFormat, options?: {
    mode: 'overwrite' | 'merge' | 'upsert';
    validate?: boolean;
    skipExisting?: boolean;
    dataType?: string; // 指定导入的数据类型，用于CSV/Excel单个工作表
    progressCallback?: ProgressCallback;
  }): Promise<DataResult<{
    imported: number;
    skipped: number;
    failed: number;
    details: Record<string, {
      imported: number;
      skipped: number;
      failed: number;
      errors?: DataError[];
    }>;
  }>> {
    try {
      const mode = options?.mode || 'merge';
      const validate = options?.validate !== false;
      const skipExisting = options?.skipExisting || false;
      const progressCallback = options?.progressCallback;
      const specifiedDataType = options?.dataType;
      
      progressCallback?.(0, '开始解析导入文件...');
      
      // 解析文件内容
      const importResult = await FileProcessor.importData(fileContent, {
        format: fileFormat,
        validate: true,
        encoding: 'utf-8'
      }, (progress, message) => {
        progressCallback?.(Math.round(progress * 0.3), message);
      });
      
      if (!importResult.success || !importResult.data) {
        return this.errorResult('IMPORT_FAILED', 'Failed to parse import file', importResult.error);
      }
      
      let importData: Record<string, any[]>;
      
      // 处理解析结果
      if (Array.isArray(importResult.data)) {
        // 单个数据类型（CSV或Excel单个工作表）
        importData = {};
        const firstItem = importResult.data[0];
        
        if (firstItem && typeof firstItem === 'object') {
          let targetType: string | null = null;
          
          // 1. 使用指定的数据类型（优先级最高）
          if (specifiedDataType) {
            // 直接使用指定类型，无需检查是否注册
            targetType = specifiedDataType;
          } 
          // 2. 从数据中提取type字段
          else if (firstItem.type) {
            // 数据中包含type字段，按type分组
            importResult.data.forEach(item => {
              const type = item.type;
              if (!importData[type]) {
                importData[type] = [];
              }
              importData[type].push(item);
            });
            // 已完成分组，跳过后续逻辑
            targetType = null;
          } 
          // 3. 如果导出格式是单个数据类型的数组，尝试查找匹配的注册类型
          else if (Array.from(this.typeConfigs.keys()).length > 0) {
            // 查找最匹配的注册类型
            const types = Array.from(this.typeConfigs.keys());
            // 对于导出的数据，尝试查找第一个匹配的类型
            targetType = types[0];
          }
          
          // 4. 使用默认处理方式
          if (targetType) {
            importData[targetType] = importResult.data;
          } else {
            // 无法自动识别，使用'default'类型
            importData['default'] = importResult.data;
          }
        } else {
          // 空数组或非对象数组，使用'default'类型
          importData['default'] = importResult.data;
        }
      } else {
        // 多个数据类型（JSON对象或Excel多个工作表）
        importData = importResult.data;
      }
      
      const stats = {
        imported: 0,
        skipped: 0,
        failed: 0,
        details: {} as Record<string, {
          imported: number;
          skipped: number;
          failed: number;
          errors?: DataError[];
        }>
      };
      
      const types = Object.keys(importData);
      
      if (types.length === 0) {
        return this.errorResult('IMPORT_FAILED', 'No valid data found in import file');
      }
      
      // 导入存储服务
      const { importData: storageImportData } = await import('../../services/storageService');
      
      // 导入数据
      for (let i = 0; i < types.length; i++) {
        const type = types[i];
        const items = importData[type];
        
        // 确保items是数组
        const itemsArray = Array.isArray(items) ? items : [items];
        
        // 跳过空数组
        if (itemsArray.length === 0) {
          stats.details[type] = {
            imported: 0,
            skipped: 0,
            failed: 0
          };
          continue;
        }
        
        if (this.typeConfigs.has(type)) {
          // 已注册的数据类型，使用DataManager处理
          const typeStats = {
            imported: 0,
            skipped: 0,
            failed: 0,
            errors: [] as DataError[]
          };
          
          for (let j = 0; j < itemsArray.length; j++) {
            const item = itemsArray[j];
            try {
              // 跳过无效项
              if (!item || typeof item !== 'object') {
                typeStats.skipped++;
                continue;
              }
              
              // 验证数据
              if (validate) {
                const config = this.typeConfigs.get(type)!;
                const validation = this.validator.validate(config.schema, item);
                if (!validation.valid) {
                  throw new Error(`Validation failed: ${JSON.stringify(validation.errors)}`);
                }
              }
              
              if (mode === 'overwrite') {
                // 先删除现有数据
                await this.delete(type, item.id);
                await this.create(type, item);
                typeStats.imported++;
              } else if (mode === 'merge') {
                // 检查是否已存在
                const existing = await this.read(type, item.id);
                if (existing.success && existing.data) {
                  // 更新现有数据
                  await this.update(type, item.id, item);
                  typeStats.imported++;
                } else {
                  // 创建新数据
                  await this.create(type, item);
                  typeStats.imported++;
                }
              } else if (mode === 'upsert') {
                // 检查是否已存在
                const existing = await this.read(type, item.id);
                if (existing.success && existing.data) {
                  if (skipExisting) {
                    typeStats.skipped++;
                  } else {
                    await this.update(type, item.id, item);
                    typeStats.imported++;
                  }
                } else {
                  await this.create(type, item);
                  typeStats.imported++;
                }
              }
            } catch (error: any) {
              typeStats.failed++;
              typeStats.errors.push({
                code: 'IMPORT_FAILED',
                message: `Failed to import item ${item.id || j}: ${error.message}`,
                details: error
              });
            }
            
            const itemProgress = Math.round((j + 1) / itemsArray.length * (100 - 30 - 10) / types.length);
            progressCallback?.(30 + Math.round(i / types.length * (100 - 30 - 10)) + itemProgress, 
              `正在导入${type}数据 (${j + 1}/${itemsArray.length})...`);
          }
          
          stats.details[type] = typeStats;
          stats.imported += typeStats.imported;
          stats.skipped += typeStats.skipped;
          stats.failed += typeStats.failed;
        } else {
          // 未注册的数据类型，使用storageService处理
          const typeStats = {
            imported: 0,
            skipped: 0,
            failed: 0,
            errors: [] as DataError[]
          };
          
          try {
            console.log(`Importing data type '${type}' using storageService`);
            // 使用storageService导入数据（已支持upsert模式）
            const storageResult = await storageImportData(
              importData, // 直接传递完整的导入数据
              mode
            );
            
            if (storageResult.success) {
              typeStats.imported = itemsArray.length;
              console.log(`Successfully imported ${itemsArray.length} items of type '${type}'`);
            } else {
              typeStats.failed = itemsArray.length;
              typeStats.errors.push({
                code: 'STORAGE_IMPORT_FAILED',
                message: storageResult.message,
                details: storageResult
              });
              console.error(`Failed to import type '${type}': ${storageResult.message}`);
            }
          } catch (error: any) {
            typeStats.failed = itemsArray.length;
            typeStats.errors.push({
              code: 'STORAGE_IMPORT_ERROR',
              message: `Failed to import ${type} data: ${error.message}`,
              details: error
            });
            console.error(`Exception importing type '${type}':`, error);
          }
          
          stats.details[type] = typeStats;
          stats.imported += typeStats.imported;
          stats.skipped += typeStats.skipped;
          stats.failed += typeStats.failed;
          
          progressCallback?.(30 + Math.round((i + 1) / types.length * (100 - 30 - 10)), 
            `正在导入${type}数据...`);
        }
      }
      
      progressCallback?.(90, '正在完成导入...');
      
      // 延迟一下，让用户看到完成进度
      await new Promise(resolve => setTimeout(resolve, 500));
      
      progressCallback?.(100, '导入完成');
      
      // 触发数据导入完成事件
      this.eventBus.emit('dataImported', {
        timestamp: Date.now(),
        stats,
        message: '数据导入完成'
      });
      
      console.log('Import completed successfully:', stats);
      return this.successResult(stats);
    } catch (error: any) {
      console.error('导入数据失败:', error);
      return this.handleError('IMPORT_FAILED', `Failed to import data: ${error.message}`, error);
    }
  }
  
  // 辅助方法
  private successResult<T>(data: T, metadata?: {
    total?: number;
    page?: number;
    pageSize?: number;
    took?: number;
  }): DataResult<T> {
    return {
      success: true,
      data,
      metadata
    };
  }
  
  private errorResult<T>(code: string, message: string, details?: any): DataResult<T> {
    const error: DataError = {
      code,
      message,
      details
    };
    
    // 更新错误统计
    this.metrics.errors[code] = (this.metrics.errors[code] || 0) + 1;
    
    // 触发错误事件
    this.eventBus.emit('error', error);
    
    return {
      success: false,
      data: null,
      error
    };
  }
  
  private handleError<T>(code: string, message: string, error: any): DataResult<T> {
    const dataError: DataError = {
      code,
      message,
      details: error.message || error,
      stack: error.stack
    };
    
    // 更新错误统计
    this.metrics.errors[code] = (this.metrics.errors[code] || 0) + 1;
    
    // 触发错误事件
    this.eventBus.emit('error', dataError);
    
    return {
      success: false,
      data: null,
      error: dataError
    };
  }
 // 更新用户ID
  async updateUserId(userId: string | null): Promise<void> {
    // 适配器现在会自动获取最新的用户ID，所以不需要重新创建
    // 这里可以添加其他需要处理的逻辑
    console.log('用户ID已更新:', userId);
  }

  async clearData(type?: string, options?: {
    skipHooks?: boolean;
    force?: boolean;
  }): Promise<DataResult<boolean>> {
    try {
      if (type) {
        const config = this.typeConfigs.get(type);
        if (!config) {
          return this.errorResult<boolean>('TYPE_NOT_REGISTERED', `Data type '${type}' is not registered`);
        }
        
        const adapter = this.adapters.get(config.storage.backend) || this.adapters.get('localStorage');
        await adapter.save(config.storage.key, []);
      } else {
        // 清空所有数据类型
        for (const config of this.typeConfigs.values()) {
          const adapter = this.adapters.get(config.storage.backend) || this.adapters.get('localStorage');
          await adapter.save(config.storage.key, []);
        }
      }
      
      return this.successResult<boolean>(true);
    } catch (error: any) {
      return this.handleError<boolean>('CLEAR_FAILED', 'Failed to clear data', error);
    }
  }

  async getStats(type?: string): Promise<DataResult<{
    totalItems: number;
    storageSize?: number;
    cacheHits?: number;
    cacheMisses?: number;
    operations: Record<DataOperationType, number>;
    errors: Record<string, number>;
    types?: Record<string, {
      count: number;
      storageSize: number;
    }>;
  }>> {
    try {
      let totalItems = 0;
      let storageSize = 0;
      const typesStats: Record<string, {
        count: number;
        storageSize: number;
      }> = {};
      
      const types = type ? [type] : Array.from(this.typeConfigs.keys());
      
      for (const type of types) {
        const config = this.typeConfigs.get(type);
        if (config) {
          const adapter = this.adapters.get(config.storage.backend) || this.adapters.get('localStorage');
          const listResult = await this.list(type);
          const typeStorageSize = await adapter.getSize(config.storage.key);
          
          const count = listResult.success && listResult.data ? listResult.data.length : 0;
          typesStats[type] = {
            count,
            storageSize: typeStorageSize
          };
          
          totalItems += count;
          storageSize += typeStorageSize;
        }
      }
      
      return this.successResult({
        totalItems,
        storageSize,
        cacheHits: this.metrics.cacheHits,
        cacheMisses: this.metrics.cacheMisses,
        operations: { ...this.metrics.operations },
        errors: { ...this.metrics.errors },
        types: type ? undefined : typesStats
      });
    } catch (error: any) {
      return this.handleError('STATS_FAILED', 'Failed to get stats', error);
    }
  }

  on(event: 'dataCreated' | 'dataUpdated' | 'dataDeleted' | 'dataSynced' | 'dataChanged' | 'error', listener: (event: any) => void): void {
    this.eventBus.on(event, listener);
  }

  off(event: string, listener: (event: any) => void): void {
    this.eventBus.off(event, listener);
  }

  emit(event: string, data: any): void {
    this.eventBus.emit(event, data);
  }

  async close(): Promise<void> {
    // 关闭所有适配器
    for (const adapter of this.adapters.values()) {
      await adapter.close();
    }
    
    this.isInitialized = false;
  }

  // 辅助方法
  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
}

// 导出单例实例
export const dataManager = DataManager.getInstance();
