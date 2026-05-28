import React, { useState, useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, Outlet } from 'react-router-dom';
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
import { POMODORO_TOOLS } from './core/ai/Tools/PomodoroTools';

// LifeOS
import CanvasPage from './pages/CanvasPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import LoadingScreen from './components/layout/LoadingScreen';
import { hotkeyService } from './core/HotkeyService';
import { useAuth } from './auth/useAuth';
import { registerAllBuiltinHooks } from './core/hooks/builtins';
import { WorkflowEngine, createMorningBriefingWorkflow, createTaskCalendarLinkWorkflow, createTaskCompleteCleanupWorkflow, createTaskDeleteCleanupWorkflow, createEmotionReminderWorkflow } from './core/workflow';

// 认证守卫：未登录跳转登录页
const RequireAuth: React.FC = () => {
  const { state } = useAuth();
  const location = useLocation();

  if (state.isLoading) {
    return <LoadingScreen systemStatus={{ intelligenceSystem: false, microservices: false, aiIntegration: false, smartReminders: false, nlp: false, mlPredictions: false }} />;
  }

  if (!state.isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
};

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
    registry.registerBatch(POMODORO_TOOLS);
    // 延迟注册 SkillTool（打破循环依赖）
    registry.registerSkillTool().catch((e: any) => console.warn('[LingxiInitializer] SkillTool注册失败:', e));
    console.log(`[LingxiInitializer] 已注册 ${registry.getToolCount()} 个工具`);
  }, [lingxiCtx]);
  return <>{children}</>;
};

const AppContent: React.FC = () => {
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    // 全局错误处理器引用，确保 cleanup 能移除
    let handleError: ((event: ErrorEvent) => void) | null = null;
    let handleUnhandledRejection: ((event: PromiseRejectionEvent) => void) | null = null;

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
        handleError = (event: ErrorEvent) => errorHandler.handle(event.error, { source: 'window' });
        handleUnhandledRejection = (event: PromiseRejectionEvent) => errorHandler.handle(event.reason, { source: 'promise' });
        window.addEventListener('error', handleError);
        window.addEventListener('unhandledrejection', handleUnhandledRejection);

        (window as any).sopSystem = { serviceRegistry, intelligenceSystem, eventBus, configManager, dataStore: dataStoreCenter };

        hotkeyService.initialize();
        emotionToDiarySync.initialize();
        syncService.startAutoSync(5 * 60 * 1000);

        // 注册内置 Hook（自动习惯追踪 + 自动日记 + 数据备份守卫）
        try { registerAllBuiltinHooks(); } catch (e) { console.warn('[Init] 内置Hook注册失败:', e); }

        // 初始化工作流引擎 + 注册内置工作流
        try {
          const wfEngine = WorkflowEngine.getInstance();
          wfEngine.registerWorkflow(createMorningBriefingWorkflow());
          wfEngine.registerWorkflow(createTaskCalendarLinkWorkflow());
          wfEngine.registerWorkflow(createTaskCompleteCleanupWorkflow());
          wfEngine.registerWorkflow(createTaskDeleteCleanupWorkflow());
          wfEngine.registerWorkflow(createEmotionReminderWorkflow());
          await wfEngine.initialize();
        } catch (e) { console.warn('[Init] WorkflowEngine初始化失败:', e); }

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
      if (handleError) window.removeEventListener('error', handleError);
      if (handleUnhandledRejection) window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);

  if (!isInitialized) return <LoadingScreen systemStatus={{ intelligenceSystem: false, microservices: false, aiIntegration: false, smartReminders: false, nlp: false, mlPredictions: false }} />;

  return (
    <div className="app-container">
      <Toaster position="top-right" />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/" element={<Navigate to="/lifeos" replace />} />
          <Route path="/lifeos" element={<CanvasPage />} />
        </Route>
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
