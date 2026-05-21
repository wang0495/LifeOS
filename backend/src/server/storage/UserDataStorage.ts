// 用户数据存储服务 - SQLite实现

import fileStorageService from './FileStorageService';
import { generateUUID } from '../utils/authUtils';

export class UserDataStorage {
  // 简单的同步锁，防止同时处理多个设备的同步请求
  private syncLock = false;
  private readonly LOCK_TIMEOUT = 30000; // 锁超时时间，30秒

  // 解析key为userId、collection和id
  private parseKey(key: string): { userId: string; collection: string; id: string } {
    const parts = key.split('_');
    if (parts.length >= 3) {
      return {
        userId: parts[0],
        collection: parts[1],
        id: parts.slice(2).join('_')
      };
    }
    // 如果格式不匹配，返回默认值
    return { userId: '', collection: '', id: '' };
  }

  // 保存用户数据
  async saveData(userId: string, key: string, value: any): Promise<void> {
    // 解析传入的key，格式为 ${collection}_${id}
    const parts = key.split('_');
    if (parts.length < 2) {
      throw new Error(`无效的key格式: ${key}, 期望格式: collection_id`);
    }
    
    const collection = parts[0];
    const id = parts.slice(1).join('_');
    
    // 确保value有id字段和userId字段
    const data = {
      ...value,
      id,
      userId,
      updatedAt: value.updatedAt || Date.now(),
      createdAt: value.createdAt || Date.now()
    };

    // 使用FileStorageService保存，格式为 ${userId}_${collection}_${id}
    const storageKey = `${userId}_${collection}_${id}`;
    fileStorageService.set(storageKey, data);
  }

  // 获取用户数据
  async getData(userId: string, key: string): Promise<any | null> {
    // 解析传入的key，格式为 ${collection}_${id}
    const parts = key.split('_');
    if (parts.length < 2) {
      return null;
    }
    
    const collection = parts[0];
    const id = parts.slice(1).join('_');
    
    // 使用FileStorageService获取，格式为 ${userId}_${collection}_${id}
    const storageKey = `${userId}_${collection}_${id}`;
    return fileStorageService.get(storageKey) || null;
  }

  // 获取用户所有数据
  async getAllData(userId: string): Promise<Record<string, any>> {
    const result: Record<string, any> = {};
    
    console.log(`[getAllData] 开始获取用户 ${userId} 的所有数据`);
    
    const allData = await fileStorageService.getAll();
    console.log(`[getAllData] 存储中总数据量: ${Object.keys(allData).length}`);
    
    const sampleKeys = Object.keys(allData).slice(0, 10);
    console.log(`[getAllData] 存储中的key示例:`, sampleKeys);

    let matchCount = 0;
    for (const [key, value] of Object.entries(allData)) {
      if (key.startsWith(`${userId}_`)) {
        matchCount++;
        const parts = key.split('_');
        if (parts.length >= 3) {
          const collection = parts[1];
          const id = parts.slice(2).join('_');
          const dataKey = `${collection}_${id}`;
          result[dataKey] = value;
        }
      }
    }
    
    console.log(`[getAllData] 匹配到的数据条数: ${matchCount}`);
    console.log(`[getAllData] 返回的数据条数: ${Object.keys(result).length}`);
    
    return result;
  }

  // 删除用户数据
  async deleteData(userId: string, key: string): Promise<boolean> {
    // 解析传入的key，格式为 ${collection}_${id}
    const parts = key.split('_');
    if (parts.length < 2) {
      return false;
    }
    
    const collection = parts[0];
    const id = parts.slice(1).join('_');
    
    // 使用FileStorageService删除，格式为 ${userId}_${collection}_${id}
    const storageKey = `${userId}_${collection}_${id}`;
    fileStorageService.delete(storageKey);
    return true;
  }

  // 删除用户所有数据
  async deleteAllData(userId: string): Promise<void> {
    // 所有集合名称
    const collectionNames = [
      'tasks', 'calendarEvents', 'courses', 'attendances', 'extraHours',
      'teachingPlans', 'classProgresses', 'pomodoroSessions', 'pomodoroSettings',
      'aiConversations', 'emotionRecords', 'financialTransactions', 'financialAccounts',
      'assets', 'socialContacts', 'socialGroups', 'gifts', 'habits', 'habitLogs'
    ];

    // 删除每个集合中的所有用户数据
    const allData = fileStorageService.getAll();
    for (const [key, value] of Object.entries(allData)) {
      if (key.startsWith(`${userId}_`)) {
        for (const collectionName of collectionNames) {
          if (key.startsWith(`${userId}_${collectionName}_`)) {
            fileStorageService.delete(key);
            break;
          }
        }
      }
    }
  }

  // 批量保存用户数据，支持处理删除的键
  async bulkSaveData(userId: string, data: Record<string, any>, deletedKeys: string[] = []): Promise<void> {
    // 获取同步锁，防止同时处理多个设备的同步请求
    const startTime = Date.now();
    while (this.syncLock) {
      // 检查是否超时
      if (Date.now() - startTime > this.LOCK_TIMEOUT) {
        console.error(`📝 [批量保存] 锁超时，用户 ${userId} 的批量保存请求失败`);
        throw new Error(`同步锁超时，无法获取锁执行批量保存操作`);
      }
      // 等待100毫秒后重试
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    try {
      // 加锁
      this.syncLock = true;

      console.log(
        `📝 [批量保存] 开始处理用户 ${userId} 的批量保存请求，共处理 ${Object.keys(data).length} 个键，删除 ${deletedKeys.length} 个键`
      );

      // 1. 处理删除的键
      for (const key of deletedKeys) {
        try {
          await this.deleteData(userId, key);
          console.log(`📝 [批量保存] 标记键 ${key} 为已删除`);
        } catch (error) {
          console.error(`📝 [批量保存] 删除键 ${key} 失败:`, error);
          // 继续处理其他键，而不是整个批量操作失败
        }
      }

      // 2. 处理保存的数据
      for (const [key, value] of Object.entries(data)) {
        try {
          await this.saveData(userId, key, value);
          console.log(`📝 [批量保存] 成功保存键 ${key}`);
        } catch (error) {
          console.error(`📝 [批量保存] 保存键 ${key} 失败:`, error);
          // 继续处理其他键，而不是整个批量操作失败
        }
      }

      console.log(`📝 [批量保存] 完成处理用户 ${userId} 的批量保存请求`);
    } catch (error) {
      console.error(`📝 [批量保存] 处理用户 ${userId} 的批量保存请求失败:`, error);
      throw error;
    } finally {
      // 释放锁
      this.syncLock = false;
      console.log(`📝 [批量保存] 释放同步锁`);
    }
  }

  // 获取用户数据最后更新时间
  async getLastUpdatedTime(userId: string): Promise<number | null> {
    const allData = await this.getAllData(userId);
    const keys = Object.keys(allData);
    
    if (keys.length === 0) {
      return null;
    }

    // 获取最新的更新时间
    const latestUpdate = Math.max(...keys.map(key => {
      const data = allData[key];
      return data.updatedAt ? (typeof data.updatedAt === 'string' ? new Date(data.updatedAt).getTime() : data.updatedAt) : 0;
    }));
    
    return latestUpdate;
  }

  // 获取自指定时间戳以来的变更数据，包括新增、修改和删除
  async getIncrementalData(
    userId: string,
    since: number
  ): Promise<{
    data: Record<string, any>;
    deletedKeys: string[];
  }> {
    console.log(`📝 [增量同步] 开始处理用户 ${userId} 的增量同步请求，since: ${since}`);

    // 注意：数据同步机制已更新
    // 直接返回完整数据，确保客户端始终获取到完整的数据
    const allData = await this.getAllData(userId);

    console.log(`📝 [增量同步] 完成处理，返回完整数据，共 ${Object.keys(allData).length} 个键`);

    return {
      data: allData,
      deletedKeys: [], // 不再返回自since时间戳以来删除的键
    };
  }

  // 验证数据一致性
  async validateConsistency(
    userId: string,
    dataHashes: Record<string, string>
  ): Promise<{
    consistent: boolean;
    mismatchedKeys: string[];
    missingKeys: string[];
    extraKeys: string[];
  }> {
    const allData = await this.getAllData(userId);

    // 计算服务器端的哈希值
    const serverHashes: Record<string, string> = {};
    for (const [key, value] of Object.entries(allData)) {
      const hash = this.calculateSimpleHash(JSON.stringify(value));
      serverHashes[key] = hash;
    }

    // 检查数据一致性
    const mismatchedKeys: string[] = [];
    const missingKeys: string[] = [];
    const extraKeys: string[] = [];

    // 检查客户端提供的哈希值与服务器端的哈希值是否匹配
    for (const [key, clientHash] of Object.entries(dataHashes)) {
      if (serverHashes[key]) {
        if (serverHashes[key] !== clientHash) {
          mismatchedKeys.push(key);
        }
        // 从服务器端哈希值中移除已检查的键
        delete serverHashes[key];
      } else {
        // 客户端有但服务器端没有的键
        missingKeys.push(key);
      }
    }

    // 服务器端有但客户端没有的键
    extraKeys.push(...Object.keys(serverHashes));

    // 计算是否一致
    const consistent = mismatchedKeys.length === 0 && missingKeys.length === 0 && extraKeys.length === 0;

    return {
      consistent,
      mismatchedKeys,
      missingKeys,
      extraKeys,
    };
  }

  // 简单的哈希算法实现（用于数据一致性校验）
  private calculateSimpleHash(value: string): string {
    let hash = 0;
    if (value.length === 0) return hash.toString();

    for (let i = 0; i < value.length; i++) {
      const char = value.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // 转换为32位整数
    }

    return hash.toString();
  }
}

export const userDataStorage = new UserDataStorage();
