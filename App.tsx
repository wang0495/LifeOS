import React, { useState, useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import './App.css';

// Core system services
import { ErrorHandler } from './core/ErrorHandler';
import { EventBus } from './core/EventBus';
import { ConfigManager } from './core/ConfigManager';
import { ServiceRegistry } from './core/ServiceRegistry';
import { ModuleLifecycleManager } from './core/ModuleLifecycleManager';
import { dataStoreCenter } from './features/social/utils/DataStoreCenter';
import { getSOPIntelligenceSystem } from './core/SOPIntelligenceSystem';
import { dataManager } from './core/data/DataManager';
import { emotionToDiarySync } from './services/emotionToDiarySync';
import { syncService } from './services/syncService';

// Context providers（页面组件需要这些）
import { TaskProvider } from './core/tasks/TaskContext';
import { PomodoroProvider } from './core/tasks/PomodoroContext';
import { EmotionProvider } from './core/tasks/EmotionContext';
import { CalendarProvider } from './features/calendar/CalendarContext';
import { AuthProvider } from './auth/AuthContext';

// Lingxi
import { LingxiProvider, useLingxi } from './core/ai/personality/LingxiContext';
import { registerLingxiTools, setLingxiToolContext } from './core/ai/tools/LingxiTools';
import { ToolRegistry } from './core/ai/ToolRegistry';
import { taskTools } from './core/ai/Tools/TaskTools';
import { calendarTools } from './core/ai/Tools/CalendarTools';
import { diaryTools } from './core/ai/Tools/DiaryTools';
import { financeTools } from './core/ai/Tools/FinanceTools';
import { healthTools } from './core/ai/Tools/HealthTools';
import { habitTools } from './core/ai/Tools/HabitTools';
import { readingTools } from './core/ai/Tools/ReadingTools';
import { knowledgeTools } from './core/ai/Tools/KnowledgeTools';
import { reminderTools } from './core/ai/Tools/ReminderTools';

// LifeOS
import CanvasPage from './pages/CanvasPage';
import LoadingScreen from './components/layout/LoadingScreen';
import { hotkeyService } from './core/HotkeyService';

const LingxiInitializer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const lingxiCtx = useLingxi();
  const registeredRef = useRef(false);
  useEffect(() => {
    setLingxiToolContext(lingxiCtx);
    if (registeredRef.current) return;
    registeredRef.current = true;
    const registry = ToolRegistry.getInstance();
    registerLingxiTools(registry);
    // 注册全部模块工具
    registry.registerBatch(taskTools);
    registry.registerBatch(calendarTools);
    registry.registerBatch(diaryTools);
    registry.registerBatch(financeTools);
    registry.registerBatch(healthTools);
    registry.registerBatch(habitTools);
    registry.registerBatch(readingTools);
    registry.registerBatch(knowledgeTools);
    registry.registerBatch(reminderTools);
    console.log(`[LingxiInitializer] 已注册 ${registry.getToolCount()} 个工具`);
  }, [lingxiCtx]);
  return <>{children}</>;
};

const AppContent: React.FC = () => {
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    const init = async () => {
      try {
        const errorHandler = new ErrorHandler();
        const eventBus = new EventBus();
        const configManager = new ConfigManager();
        const serviceRegistry = new ServiceRegistry();
        const moduleLifecycleManager = new ModuleLifecycleManager(serviceRegistry, eventBus);

        serviceRegistry.register('errorHandler', errorHandler, { singleton: true });
        serviceRegistry.register('eventBus', eventBus, { singleton: true });
        serviceRegistry.register('configManager', configManager, { singleton: true });

        // 智能系统（超时保护）
        const intelligenceSystem = getSOPIntelligenceSystem();
        const initTimeout = setTimeout(() => {
          console.warn('[Init] 智能系统初始化超时，跳过');
          setIsInitialized(true);
        }, 8000);
        try {
          await intelligenceSystem.initializeSubsystems();
          clearTimeout(initTimeout);
        } catch (e) {
          clearTimeout(initTimeout);
          console.warn('[Init] 智能系统初始化失败:', e);
        }
        serviceRegistry.register('intelligenceSystem', intelligenceSystem, { singleton: true });

        // 全局错误处理
        window.addEventListener('error', (event) => errorHandler.handle(event.error, { source: 'window' }));
        window.addEventListener('unhandledrejection', (event) => errorHandler.handle(event.reason, { source: 'promise' }));

        (window as any).sopSystem = { serviceRegistry, intelligenceSystem, eventBus, configManager, dataStore: dataStoreCenter };

        hotkeyService.initialize();
        emotionToDiarySync.initialize();
        syncService.startAutoSync(5 * 60 * 1000);

        setIsInitialized(true);
        console.log('[Init] LifeOS 就绪');
      } catch (error) {
        console.error('[Init] 初始化失败:', error);
        setIsInitialized(true); // 还是让它进去，页面内部会处理
      }
    };

    init();
    return () => {
      (window as any).sopSystem?.intelligenceSystem?.destroy();
      hotkeyService.cleanup();
    };
  }, []);

  if (!isInitialized) return <LoadingScreen systemStatus={{ intelligenceSystem: false, microservices: false, aiIntegration: false, smartReminders: false, nlp: false, mlPredictions: false }} />;

  return (
    <div className="app-container">
      <Toaster position="top-right" />
      <Routes>
        <Route path="/" element={<Navigate to="/lifeos" replace />} />
        <Route path="/lifeos" element={<CanvasPage />} />
        {/* 旧路径兼容重定向 */}
        <Route path="*" element={<Navigate to="/lifeos" replace />} />
      </Routes>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <AuthProvider>
      <Router>
        <TaskProvider>
          <CalendarProvider>
            <PomodoroProvider>
              <EmotionProvider>
                <LingxiProvider>
                  <LingxiInitializer>
                    <AppContent />
                  </LingxiInitializer>
                </LingxiProvider>
              </EmotionProvider>
            </PomodoroProvider>
          </CalendarProvider>
        </TaskProvider>
      </Router>
    </AuthProvider>
  );
};

export default App;
