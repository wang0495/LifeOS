// 清空数据库脚本

import fileStorageService from '../storage/FileStorageService';

class DatabaseCleaner {
  async clearAllData(): Promise<void> {
    console.log('🧹 开始清空数据库...');
    
    try {
      // 获取所有数据
      const allData = fileStorageService.getAll();
        
      // 删除所有数据
      for (const [key, value] of Object.entries(allData)) {
        try {
          fileStorageService.delete(key);
          console.log(`✅ 已删除数据: ${key}`);
        } catch (error) {
          console.error(`❌ 删除数据失败 ${key}:`, error);
        }
      }
      
      console.log('🎉 数据库清空完成！');
    } catch (error) {
      console.error('❌ 清空数据库失败:', error);
      throw error;
    }
  }
}

// 如果直接运行此脚本，执行清空操作
if (require.main === module) {
  const cleaner = new DatabaseCleaner();
  cleaner.clearAllData()
    .then(() => {
      console.log('\n🏁 清空操作完成');
      process.exit(0);
    })
    .catch(error => {
      console.error('\n💥 清空操作失败:', error);
      process.exit(1);
    });
}

export { DatabaseCleaner };