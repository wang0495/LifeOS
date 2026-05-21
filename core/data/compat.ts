import { LocalDataService } from '@/services/localDataService';
import { dataManager } from './init';
import { convertLegacyTaskToNew } from './models';

// 兼容层：包装旧的数据服务，使其使用新的数据管理器
class LegacyDataServiceAdapter {
  private legacyService: LocalDataService;
  
  constructor() {
    this.legacyService = LocalDataService.getInstance();
  }
  
  // 兼容旧的getTaskData方法
  async getTaskData() {
    // 优先使用新的数据管理器
    const result = await dataManager.list('task');
    if (result.success && result.data) {
      return { success: true, data: result.data };
    }
    
    // 回退到旧的服务
    return this.legacyService.getTaskData();
  }
  
  // 兼容旧的getEmotionData方法
  async getEmotionData() {
    // 新数据管理器暂未实现情绪数据，使用旧服务
    return this.legacyService.getEmotionData();
  }
  
  // 兼容旧的getPomodoroData方法
  async getPomodoroData() {
    try {
      // 获取番茄钟会话
      const sessionsResult = await dataManager.list('pomodoroSession');
      const sessions = sessionsResult.success && sessionsResult.data ? sessionsResult.data : [];
      
      // 获取番茄钟设置
      const settingsResult = await dataManager.list('pomodoroSettings');
      const settings = settingsResult.success && settingsResult.data && settingsResult.data.length > 0 
        ? settingsResult.data[0] 
        : {};
      
      return {
        success: true,
        data: {
          sessions,
          settings,
          stats: {},
          detailedAnalytics: {}
        }
      };
    } catch (error) {
      // 回退到旧的服务
      return this.legacyService.getPomodoroData();
    }
  }
  
  // 兼容旧的saveTaskData方法
  async saveTaskData(tasks: any[]) {
    try {
      // 转换为新的数据格式
      const newTasks = tasks.map(task => convertLegacyTaskToNew(task));
      
      // 使用新的数据管理器保存
      const results = await dataManager.batch(newTasks.map(task => ({
        type: 'create',
        dataType: 'task',
        data: task
      })));
      
      return {
        success: results.success,
        data: results.success
      };
    } catch (error) {
      // 回退到旧的服务
      return this.legacyService.saveTaskData(tasks);
    }
  }
  
  // 其他方法可以类似实现...
}

// 创建单例实例
const legacyDataServiceAdapter = new LegacyDataServiceAdapter();

export { legacyDataServiceAdapter };

export const migrateLegacyData = async () => {
  console.log('[DataMigration] 开始迁移旧数据...');
  
  try {
    // 迁移任务数据
    const legacyService = LocalDataService.getInstance();
    const taskResult = await legacyService.getTaskData();
    
    if (taskResult.success && taskResult.data && Array.isArray(taskResult.data)) {
      console.log(`[DataMigration] 发现 ${taskResult.data.length} 条旧任务数据，开始迁移...`);
      
      // 转换为新的数据格式
      const newTasks = taskResult.data.map(task => convertLegacyTaskToNew(task));
      
      // 保存到新的数据管理器
      const batchResult = await dataManager.batch(newTasks.map(task => ({
        type: 'create',
        dataType: 'task',
        data: task
      })));
      
      if (batchResult.success) {
        console.log(`[DataMigration] 成功迁移 ${newTasks.length} 条任务数据`);
      } else {
        console.error('[DataMigration] 任务数据迁移失败:', batchResult.error?.message);
      }
    }
    
    console.log('[DataMigration] 数据迁移完成');
    return { success: true };
  } catch (error) {
    console.error('[DataMigration] 数据迁移失败:', error);
    return { success: false, error: error.message };
  }
};
