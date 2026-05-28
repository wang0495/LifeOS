// 用户数据存储服务

import { User } from '../models/User';
import { getDatabase, isUsingAceBase, getAceBaseInstance, saveDatabase } from './database';
import { generateUUID } from '../utils/authUtils';

// 用户存储服务
export class UserStorage {
  // 创建用户
  async createUser(user: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User> {
    const db = await getDatabase();
    const now = Date.now();
    
    const newUser: User = {
      id: generateUUID(),
      ...user,
      createdAt: now,
      updatedAt: now,
    };

    // AceBase 不允许存储 undefined 值，清理掉
    const cleaned: any = {};
    for (const [k, v] of Object.entries(newUser)) {
      if (v !== undefined) cleaned[k] = v;
    }

    if (isUsingAceBase()) {
      // 使用AceBase API
      const aceDb = getAceBaseInstance()!;
      const usersRef = aceDb.ref('users');
      await usersRef.push(cleaned);
    } else {
      // 使用lowdb API
      const lowDb = db as any; // 使用类型断言
      lowDb.data.users.push(newUser);
      await saveDatabase();
    }
    
    return newUser;
  }
  
  // 根据ID查找用户
  async findUserById(userId: string): Promise<User | null> {
    const db = await getDatabase();
    
    if (isUsingAceBase()) {
      // 使用AceBase API
      const aceDb = getAceBaseInstance()!;
      const usersRef = aceDb.ref('users');
      
      const queryResult = await usersRef.query()
        .filter('id', '==', userId)
        .get();
      
      return queryResult.length > 0 ? queryResult[0].val() as User : null;
    } else {
      // 使用lowdb API
      const lowDb = db as any; // 使用类型断言
      return lowDb.data.users.find(user => user.id === userId) || null;
    }
  }
  
  // 根据用户名查找用户
  async findUserByUsername(username: string): Promise<User | null> {
    const db = await getDatabase();
    
    if (isUsingAceBase()) {
      // 使用AceBase API
      const aceDb = getAceBaseInstance()!;
      const usersRef = aceDb.ref('users');
      
      const queryResult = await usersRef.query()
        .filter('username', '==', username)
        .get();
      
      return queryResult.length > 0 ? queryResult[0].val() as User : null;
    } else {
      // 使用lowdb API
      const lowDb = db as any; // 使用类型断言
      return lowDb.data.users.find(user => user.username === username) || null;
    }
  }
  
  // 获取所有用户
  async getAllUsers(): Promise<User[]> {
    const db = await getDatabase();
    
    if (isUsingAceBase()) {
      // 使用AceBase API
      const aceDb = getAceBaseInstance()!;
      const usersRef = aceDb.ref('users');
      
      const queryResult = await usersRef.get();
      return queryResult.val() as User[] || [];
    } else {
      // 使用lowdb API
      const lowDb = db as any; // 使用类型断言
      return [...lowDb.data.users];
    }
  }
  
  // 更新用户
  async updateUser(userId: string, updates: Partial<User>): Promise<User | null> {
    const db = await getDatabase();
    
    if (isUsingAceBase()) {
      // 使用AceBase API
      const aceDb = getAceBaseInstance()!;
      const usersRef = aceDb.ref('users');
      
      const queryResult = await usersRef.query()
        .filter('id', '==', userId)
        .get();
      
      if (queryResult.length === 0) {
        return null;
      }
      
      const updatedUser = {
        ...queryResult[0].val(),
        ...updates,
        updatedAt: Date.now(),
      };
      
      await queryResult[0].ref.update(updatedUser);
      return updatedUser as User;
    } else {
      // 使用lowdb API
      const lowDb = db as any; // 使用类型断言
      const userIndex = lowDb.data.users.findIndex(user => user.id === userId);
      
      if (userIndex === -1) {
        return null;
      }
      
      const updatedUser = {
        ...lowDb.data.users[userIndex],
        ...updates,
        updatedAt: Date.now(),
      };
      
      lowDb.data.users[userIndex] = updatedUser;
      await saveDatabase();
      
      return updatedUser;
    }
  }
  
  // 删除用户
  async deleteUser(userId: string): Promise<boolean> {
    const db = await getDatabase();
    
    if (isUsingAceBase()) {
      // 使用AceBase API
      const aceDb = getAceBaseInstance()!;
      const usersRef = aceDb.ref('users');
      
      const queryResult = await usersRef.query()
        .filter('id', '==', userId)
        .get();
      
      if (queryResult.length === 0) {
        return false;
      }
      
      // 删除用户
      await queryResult[0].ref.remove();
      
      // 同时删除该用户的所有数据
      const userDataRef = aceDb.ref('user_data');
      const userDataResult = await userDataRef.query()
        .filter('userId', '==', userId)
        .get();
      
      for (const snapshot of userDataResult) {
        await snapshot.ref.remove();
      }
      
      return true;
    } else {
      // 使用lowdb API
      const lowDb = db as any; // 使用类型断言
      const initialLength = lowDb.data.users.length;
      
      lowDb.data.users = lowDb.data.users.filter(user => user.id !== userId);
      
      // 同时删除该用户的所有数据
      lowDb.data.user_data = lowDb.data.user_data.filter(data => data.userId !== userId);
      
      await saveDatabase();
      
      return lowDb.data.users.length < initialLength;
    }
  }
}

export const userStorage = new UserStorage();
