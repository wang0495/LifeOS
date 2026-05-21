/**
 * 错误处理器
 * 统一错误处理和日志管理，提供错误分类、日志记录和恢复机制
 */
class ErrorHandler {
  // 错误处理相关
  private errorLog: any[];
  private errorHandlers: Map<string, Array<(errorInfo: any) => void>>;
  private globalErrorHandler: ((errorInfo: any) => void) | null;
  
  // 日志管理相关
  private logs: any[];
  private logLevel: 'debug' | 'info' | 'warn' | 'error';
  private logCategories: Set<string>;
  private maxLogSize: number;
  private enableLogging: boolean;
  private enableErrorLogging: boolean;
  private logLevelPriority: { [key: string]: number };

  constructor() {
    // 错误处理相关
    this.errorLog = [];
    this.errorHandlers = new Map();
    this.globalErrorHandler = null;
    
    // 日志管理相关
    this.logs = [];
    this.logLevel = 'info'; // 默认日志级别：debug, info, warn, error
    this.logCategories = new Set();
    this.maxLogSize = 1000;
    this.enableLogging = true;
    this.enableErrorLogging = true;
    this.logLevelPriority = {
      debug: 0,
      info: 1,
      warn: 2,
      error: 3
    };
  }

  /**
   * 处理错误
   * @param error - 错误对象
   * @param context - 错误上下文
   */
  handle(error: Error, context: any = {}): any {
    const errorInfo = {
      id: Date.now() + Math.random(),
      timestamp: new Date(),
      error,
      context,
      type: this.classifyError(error),
      severity: this.determineSeverity(error, context)
    };

    // 记录错误日志
    if (this.enableLogging) {
      this.logError(errorInfo);
    }

    // 执行特定类型错误处理器
    this.executeTypeHandler(errorInfo);

    // 执行全局错误处理器
    if (this.globalErrorHandler) {
      try {
        this.globalErrorHandler(errorInfo);
      } catch (handlerError) {
        console.error('全局错误处理器执行失败:', handlerError);
      }
    }

    // 尝试错误恢复
    this.attemptRecovery(errorInfo);

    return errorInfo;
  }

  /**
   * 错误分类
   * @param error - 错误对象
   * @returns 错误类型
   */
  classifyError(error: Error): string {
    if (error.name === 'TypeError') {
      return 'type_error';
    } else if (error.name === 'ReferenceError') {
      return 'reference_error';
    } else if (error.name === 'SyntaxError') {
      return 'syntax_error';
    } else if (error.name === 'RangeError') {
      return 'range_error';
    } else if (error.message.includes('network')) {
      return 'network_error';
    } else if (error.message.includes('timeout')) {
      return 'timeout_error';
    } else if (error.message.includes('permission')) {
      return 'permission_error';
    } else if (error.message.includes('storage')) {
      return 'storage_error';
    } else {
      return 'unknown_error';
    }
  }

  /**
   * 确定错误严重程度
   * @param error - 错误对象
   * @param context - 错误上下文
   * @returns 严重程度
   */
  determineSeverity(error: Error, context: any): string {
    const { isCritical = false, isRecoverable = true } = context;

    if (isCritical) {
      return 'critical';
    } else if (!isRecoverable) {
      return 'high';
    } else if (error.message.includes('warning')) {
      return 'low';
    } else {
      return 'medium';
    }
  }

  /**
   * 记录错误日志
   * @param errorInfo - 错误信息
   */
  logError(errorInfo: any): void {
    const logEntry = {
      ...errorInfo,
      stack: errorInfo.error.stack,
      message: errorInfo.error.message
    };

    this.errorLog.push(logEntry);

    // 限制日志大小
    if (this.errorLog.length > this.maxLogSize) {
      this.errorLog = this.errorLog.slice(-this.maxLogSize);
    }

    // 控制台输出
    console.group(`[ErrorHandler] ${errorInfo.type} (${errorInfo.severity})`);
    console.error('错误信息:', errorInfo.error.message);
    console.error('时间:', errorInfo.timestamp);
    console.error('上下文:', errorInfo.context);
    if (errorInfo.error.stack) {
      console.error('堆栈:', errorInfo.error.stack);
    }
    console.groupEnd();
  }

  /**
   * 注册错误类型处理器
   * @param {string} type - 错误类型
   * @param {Function} handler - 处理器函数
   */
  registerTypeHandler(type: string, handler: (errorInfo: any) => void): void {
    if (!this.errorHandlers.has(type)) {
      this.errorHandlers.set(type, []);
    }
    this.errorHandlers.get(type).push(handler);
  }

  /**
   * 执行类型特定的错误处理器
   * @param {Object} errorInfo - 错误信息
   */
  executeTypeHandler(errorInfo: any): void {
    const handlers = this.errorHandlers.get(errorInfo.type) || [];
    
    handlers.forEach(handler => {
      try {
        handler(errorInfo);
      } catch (handlerError) {
        console.error(`错误类型处理器 ${errorInfo.type} 执行失败:`, handlerError);
      }
    });
  }

  /**
   * 设置全局错误处理器
   * @param {Function} handler - 全局处理器函数
   */
  setGlobalHandler(handler) {
    this.globalErrorHandler = handler;
  }

  /**
   * 尝试错误恢复
   * @param {Object} errorInfo - 错误信息
   */
  attemptRecovery(errorInfo: any): void {
    const { type, severity, context } = errorInfo;

    if (severity === 'critical') {
      console.warn('[ErrorHandler] 严重错误，跳过自动恢复');
      return;
    }

    // 根据错误类型执行恢复策略
    switch (type) {
      case 'network_error':
        this.recoverNetworkError(errorInfo);
        break;
      case 'storage_error':
        this.recoverStorageError(errorInfo);
        break;
      case 'timeout_error':
        this.recoverTimeoutError(errorInfo);
        break;
      default:
        console.log(`[ErrorHandler] 无特定恢复策略的错误类型: ${type}`);
    }
  }

  /**
   * 网络错误恢复
   * @param {Object} errorInfo - 错误信息
   */
  recoverNetworkError(errorInfo: any): void {
    console.log('[ErrorHandler] 尝试网络错误恢复');
    // 可以在这里实现重试逻辑、离线模式切换等
  }

  /**
   * 存储错误恢复
   * @param {Object} errorInfo - 错误信息
   */
  recoverStorageError(errorInfo: any): void {
    console.log('[ErrorHandler] 尝试存储错误恢复');
    // 可以在这里实现存储清理、降级存储等
  }

  /**
   * 超时错误恢复
   * @param {Object} errorInfo - 错误信息
   */
  recoverTimeoutError(errorInfo: any): void {
    console.log('[ErrorHandler] 尝试超时错误恢复');
    // 可以在这里实现超时重试、降级处理等
  }

  /**
   * 获取错误日志
   * @param {Object} options - 查询选项
   * @returns {Array} 错误日志
   */
  getErrorLog(options: { type?: string | null, severity?: string | null, limit?: number, startTime?: Date | null, endTime?: Date | null } = {}): any[] {
    const { 
      type = null, 
      severity = null, 
      limit = 100, 
      startTime = null, 
      endTime = null 
    } = options;

    let filteredLog = this.errorLog;

    if (type) {
      filteredLog = filteredLog.filter(entry => entry.type === type);
    }

    if (severity) {
      filteredLog = filteredLog.filter(entry => entry.severity === severity);
    }

    if (startTime) {
      filteredLog = filteredLog.filter(entry => entry.timestamp >= startTime);
    }

    if (endTime) {
      filteredLog = filteredLog.filter(entry => entry.timestamp <= endTime);
    }

    return filteredLog.slice(-limit);
  }

  /**
   * 获取错误统计
   * @param {Object} options - 查询选项
   * @returns {Object} 错误统计
   */
  getErrorStats(options: { startTime?: Date | null, endTime?: Date | null } = {}): any {
    const { startTime = null, endTime = null } = options;
    
    let filteredLog = this.errorLog;

    if (startTime) {
      filteredLog = filteredLog.filter(entry => entry.timestamp >= startTime);
    }

    if (endTime) {
      filteredLog = filteredLog.filter(entry => entry.timestamp <= endTime);
    }

    const stats = {
      total: filteredLog.length,
      byType: {},
      bySeverity: {},
      recent: filteredLog.slice(-10)
    };

    filteredLog.forEach(entry => {
      stats.byType[entry.type] = (stats.byType[entry.type] || 0) + 1;
      stats.bySeverity[entry.severity] = (stats.bySeverity[entry.severity] || 0) + 1;
    });

    return stats;
  }

  /**
   * 清除错误日志
   * @param {Object} options - 清除选项
   */
  clearErrorLog(options: { before?: Date | null, type?: string | null, severity?: string | null } = {}): void {
    const { before = null, type = null, severity = null } = options;

    if (before || type || severity) {
      this.errorLog = this.errorLog.filter(entry => {
        if (before && entry.timestamp < before) return false;
        if (type && entry.type !== type) return false;
        if (severity && entry.severity !== severity) return false;
        return true;
      });
    } else {
      this.errorLog = [];
    }

    console.log('[ErrorHandler] 错误日志已清除');
  }

  /**
   * 启用/禁用日志记录
   * @param {boolean} enabled - 是否启用
   */
  setLogging(enabled: boolean): void {
    this.enableLogging = enabled;
  }

  /**
   * 设置日志大小限制
   * @param {number} size - 最大日志条目数
   */
  setMaxLogSize(size: number): void {
    this.maxLogSize = size;
    if (this.errorLog.length > size) {
      this.errorLog = this.errorLog.slice(-size);
    }
  }

  /**
   * 创建包装函数，自动捕获错误
   * @param {Function} fn - 原始函数
   * @param {Object} context - 错误上下文
   * @returns {Function} 包装后的函数
   */
  wrap<T extends (...args: any[]) => any>(fn: T, context: any = {}): T {
    return ((...args: Parameters<T>): ReturnType<T> => {
      try {
        const result = fn(...args);
        
        // 如果返回的是Promise，处理异步错误
        if (result && typeof result.then === 'function') {
          return (result as Promise<any>).catch(error => {
            this.handle(error, { ...context, args });
            throw error;
          }) as ReturnType<T>;
        }
        
        return result;
      } catch (error) {
        this.handle(error as Error, { ...context, args });
        throw error;
      }
    }) as T;
  }

  /**
   * 设置日志级别
   * @param {string} level - 日志级别: debug, info, warn, error
   */
  setLogLevel(level: 'debug' | 'info' | 'warn' | 'error'): void {
    if (this.logLevelPriority[level] !== undefined) {
      this.logLevel = level;
    }
  }

  /**
   * 获取当前日志级别
   * @returns {string} 当前日志级别
   */
  getLogLevel() {
    return this.logLevel;
  }

  /**
   * 检查日志级别是否允许记录
   * @param {string} level - 要检查的日志级别
   * @returns {boolean} 是否允许记录
   */
  shouldLog(level: 'debug' | 'info' | 'warn' | 'error'): boolean {
    return this.logLevelPriority[level] >= this.logLevelPriority[this.logLevel];
  }

  /**
   * 记录日志
   * @param {string} level - 日志级别
   * @param {string} message - 日志消息
   * @param {Object} context - 日志上下文
   * @param {string} category - 日志分类
   */
  log(level: 'debug' | 'info' | 'warn' | 'error', message: string, context: any = {}, category: string = 'general'): void {
    if (!this.enableLogging || !this.shouldLog(level)) {
      return;
    }

    const logEntry = {
      id: Date.now() + Math.random(),
      timestamp: new Date(),
      level,
      message,
      context,
      category
    };

    this.logs.push(logEntry);
    this.logCategories.add(category);

    // 限制日志大小
    if (this.logs.length > this.maxLogSize) {
      this.logs = this.logs.slice(-this.maxLogSize);
    }

    // 控制台输出
    this.outputLog(logEntry);
  }

  /**
   * 输出日志到控制台
   * @param {Object} logEntry - 日志条目
   */
  outputLog(logEntry: { level: 'debug' | 'info' | 'warn' | 'error', message: string, context: any, category: string, timestamp: Date }): void {
    const { level, message, context, category, timestamp } = logEntry;
    const timeString = timestamp.toISOString();
    
    console.group(`[${timeString}] ${level.toUpperCase()} [${category}]`);
    console[level](message);
    if (Object.keys(context).length > 0) {
      console[level]('上下文:', context);
    }
    console.groupEnd();
  }

  /**
   * 记录debug级别日志
   * @param {string} message - 日志消息
   * @param {Object} context - 日志上下文
   * @param {string} category - 日志分类
   */
  debug(message: string, context: any = {}, category: string = 'general'): void {
    this.log('debug', message, context, category);
  }

  /**
   * 记录info级别日志
   * @param {string} message - 日志消息
   * @param {Object} context - 日志上下文
   * @param {string} category - 日志分类
   */
  info(message: string, context: any = {}, category: string = 'general'): void {
    this.log('info', message, context, category);
  }

  /**
   * 记录warn级别日志
   * @param {string} message - 日志消息
   * @param {Object} context - 日志上下文
   * @param {string} category - 日志分类
   */
  warn(message: string, context: any = {}, category: string = 'general'): void {
    this.log('warn', message, context, category);
  }

  /**
   * 记录error级别日志
   * @param {string} message - 日志消息
   * @param {Object} context - 日志上下文
   * @param {string} category - 日志分类
   */
  error(message: string, context: any = {}, category: string = 'general'): void {
    this.log('error', message, context, category);
  }

  /**
   * 获取日志
   * @param {Object} options - 查询选项
   * @returns {Array} 日志列表
   */
  getLogs(options: { level?: 'debug' | 'info' | 'warn' | 'error' | null, category?: string | null, startTime?: Date | null, endTime?: Date | null, limit?: number } = {}): any[] {
    const { 
      level = null, 
      category = null, 
      startTime = null, 
      endTime = null,
      limit = 100 
    } = options;

    let filteredLogs = this.logs;

    if (level) {
      filteredLogs = filteredLogs.filter(log => log.level === level);
    }

    if (category) {
      filteredLogs = filteredLogs.filter(log => log.category === category);
    }

    if (startTime) {
      filteredLogs = filteredLogs.filter(log => log.timestamp >= startTime);
    }

    if (endTime) {
      filteredLogs = filteredLogs.filter(log => log.timestamp <= endTime);
    }

    return filteredLogs.slice(-limit);
  }

  /**
   * 获取日志分类
   * @returns {Array} 日志分类列表
   */
  getLogCategories() {
    return Array.from(this.logCategories);
  }

  /**
   * 清除日志
   * @param {Object} options - 清除选项
   */
  clearLogs(options: { level?: 'debug' | 'info' | 'warn' | 'error' | null, category?: string | null, before?: Date | null } = {}): void {
    const { level = null, category = null, before = null } = options;

    if (level || category || before) {
      this.logs = this.logs.filter(log => {
        if (level && log.level !== level) return true;
        if (category && log.category !== category) return true;
        if (before && log.timestamp < before) return false;
        return true;
      });
    } else {
      this.logs = [];
      this.logCategories.clear();
    }

    this.info('日志已清理', options, 'system');
  }

  /**
   * 设置日志配置
   * @param {Object} config - 日志配置
   */
  setLogConfig(config: { logLevel?: 'debug' | 'info' | 'warn' | 'error', maxLogSize?: number, enableLogging?: boolean, enableErrorLogging?: boolean }): void {
    const { 
      logLevel, 
      maxLogSize, 
      enableLogging, 
      enableErrorLogging 
    } = config;

    if (logLevel) this.setLogLevel(logLevel);
    if (maxLogSize) this.setMaxLogSize(maxLogSize);
    if (enableLogging !== undefined) this.enableLogging = enableLogging;
    if (enableErrorLogging !== undefined) this.enableErrorLogging = enableErrorLogging;
  }

  /**
   * 清理资源
   */
  cleanup(): void {
    this.clearErrorLog();
    this.clearLogs();
    this.errorHandlers.clear();
    this.globalErrorHandler = null;
    this.info('错误处理器已清理', {}, 'system');
  }
}

// 创建全局错误处理器实例
const errorHandler = new ErrorHandler();

// 导出实例和类
export { ErrorHandler, errorHandler };

// 为了方便使用，也提供默认导出
export default errorHandler;