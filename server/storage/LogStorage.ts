// 日志存储服务

import fs from 'fs';
import path from 'path';
import { getDatabase, saveDatabase } from './database';

// 日志条目接口
export interface LogEntry {
  id: string;
  userId: string | null;
  username: string | null;
  level: string;
  operation: string;
  description: string;
  timestamp: number;
  ip?: string;
  userAgent?: string;
  result: 'success' | 'failure';
  errorMessage?: string;
  data?: any;
  syncDirection?: string | null;
  module?: string;
  columns?: string[];
  request?: any;
  response?: any;
  duration?: number;
  processingTime?: number;
  sessionId?: string | null;
  correlationId?: string;
  userIdSource?: string;
}

// 日志存储类
export class LogStorage {
  private readonly LOGS_FILE = path.join('./data', 'logs.json');
  private logs: LogEntry[] = [];
  
  constructor() {
    this.init();
  }
  
  // 初始化日志存储
  private async init() {
    try {
      // 检查日志文件是否存在
      if (fs.existsSync(this.LOGS_FILE)) {
        // 读取现有日志
        const logsData = fs.readFileSync(this.LOGS_FILE, 'utf-8');
        this.logs = JSON.parse(logsData);
      } else {
        // 创建日志文件
        this.logs = [];
        this.saveLogs();
      }
    } catch (error) {
      console.error('初始化日志存储失败:', error);
      this.logs = [];
    }
  }
  
  // 保存日志到文件
  private saveLogs() {
    try {
      // 确保数据目录存在
      const dataDir = path.dirname(this.LOGS_FILE);
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      
      // 保存日志
      fs.writeFileSync(this.LOGS_FILE, JSON.stringify(this.logs, null, 2), 'utf-8');
    } catch (error) {
      console.error('保存日志失败:', error);
    }
  }
  
  // 添加日志
  async addLog(log: LogEntry) {
    try {
      // 添加到日志数组
      this.logs.unshift(log);
      
      // 限制日志数量（最多保存10000条）
      if (this.logs.length > 10000) {
        this.logs = this.logs.slice(0, 10000);
      }
      
      // 保存到文件
      this.saveLogs();
      
      return true;
    } catch (error) {
      console.error('添加日志失败:', error);
      return false;
    }
  }
  
  // 批量添加日志
  async addLogs(logs: LogEntry[]) {
    try {
      // 添加所有日志
      this.logs = [...logs, ...this.logs];
      
      // 限制日志数量
      if (this.logs.length > 10000) {
        this.logs = this.logs.slice(0, 10000);
      }
      
      // 保存到文件
      this.saveLogs();
      
      return true;
    } catch (error) {
      console.error('批量添加日志失败:', error);
      return false;
    }
  }
  
  // 获取所有日志
  async getAllLogs() {
    return this.logs;
  }
  
  // 根据用户ID获取日志
  async getLogsByUserId(userId: string) {
    return this.logs.filter(log => log.userId === userId);
  }
  
  // 根据日志级别获取日志
  async getLogsByLevel(level: string) {
    return this.logs.filter(log => log.level === level);
  }
  
  // 根据操作类型获取日志
  async getLogsByOperation(operation: string) {
    return this.logs.filter(log => log.operation === operation);
  }
  
  // 根据时间范围获取日志
  async getLogsByTimeRange(startTime: number, endTime: number) {
    return this.logs.filter(log => log.timestamp >= startTime && log.timestamp <= endTime);
  }
  
  // 清除所有日志
  async clearLogs() {
    try {
      this.logs = [];
      this.saveLogs();
      return true;
    } catch (error) {
      console.error('清除日志失败:', error);
      return false;
    }
  }
  
  // 获取日志统计信息
  async getLogStats() {
    return {
      total: this.logs.length,
      info: this.logs.filter(log => log.level === 'INFO').length,
      warn: this.logs.filter(log => log.level === 'WARN').length,
      error: this.logs.filter(log => log.level === 'ERROR').length,
      debug: this.logs.filter(log => log.level === 'DEBUG').length
    };
  }
}

// 创建单例实例
export const logStorage = new LogStorage();