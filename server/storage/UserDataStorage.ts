// 用户数据存储服务

import { getDatabase, isUsingAceBase, getAceBaseInstance, saveDatabase } from './database';
import { generateUUID } from '../utils/authUtils';

export class UserDataStorage {
  // 简单的同步锁，防止同时处理多个设备的同步请求
  private syncLock = false;
  private readonly LOCK_TIMEOUT = 30000; // 锁超时时间，30秒
  // 保存用户数据
  async saveData(userId: string, key: string, value: any): Promise<void> {
    const db = await getDatabase();
    const now = Date.now();
    const stringValue = JSON.stringify(value);
    
    if (isUsingAceBase()) {
      // 使用AceBase API
      const aceDb = getAceBaseInstance()!;
      const userDataRef = aceDb.ref('user_data');
      
      // 查询现有数据
      const queryResult = await userDataRef.query()
        .filter('userId', '==', userId)
        .filter('key', '==', key)
        .get();
      
      if (queryResult.length > 0) {
        // 更新现有数据
        const existingItem = queryResult[0];
        await existingItem.ref.update({
          value: stringValue,
          updatedAt: now,
          deleted: false,
        });
      } else {
        // 创建新数据记录
        await userDataRef.push({
          id: generateUUID(),
          userId,
          key,
          value: stringValue,
          updatedAt: now,
          deleted: false,
        });
      }
    } else {
      // 使用lowdb API
      const lowDb = db as any; // 使用类型断言
      const existingIndex = lowDb.data.user_data.findIndex(
        data => data.userId === userId && data.key === key
      );
      
      if (existingIndex !== -1) {
        // 更新现有数据，将 deleted 标记为 false
        lowDb.data.user_data[existingIndex] = {
          id: lowDb.data.user_data[existingIndex].id,
          userId,
          key,
          value: stringValue,
          updatedAt: now,
          deleted: false,
        };
      } else {
        // 创建新数据记录
        lowDb.data.user_data.push({
          id: generateUUID(),
          userId,
          key,
          value: stringValue,
          updatedAt: now,
          deleted: false,
        });
      }
      
      await saveDatabase();
    }
  }
  
  // 获取用户数据
  async getData(userId: string, key: string): Promise<any | null> {
    const db = await getDatabase();
    
    if (isUsingAceBase()) {
      // 使用AceBase API
      const aceDb = getAceBaseInstance()!;
      const userDataRef = aceDb.ref('user_data');
      
      // 查询数据
      const queryResult = await userDataRef.query()
        .filter('userId', '==', userId)
        .filter('key', '==', key)
        .filter('deleted', '==', false)
        .get();
      
      if (queryResult.length === 0) {
        return null;
      }
      
      const data = queryResult[0].val();
      try {
        return JSON.parse(data.value);
      } catch (error) {
        console.error(`解析用户数据失败 (${key}):`, error);
        return null;
      }
    } else {
      // 使用lowdb API
      const lowDb = db as any; // 使用类型断言
      const data = lowDb.data.user_data.find(
        item => item.userId === userId && item.key === key && !item.deleted
      );
      
      if (!data) {
        return null;
      }
      
      try {
        return JSON.parse(data.value);
      } catch (error) {
        console.error(`解析用户数据失败 (${key}):`, error);
        return null;
      }
    }
  }
  
  // 获取用户所有数据
  async getAllData(userId: string): Promise<Record<string, any>> {
    const db = await getDatabase();
    
    if (isUsingAceBase()) {
      // 使用AceBase API
      const aceDb = getAceBaseInstance()!;
      const userDataRef = aceDb.ref('user_data');
      
      // 查询所有用户数据
      const queryResult = await userDataRef.query()
        .filter('userId', '==', userId)
        .filter('deleted', '==', false)
        .get();
      
      const result: Record<string, any> = {};
      for (const snapshot of queryResult) {
        const item = snapshot.val();
        try {
          result[item.key] = JSON.parse(item.value);
        } catch (error) {
          console.error(`解析用户数据失败 (${item.key}):`, error);
          result[item.key] = null;
        }
      }
      
      return result;
    } else {
      // 使用lowdb API
      const lowDb = db as any; // 使用类型断言
      const userData = lowDb.data.user_data.filter(item => item.userId === userId && !item.deleted);
      
      const result: Record<string, any> = {};
      
      for (const item of userData) {
        try {
          result[item.key] = JSON.parse(item.value);
        } catch (error) {
          console.error(`解析用户数据失败 (${item.key}):`, error);
          result[item.key] = null;
        }
      }
      
      return result;
    }
  }
  
  // 删除用户数据（软删除）
  async deleteData(userId: string, key: string): Promise<boolean> {
    const db = await getDatabase();
    const now = Date.now();
    
    if (isUsingAceBase()) {
      // 使用AceBase API
      const aceDb = getAceBaseInstance()!;
      const userDataRef = aceDb.ref('user_data');
      
      // 查询现有数据
      const queryResult = await userDataRef.query()
        .filter('userId', '==', userId)
        .filter('key', '==', key)
        .get();
      
      if (queryResult.length > 0) {
        // 软删除数据
        await queryResult[0].ref.update({
          deleted: true,
          updatedAt: now,
        });
        return true;
      }
      
      return false;
    } else {
      // 使用lowdb API
      const lowDb = db as any; // 使用类型断言
      const existingIndex = lowDb.data.user_data.findIndex(
        item => item.userId === userId && item.key === key
      );
      
      if (existingIndex !== -1) {
        // 软删除，标记为已删除
        lowDb.data.user_data[existingIndex].deleted = true;
        lowDb.data.user_data[existingIndex].updatedAt = now;
        await saveDatabase();
        return true;
      }
      
      return false;
    }
  }
  
  // 删除用户所有数据（软删除）
  async deleteAllData(userId: string): Promise<void> {
    const db = await getDatabase();
    const now = Date.now();
    
    if (isUsingAceBase()) {
      // 使用AceBase API
      const aceDb = getAceBaseInstance()!;
      const userDataRef = aceDb.ref('user_data');
      
      // 查询所有用户数据
      const queryResult = await userDataRef.query()
        .filter('userId', '==', userId)
        .get();
      
      // 软删除所有数据
      for (const snapshot of queryResult) {
        await snapshot.ref.update({
          deleted: true,
          updatedAt: now,
        });
      }
    } else {
      // 使用lowdb API
      const lowDb = db as any; // 使用类型断言
      // 软删除所有用户数据
      for (const item of lowDb.data.user_data) {
        if (item.userId === userId) {
          item.deleted = true;
          item.updatedAt = now;
        }
      }
      
      await saveDatabase();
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
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    try {
      // 加锁
      this.syncLock = true;
      
      console.log(`📝 [批量保存] 开始处理用户 ${userId} 的批量保存请求，共处理 ${Object.keys(data).length} 个键，删除 ${deletedKeys.length} 个键`);
      
      const db = await getDatabase();
      const now = Date.now();
      
      if (isUsingAceBase()) {
        // 使用AceBase API
        const aceDb = getAceBaseInstance()!;
        if (!aceDb) {
          throw new Error('AceBase实例未初始化');
        }
        
        const userDataRef = aceDb.ref('user_data');
        
        // 1. 更新或创建数据记录
        for (const [key, value] of Object.entries(data)) {
          try {
            const stringValue = JSON.stringify(value);
            
            // 查询现有数据
            const queryResult = await userDataRef.query()
              .filter('userId', '==', userId)
              .filter('key', '==', key)
              .get();
            
            if (queryResult.length > 0) {
              // 更新现有数据
              await queryResult[0].ref.update({
                value: stringValue,
                updatedAt: now,
                deleted: false,
              });
              console.log(`📝 [批量保存] 更新键 ${key} 成功`);
            } else {
              // 创建新数据记录
              await userDataRef.push({
                id: generateUUID(),
                userId,
                key,
                value: stringValue,
                updatedAt: now,
                deleted: false,
              });
              console.log(`📝 [批量保存] 创建键 ${key} 成功`);
            }
          } catch (error) {
            console.error(`📝 [批量保存] 处理键 ${key} 失败:`, error);
            // 继续处理其他键，而不是整个批量操作失败
          }
        }
        
        // 2. 处理删除的键
        if (deletedKeys && deletedKeys.length > 0) {
          console.log(`📝 [批量保存] 处理删除的键: ${deletedKeys.join(', ')}`);
          
          for (const key of deletedKeys) {
            try {
              // 查询现有数据
              const queryResult = await userDataRef.query()
                .filter('userId', '==', userId)
                .filter('key', '==', key)
                .get();
            
              if (queryResult.length > 0) {
                // 软删除
                await queryResult[0].ref.update({
                  deleted: true,
                  updatedAt: now,
                });
                console.log(`📝 [批量保存] 标记键 ${key} 为已删除`);
              } else {
                console.log(`📝 [批量保存] 键 ${key} 不存在，跳过删除`);
              }
            } catch (error) {
              console.error(`📝 [批量保存] 删除键 ${key} 失败:`, error);
              // 继续处理其他键，而不是整个批量操作失败
            }
          }
        }
      } else {
        // 使用lowdb API
        const lowDb = db as any; // 使用类型断言
        
        // 1. 更新或创建数据记录
        for (const [key, value] of Object.entries(data)) {
          try {
            const stringValue = JSON.stringify(value);
            
            // 检查是否已存在该键的数据
            const existingIndex = lowDb.data.user_data.findIndex(
              item => item.userId === userId && item.key === key
            );
            
            if (existingIndex !== -1) {
              // 更新现有数据，将 deleted 标记为 false
              lowDb.data.user_data[existingIndex] = {
                id: lowDb.data.user_data[existingIndex].id,
                userId,
                key,
                value: stringValue,
                updatedAt: now,
                deleted: false,
              };
              console.log(`📝 [批量保存] 更新键 ${key} 成功`);
            } else {
              // 创建新数据记录
              lowDb.data.user_data.push({
                id: generateUUID(),
                userId,
                key,
                value: stringValue,
                updatedAt: now,
                deleted: false,
              });
              console.log(`📝 [批量保存] 创建键 ${key} 成功`);
            }
          } catch (error) {
            console.error(`📝 [批量保存] 处理键 ${key} 失败:`, error);
            // 继续处理其他键，而不是整个批量操作失败
          }
        }
        
        // 2. 处理删除的键
        if (deletedKeys && deletedKeys.length > 0) {
          console.log(`📝 [批量保存] 处理删除的键: ${deletedKeys.join(', ')}`);
          
          for (const key of deletedKeys) {
            try {
              // 查找要删除的数据
              const existingIndex = lowDb.data.user_data.findIndex(
                item => item.userId === userId && item.key === key
              );
              
              if (existingIndex !== -1) {
                // 软删除，标记为已删除
                lowDb.data.user_data[existingIndex].deleted = true;
                lowDb.data.user_data[existingIndex].updatedAt = now;
                console.log(`📝 [批量保存] 标记键 ${key} 为已删除`);
              } else {
                console.log(`📝 [批量保存] 键 ${key} 不存在，跳过删除`);
              }
            } catch (error) {
              console.error(`📝 [批量保存] 删除键 ${key} 失败:`, error);
              // 继续处理其他键，而不是整个批量操作失败
            }
          }
        }
        
        await saveDatabase();
        console.log(`📝 [批量保存] 数据库保存成功`);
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
    const db = await getDatabase();
    
    if (isUsingAceBase()) {
      // 使用AceBase API
      const aceDb = getAceBaseInstance()!;
      const userDataRef = aceDb.ref('user_data');
      
      // 查询所有用户数据
      const queryResult = await userDataRef.query()
        .filter('userId', '==', userId)
        .get();
      
      if (queryResult.length === 0) {
        return null;
      }
      
      // 获取最新的更新时间（包括已删除的数据）
      const latestUpdate = Math.max(...queryResult.map(snapshot => snapshot.val().updatedAt));
      return latestUpdate;
    } else {
      // 使用lowdb API
      const lowDb = db as any; // 使用类型断言
      const userData = lowDb.data.user_data.filter(item => item.userId === userId);
      
      if (userData.length === 0) {
        return null;
      }
      
      // 获取最新的更新时间（包括已删除的数据）
      const latestUpdate = Math.max(...userData.map(item => item.updatedAt));
      return latestUpdate;
    }
  }
  
  // 获取自指定时间戳以来的变更数据，包括新增、修改和删除
  async getIncrementalData(userId: string, since: number): Promise<{
    data: Record<string, any>;
    deletedKeys: string[];
  }> {
    if (isUsingAceBase()) {
      const aceDb = getAceBaseInstance()!;
      const queryResult = await aceDb.ref('user_data').query()
        .filter('userId', '==', userId)
        .filter('updatedAt', '>', since)
        .get();

      const data: Record<string, any> = {};
      const deletedKeys: string[] = [];

      for (const snap of queryResult) {
        const record = snap.val();
        if (record.deleted) {
          deletedKeys.push(record.key);
        } else {
          try {
            data[record.key] = JSON.parse(record.value);
          } catch {
            data[record.key] = record.value;
          }
        }
      }

      return { data, deletedKeys };
    } else {
      const db = await getDatabase();
      const lowDb = db as any;
      const changed = lowDb.data.user_data.filter(
        (item: any) => item.userId === userId && item.updatedAt > since
      );

      const data: Record<string, any> = {};
      const deletedKeys: string[] = [];

      for (const record of changed) {
        if (record.deleted) {
          deletedKeys.push(record.key);
        } else {
          try {
            data[record.key] = JSON.parse(record.value);
          } catch {
            data[record.key] = record.value;
          }
        }
      }

      return { data, deletedKeys };
    }
  }
  
  // 验证数据一致性
  async validateConsistency(userId: string, dataHashes: Record<string, string>): Promise<{
    consistent: boolean;
    mismatchedKeys: string[];
    missingKeys: string[];
    extraKeys: string[];
  }> {
    const db = await getDatabase();
    
    if (isUsingAceBase()) {
      // 使用AceBase API
      const aceDb = getAceBaseInstance()!;
      const userDataRef = aceDb.ref('user_data');
      
      // 查询所有用户数据
      const queryResult = await userDataRef.query()
        .filter('userId', '==', userId)
        .get();
      
      // 计算服务器端的哈希值
      const serverHashes: Record<string, string> = {};
      for (const snapshot of queryResult) {
        const item = snapshot.val();
        // 简单的哈希算法，实际项目中应该使用更安全的哈希算法
        const hash = this.calculateSimpleHash(item.value);
        serverHashes[item.key] = hash;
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
        extraKeys
      };
    } else {
      // 使用lowdb API
      const lowDb = db as any; // 使用类型断言
      const userData = lowDb.data.user_data.filter(item => item.userId === userId);
      
      // 计算服务器端的哈希值
      const serverHashes: Record<string, string> = {};
      for (const item of userData) {
        // 简单的哈希算法，实际项目中应该使用更安全的哈希算法
        const hash = this.calculateSimpleHash(item.value);
        serverHashes[item.key] = hash;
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
        extraKeys
      };
    }
  }
  
  // 简单的哈希算法实现（用于数据一致性校验）
  private calculateSimpleHash(value: string): string {
    let hash = 0;
    if (value.length === 0) return hash.toString();
    
    for (let i = 0; i < value.length; i++) {
      const char = value.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 转换为32位整数
    }
    
    return hash.toString();
  }
}

export const userDataStorage = new UserDataStorage();
