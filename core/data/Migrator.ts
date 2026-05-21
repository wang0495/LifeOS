import { DataTypeConfig } from './types';

// 迁移记录接口
export interface MigrationRecord {
  id: string;
  type: string;
  fromVersion: number;
  toVersion: number;
  timestamp: string;
  success: boolean;
  error?: string;
  details?: any;
}

// 迁移器配置接口
export interface MigratorConfig {
  autoMigrate?: boolean;
  logLevel?: 'debug' | 'info' | 'warn' | 'error';
  enableRollback?: boolean;
  maxHistory?: number;
}

// 数据迁移器类
export class Migrator {
  private migrationHistory: MigrationRecord[] = [];
  private config: MigratorConfig = {
    autoMigrate: true,
    logLevel: 'info',
    enableRollback: true,
    maxHistory: 100
  };
  
  constructor(config?: MigratorConfig) {
    this.config = { ...this.config, ...config };
  }
  
  /**
   * 执行数据迁移
   * @param type 数据类型
   * @param data 要迁移的数据
   * @param config 数据类型配置
   * @returns 迁移后的数据
   */
  migrate(type: string, data: any, config: DataTypeConfig): any {
    if (!config.migration) {
      return data;
    }
    
    // 如果数据是数组，逐个迁移
    if (Array.isArray(data)) {
      return data.map(item => this.migrateItem(type, item, config));
    }
    
    // 否则迁移单个对象
    return this.migrateItem(type, data, config);
  }
  
  /**
   * 迁移单个数据项
   * @param type 数据类型
   * @param item 要迁移的数据项
   * @param config 数据类型配置
   * @returns 迁移后的数据项
   */
  private migrateItem(type: string, item: any, config: DataTypeConfig): any {
    if (!config.migration) {
      return item;
    }
    
    // 初始化版本
    const currentVersion = item.version || 0;
    const targetVersion = config.migration.version;
    
    // 如果版本已经是最新，无需迁移
    if (currentVersion === targetVersion) {
      return item;
    }
    
    // 记录开始迁移
    this.log('info', `开始迁移数据类型 '${type}'，从版本 ${currentVersion} 到 ${targetVersion}`);
    
    let migratedItem = { ...item };
    let success = true;
    let error: string | undefined;
    let details: any | undefined;
    
    try {
      // 执行升级迁移
      if (currentVersion < targetVersion) {
        migratedItem = this.upgrade(migratedItem, currentVersion, targetVersion, config);
      } 
      // 执行降级迁移
      else if (currentVersion > targetVersion) {
        migratedItem = this.downgrade(migratedItem, currentVersion, targetVersion, config);
      }
      
      // 更新版本号
      migratedItem.version = targetVersion;
      
      this.log('info', `数据类型 '${type}' 迁移成功，从版本 ${currentVersion} 到 ${targetVersion}`);
    } catch (err: any) {
      success = false;
      error = err.message;
      details = err.stack;
      this.log('error', `数据类型 '${type}' 迁移失败: ${err.message}`);
    }
    
    // 记录迁移历史
    this.recordMigration({
      id: this.generateId(),
      type,
      fromVersion: currentVersion,
      toVersion: targetVersion,
      timestamp: new Date().toISOString(),
      success,
      error,
      details
    });
    
    return migratedItem;
  }
  
  /**
   * 升级数据版本
   * @param data 要升级的数据
   * @param fromVersion 当前版本
   * @param toVersion 目标版本
   * @param config 数据类型配置
   * @returns 升级后的数据
   */
  private upgrade(data: any, fromVersion: number, toVersion: number, config: DataTypeConfig): any {
    if (!config.migration) {
      return data;
    }
    
    let upgradedData = { ...data };
    
    // 按顺序执行升级迁移
    for (let version = fromVersion + 1; version <= toVersion; version++) {
      const migration = config.migration.migrations.find(m => m.fromVersion === version - 1 && m.toVersion === version);
      if (migration) {
        this.log('debug', `执行版本 ${version - 1} -> ${version} 的升级迁移`);
        upgradedData = migration.migrate(upgradedData);
      }
    }
    
    return upgradedData;
  }
  
  /**
   * 降级数据版本
   * @param data 要降级的数据
   * @param fromVersion 当前版本
   * @param toVersion 目标版本
   * @param config 数据类型配置
   * @returns 降级后的数据
   */
  private downgrade(data: any, fromVersion: number, toVersion: number, config: DataTypeConfig): any {
    if (!config.migration) {
      return data;
    }
    
    let downgradedData = { ...data };
    
    // 按逆序执行降级迁移
    for (let version = fromVersion; version > toVersion; version--) {
      const migration = config.migration.migrations.find(m => m.fromVersion === version && m.toVersion === version - 1);
      if (migration) {
        this.log('debug', `执行版本 ${version} -> ${version - 1} 的降级迁移`);
        downgradedData = migration.migrate(downgradedData);
      }
    }
    
    return downgradedData;
  }
  
  /**
   * 记录迁移历史
   * @param record 迁移记录
   */
  private recordMigration(record: MigrationRecord): void {
    this.migrationHistory.unshift(record);
    
    // 限制历史记录数量
    if (this.migrationHistory.length > this.config.maxHistory!) {
      this.migrationHistory = this.migrationHistory.slice(0, this.config.maxHistory!);
    }
  }
  
  /**
   * 获取迁移历史
   * @param type 数据类型（可选）
   * @param limit 限制数量（可选）
   * @returns 迁移历史记录
   */
  getMigrationHistory(type?: string, limit?: number): MigrationRecord[] {
    let history = this.migrationHistory;
    
    // 按类型过滤
    if (type) {
      history = history.filter(record => record.type === type);
    }
    
    // 限制数量
    if (limit) {
      history = history.slice(0, limit);
    }
    
    return [...history];
  }
  
  /**
   * 清空迁移历史
   * @param type 数据类型（可选，只清空特定类型的历史）
   */
  clearMigrationHistory(type?: string): void {
    if (type) {
      this.migrationHistory = this.migrationHistory.filter(record => record.type !== type);
    } else {
      this.migrationHistory = [];
    }
  }
  
  /**
   * 获取迁移统计信息
   * @param type 数据类型（可选）
   * @returns 迁移统计信息
   */
  getMigrationStats(type?: string): {
    total: number;
    success: number;
    failed: number;
    byVersion: Record<string, {
      total: number;
      success: number;
      failed: number;
    }>;
  } {
    let history = this.migrationHistory;
    
    // 按类型过滤
    if (type) {
      history = history.filter(record => record.type === type);
    }
    
    const stats = {
      total: history.length,
      success: history.filter(record => record.success).length,
      failed: history.filter(record => !record.success).length,
      byVersion: {} as Record<string, {
        total: number;
        success: number;
        failed: number;
      }>
    };
    
    // 按版本统计
    history.forEach(record => {
      const versionKey = `${record.fromVersion}->${record.toVersion}`;
      if (!stats.byVersion[versionKey]) {
        stats.byVersion[versionKey] = { total: 0, success: 0, failed: 0 };
      }
      stats.byVersion[versionKey].total++;
      if (record.success) {
        stats.byVersion[versionKey].success++;
      } else {
        stats.byVersion[versionKey].failed++;
      }
    });
    
    return stats;
  }
  
  /**
   * 日志记录
   * @param level 日志级别
   * @param message 日志消息
   * @param data 附加数据
   */
  private log(level: 'debug' | 'info' | 'warn' | 'error', message: string, data?: any): void {
    const logLevels = ['debug', 'info', 'warn', 'error'];
    const currentLevelIndex = logLevels.indexOf(this.config.logLevel!);
    const messageLevelIndex = logLevels.indexOf(level);
    
    // 如果消息级别低于当前配置的级别，跳过
    if (messageLevelIndex < currentLevelIndex) {
      return;
    }
    
    const timestamp = new Date().toISOString();
    console.log(`[Migrator] ${timestamp} [${level.toUpperCase()}] ${message}`, data || '');
  }
  
  /**
   * 生成唯一ID
   * @returns 唯一ID
   */
  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
}
