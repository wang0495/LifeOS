import { createContext, useContext, useReducer, ReactNode, useEffect } from 'react';
import { UnifiedDataService } from '../../unified/UnifiedDataService';
import { PomodoroState, PomodoroAction, PomodoroContextType } from '../types/pomodoro';
import { pomodoroReducer, initialState } from '../reducers/pomodoroReducer';
import { eventBus } from '../../../core/EventBus';

// 创建上下文
const PomodoroContext = createContext<PomodoroContextType | undefined>(undefined);

// 导出hook，方便组件使用
export const usePomodoro = () => {
  const context = useContext(PomodoroContext);
  if (!context) {
    throw new Error('usePomodoro must be used within a PomodoroProvider');
  }
  return context;
};

// 上下文提供者组件
interface PomodoroProviderProps {
  children: ReactNode;
}

export const PomodoroProvider: React.FC<PomodoroProviderProps> = ({ children }) => {
  const [state, dispatch] = useReducer(pomodoroReducer, initialState);
  
  // 获取统一数据服务实例
  const unifiedDataService = UnifiedDataService.getInstance();

  // 从统一数据服务加载数据
  const loadDataFromService = async () => {
    try {
      // 初始化统一数据服务
      await unifiedDataService.initialize();
      
      // 加载任务数据
      const tasks = unifiedDataService.getTasks();
      dispatch({ type: 'SET_TASKS', payload: tasks });
      
      // 加载番茄钟会话数据
      const sessions = unifiedDataService.getPomodoroSessions();
      dispatch({ type: 'SET_SESSIONS', payload: sessions });
      
      // 加载番茄钟设置
      const settings = unifiedDataService.getPomodoroSettings();
      dispatch({ type: 'UPDATE_SETTINGS', payload: settings });
      
      // 注册数据变更监听器
      unifiedDataService.registerListener('pomodoro-context', handleDataChange);
    } catch (error) {
      console.error('加载番茄钟数据失败:', error);
    }
  };

  // 初始化加载数据
  useEffect(() => {
    loadDataFromService();
    
    // 清理函数
    return () => {
      unifiedDataService.removeListener('pomodoro-context');
    };
  }, []);

  // 监听账号切换事件
  useEffect(() => {
    // 处理用户登录事件
    const handleUserLoggedIn = () => {
      // 重新加载番茄钟数据
      loadDataFromService();
    };

    // 处理用户登出事件
    const handleUserLoggedOut = () => {
      // 重置状态
      dispatch({ type: 'RESET_STATE' });
    };

    // 订阅事件
    const unsubscribeLoggedIn = eventBus.on('userLoggedIn', handleUserLoggedIn);
    const unsubscribeLoggedOut = eventBus.on('userLoggedOut', handleUserLoggedOut);

    // 清理函数
    return () => {
      unsubscribeLoggedIn();
      unsubscribeLoggedOut();
    };
  }, []);

  // 处理统一数据服务的数据变更事件
  const handleDataChange = (event: any) => {
    switch (event.type) {
      case 'taskAdded':
        dispatch({ type: 'ADD_TASK', payload: event.data });
        break;
      case 'taskUpdated':
        dispatch({ type: 'UPDATE_TASK', payload: { id: event.data.id, updates: event.data } });
        break;
      case 'taskDeleted':
        dispatch({ type: 'DELETE_TASK', payload: event.data.id });
        break;
      case 'sessionAdded':
        dispatch({ type: 'ADD_SESSION', payload: event.data });
        break;
      case 'sessionUpdated':
        // 更新特定会话（如果需要）
        break;
      case 'settingsUpdated':
        dispatch({ type: 'UPDATE_SETTINGS', payload: event.data });
        break;
      case 'dataSync':
        // 重新加载所有数据
        const tasks = unifiedDataService.getTasks();
        const sessions = unifiedDataService.getPomodoroSessions();
        const settings = unifiedDataService.getPomodoroSettings();
        
        dispatch({ type: 'SET_TASKS', payload: tasks });
        dispatch({ type: 'SET_SESSIONS', payload: sessions });
        dispatch({ type: 'UPDATE_SETTINGS', payload: settings });
        break;
      default:
        break;
    }
  };

  // 便捷方法
  const startTimer = () => {
    const now = Date.now();
    const duration = state.mode === 'work' 
      ? state.settings.workDuration * 60 
      : state.mode === 'shortBreak' 
        ? state.settings.shortBreak * 60 
        : state.settings.longBreak * 60;
    
    const timerEndTime = now + (state.timeLeft * 1000);
    
    dispatch({ type: 'SET_RUNNING', payload: true });
    dispatch({ type: 'SET_PAUSED', payload: false });
    dispatch({ type: 'SET_TIMER_START_TIME', payload: now });
    dispatch({ type: 'SET_TIMER_END_TIME', payload: timerEndTime });
  };

  const pauseTimer = () => {
    dispatch({ type: 'SET_PAUSED', payload: true });
    dispatch({ type: 'SET_REMAINING_TIME_WHEN_PAUSED', payload: state.timeLeft });
  };

  const resetTimer = () => {
    dispatch({ type: 'RESET_TIMER' });
  };

  const switchMode = (mode: 'work' | 'shortBreak' | 'longBreak') => {
    dispatch({ type: 'SET_MODE', payload: mode });
  };

  // 添加防重复调用标志
  let isCompletingPomodoro = false;
  
  const completePomodoro = () => {
    // 防止重复调用
    if (isCompletingPomodoro) {
      return;
    }
    isCompletingPomodoro = true;
    
    try {
      dispatch({ type: 'INCREMENT_COMPLETED_POMODOROS' });
      
      // 如果有当前任务，增加其完成的番茄数
      if (state.currentTask) {
        // 使用统一数据服务更新任务的番茄钟数
        const updatedPomodoros = (state.currentTask.pomodoros || 0) + 1;
        unifiedDataService.updateTask(state.currentTask.id, { pomodoros: updatedPomodoros });
        
        // 同时更新本地状态
        dispatch({ 
          type: 'UPDATE_TASK', 
          payload: { 
            id: state.currentTask.id, 
            updates: { pomodoros: updatedPomodoros } 
          } 
        });
        
        // 创建番茄钟会话记录
        unifiedDataService.createPomodoroSession({
          startTime: Date.now() - (state.settings.workDuration * 60 * 1000),
          endTime: Date.now(),
          duration: state.settings.workDuration * 60,
          mode: 'work',
          taskId: state.currentTask.id,
          completed: true,
          notes: state.sessionNotes
        });
      } else {
        // 没有当前任务时也创建番茄钟会话记录
        unifiedDataService.createPomodoroSession({
          startTime: Date.now() - (state.settings.workDuration * 60 * 1000),
          endTime: Date.now(),
          duration: state.settings.workDuration * 60,
          mode: 'work',
          taskId: null,
          completed: true,
          notes: state.sessionNotes
        });
      }
      
      dispatch({ type: 'SET_SESSION_NOTES', payload: '' });
      
      // 注意：模式切换现在由UI组件处理，这里不再自动切换
      // 这是为了避免重复切换模式和循环发送消息的问题
    } finally {
      // 确保标志位在完成后重置
      setTimeout(() => {
        isCompletingPomodoro = false;
      }, 1000);
    }
  };

  const setCurrentTask = (task: any) => {
    dispatch({ type: 'SET_CURRENT_TASK', payload: task });
  };

  const addTask = (taskData: any) => {
    // 使用统一数据服务创建任务
    const newTask = unifiedDataService.createTask({
      ...taskData,
      pomodoros: 0,
      status: 'pending',
      priority: 'medium',
      category: 'general',
      dueDate: null,
      estimatedTime: 30,
      actualTime: 0,
      tags: [],
      reminders: [],
      repeat: null,
      subtasks: [],
      userId: 'user1',
      projectId: null,
      parentId: null,
      isExpanded: true,
      level: 0,
      progress: 0,
      isCalendarEvent: false
    });
    
    // 同时更新本地状态
    dispatch({ type: 'ADD_TASK', payload: newTask });
  };

  const updateTask = (id: string, updates: Partial<any>) => {
    // 使用统一数据服务更新任务
    unifiedDataService.updateTask(id, updates);
    
    // 同时更新本地状态
    dispatch({ type: 'UPDATE_TASK', payload: { id, updates } });
  };

  const deleteTask = (id: string) => {
    // 使用统一数据服务删除任务
    unifiedDataService.deleteTask(id);
    
    // 同时更新本地状态
    dispatch({ type: 'DELETE_TASK', payload: id });
  };

  const addSession = (sessionData: any) => {
    // 使用统一数据服务创建番茄钟会话
    unifiedDataService.createPomodoroSession(sessionData);
    
    // 同时更新本地状态
    const newSession = unifiedDataService.getPomodoroSessions().find(s => 
      s.startTime === sessionData.startTime && s.endTime === sessionData.endTime
    );
    if (newSession) {
      dispatch({ type: 'ADD_SESSION', payload: newSession });
    }
  };

  const updateSettings = (settings: Partial<any>) => {
    // 使用统一数据服务更新番茄钟设置
    unifiedDataService.updatePomodoroSettings(settings);
    
    // 同时更新本地状态
    dispatch({ type: 'UPDATE_SETTINGS', payload: settings });
  };

  const setSessionNotes = (notes: string) => {
    dispatch({ type: 'SET_SESSION_NOTES', payload: notes });
  };

  const setNewTaskTitle = (title: string) => {
    dispatch({ type: 'SET_NEW_TASK_TITLE', payload: title });
  };

  const setTimerStartTime = (time: number | null) => {
    dispatch({ type: 'SET_TIMER_START_TIME', payload: time });
  };

  const setTimerEndTime = (time: number | null) => {
    dispatch({ type: 'SET_TIMER_END_TIME', payload: time });
  };

  const setRemainingTimeWhenPaused = (time: number) => {
    dispatch({ type: 'SET_REMAINING_TIME_WHEN_PAUSED', payload: time });
  };

  const updateTimeLeft = (time: number) => {
    dispatch({ type: 'SET_TIME_LEFT', payload: time });
  };

  const resetState = () => {
    dispatch({ type: 'RESET_STATE' });
  };

  const value: PomodoroContextType = {
    state,
    dispatch,
    startTimer,
    pauseTimer,
    resetTimer,
    resetState,
    switchMode,
    completePomodoro,
    setCurrentTask,
    addTask,
    updateTask,
    deleteTask,
    addSession,
    updateSettings,
    setSessionNotes,
    setNewTaskTitle,
    setTimerStartTime,
    setTimerEndTime,
    setRemainingTimeWhenPaused,
    updateTimeLeft
  };

  return (
    <PomodoroContext.Provider value={value}>
      {children}
    </PomodoroContext.Provider>
  );
};
