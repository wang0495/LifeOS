import fileStorageService from '../storage/FileStorageService';
import { userStorage } from '../storage/UserStorage';

interface UserData {
  userId: string;
  username: string;
  collections: CollectionStats[];
}

interface CollectionStats {
  name: string;
  count: number;
  sampleData: any[];
  fields: FieldInfo[];
}

interface FieldInfo {
  name: string;
  type: string;
  sampleValues: any[];
}

interface DatabaseOverview {
  totalUsers: number;
  totalDocuments: number;
  users: UserData[];
  collections: Record<string, CollectionOverview>;
}

interface CollectionOverview {
  name: string;
  totalCount: number;
  userCounts: Record<string, number>;
  fieldStats: Record<string, FieldStats>;
}

interface FieldStats {
  type: string;
  uniqueValues: number;
  sampleValues: any[];
}

class DatabaseExplorerService {
  async getAllUsers(): Promise<Array<{ id: string; username: string }>> {
    try {
      // 从文件存储中获取所有用户
      const allData = fileStorageService.getAll();
      const users: Array<{ id: string; username: string }> = [];
      
      // 查找所有用户文档
      for (const [key, value] of Object.entries(allData)) {
        if (key.startsWith('users_') && !key.includes('_')) {
          // 这是一个用户文档
          const userDoc = value as any;
          if (userDoc && userDoc.id) {
            users.push({
              id: userDoc.id,
              username: userDoc.username || '未知用户'
            });
          }
        }
      }
      
      // 如果没有找到任何用户，添加默认用户
      if (users.length === 0) {
        users.push({
          id: 'test-user',
          username: '测试用户'
        });
      }
      
      return users;
    } catch (error) {
      console.error('获取所有用户失败:', error);
      return [{
        id: 'test-user',
        username: '测试用户'
      }];
    }
  }
  
  async getDatabaseOverview(): Promise<DatabaseOverview> {
    // 获取所有用户
    const users = await this.getAllUsers();
    const userData: UserData[] = [];
    const collections: Record<string, CollectionOverview> = {};
    
    // 定义所有集合名称（包括可能存在的其他集合）
    const allCollections = [
      'users', 'tasks', 'calendarEvents', 'courses', 'attendances',
      'extraHours', 'teachingPlans', 'classProgresses', 'pomodoroSessions',
      'pomodoroSettings', 'aiConversations', 'emotionRecords',
      'financialTransactions', 'habits', 'habitLogs', 'push'
    ];
    
    // 初始化集合统计
    for (const collName of allCollections) {
      collections[collName] = {
        name: collName,
        totalCount: 0,
        userCounts: {},
        fieldStats: {}
      };
    }
    
    // 处理每个用户的数据
    for (const user of users) {
      const userId = user.id || user.userId;
      const username = user.username || '未知用户';
      
      const userCollections: CollectionStats[] = [];
      
      // 获取用户在每个集合中的数据
          for (const collName of allCollections) {
            try {
              const allData = fileStorageService.getAll();
              const userDocs: any[] = [];
              for (const [key, value] of Object.entries(allData)) {
                // 修复：匹配正确的键名格式 ${userId}_${collection}_${id}
                if (key.startsWith(`${userId}_${collName}_`)) {
                  userDocs.push(value);
                }
              }
          
          const count = userDocs.length;
          if (count > 0) {
            // 更新集合统计
            collections[collName].totalCount += count;
            collections[collName].userCounts[userId] = count;
            
            // 获取样本数据（最多5条）
            const sampleData = userDocs.slice(0, 5).map(doc => {
              // 移除敏感信息
              const { passwordHash, ...safeData } = doc;
              return safeData;
            });
            
            // 分析字段信息
            const fields = this.analyzeFields(userDocs);
            
            userCollections.push({
              name: collName,
              count,
              sampleData,
              fields
            });
          }
        } catch (error) {
          console.error(`获取用户 ${userId} 的集合 ${collName} 数据失败:`, error);
        }
      }
      
      userData.push({
        userId,
        username,
        collections: userCollections
      });
    }
    
    // 分析所有集合的字段统计
    const allData = fileStorageService.getAll();
    for (const collName of allCollections) {
      try {
        const collectionData: any[] = [];
        for (const [key, value] of Object.entries(allData)) {
          // 修复：匹配正确的键名格式 ${userId}_${collection}_${id}
          if (key.includes(`_${collName}_`)) {
            collectionData.push(value);
          }
        }
        if (collectionData.length > 0) {
          collections[collName].fieldStats = this.analyzeCollectionFields(collectionData);
        }
      } catch (error) {
        console.error(`分析集合 ${collName} 字段统计失败:`, error);
      }
    }
    
    return {
      totalUsers: users.length,
      totalDocuments: Object.values(collections).reduce((sum, coll) => sum + coll.totalCount, 0),
      users: userData,
      collections
    };
  }
  
  async getUserData(userId: string): Promise<UserData | null> {
    try {
      // 从文件存储中获取用户信息
      const allData = fileStorageService.getAll();
      let userDoc = null;
      
      // 查找用户文档
      for (const [key, value] of Object.entries(allData)) {
        if (key === `users_${userId}` || key === userId) {
          userDoc = value;
          break;
        }
      }
      
      if (!userDoc) {
        // 如果没有找到用户文档，创建一个默认的
        userDoc = {
          id: userId,
          username: userId === 'test-user' ? '测试用户' : '未知用户',
          createdAt: Date.now()
        };
      }
      
      const username = userDoc.username || '未知用户';
      
      const collections: CollectionStats[] = [];
      const allCollections = [
        'tasks', 'calendarEvents', 'courses', 'attendances',
        'extraHours', 'teachingPlans', 'classProgresses', 'pomodoroSessions',
        'pomodoroSettings', 'aiConversations', 'emotionRecords',
        'financialTransactions', 'habits', 'habitLogs'
      ];
      
      for (const collName of allCollections) {
        try {
          const userDocs: any[] = [];
          
          // 从文件存储中获取用户数据
          for (const [key, value] of Object.entries(allData)) {
            // 匹配正确的键名格式 ${userId}_${collection}_${id}
            if (key.startsWith(`${userId}_${collName}_`)) {
              userDocs.push(value);
            }
          }
          
          const count = userDocs.length;
          if (count > 0) {
            // 获取样本数据（最多5条）
            const sampleData = userDocs.slice(0, 5).map(doc => {
              // 移除敏感信息
              const { passwordHash, ...safeData } = doc;
              return safeData;
            });
            
            // 分析字段信息
            const fields = this.analyzeFields(userDocs);
            
            collections.push({
              name: collName,
              count,
              sampleData,
              fields
            });
          } else {
            // 即使没有数据，也添加集合信息
            collections.push({
              name: collName,
              count: 0,
              sampleData: [],
              fields: []
            });
          }
        } catch (error) {
          console.error(`获取用户 ${userId} 的集合 ${collName} 数据失败:`, error);
          
          // 即使出错，也添加集合信息
          collections.push({
            name: collName,
            count: 0,
            sampleData: [],
            fields: []
          });
        }
      }
      
      return {
        userId,
        username,
        collections
      };
    } catch (error) {
      console.error(`获取用户 ${userId} 数据失败:`, error);
      return null;
    }
  }
  
  async getCollectionData(collectionName: string, userId?: string): Promise<any[]> {
    try {
      const allData = fileStorageService.getAll();
      const docs: any[] = [];
      
      // 从文件存储中获取集合数据
      for (const [key, value] of Object.entries(allData)) {
        // 匹配集合名称格式 ${userId}_${collection}_${id} 或 ${collection}_${id}
        if (key.includes(`_${collectionName}_`)) {
          // 如果指定了 userId，则只返回该用户的数据
          if (userId) {
            if (key.startsWith(`${userId}_`)) {
              docs.push(value);
            }
          } else {
            docs.push(value);
          }
        }
      }
      
      return docs;
    } catch (error) {
      console.error(`获取集合 ${collectionName} 数据失败:`, error);
      return [];
    }
  }
  
  private analyzeFields(docs: any[]): FieldInfo[] {
    if (docs.length === 0) return [];
    
    const fieldInfo: Record<string, FieldInfo> = {};
    
    for (const doc of docs.slice(0, 100)) {
      const data = doc;
      
      for (const [key, value] of Object.entries(data)) {
        if (!fieldInfo[key]) {
          fieldInfo[key] = {
            name: key,
            type: this.getType(value),
            sampleValues: []
          };
        }
        
        const field = fieldInfo[key];
        if (field.sampleValues.length < 5 && 
            !field.sampleValues.some(v => JSON.stringify(v) === JSON.stringify(value))) {
          field.sampleValues.push(value);
        }
      }
    }
    
    return Object.values(fieldInfo);
  }
  
  private analyzeCollectionFields(docs: any[]): Record<string, FieldStats> {
    if (docs.length === 0) return {};
    
    const fieldStats: Record<string, FieldStats> = {};
    
    for (const doc of docs.slice(0, 1000)) {
      const data = doc;
      
      for (const [key, value] of Object.entries(data)) {
        if (!fieldStats[key]) {
          fieldStats[key] = {
            type: this.getType(value),
            uniqueValues: 0,
            sampleValues: []
          };
        }
        
        const field = fieldStats[key];
        
        if (field.sampleValues.length < 3 && 
            !field.sampleValues.some(v => JSON.stringify(v) === JSON.stringify(value))) {
          field.sampleValues.push(value);
        }
      }
    }
    
    for (const key of Object.keys(fieldStats)) {
      const uniqueValues = new Set();
      for (const doc of docs.slice(0, 100)) {
        const data = doc;
        if (data[key] !== undefined) {
          uniqueValues.add(JSON.stringify(data[key]));
        }
      }
      fieldStats[key].uniqueValues = uniqueValues.size;
    }
    
    return fieldStats;
  }
  
  private getType(value: any): string {
    if (value === null) return 'null';
    if (Array.isArray(value)) return 'array';
    if (typeof value === 'object') return 'object';
    return typeof value;
  }
}

export const databaseExplorerService = new DatabaseExplorerService();