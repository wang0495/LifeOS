/**
 * 核心数据类型定义
 * 为整个数据管理层提供类型支持
 */

/**
 * 基础数据项接口
 */
export interface BaseDataItem {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  version?: number;
  _conflict?: boolean;
  _conflictServerItem?: any;
}

/**
 * 数据操作类型枚举
 */
export enum DataOperationType {
  CREATE = 'create',
  READ = 'read',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
}

/**
 * 数据错误接口
 */
export interface DataError {
  code: string;
  message: string;
  details?: any;
}

/**
 * 数据结果接口
 */
export interface DataResult<T> {
  success: boolean;
  data?: T;
  error?: DataError;
  operation: DataOperationType;
}

/**
 * 数据管理器接口
 */
export interface IDataManager {
  initialize(): Promise<void>;
  getData<T>(key: string, defaultValue: T): Promise<T>;
  saveData<T>(key: string, data: T): Promise<void>;
  removeData(key: string): Promise<void>;
  clearAllData(): Promise<void>;
  isReady(): boolean;
  on(event: string, listener: (data: any) => void): () => void;
  once(event: string, listener: (data: any) => void): () => void;
  off(event: string, listener: (data: any) => void): void;
  emit(event: string, data: any): void;
}

/**
 * 数据变更事件接口
 */
export interface DataChangeEvent {
  type: DataOperationType;
  key: string;
  data?: any;
  oldData?: any;
  timestamp: Date;
}

/**
 * 数据分页选项接口
 */
export interface PaginationOptions {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/**
 * 数据分页结果接口
 */
export interface PaginationResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}





