// 系统初始化服务

import { ErrorHandler } from './error/ErrorHandler';
import { eventBus } from './events/EventBus';
import { ConfigManager } from './config/ConfigManager';
import { ServiceRegistry } from './di/ServiceRegistry';
import { getSOPIntelligenceSystem } from './SOPIntelligenceSystem';

// 定义系统状态类型
export interface SystemStatus {
  coreServices: boolean;
  dataManager: boolean;
  intelligenceSystem: boolean;
  microservices: boolean;
  aiIntegration: boolean;
  smartReminders: boolean;
  nlp: boolean;
  mlPredictions: boolean;
  totalServices: number;
  initializedServices: number;
}

// 初始化系统
export const initializeSystem = async (setSystemStatus: (status: SystemStatus) => void) => {
  // 初始化系统状态
  const initialStatus: SystemStatus = {
    coreServices: false,
    dataManager: false,
    intelligenceSystem: false,
    microservices: false,
    aiIntegration: false,
    smartReminders: false,
    nlp: false,
    mlPredictions: false,
    totalServices: 8,
    initializedServices: 0,
  };

  setSystemStatus(initialStatus);

  console.log('🚀 正在初始化 SOP 智能交互系统...');

  // 跟踪已初始化的服务数量
  let initializedCount = 0;

  // 更新状态的辅助函数
  const updateStatus = (updates: Partial<SystemStatus>) => {
    setSystemStatus((prev) => {
      const newStatus = { ...prev, ...updates };

      // 重新计算已初始化服务数量
      const initializedServices = [
        newStatus.coreServices,
        newStatus.dataManager,
        newStatus.intelligenceSystem,
        newStatus.microservices,
        newStatus.aiIntegration,
        newStatus.smartReminders,
        newStatus.nlp,
        newStatus.mlPredictions,
      ].filter(Boolean).length;

      return { ...newStatus, initializedServices };
    });
  };

  try {
    // 1. 初始化核心服务 - 按依赖顺序初始化
    console.log('🔧 初始化核心服务...');

    // 创建服务实例
    const errorHandler = new ErrorHandler();
    const configManager = new ConfigManager();
    const serviceRegistry = new ServiceRegistry();

    // 定义核心服务列表
    const coreServices = [
      { name: 'errorHandler', service: errorHandler, options: { singleton: true } },
      { name: 'eventBus', service: eventBus, options: { singleton: true } },
      { name: 'configManager', service: configManager, options: { singleton: true } },
      { name: 'serviceRegistry', service: serviceRegistry, options: { singleton: true } },
    ];

    // 注册核心服务 - 确保服务按正确顺序注册
    for (const { name, service, options } of coreServices) {
      try {
        serviceRegistry.register(name, service, options);
        console.log(`✅ 注册服务: ${name}`);
      } catch (error) {
        console.error(`❌ 注册服务 ${name} 失败:`, error);
        // 继续注册其他服务，不中断整个注册过程
      }
    }

    // 验证核心服务注册
    console.log('🔍 验证核心服务注册...');
    const registeredServices = serviceRegistry.getServiceNames();
    const missingServices = coreServices.filter((s) => !registeredServices.includes(s.name));

    if (missingServices.length > 0) {
      console.warn(`⚠️  缺少核心服务: ${missingServices.map((s) => s.name).join(', ')}`);
    } else {
      console.log('✅ 所有核心服务注册成功');
    }

    // 设置全局错误处理
    window.addEventListener('error', (event) => {
      errorHandler.handle(event.error, { source: 'window' });
    });

    window.addEventListener('unhandledrejection', (event) => {
      errorHandler.handle(event.reason, { source: 'promise' });
    });

    initializedCount++;
    updateStatus({ coreServices: true });
    console.log('✅ 核心服务初始化完成');

    // 2. 数据管理器初始化（使用新的 Dexie.js + TanStack Query 架构）
    console.log('📊 数据管理器就绪（使用新架构）');
    updateStatus({ dataManager: true });

    // 3. 初始化智能系统
    console.log('🤖 初始化智能系统...');
    try {
      const intelligenceSystem = getSOPIntelligenceSystem();

      // 监听智能系统事件
      intelligenceSystem.on('initialized', () => {
        console.log('✅ 智能系统就绪: AI功能和智能提醒已激活');
        updateStatus({ intelligenceSystem: true });
      });

      intelligenceSystem.on('microservicesReady', () => {
        console.log('🔧 微服务系统就绪');
        updateStatus({ microservices: true });
      });

      intelligenceSystem.on('aiIntegrationReady', () => {
        console.log('🤖 AI集成系统就绪');
        updateStatus({ aiIntegration: true });
      });

      intelligenceSystem.on('smartRemindersReady', () => {
        console.log('⏰ 智能提醒系统就绪');
        updateStatus({ smartReminders: true });
      });

      intelligenceSystem.on('nlpReady', () => {
        console.log('🗣️ NLP系统就绪');
        updateStatus({ nlp: true });
      });

      intelligenceSystem.on('mlPredictionsReady', () => {
        console.log('🧠 机器学习预测系统就绪');
        updateStatus({ mlPredictions: true });
      });

      // 注册智能系统
      serviceRegistry.register('intelligenceSystem', intelligenceSystem, { singleton: true });

      // 初始化智能系统子系统
      await intelligenceSystem.initializeSubsystems();
    } catch (error) {
      console.error('❌ 智能系统初始化失败:', error);
      // 继续执行，不中断整个系统初始化
    }

    console.log('✅ 系统初始化流程完成');
    console.log(`📊 初始化结果: ${initializedCount}/${initialStatus.totalServices} 个服务已初始化`);

    return true;
  } catch (error) {
    console.error('❌ 系统初始化过程中发生严重错误:', error);
    return false;
  }
};
