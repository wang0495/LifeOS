// 基础数据项接口
export interface BaseDataItem {
  id: string;
  type: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  _conflict?: boolean;
  _conflictServerItem?: any;
  [key: string]: any; // 允许动态属性
}

// 数据操作类型
export type DataOperationType = 'create' | 'read' | 'update' | 'delete' | 'batch';

// 数据结果接口
export interface DataResult<T> {
  success: boolean;
  data: T | null;
  error?: DataError;
  metadata?: {
    total?: number;
    page?: number;
    pageSize?: number;
    took?: number;
  };
}

// 数据错误接口
export interface DataError {
  code: string;
  message: string;
  details?: any;
  stack?: string;
}

// 数据类型配置接口
export interface DataTypeConfig {
  type: string;
  schema: any;
  storage: {
    backend: 'localStorage' | 'indexedDB' | 'remote';
    key: string;
    compress?: boolean;
    ttl?: number;
  };
  migration?: {
    version: number;
    migrations: Array<{
      fromVersion: number;
      toVersion: number;
      migrate: (data: any) => any;
    }>;
  };
  hooks?: {
    beforeCreate?: (data: any) => Promise<any>;
    afterCreate?: (data: any) => Promise<void>;
    beforeUpdate?: (id: string, updates: any) => Promise<any>;
    afterUpdate?: (id: string, data: any) => Promise<void>;
    beforeDelete?: (id: string) => Promise<void>;
    afterDelete?: (id: string) => Promise<void>;
  };
  indexes?: Array<{
    field: string;
    unique?: boolean;
  }>;
  cache?: {
    enabled?: boolean;
    ttl?: number;
  };
}

// 数据管理器接口
export interface IDataManager {
  initialize(options?: {
    defaultBackend?: 'localStorage' | 'indexedDB' | 'remote';
    logLevel?: 'debug' | 'info' | 'warn' | 'error';
    enableMetrics?: boolean;
  }): Promise<void>;
  
  registerType(config: DataTypeConfig): void;
  unregisterType(type: string): void;
  getTypeConfig(type: string): DataTypeConfig | null;
  
  create<T extends BaseDataItem>(type: string, data: Omit<T, 'id' | 'createdAt' | 'updatedAt' | 'type'>, options?: {
    skipValidation?: boolean;
    skipHooks?: boolean;
  }): Promise<DataResult<T>>;
  
  read<T extends BaseDataItem>(type: string, id: string, options?: {
    includeMetadata?: boolean;
    forceRefresh?: boolean;
  }): Promise<DataResult<T>>;
  
  update<T extends BaseDataItem>(type: string, id: string, updates: Partial<T>, options?: {
    skipValidation?: boolean;
    skipHooks?: boolean;
  }): Promise<DataResult<T>>;
  
  delete(type: string, id: string, options?: {
    skipHooks?: boolean;
  }): Promise<DataResult<boolean>>;
  
  list<T extends BaseDataItem>(type: string, options?: {
    filters?: Record<string, any>;
    sort?: Record<string, 'asc' | 'desc'>;
    page?: number;
    pageSize?: number;
    includeMetadata?: boolean;
    forceRefresh?: boolean;
  }): Promise<DataResult<T[]>>;
  
  batch<T extends BaseDataItem>(operations: Array<{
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
  }): Promise<DataResult<Array<DataResult<T>>>>;
  
  query<T extends BaseDataItem>(type: string, query: {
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
  }): Promise<DataResult<T[]>>;
  
  exportData(options?: {
    types?: string[];
    format?: 'json' | 'csv' | 'excel' | 'yaml';
    compress?: boolean;
    progressCallback?: (progress: number, message?: string) => void;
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
  }>>;
  
  importData(fileContent: string | ArrayBuffer, fileFormat: 'json' | 'csv' | 'excel' | 'yaml', options?: {
    mode: 'overwrite' | 'merge' | 'upsert';
    validate?: boolean;
    skipExisting?: boolean;
    progressCallback?: (progress: number, message?: string) => void;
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
  }>>;
  
  clearData(type?: string, options?: {
    skipHooks?: boolean;
    force?: boolean;
  }): Promise<DataResult<boolean>>;
  
  getStats(type?: string): Promise<DataResult<{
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
  }>>;
  
  on(event: 'dataCreated' | 'dataUpdated' | 'dataDeleted' | 'dataSynced' | 'dataChanged' | 'error', listener: (event: any) => void): void;
  off(event: string, listener: (event: any) => void): void;
  emit(event: string, data: any): void;
  close(): Promise<void>;
}
