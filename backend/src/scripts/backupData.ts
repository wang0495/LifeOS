// 数据备份脚本 - 使用SQLite存储

import fileStorageService from '../storage/FileStorageService';
import { userDataStorage } from '../storage/UserDataStorage';
import * as fs from 'fs';
import * as path from 'path';

interface BackupData {
  timestamp: number;
  version: string;
  users: any[];
  userData: Record<string, any>;
  collections: {
    name: string;
    count: number;
    data: any[];
  }[];
}

class DataBackupService {
  private backupDir: string;

  constructor() {
    this.backupDir = path.join(process.cwd(), 'backups');
    this.ensureBackupDir();
  }

  private ensureBackupDir(): void {
    if (!fs.existsSync(this.backupDir)) {
      fs.mkdirSync(this.backupDir, { recursive: true });
    }
  }

  async createFullBackup(): Promise<string> {
    console.log('🔄 开始创建数据备份...');
    
    const backupData: BackupData = {
      timestamp: Date.now(),
      version: '1.0.0',
      users: [],
      userData: {},
      collections: []
    };

    try {
      // 1. 备份用户数据
      const users = await userStorage.getAllUsers();
      backupData.users = users;
      console.log(`✅ 备份了 ${backupData.users.length} 个用户`);

      // 2. 备份每个用户的所有数据
      for (const user of backupData.users) {
        const userId = user.id;
        const userData = await userDataStorage.getAllData(userId);
        backupData.userData[userId] = userData;
        console.log(`✅ 备份用户 ${user.username} 的数据，共 ${Object.keys(userData).length} 条记录`);
      }

      // 3. 备份所有集合的原始数据
      const allData = fileStorageService.getAll();
      const collectionNames = [
        'tasks', 'calendarEvents', 'courses', 'attendances', 'extraHours',
        'teachingPlans', 'classProgresses', 'pomodoroSessions', 'pomodoroSettings',
        'aiConversations', 'emotionRecords', 'financialTransactions', 'habits', 'habitLogs'
      ];

      for (const collectionName of collectionNames) {
        const collectionData: any[] = [];
        for (const [key, value] of Object.entries(allData)) {
          // 修复：匹配正确的键名格式 ${userId}_${collectionName}_${id}
          if (key.includes(`_${collectionName}_`)) {
            collectionData.push(value);
          }
        }
        
        backupData.collections.push({
          name: collectionName,
          count: collectionData.length,
          data: collectionData
        });
        
        console.log(`✅ 备份集合 ${collectionName}，共 ${collectionData.length} 条记录`);
      }

      // 4. 保存备份文件
      const backupFileName = `backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      const backupFilePath = path.join(this.backupDir, backupFileName);
      
      fs.writeFileSync(backupFilePath, JSON.stringify(backupData, null, 2), 'utf8');
      
      console.log(`✅ 数据备份完成！备份文件：${backupFilePath}`);
      console.log(`📊 备份统计：`);
      console.log(`   - 用户数：${backupData.users.length}`);
      console.log(`   - 集合数：${backupData.collections.length}`);
      console.log(`   - 总记录数：${backupData.collections.reduce((sum, col) => sum + col.count, 0)}`);
      
      return backupFilePath;

    } catch (error) {
      console.error('❌ 数据备份失败：', error);
      throw error;
    }
  }

  async restoreFromBackup(backupFilePath: string): Promise<void> {
    console.log('🔄 开始从备份恢复数据...');
    
    if (!fs.existsSync(backupFilePath)) {
      throw new Error(`备份文件不存在：${backupFilePath}`);
    }

    try {
      const backupData: BackupData = JSON.parse(fs.readFileSync(backupFilePath, 'utf8'));
      
      // 1. 恢复用户数据
      for (const userData of backupData.users) {
        const storageKey = `users_${userData.id}`;
        fileStorageService.set(storageKey, userData);
      }
      console.log(`✅ 恢复了 ${backupData.users.length} 个用户`);

      // 2. 恢复集合数据
      for (const collection of backupData.collections) {
        for (const doc of collection.data) {
          const userId = doc.userId || '';
          const collectionName = collection.name;
          const id = doc.id;
          const storageKey = `${userId}_${collectionName}_${id}`;
          fileStorageService.set(storageKey, doc);
        }
        console.log(`✅ 恢复集合 ${collection.name}，共 ${collection.count} 条记录`);
      }

      console.log('✅ 数据恢复完成！');
      
    } catch (error) {
      console.error('❌ 数据恢复失败：', error);
      throw error;
    }
  }

  listBackups(): string[] {
    try {
      const files = fs.readdirSync(this.backupDir)
        .filter(file => file.startsWith('backup-') && file.endsWith('.json'))
        .sort()
        .reverse();
      
      return files.map(file => path.join(this.backupDir, file));
    } catch (error) {
      console.error('❌ 读取备份目录失败：', error);
      return [];
    }
  }

  async verifyBackup(backupFilePath: string): Promise<boolean> {
    try {
      const backupData: BackupData = JSON.parse(fs.readFileSync(backupFilePath, 'utf8'));
      
      // 验证备份文件结构
      if (!backupData.timestamp || !backupData.version || !backupData.users || !backupData.collections) {
        console.error('❌ 备份文件结构不完整');
        return false;
      }

      // 验证用户数据
      if (!Array.isArray(backupData.users)) {
        console.error('❌ 用户数据格式错误');
        return false;
      }

      // 验证集合数据
      if (!Array.isArray(backupData.collections)) {
        console.error('❌ 集合数据格式错误');
        return false;
      }

      console.log('✅ 备份文件验证通过');
      console.log(`📊 备份信息：`);
      console.log(`   - 备份时间：${new Date(backupData.timestamp).toLocaleString()}`);
      console.log(`   - 版本：${backupData.version}`);
      console.log(`   - 用户数：${backupData.users.length}`);
      console.log(`   - 集合数：${backupData.collections.length}`);
      
      return true;
    } catch (error) {
      console.error('❌ 备份文件验证失败：', error);
      return false;
    }
  }
}

export const dataBackupService = new DataBackupService();

// 如果直接运行此脚本，执行备份
if (require.main === module) {
  dataBackupService.createFullBackup()
    .then(backupPath => {
      console.log(`\n🎉 备份成功完成！备份文件路径：${backupPath}`);
      process.exit(0);
    })
    .catch(error => {
      console.error('\n💥 备份失败：', error);
      process.exit(1);
    });
}