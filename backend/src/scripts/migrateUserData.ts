import fileStorageService from '../storage/FileStorageService';
import { userStorage } from '../storage/UserStorage';

interface MigrationResult {
  collection: string;
  testUserCount: number;
  migratedCount: number;
  errors: string[];
}

class DataMigrationService {
  private collections = [
    'tasks', 'calendarEvents', 'courses', 'attendances', 'extraHours',
    'teachingPlans', 'classProgresses', 'pomodoroSessions', 'pomodoroSettings',
    'aiConversations', 'emotionRecords', 'financialTransactions', 'habits', 'habitLogs'
  ];

  async migrateTestUserData(targetUserId: string): Promise<MigrationResult[]> {
    console.log('🔄 [数据迁移] 开始迁移test-user数据到用户:', targetUserId);
    const results: MigrationResult[] = [];

    for (const collectionName of this.collections) {
      const result = await this.migrateCollection(collectionName, targetUserId);
      results.push(result);
    }

    const totalTestUserCount = results.reduce((sum, r) => sum + r.testUserCount, 0);
    const totalMigratedCount = results.reduce((sum, r) => sum + r.migratedCount, 0);
    const totalErrors = results.reduce((sum, r) => sum + r.errors.length, 0);

    console.log('✅ [数据迁移] 完成');
    console.log(`📊 [数据迁移] 统计: test-user数据=${totalTestUserCount}, 迁移=${totalMigratedCount}, 错误=${totalErrors}`);

    return results;
  }

  private async migrateCollection(collectionName: string, targetUserId: string): Promise<MigrationResult> {
    console.log(`📝 [数据迁移] 处理集合: ${collectionName}`);
    const result: MigrationResult = {
      collection: collectionName,
      testUserCount: 0,
      migratedCount: 0,
      errors: []
    };

    try {
      const allData = fileStorageService.getAll();
      const testUserDocs: any[] = [];
      for (const [key, value] of Object.entries(allData)) {
        if (key.startsWith(`test-user_${collectionName}_`)) {
          testUserDocs.push({ key, ...value as object });
        }
      }

      result.testUserCount = testUserDocs.length;

      if (testUserDocs.length === 0) {
        console.log(`✓ [数据迁移] ${collectionName}: 无test-user数据`);
        return result;
      }

      console.log(`📝 [数据迁移] ${collectionName}: 发现 ${testUserDocs.length} 条test-user数据`);

      for (const doc of testUserDocs) {
        try {
          const oldKey = doc.key;
          const docData = { ...doc };
          delete docData.key;
          const docId = docData.id;

          await fileStorageService.delete(oldKey);
          const newData = { ...docData, userId: targetUserId };
          const newKey = `${targetUserId}_${collectionName}_${docId}`;
          fileStorageService.set(newKey, newData);

          result.migratedCount++;
          console.log(`✓ [数据迁移] ${collectionName}: 迁移文档 ${docId}`);
        } catch (error: any) {
          const errorMsg = `迁移文档失败: ${error.message}`;
          result.errors.push(errorMsg);
          console.error(`❌ [数据迁移] ${collectionName}: ${errorMsg}`, error);
        }
      }

      console.log(`✅ [数据迁移] ${collectionName}: 完成，迁移 ${result.migratedCount}/${result.testUserCount} 条`);
    } catch (error: any) {
      const errorMsg = `集合处理失败: ${error.message}`;
      result.errors.push(errorMsg);
      console.error(`❌ [数据迁移] ${collectionName}: ${errorMsg}`, error);
    }

    return result;
  }

  async analyzeTestUserData(): Promise<Record<string, number>> {
    console.log('📊 [数据分析] 分析test-user数据分布');
    const analysis: Record<string, number> = {};

    const allData = fileStorageService.getAll();

    for (const collectionName of this.collections) {
      try {
        const testUserDocs: any[] = [];
        for (const [key, value] of Object.entries(allData)) {
          if (key.startsWith(`test-user_${collectionName}_`)) {
            testUserDocs.push(value);
          }
        }

        if (testUserDocs.length > 0) {
          analysis[collectionName] = testUserDocs.length;
          console.log(`📊 [数据分析] ${collectionName}: ${testUserDocs.length} 条test-user数据`);
        }
      } catch (error: any) {
        console.error(`❌ [数据分析] ${collectionName}: 分析失败`, error);
      }
    }

    const total = Object.values(analysis).reduce((sum, count) => sum + count, 0);
    console.log(`📊 [数据分析] 总计: ${total} 条test-user数据`);

    return analysis;
  }

  async listAllUsers(): Promise<string[]> {
    console.log('👥 [用户列表] 获取所有用户');
    const users = await userStorage.getAllUsers();
    const userIds = users.map(u => u.id);
    console.log(`👥 [用户列表] 找到 ${users.length} 个用户`);
    return userIds;
  }
}

export const dataMigrationService = new DataMigrationService();

export async function runMigration(targetUserId?: string): Promise<void> {
  try {
    await rxDBServerService.initialize();

    if (!targetUserId) {
      console.log('📋 [数据迁移] 未指定目标用户，开始分析...');
      const analysis = await dataMigrationService.analyzeTestUserData();
      console.log('📊 [数据分析] 结果:', analysis);
      
      const users = await dataMigrationService.listAllUsers();
      if (users.length === 0) {
        console.warn('⚠️ [数据迁移] 系统中没有用户，无法迁移');
        return;
      }
      
      console.log('💡 [数据迁移] 请使用以下命令迁移数据到指定用户:');
      console.log(`   npx ts-node src/server/scripts/migrateUserData.ts ${users[0]}`);
      return;
    }

    const results = await dataMigrationService.migrateTestUserData(targetUserId);
    
    console.log('\n📋 [数据迁移] 迁移结果汇总:');
    console.log('─'.repeat(80));
    console.log('集合名称'.padEnd(25) + 'test-user数据'.padEnd(15) + '已迁移'.padEnd(10) + '错误数');
    console.log('─'.repeat(80));
    
    for (const result of results) {
      const line = [
        result.collection.padEnd(25),
        result.testUserCount.toString().padEnd(15),
        result.migratedCount.toString().padEnd(10),
        result.errors.length.toString()
      ].join('');
      console.log(line);
      
      if (result.errors.length > 0) {
        console.log(`  错误详情:`);
        result.errors.forEach(err => console.log(`    - ${err}`));
      }
    }
    
    console.log('─'.repeat(80));
    console.log('✅ [数据迁移] 迁移完成！');
  } catch (error: any) {
    console.error('❌ [数据迁移] 迁移过程失败:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  const targetUserId = process.argv[2];
  runMigration(targetUserId);
}