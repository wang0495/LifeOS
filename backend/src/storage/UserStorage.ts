// 用户数据存储服务 - SQLite实现

import { User } from '../models/User';
import fileStorageService from './FileStorageService';
import { generateUUID } from '../utils/authUtils';

// 用户存储服务
export class UserStorage {
  // 创建用户
  async createUser(user: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User> {
    const now = Date.now();

    const newUser: User = {
      id: generateUUID(),
      ...user,
      createdAt: now,
      updatedAt: now,
    };

    // 使用FileStorageService
    const storageKey = `users_${newUser.id}`;
    fileStorageService.set(storageKey, newUser);

    return newUser;
  }

  // 根据ID查找用户
  async findUserById(userId: string): Promise<User | null> {
    // 使用FileStorageService
    const storageKey = `users_${userId}`;
    return await fileStorageService.get(storageKey) as User | null;
  }

  // 根据用户名查找用户
  async findUserByUsername(username: string): Promise<User | null> {
    // 使用FileStorageService - 遍历查找
    const allData = await fileStorageService.getAll();
    for (const [key, value] of Object.entries(allData)) {
      if (key.startsWith('users_') && (value as User).username === username) {
        return value as User;
      }
    }
    return null;
  }

  // 获取所有用户
  async getAllUsers(): Promise<User[]> {
    // 使用FileStorageService
    const allData = await fileStorageService.getAll();
    const users: User[] = [];
    for (const [key, value] of Object.entries(allData)) {
      if (key.startsWith('users_')) {
        users.push(value as User);
      }
    }
    return users;
  }

  // 更新用户
  async updateUser(userId: string, updates: Partial<User>): Promise<User | null> {
    // 使用FileStorageService
    const storageKey = `users_${userId}`;
    const existingUser = await fileStorageService.get(storageKey) as User | null;
    
    if (!existingUser) {
      return null;
    }

    const updatedUser: User = {
      ...existingUser,
      ...updates,
      updatedAt: Date.now(),
    };

    await fileStorageService.set(storageKey, updatedUser);
    return updatedUser;
  }

  // 删除用户
  async deleteUser(userId: string): Promise<boolean> {
    // 使用FileStorageService
    const storageKey = `users_${userId}`;
    const existingUser = await fileStorageService.get(storageKey);
    
    if (!existingUser) {
      return false;
    }

    await fileStorageService.delete(storageKey);
    return true;
  }
}

export const userStorage = new UserStorage();
