import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import './App.css';

// Import core system services
import { ErrorHandler } from './core/ErrorHandler';
import { EventBus } from './core/EventBus';
import { ConfigManager } from './core/ConfigManager';
import { ServiceRegistry } from './core/ServiceRegistry';
import { ModuleLifecycleManager } from './core/ModuleLifecycleManager';
import { dataStoreCenter } from './features/social/utils/DataStoreCenter';
import { getSOPIntelligenceSystem } from './core/SOPIntelligenceSystem';
import { dataManager } from './core/data/DataManager';
// Import sync services
import { emotionToDiarySync } from './services/emotionToDiarySync';
import { syncService } from './services/syncService';

// Import context providers
import { TaskProvider } from './core/tasks/TaskContext';
import { PomodoroProvider } from './core/tasks/PomodoroContext';
import { EmotionProvider } from './core/tasks/EmotionContext';

// Import auth components
import { AuthProvider } from './auth/AuthContext';
import { AuthGuard } from './auth/AuthGuard';

// Import page components
import Home from './pages/Home';

import TasksPage from './pages/TasksPage';
import EmotionsPage from './pages/EmotionsPage';
import PomodoroPage from './pages/PomodoroPage';
import AIAssistantPage from './pages/AIAssistantPage';
import FutureLetterPage from './pages/FutureLetterPage';
import LifeMapPage from './pages/LifeMapPage';
import SocialNetworkPage from './pages/SocialNetworkPage';
import CreativeIdeaPage from './pages/CreativeIdeaPage';
import HappyThingsPage from './pages/HappyThingsPage';
import ReadingManagementPage from './pages/ReadingManagementPage';
import MultiYearDiaryPage from './pages/MultiYearDiaryPage';
import WorkersTaskListPage from './pages/WorkersTaskListPage';
import AssetManagementPage from './pages/AssetManagementPage';
import YORecipePage from './pages/YORecipePage';
import LearningPartnerPage from './pages/LearningPartnerPage';
import HistoricalArchivePage from './pages/HistoricalArchivePage';
import RelationshipManagementPage from './pages/RelationshipManagementPage';
import CourseManagementPage from './pages/CourseManagementPage';
import HabitTrackingPage from './pages/HabitTrackingPage';
import InBoxFreePage from './pages/InBoxFreePage';
import SettingPlannerPage from './pages/SettingPlannerPage';

import UnifiedCourseManagementPage from './pages/UnifiedCourseManagementPage';
import TodayTaskPage from './pages/TodayTaskPage';
import WishlistPage from './pages/WishlistPage';
import CreativeProjectPage from './pages/CreativeProjectPage';
import HabitGoalPage from './pages/HabitGoalPage';
import FinancialManagementPage from './pages/FinancialManagementPage';
import FinanceHubPage from './pages/FinanceHubPage';
import FitnessCenterPage from './pages/FitnessCenterPage';
import HabitManagementPage from './pages/HabitManagementPage';
import IntegratedViewPage from './pages/IntegratedViewPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';

// Import calendar components
import { CalendarProvider } from './features/calendar/CalendarContext';
import CalendarPage from './pages/CalendarPage';

// Import layout components
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import LoadingScreen from './components/layout/LoadingScreen';
import AIDebugWindow from './components/AIDebugWindow';
import { hotkeyService } from './core/HotkeyService';

// 主应用组件
const AppContent: React.FC = () => {
  const [isInitialized, setIsInitialized] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [systemStatus, setSystemStatus] = useState({
    intelligenceSystem: false,
    microservices: false,
    aiIntegration: false,
    smartReminders: false,
    nlp: false,
    mlPredictions: false
  });

  // 初始化系统
  useEffect(() => {
    const initializeSystem = async () => {
      try {
        console.log('🚀 正在初始化 SOP 智能交互系统...');
        
        // 初始化核心服务
        const errorHandler = new ErrorHandler();
        const eventBus = new EventBus();
        const configManager = new ConfigManager();
        const serviceRegistry = new ServiceRegistry();
        const moduleLifecycleManager = new ModuleLifecycleManager(serviceRegistry, eventBus);
        const dataStore = dataStoreCenter;
        
        // 注册核心服务
        serviceRegistry.register('errorHandler', errorHandler, { singleton: true });
        serviceRegistry.register('eventBus', eventBus, { singleton: true });
        serviceRegistry.register('configManager', configManager, { singleton: true });
        serviceRegistry.register('moduleLifecycleManager', moduleLifecycleManager, { singleton: true });
        serviceRegistry.register('dataStore', dataStore, { singleton: true });
        
        // 初始化智能系统（添加超时保护）
        const intelligenceSystem = getSOPIntelligenceSystem();
        
        // 设置超时，避免初始化卡住
        const initTimeout = setTimeout(() => {
          console.warn('⚠️ 智能系统初始化超时，跳过部分初始化');
          setIsInitialized(true);
        }, 10000); // 10秒超时
        
        try {
          await intelligenceSystem.initializeSubsystems();
          clearTimeout(initTimeout);
        } catch (initError) {
          console.warn('⚠️ 智能系统初始化失败，继续启动应用:', initError);
          clearTimeout(initTimeout);
        }
        
        // 注册智能系统
        serviceRegistry.register('intelligenceSystem', intelligenceSystem, { singleton: true });
        
        // 设置全局错误处理
        window.addEventListener('error', (event) => {
          errorHandler.handle(event.error, { source: 'window' });
        });
        
        window.addEventListener('unhandledrejection', (event) => {
          errorHandler.handle(event.reason, { source: 'promise' });
        });
        
        // 监听智能系统事件
        intelligenceSystem.on('initialized', () => {
          console.log('✅ 智能系统就绪: AI功能和智能提醒已激活');
          setSystemStatus(prev => ({ ...prev, intelligenceSystem: true }));
        });
        
        intelligenceSystem.on('microservicesReady', () => {
          console.log('🔧 微服务系统就绪');
          setSystemStatus(prev => ({ ...prev, microservices: true }));
        });
        
        intelligenceSystem.on('aiIntegrationReady', () => {
          console.log('🤖 AI集成系统就绪');
          setSystemStatus(prev => ({ ...prev, aiIntegration: true }));
        });
        
        intelligenceSystem.on('smartRemindersReady', () => {
          console.log('⏰ 智能提醒系统就绪');
          setSystemStatus(prev => ({ ...prev, smartReminders: true }));
        });
        
        intelligenceSystem.on('nlpReady', () => {
          console.log('🗣️ NLP系统就绪');
          setSystemStatus(prev => ({ ...prev, nlp: true }));
        });
        
        intelligenceSystem.on('mlPredictionsReady', () => {
          console.log('🧠 ML预测系统就绪');
          setSystemStatus(prev => ({ ...prev, mlPredictions: true }));
        });
        
        intelligenceSystem.on('healthCheckCompleted', (status) => {
          if (status.overall !== 'healthy') {
            console.warn(`⚠️ 系统健康警告: ${status.overall}`);
          }
        });
        
        // 使服务全局可用于调试
        (window as any).sopSystem = {
          serviceRegistry,
          intelligenceSystem,
          eventBus,
          configManager,
          dataStore
        };

        // 初始化热键服务
        hotkeyService.initialize();
        
        // 初始化情绪到日记的同步服务
        emotionToDiarySync.initialize();
        
        // 启动自动同步功能
        syncService.startAutoSync(5 * 60 * 1000); // 5分钟自动同步一次
        
        // 立即执行一次同步
        syncService.syncData();
        
        // 添加数据变更事件监听器，当数据发生变化时触发同步
        dataManager.on('dataChanged', async (event) => {
          console.log('📝 [数据变更] 检测到数据变更，触发同步:', event);
          try {
            // 如果启用了数据变更时同步，则执行同步
            const syncConfig = syncService.getSyncConfig();
            console.log('📝 [数据变更] 同步配置:', syncConfig);
            if (syncConfig.syncOnDataChange) {
              console.log('📝 [数据变更] 开始执行数据同步');
              await syncService.syncData();
              console.log('📝 [数据变更] 数据同步完成');
            } else {
              console.log('📝 [数据变更] 未启用数据变更同步，跳过同步');
            }
          } catch (error) {
            console.error('❌ [数据变更] 数据变更同步失败:', error);
          }
        });
        
        setIsInitialized(true);
        console.log('🎉 系统初始化完成: 欢迎使用 SOP 交互式界面 - 智能系统已激活');
        console.log('🔄 云端数据同步功能已启动');
        console.log('📡 数据变更监听已开启，自动同步数据变更');
        console.log('📊 数据变更日志功能已启用，可跟踪所有数据操作');
        console.log('🔍 冲突检测与解决机制已激活，确保数据一致性');
        
      } catch (error) {
        console.error('❌ 系统初始化失败:', error);
        setIsInitialized(false);
      }
    };

    initializeSystem();
    
    // 清理函数
    return () => {
      if ((window as any).sopSystem?.intelligenceSystem) {
        (window as any).sopSystem.intelligenceSystem.destroy();
      }
      hotkeyService.cleanup();
    };
  }, []);

  if (!isInitialized) {
    return <LoadingScreen systemStatus={systemStatus} />;
  }

  return (
    <div className="app-container">
      <Toaster position="top-right" />
      
      <div className="app-layout">
        <Sidebar isCollapsed={isSidebarCollapsed} onToggle={() => setIsSidebarCollapsed(!isSidebarCollapsed)} />
        
        <div className={`main-content ${isSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
          <Header />
          
          <div className="content-area">
            <Routes>
                {/* 主路由 - 已取消登录验证 */}
                <Route path="/" element={<Navigate to="/ai-assistant" replace />} />
                <Route path="/home" element={<Home />} />
                <Route path="/login" element={<Navigate to="/ai-assistant" replace />} />
                <Route path="/register" element={<Navigate to="/ai-assistant" replace />} />

                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/tasks" element={<TasksPage />} />
                <Route path="/emotions" element={<EmotionsPage />} />
                <Route path="/pomodoro" element={<PomodoroPage />} />
                <Route path="/ai-assistant" element={<AIAssistantPage />} />
                <Route path="/future-letter" element={<FutureLetterPage />} />
                <Route path="/life-map" element={<LifeMapPage />} />
                <Route path="/social" element={<SocialNetworkPage />} />
                <Route path="/social-network" element={<SocialNetworkPage />} />
                <Route path="/creative-ideas" element={<CreativeIdeaPage />} />
                <Route path="/happy-things" element={<HappyThingsPage />} />
                <Route path="/reading" element={<ReadingManagementPage />} />
                <Route path="/diary" element={<MultiYearDiaryPage />} />
                <Route path="/workers-task-list" element={<WorkersTaskListPage />} />
                <Route path="/finance-hub" element={<FinanceHubPage />} />
                <Route path="/asset-management" element={<Navigate to="/finance-hub?tab=asset" replace />} />
                <Route path="/yo-recipe" element={<YORecipePage />} />
                <Route path="/learning-partner" element={<LearningPartnerPage />} />

                <Route path="/relationship-management" element={<RelationshipManagementPage />} />
                <Route path="/course-management" element={<CourseManagementPage />} />
                <Route path="/unified-course-management" element={<UnifiedCourseManagementPage />} />
                <Route path="/habit-tracking" element={<HabitTrackingPage />} />
                <Route path="/habit-management" element={<HabitManagementPage />} />
                <Route path="/inbox-free" element={<InBoxFreePage />} />
                <Route path="/setting-planner" element={<SettingPlannerPage />} />

                <Route path="/today-task" element={<TodayTaskPage />} />
                <Route path="/wishlist" element={<WishlistPage />} />
                <Route path="/creative-projects" element={<CreativeProjectPage />} />
                <Route path="/habit-goals" element={<HabitGoalPage />} />
                <Route path="/financial-management" element={<Navigate to="/finance-hub?tab=financial" replace />} />
                <Route path="/fitness-center" element={<FitnessCenterPage />} />
                <Route path="/integrated-view" element={<IntegratedViewPage />} />
              </Routes>
          </div>
        </div>
      </div>
      
      {/* AI调试窗口 */}
      <AIDebugWindow />
    </div>
  );
};

// 包装应用组件，提供所有上下文
const App: React.FC = () => {
  return (
    <AuthProvider>
      <Router>
        <TaskProvider>
          <CalendarProvider>
            <PomodoroProvider>
              <EmotionProvider>
                <AppContent />
              </EmotionProvider>
            </PomodoroProvider>
          </CalendarProvider>
        </TaskProvider>
      </Router>
    </AuthProvider>
  );
};

export default App;