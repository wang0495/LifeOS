// 日志记录服务

// API基础URL - 与其他服务保持一致
const API_BASE_URL = '/lifeos/api';
import { sessionManager } from '../auth/SessionManager';

// 导入存储服务
import { getLocalStorageItem, setLocalStorageItem, removeLocalStorageItem } from './storageService';

// 日志级别
export enum LogLevel {
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR',
  DEBUG = 'DEBUG'
}

// 操作类型
export enum OperationType {
  LOGIN = 'LOGIN',
  LOGOUT = 'LOGOUT',
  REGISTER = 'REGISTER',
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  READ = 'READ',
  IMPORT = 'IMPORT',
  EXPORT = 'EXPORT',
  RESET_PASSWORD = 'RESET_PASSWORD',
  CHANGE_PASSWORD = 'CHANGE_PASSWORD'
}

// 日志条目接口
export interface LogEntry {
  id: string;
  userId: string | null;
  username: string | null;
  level: LogLevel;
  operation: OperationType;
  description: string;
  timestamp: number;
  ip?: string;
  userAgent?: string;
  result: 'success' | 'failure';
  errorMessage?: string;
  data?: any;
}

// 日志配置接口
export interface LoggerConfig {
  maxLogs: number;
  logLevel: LogLevel;
  syncInterval?: number; // 日志同步间隔（毫秒）
  syncUrl?: string; // 日志同步API地址
}

// LoggerService类
export class LoggerService {
  private readonly LOGS_KEY = 'sop-logs';
  private readonly SYNC_LOGS_KEY = 'sop-logs-synced'; // 已同步日志ID列表
  private readonly DEFAULT_CONFIG: LoggerConfig = {
    maxLogs: 1000,
    logLevel: LogLevel.INFO,
    syncInterval: 60 * 1000, // 默认1分钟同步一次
    syncUrl: '/lifeos/api/logs/bulk-add' // 默认同步API地址
  };
  
  private config: LoggerConfig;
  private syncTimer: NodeJS.Timeout | null = null;
  
  constructor(config?: Partial<LoggerConfig>) {
    this.config = {
      ...this.DEFAULT_CONFIG,
      ...config
    };
    
    // 初始化日志同步
    this.initSync();
  }
  
  // 初始化日志同步
  private initSync() {
    // 立即执行一次同步
    this.syncLogs();
    
    // 设置定时同步
    if (this.config.syncInterval) {
      this.syncTimer = setInterval(() => {
        this.syncLogs();
      }, this.config.syncInterval);
    }
  }
  
  // 生成UUID
  private generateId(): string {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 10);
  }
  
  // 获取用户ID和用户名
  private getUserInfo(): { userId: string | null; username: string | null } {
    try {
      // 使用存储服务获取会话信息，确保使用带用户ID前缀的键名
      const session = getLocalStorageItem('sop-session', null);
      if (session) {
        return {
          userId: session.userId,
          username: session.username || null
        };
      }
    } catch (error) {
      console.error('获取用户信息失败:', error);
    }
    return { userId: null, username: null };
  }
  
  // 记录日志
  async log(
    level: LogLevel,
    operation: OperationType,
    description: string,
    result: 'success' | 'failure',
    errorMessage?: string,
    data?: any
  ): Promise<void> {
    try {
      // 检查日志级别
      const levelOrder = [LogLevel.DEBUG, LogLevel.INFO, LogLevel.WARN, LogLevel.ERROR];
      if (levelOrder.indexOf(level) < levelOrder.indexOf(this.config.logLevel)) {
        return;
      }
      
      // 获取用户信息
      const { userId, username } = this.getUserInfo();
      
      // 创建日志条目
      const logEntry: LogEntry = {
        id: this.generateId(),
        userId,
        username,
        level,
        operation,
        description,
        timestamp: Date.now(),
        ip: this.getClientIp(),
        userAgent: navigator.userAgent,
        result,
        errorMessage,
        data
      };
      
      // 获取现有日志
      let logs = await this.getLogs();
      
      // 添加新日志
      logs.unshift(logEntry);
      
      // 限制日志数量
      if (logs.length > this.config.maxLogs) {
        logs = logs.slice(0, this.config.maxLogs);
      }
      
      // 保存日志，使用统一的存储服务
      setLocalStorageItem(this.LOGS_KEY, logs);
    } catch (error) {
      console.error('记录日志失败:', error);
    }
  }
  
  // 获取客户端IP（模拟实现，实际项目中应从服务器获取）
  private getClientIp(): string | undefined {
    // 在浏览器环境中，无法直接获取客户端真实IP
    // 这里使用一个模拟IP，实际项目中应从服务器获取
    return '127.0.0.1';
  }
  
  // 获取所有日志
  async getLogs(): Promise<LogEntry[]> {
    try {
      const logs = getLocalStorageItem<LogEntry[]>(this.LOGS_KEY, []);
      return logs;
    } catch (error) {
      console.error('获取日志失败:', error);
      return [];
    }
  }
  
  // 获取特定用户的日志
  async getLogsByUserId(userId: string): Promise<LogEntry[]> {
    try {
      const logs = await this.getLogs();
      return logs.filter(log => log.userId === userId);
    } catch (error) {
      console.error('获取用户日志失败:', error);
      return [];
    }
  }
  
  // 获取特定级别的日志
  async getLogsByLevel(level: LogLevel): Promise<LogEntry[]> {
    try {
      const logs = await this.getLogs();
      return logs.filter(log => log.level === level);
    } catch (error) {
      console.error('获取级别日志失败:', error);
      return [];
    }
  }
  
  // 获取特定操作类型的日志
  async getLogsByOperation(operation: OperationType): Promise<LogEntry[]> {
    try {
      const logs = await this.getLogs();
      return logs.filter(log => log.operation === operation);
    } catch (error) {
      console.error('获取操作日志失败:', error);
      return [];
    }
  }
  
  // 清除所有日志
  async clearLogs(): Promise<void> {
    try {
      removeLocalStorageItem(this.LOGS_KEY);
    } catch (error) {
      console.error('清除日志失败:', error);
    }
  }
  
  // 导出日志
  async exportLogs(): Promise<LogEntry[]> {
    try {
      return await this.getLogs();
    } catch (error) {
      console.error('导出日志失败:', error);
      throw error;
    }
  }
  
  // 获取已同步日志ID列表
  private getSyncedLogIds(): Set<string> {
    try {
      const syncedIds = getLocalStorageItem<string[]>(this.SYNC_LOGS_KEY, []);
      return new Set(syncedIds);
    } catch (error) {
      console.error('获取已同步日志ID失败:', error);
      return new Set();
    }
  }
  
  // 更新已同步日志ID列表
  private updateSyncedLogIds(syncedIds: Set<string>): void {
    try {
      setLocalStorageItem(this.SYNC_LOGS_KEY, Array.from(syncedIds));
    } catch (error) {
      console.error('更新已同步日志ID失败:', error);
    }
  }
  
  // 同步日志到服务器
  async syncLogs(): Promise<void> {
    try {
      // 获取所有日志
      const logs = await this.getLogs();
      if (!Array.isArray(logs) || logs.length === 0) {
        return;
      }
      
      // 获取已同步日志ID
      const syncedIds = this.getSyncedLogIds();

      // 过滤出未同步的日志
      const unsyncedLogs = Array.isArray(logs) ? logs.filter(log => !syncedIds.has(log.id)) : [];
      if (unsyncedLogs.length === 0) {
        return;
      }
      
      console.debug(`开始同步 ${unsyncedLogs.length} 条日志到服务器...`);
      
      // 发送日志到服务器 - 使用完整的API地址
      const syncUrl = this.config.syncUrl.startsWith('http') 
        ? this.config.syncUrl 
        : `${API_BASE_URL}/logs/bulk-add`;
      
      const response = await fetch(syncUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + (sessionManager.getSession()?.token || ''),
        },
        body: JSON.stringify({ logs: unsyncedLogs })
      });
      
      if (response.ok) {
        // 更新已同步日志ID列表
        const newSyncedIds = new Set([...syncedIds, ...unsyncedLogs.map(log => log.id)]);
        this.updateSyncedLogIds(newSyncedIds);
        
        console.debug(`成功同步 ${unsyncedLogs.length} 条日志到服务器`);
      } else {
        console.error(`同步日志失败: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      console.error('同步日志时发生错误:', error);
    }
  }
  
  // 记录INFO级别日志
  async info(operation: OperationType, description: string, result: 'success' | 'failure', data?: any): Promise<void> {
    await this.log(LogLevel.INFO, operation, description, result, undefined, data);
    // 记录后立即尝试同步
    await this.syncLogs();
  }
  
  // 记录WARN级别日志
  async warn(operation: OperationType, description: string, result: 'success' | 'failure', errorMessage?: string, data?: any): Promise<void> {
    await this.log(LogLevel.WARN, operation, description, result, errorMessage, data);
    // 记录后立即尝试同步
    await this.syncLogs();
  }
  
  // 记录ERROR级别日志
  async error(operation: OperationType, description: string, result: 'failure', errorMessage: string, data?: any): Promise<void> {
    await this.log(LogLevel.ERROR, operation, description, result, errorMessage, data);
    // 记录后立即尝试同步
    await this.syncLogs();
  }
  
  // 记录DEBUG级别日志
  async debug(operation: OperationType, description: string, result: 'success' | 'failure', data?: any): Promise<void> {
    await this.log(LogLevel.DEBUG, operation, description, result, undefined, data);
    // 记录后立即尝试同步
    await this.syncLogs();
  }
  
  // 清理日志同步定时器
  public destroy(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }
}

// 创建单例实例
export const loggerService = new LoggerService();
