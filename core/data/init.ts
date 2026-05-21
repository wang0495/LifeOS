import { dataManager } from './DataManager';
import { allTypeConfigs } from './typeConfigs';

// 初始化数据管理器
export const initializeDataManager = async () => {
  // 注册所有数据类型
  for (const config of allTypeConfigs) {
    dataManager.registerType(config);
  }
  
  console.log('[DataManager] 初始化完成，已注册', allTypeConfigs.length, '种数据类型');
};

// 导出数据管理器实例，方便直接使用
export { dataManager };
