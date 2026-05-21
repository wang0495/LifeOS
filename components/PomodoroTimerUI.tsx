import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, SettingsIcon, Target, Clock, Coffee, Brain, Zap, Volume2, VolumeX, Bell, BellOff, X, BarChart3, TrendingUp, Calendar, Sun, Moon, Thermometer, Cloud, Activity } from 'lucide-react';
import { usePomodoroContext } from '../core/tasks/PomodoroContext';
import './PomodoroTimerUI.css';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  BarChart, Bar, PieChart, Pie, Cell, AreaChart, Area, RadarChart, Radar, ComposedChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis
} from 'recharts';
import { Task } from '../core/unified/UnifiedDataModel';
import { getLocalStorageItem, setLocalStorageItem, removeLocalStorageItem } from '../services/storageService';

interface PomodoroSession {
  id: string;
  startTime: number;
  endTime?: number;
  duration: number;
  completed: boolean;
  taskId?: string;
  notes?: string;
  date: string; // YYYY-MM-DD format
  wasCompleted: boolean; // 是否正常完成
  wasInterrupted: boolean; // 是否提前终止
  interruptionReason?: string; // 提前终止原因
  pauseCount: number; // 暂停次数
  totalPauseTime: number; // 总暂停时间（秒）
  actualWorkTime: number; // 实际工作时间（秒）
  mode: 'work' | 'shortBreak' | 'longBreak';
  timePerSlot: number; // 每个番茄钟的设定时间
  dateKey: string; // 用于统计的日期键
}

interface Settings {
  workDuration: number;
  shortBreakDuration: number;
  longBreakDuration: number;
  sessionsBeforeLongBreak: number;
  autoStartBreaks: boolean;
  autoStartSessions: boolean;
  soundEnabled: boolean;
  volume: number;
  notificationsEnabled: boolean;
  theme: 'light' | 'dark';
}

interface DailyStats {
  date: string; // YYYY-MM-DD
  totalSessions: number;
  completedSessions: number;
  interruptedSessions: number;
  totalWorkTime: number; // 总工作时间（秒）
  totalPauseTime: number; // 总暂停时间（秒）
  totalPauseCount: number;
  averageSessionDuration: number;
  longestStreak: number; // 最长连续完成次数
  currentStreak: number; // 当前连续完成次数
  mostProductiveHour: number; // 最高效时段（小时）
  favoriteTask?: string; // 最常做的任务
  interruptions: { [reason: string]: number }; // 各种中断原因统计
  weeklyData: { [weekKey: string]: number }; // 周数据
}

interface DetailedAnalytics {
  dailyStats: { [date: string]: DailyStats };
  allSessions: PomodoroSession[];
  allTasks: Task[];
  settings: Settings;
  globalStats: {
    totalSessionsEver: number;
    totalWorkTimeEver: number;
    totalPausesEver: number;
    averageSessionTime: number;
    bestDay: { date: string; sessions: number };
    longestBreakStreak: number;
    mostUsedMode: 'work' | 'shortBreak' | 'longBreak';
  };
}



export const PomodoroTimerUI: React.FC = () => {
  const { state, startTimer, pauseTimer, resetTimer, switchMode, completePomodoro, 
         setCurrentTask, addTask, updateTask, deleteTask, addSession, updateSettings, setSessionNotes, setNewTaskTitle,
         setTimerStartTime, setTimerEndTime, setRemainingTimeWhenPaused, updateTimeLeft } = usePomodoroContext();
  
  // 本地UI状态
  const [showSettings, setShowSettings] = useState(false);
  const [showTasks, setShowTasks] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [currentSessionStats, setCurrentSessionStats] = useState({
    pauseCount: 0,
    totalPauseTime: 0,
    sessionStartTime: Date.now(),
    interruptionReason: ''
  });

  // 详细统计相关状态
  const [detailedAnalytics, setDetailedAnalytics] = useState<DetailedAnalytics>({
    dailyStats: {},
    allSessions: [],
    allTasks: [],
    settings: {
      workDuration: state.settings.workDuration,
      shortBreakDuration: state.settings.shortBreak || 5,
      longBreakDuration: state.settings.longBreak || 15,
      sessionsBeforeLongBreak: state.settings.longBreakInterval || 4,
      autoStartBreaks: state.settings.autoStartBreaks || false,
      autoStartSessions: false,
      soundEnabled: state.settings.soundEnabled || false,
      volume: state.settings.soundVolume || 50,
      notificationsEnabled: true,
      theme: 'light'
    },
    globalStats: {
      totalSessionsEver: 0,
      totalWorkTimeEver: 0,
      totalPausesEver: 0,
      averageSessionTime: 0,
      bestDay: { date: '', sessions: 0 },
      longestBreakStreak: 0,
      mostUsedMode: 'work'
    }
  });

  // 本地存储键名 - 与PomodoroContext保持一致
  const STORAGE_KEYS = {
    ANALYTICS: 'pomodoro_detailed_analytics',
    SETTINGS: 'sop-pomodoro-settings', // 与PomodoroContext保持一致
    CURRENT_TASK: 'sop-pomodoro-current-task', // 与PomodoroContext保持一致
    TASKS: 'sop-pomodoro-tasks', // 与PomodoroContext保持一致
    SESSIONS: 'sop-pomodoro-sessions' // 与PomodoroContext保持一致
  };

  // 初始化本地存储
  useEffect(() => {
    const loadFromLocalStorage = () => {
      try {
        // 加载统计数据
        const savedAnalytics = getLocalStorageItem<DetailedAnalytics>(STORAGE_KEYS.ANALYTICS, detailedAnalytics);
        if (savedAnalytics) {
          setDetailedAnalytics(savedAnalytics);
        }
        
        // 注意：设置、任务和会话的加载由PomodoroContext处理，这里不需要重复加载
        // 设置已经在Context的初始状态中加载，不需要在这里重复处理
        
        // 当前任务也由Context处理，这里不需要重复加载
      } catch (error) {
        console.warn('无法加载本地数据:', error);
      }
    };
    
    loadFromLocalStorage();
  }, []);

  // 保存数据到localStorage
  const saveToLocalStorage = (data: any, key: string) => {
    try {
      setLocalStorageItem(key, data);
    } catch (error) {
      console.warn('无法保存数据到本地:', error);
    }
  };

  // 自动保存功能
  useEffect(() => {
    saveToLocalStorage(detailedAnalytics, STORAGE_KEYS.ANALYTICS);
  }, [detailedAnalytics]);
  
  // 注意：设置、任务、会话和当前任务的保存由PomodoroContext处理，这里不需要重复保存

  // 后台计时器相关状态已移至上下文
  
  // 音频上下文
  const audioContextRef = useRef<AudioContext | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastUpdateTimeRef = useRef<number>(0);
  const timerCompleteRef = useRef<boolean>(false); // 防止计时器完成处理函数重复调用

  // 初始化音频上下文
  useEffect(() => {
    const initAudio = () => {
      if (state.settings.soundEnabled && !audioContextRef.current) {
        try {
          audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        } catch (error) {
          console.warn('无法创建音频上下文:', error);
        }
      }
    };
    
    initAudio();
    
    return () => {
      if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }
    };
  }, [state.settings.soundEnabled]);

  // 监听来自AI助手的事件
  useEffect(() => {
    const handleUpdateSettings = (event: CustomEvent) => {
      const { workDuration } = event.detail;
      if (workDuration) {
        updateSettings({ workDuration });
        // 显示设置面板以确认更改
        setShowSettings(true);
      }
    };

    const handleStartPomodoro = () => {
      // 确保当前模式是工作模式
      if (state.mode !== 'work') {
        switchMode('work');
      }
      // 如果计时器没有运行，启动它
      if (!state.isRunning) {
        startTimer();
      }
    };

    const handleOpenSettings = () => {
      setShowSettings(true);
    };

    const handleOpenAnalytics = () => {
      setShowAnalytics(true);
    };

    const handleOpenTasks = () => {
      setShowTasks(true);
    };

    // 添加事件监听器
    window.addEventListener('updatePomodoroSettings', handleUpdateSettings as EventListener);
    window.addEventListener('startPomodoro', handleStartPomodoro as EventListener);
    window.addEventListener('openPomodoroSettings', handleOpenSettings as EventListener);
    window.addEventListener('openPomodoroAnalytics', handleOpenAnalytics as EventListener);
    window.addEventListener('openPomodoroTasks', handleOpenTasks as EventListener);

    // 清理函数
    return () => {
      window.removeEventListener('updatePomodoroSettings', handleUpdateSettings as EventListener);
      window.removeEventListener('startPomodoro', handleStartPomodoro as EventListener);
      window.removeEventListener('openPomodoroSettings', handleOpenSettings as EventListener);
      window.removeEventListener('openPomodoroAnalytics', handleOpenAnalytics as EventListener);
      window.removeEventListener('openPomodoroTasks', handleOpenTasks as EventListener);
    };
  }, [state.mode, state.isRunning, updateSettings, switchMode, startTimer]);

  // 实时更新计时器（使用基于时间戳的方法确保后台运行）
  useEffect(() => {
    // 重置计时器完成标志
    timerCompleteRef.current = false;
    
    const updateTimer = () => {
      if (state.isRunning && !state.isPaused && state.timerEndTime) {
        const now = Date.now();
        const remaining = Math.max(0, Math.floor((state.timerEndTime - now) / 1000));
        
        // 使用updateTimeLeft方法更新timeLeft
        if (remaining !== state.timeLeft) {
          updateTimeLeft(remaining);
        }
        
        if (remaining <= 0) {
          handleTimerComplete();
        }
      }
    };

    // 立即更新一次
    updateTimer();

    // 设置定时更新，使用更短间隔以提高精度
    intervalRef.current = setInterval(updateTimer, 500);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [state.isRunning, state.isPaused, state.timerEndTime, state.timeLeft, state.mode]);

  // 页面可见性变化时立即更新时间
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && state.isRunning && !state.isPaused && state.timerEndTime) {
        const now = Date.now();
        const remaining = Math.max(0, Math.floor((state.timerEndTime - now) / 1000));
        // 使用updateTimeLeft方法更新timeLeft
        updateTimeLeft(remaining);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [state.isRunning, state.isPaused, state.timerEndTime]);

  // 播放提示音
  const playNotificationSound = () => {
    if (!state.settings.soundEnabled || !audioContextRef.current) return;
    
    try {
      const oscillator = audioContextRef.current.createOscillator();
      const gainNode = audioContextRef.current.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContextRef.current.destination);
      
      oscillator.frequency.setValueAtTime(800, audioContextRef.current.currentTime);
      oscillator.frequency.setValueAtTime(600, audioContextRef.current.currentTime + 0.1);
      oscillator.frequency.setValueAtTime(800, audioContextRef.current.currentTime + 0.2);
      
      gainNode.gain.setValueAtTime(state.settings.soundVolume * 0.3, audioContextRef.current.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContextRef.current.currentTime + 0.3);
      
      oscillator.start(audioContextRef.current.currentTime);
      oscillator.stop(audioContextRef.current.currentTime + 0.3);
    } catch (error) {
      console.warn('无法播放提示音:', error);
    }
  };

  // 显示浏览器通知
  const showNotification = (title: string, body: string) => {
    if (!state.settings.notificationsEnabled) return;
    
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, {
        body,
        icon: '/favicon.ico',
        badge: '/favicon.ico'
      });
    } else if ('Notification' in window && Notification.permission !== 'denied') {
      Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
          new Notification(title, {
            body,
            icon: '/favicon.ico',
            badge: '/favicon.ico'
          });
        }
      });
    }
  };

  // 计时器完成处理
  const handleTimerComplete = () => {
    // 防止重复调用
    if (timerCompleteRef.current) {
      return;
    }
    timerCompleteRef.current = true;
    
    // 播放通知声音
    if (state.settings.soundEnabled) {
      playNotificationSound();
    }
    
    // 显示通知
    if (state.settings.notificationsEnabled) {
      if (state.mode === 'work') {
        showNotification('番茄钟完成！', '工作时间结束，该休息一下了');
      } else {
        showNotification('休息结束！', '休息时间结束，准备开始工作');
      }
    }
    
    // 调用Context中的completePomodoro方法来完成番茄钟
    // 该方法会处理计数和会话记录
    if (state.mode === 'work') {
      completePomodoro();
    }
    
    setSessionNotes('');
    
    // 决定下一个模式并切换
    if (state.mode === 'work') {
      // 工作结束，切换到休息模式
      if ((state.completedPomodoros + 1) % state.settings.longBreakInterval === 0) {
        switchMode('longBreak');
      } else {
        switchMode('shortBreak');
      }
      
      if (state.settings.autoStartBreaks) {
        // 确保在状态更新后启动计时器
        setTimeout(() => {
          startTimer();
          timerCompleteRef.current = false; // 重置标志
        }, 1000);
      } else {
        // 如果不自动开始，重置标志，允许用户手动开始
        timerCompleteRef.current = false;
      }
    } else {
      // 休息结束，切换到工作模式
      switchMode('work');
      
      if (state.settings.autoStartPomodoros) {
        // 确保在状态更新后启动计时器
        setTimeout(() => {
          startTimer();
          timerCompleteRef.current = false; // 重置标志
        }, 1000);
      } else {
        // 如果不自动开始，重置标志，允许用户手动开始
        timerCompleteRef.current = false;
      }
    }
    
    // 重置当前会话统计
    setCurrentSessionStats({
      pauseCount: 0,
      totalPauseTime: 0,
      sessionStartTime: Date.now(),
      interruptionReason: ''
    });
  };

  // 提前终止处理
  const handleEarlyTermination = (reason: string = '手动终止') => {
    const now = Date.now();
    const actualWorkTime = Math.floor((now - currentSessionStats.sessionStartTime) / 1000) - currentSessionStats.totalPauseTime;
    
    // 记录中断的会话
    const dateKey = new Date().toISOString().split('T')[0];
    const sessionData = {
      startTime: currentSessionStats.sessionStartTime,
      endTime: now,
      duration: state.mode === 'work' ? state.settings.workDuration * 60 : 
                state.mode === 'shortBreak' ? state.settings.shortBreak * 60 : 
                state.settings.longBreak * 60,
      completed: false,
      taskId: state.currentTask?.id,
      notes: state.sessionNotes,
      date: dateKey,
      wasCompleted: false,
      wasInterrupted: true,
      interruptionReason: reason,
      pauseCount: currentSessionStats.pauseCount,
      totalPauseTime: currentSessionStats.totalPauseTime,
      actualWorkTime: Math.max(0, actualWorkTime),
      mode: state.mode,
      timePerSlot: state.mode === 'work' ? state.settings.workDuration * 60 : 
                   state.mode === 'shortBreak' ? state.settings.shortBreak * 60 : 
                   state.settings.longBreak * 60,
      dateKey: dateKey
    };
    
    // 使用PomodoroContext中的addSession方法
    addSession(sessionData);
    
    // 重置当前会话统计
    setCurrentSessionStats({
      pauseCount: 0,
      totalPauseTime: 0,
      sessionStartTime: Date.now(),
      interruptionReason: ''
    });
    
    showNotification('番茄钟中断', `会话被提前终止: ${reason}`);
  };

  // 更新会话笔记
  const handleUpdateSessionNotes = (notes: string) => {
    setSessionNotes(notes);
  };

  // 更新设置
  const handleUpdateSettings = (settings: Partial<Settings>) => {
    // 转换为PomodoroContext期望的设置格式
    const contextSettings: any = {};
    if (settings.workDuration !== undefined) contextSettings.workDuration = settings.workDuration;
    if (settings.shortBreakDuration !== undefined) contextSettings.shortBreak = settings.shortBreakDuration;
    if (settings.longBreakDuration !== undefined) contextSettings.longBreak = settings.longBreakDuration;
    if (settings.sessionsBeforeLongBreak !== undefined) contextSettings.longBreakInterval = settings.sessionsBeforeLongBreak;
    if (settings.autoStartBreaks !== undefined) contextSettings.autoStartBreaks = settings.autoStartBreaks;
    if (settings.autoStartSessions !== undefined) contextSettings.autoStartPomodoros = settings.autoStartSessions;
    if (settings.soundEnabled !== undefined) contextSettings.soundEnabled = settings.soundEnabled;
    if (settings.volume !== undefined) contextSettings.soundVolume = settings.volume;
    if (settings.notificationsEnabled !== undefined) contextSettings.notificationsEnabled = settings.notificationsEnabled;
    if (settings.theme !== undefined) contextSettings.theme = settings.theme;
    
    updateSettings(contextSettings);
    // 注意：时间更新逻辑现在在PomodoroContext的UPDATE_SETTINGS reducer中处理
  };

  // 开始计时
  const handleStartTimer = () => {
    const now = Date.now();
    let duration: number;
    
    if (state.timeLeft === 0) {
      // 如果时间是0，使用当前模式的时间设置
      duration = state.mode === 'work' ? state.settings.workDuration * 60 : 
                 state.mode === 'shortBreak' ? state.settings.shortBreak * 60 : 
                 state.settings.longBreak * 60;
    } else {
      // 继续之前的剩余时间
      duration = state.timeLeft;
    }
    
    // 计算计时器结束时间
    const timerEndTime = now + duration * 1000;
    
    // 使用上下文方法设置时间
    setTimerStartTime(now);
    setTimerEndTime(timerEndTime);
    
    // 使用PomodoroContext中的startTimer方法
    startTimer();
    
    // 设置会话统计开始时间
    setCurrentSessionStats(prev => ({
      ...prev,
      sessionStartTime: now
    }));
  };

  // 暂停计时
  const handlePauseTimer = () => {
    pauseTimer();
    setRemainingTimeWhenPaused(state.timeLeft);
    
    // 更新当前会话的暂停统计
    setCurrentSessionStats(prev => ({
      ...prev,
      pauseCount: prev.pauseCount + 1,
      pauseStartTime: Date.now() // 记录暂停开始时间
    }));
  };

  // 恢复计时
  const handleResumeTimer = () => {
    // 如果有暂停开始时间，计算暂停时长
    const pauseStartTime = (currentSessionStats as any).pauseStartTime;
    if (pauseStartTime) {
      const pauseDuration = Math.floor((Date.now() - pauseStartTime) / 1000);
      setCurrentSessionStats(prev => ({
        ...prev,
        totalPauseTime: prev.totalPauseTime + pauseDuration,
        pauseStartTime: undefined // 清除暂停开始时间
      }));
    }
    
    // 计算新的结束时间
    const now = Date.now();
    const newEndTime = now + state.timeLeft * 1000;
    
    // 更新时间状态
    setTimerStartTime(now);
    setTimerEndTime(newEndTime);
    
    // 使用PomodoroContext中的方法
    startTimer();
  };

  // 重置计时器
  const handleResetTimer = () => {
    // 重置时间相关的上下文状态
    setTimerStartTime(null);
    setTimerEndTime(null);
    setRemainingTimeWhenPaused(0);
    
    // 使用PomodoroContext中的resetTimer方法
    resetTimer();
  };

  // 切换模式
  const handleSwitchMode = (newMode: 'work' | 'shortBreak' | 'longBreak') => {
    if (state.isRunning) {
      const confirm = window.confirm('切换模式将重置当前计时器，是否继续？');
      if (!confirm) return;
    }
    
    // 重置时间相关的上下文状态
    setTimerStartTime(null);
    setTimerEndTime(null);
    setRemainingTimeWhenPaused(0);
    
    switchMode(newMode);
  };

  // 添加任务
  const handleAddTask = () => {
    if (!state.newTaskTitle.trim()) return;
    
    addTask({
      title: state.newTaskTitle.trim(),
      description: '',
      updatedAt: new Date().toISOString(),
      category: '工作',
      tags: [],
      userId: 'user_123',
      priority: 'medium' as const,
      status: 'pending' as const,
      dueDate: null,
      estimatedTime: 0,
      actualTime: 0,
      completedAt: null,
      parentId: null,
      isExpanded: true,
      level: 0,
      progress: 0,
      subtasks: [],
      pomodoros: 0,
      projectId: null,
      reminders: [],
      repeat: null,
      isCalendarEvent: false,
      startDate: undefined,
      endDate: undefined,
      allDay: false,
      color: '#3B82F6',
      location: '',
      attendees: [],
      reminderMinutes: 0,
      recurrence: undefined,
      isToday: false
    });
    
    setNewTaskTitle('');
  };

  // 删除任务
  const handleDeleteTask = (taskId: string) => {
    deleteTask(taskId);
  };

  // 切换任务完成状态
  const handleToggleTaskComplete = (taskId: string) => {
    const task = state.tasks.find(t => t.id === taskId);
    if (task) {
      updateTask(taskId, { completedAt: task.completedAt ? null : new Date().toISOString() });
    }
  };

  // 选择当前任务
  const handleSelectCurrentTask = (task: Task) => {
    setCurrentTask(task);
    setShowTasks(false);
  };

  // 格式化时间显示
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // 获取进度百分比
  const getProgress = () => {
    const totalTime = state.mode === 'work' ? state.settings.workDuration * 60 : 
                     state.mode === 'shortBreak' ? state.settings.shortBreak * 60 : 
                     state.settings.longBreak * 60;
    return ((totalTime - state.timeLeft) / totalTime) * 100;
  };

  // 获取当前模式的颜色
  const getModeColor = () => {
    switch (state.mode) {
      case 'work':
        return 'from-red-500 to-red-600';
      case 'shortBreak':
        return 'from-green-500 to-green-600';
      case 'longBreak':
        return 'from-blue-500 to-blue-600';
      default:
        return 'from-gray-500 to-gray-600';
    }
  };

  // 获取今日统计
  const getTodayStats = () => {
    const todayKey = new Date().toISOString().split('T')[0];
    // 直接从当前上下文会话计算，确保实时一致
    const todaySessions = state.sessions.filter((s: any) => {
      const dateKey = s.date || (s.startTime ? new Date(s.startTime).toISOString().split('T')[0] : '');
      return dateKey === todayKey && s.mode === 'work';
    });
    const completedSessions = todaySessions.filter((s: any) => s.wasCompleted || s.completed).length;
    const interruptedSessions = todaySessions.filter((s: any) => s.wasInterrupted || (!s.completed && s.mode === 'work')).length;
    const totalWorkTime = todaySessions.reduce((sum: number, s: any) => {
      const actual = typeof s.actualWorkTime === 'number' ? s.actualWorkTime : (s.duration || 0);
      return sum + Math.max(0, actual);
    }, 0);
    const totalPauseTime = todaySessions.reduce((sum: number, s: any) => sum + (s.totalPauseTime || 0), 0);
    const totalPauseCount = todaySessions.reduce((sum: number, s: any) => sum + (s.pauseCount || 0), 0);
    const averageSessionDuration = todaySessions.length > 0 ? Math.round(totalWorkTime / todaySessions.length) : 0;

    return {
      date: todayKey,
      totalSessions: todaySessions.length,
      completedSessions,
      interruptedSessions,
      totalWorkTime,
      totalPauseTime,
      totalPauseCount,
      averageSessionDuration,
      longestStreak: 0,
      currentStreak: 0,
      mostProductiveHour: 0,
      interruptions: {},
      weeklyData: {}
    };
  };

  // 获取本周统计
  const getWeekStats = () => {
    const today = new Date();
    const weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
    const weekKey = weekStart.toISOString().split('T')[0];
    
    let totalSessions = 0;
    let completedSessions = 0;
    let totalWorkTime = 0;
    const dailyCounts: { [key: string]: number } = {};
    
    for (let i = 0; i < 7; i++) {
      const date = new Date(weekStart);
      date.setDate(weekStart.getDate() + i);
      const dateKey = date.toISOString().split('T')[0];
      const dayStats = detailedAnalytics.dailyStats[dateKey];
      
      if (dayStats) {
        totalSessions += dayStats.totalSessions;
        completedSessions += dayStats.completedSessions;
        totalWorkTime += dayStats.totalWorkTime;
        dailyCounts[dateKey] = dayStats.completedSessions;
      } else {
        dailyCounts[dateKey] = 0;
      }
    }
    
    // 计算平均每日完成数
    const averagePerDay = totalSessions > 0 ? (completedSessions / 7) : 0;
    
    // 找出最佳单日
    let bestDayDate = '';
    let bestDayCount = 0;
    Object.entries(dailyCounts).forEach(([date, count]) => {
      if (count > bestDayCount) {
        bestDayCount = count;
        bestDayDate = date;
      }
    });
    
    // 计算效率
    const efficiency = totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0;
    
    return {
      weekStart: weekKey,
      totalCompleted: completedSessions,
      totalWorkTime,
      averagePerDay,
      bestDay: { date: bestDayDate, count: bestDayCount },
      efficiency
    };
  };

  // 获取最常用的任务
  const getFavoriteTask = () => {
    const taskCounts: { [taskId: string]: number } = {};
    const taskTitles: { [taskId: string]: string } = {};
    
    detailedAnalytics.allSessions.forEach(session => {
      if (session.taskId && session.mode === 'work') {
        const task = detailedAnalytics.allTasks.find(t => t.id === session.taskId);
        if (task) {
          taskCounts[session.taskId] = (taskCounts[session.taskId] || 0) + 1;
          taskTitles[session.taskId] = task.title;
        }
      }
    });
    
    let favoriteTaskId = '';
    let maxCount = 0;
    
    Object.entries(taskCounts).forEach(([taskId, count]) => {
      if (count > maxCount) {
        maxCount = count;
        favoriteTaskId = taskId;
      }
    });
    
    return {
      taskId: favoriteTaskId,
      title: taskTitles[favoriteTaskId] || '无',
      count: maxCount
    };
  };

  // 获取效率趋势
  const getEfficiencyTrend = (days: number = 7) => {
    const trend = [];
    const today = new Date();
    
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      const dateKey = date.toISOString().split('T')[0];
      const stats = detailedAnalytics.dailyStats[dateKey];
      
      if (stats) {
        trend.push({
          date: dateKey,
          sessions: stats.totalSessions,
          completed: stats.completedSessions,
          efficiency: stats.totalSessions > 0 ? (stats.completedSessions / stats.totalSessions * 100) : 0
        });
      } else {
        trend.push({
          date: dateKey,
          sessions: 0,
          completed: 0,
          efficiency: 0
        });
      }
    }
    
    // 计算总体效率和趋势方向
    const totalSessions = trend.reduce((sum, day) => sum + day.sessions, 0);
    const totalCompleted = trend.reduce((sum, day) => sum + day.completed, 0);
    const overall = totalSessions > 0 ? Math.round((totalCompleted / totalSessions) * 100) : 0;
    
    // 最近7天效率
    const recent = overall;
    
    // 趋势方向判断
    let direction: 'up' | 'down' | 'stable' = 'stable';
    if (trend.length >= 2) {
      const firstHalf = trend.slice(0, Math.floor(trend.length / 2));
      const secondHalf = trend.slice(Math.floor(trend.length / 2));
      
      const firstHalfEfficiency = firstHalf.reduce((sum, day) => sum + day.efficiency, 0) / firstHalf.length;
      const secondHalfEfficiency = secondHalf.reduce((sum, day) => sum + day.efficiency, 0) / secondHalf.length;
      
      const diff = secondHalfEfficiency - firstHalfEfficiency;
      if (diff > 5) direction = 'up';
      else if (diff < -5) direction = 'down';
      else direction = 'stable';
    }
    
    return {
      overall,
      recent,
      direction
    };
  };

  // 格式化时间显示
  const formatTimeDetailed = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}小时${minutes}分钟${secs}秒`;
    } else if (minutes > 0) {
      return `${minutes}分钟${secs}秒`;
    } else {
      return `${secs}秒`;
    }
  };

  // 获取月度趋势数据
  const getMonthlyTrend = (months: number = 12) => {
    const monthlyData = [];
    const today = new Date();
    
    for (let i = months - 1; i >= 0; i--) {
      const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      
      let totalSessions = 0;
      let completedSessions = 0;
      let totalWorkTime = 0;
      
      // 统计该月的所有天数据
      Object.entries(detailedAnalytics.dailyStats).forEach(([dateKey, stats]) => {
        if (dateKey.startsWith(monthKey)) {
          totalSessions += stats.totalSessions;
          completedSessions += stats.completedSessions;
          totalWorkTime += stats.totalWorkTime;
        }
      });
      
      monthlyData.push({
        month: monthKey,
        monthName: date.toLocaleDateString('zh-CN', { year: 'numeric', month: 'short' }),
        sessions: totalSessions,
        completed: completedSessions,
        workTime: Math.round(totalWorkTime / 3600), // 转为小时
        efficiency: totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0
      });
    }
    
    return monthlyData;
  };

  // 获取季度分析数据
  const getQuarterlyAnalysis = (quarters: number = 4) => {
    const quarterlyData = [];
    const today = new Date();
    
    for (let i = quarters - 1; i >= 0; i--) {
      const quarterIndex = Math.floor((today.getMonth() - i) / 3);
      const quarterYear = today.getFullYear() - Math.floor((i + quarterIndex) / 4);
      
      const quarterKey = `${quarterYear}-Q${quarterIndex + 1}`;
      const startMonth = quarterIndex * 3;
      
      let totalSessions = 0;
      let completedSessions = 0;
      let totalWorkTime = 0;
      const taskCount = 0;
      const taskTypes: { [key: string]: number } = {};
      
      // 统计该季度的数据
      Object.entries(detailedAnalytics.dailyStats).forEach(([dateKey, stats]) => {
        const date = new Date(dateKey);
        if (date.getFullYear() === quarterYear && date.getMonth() >= startMonth && date.getMonth() < startMonth + 3) {
          totalSessions += stats.totalSessions;
          completedSessions += stats.completedSessions;
          totalWorkTime += stats.totalWorkTime;
          
          // 统计任务类型分布
          if (stats.favoriteTask) {
            taskTypes[stats.favoriteTask] = (taskTypes[stats.favoriteTask] || 0) + 1;
          }
        }
      });
      
      // 找出该季度最受欢迎的任务
      const topTask = Object.entries(taskTypes).sort(([,a], [,b]) => b - a)[0];
      
      quarterlyData.push({
        quarter: quarterKey,
        sessions: totalSessions,
        completed: completedSessions,
        workTime: Math.round(totalWorkTime / 3600), // 小时
        efficiency: totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0,
        topTask: topTask ? topTask[0] : '无',
        taskVariety: Object.keys(taskTypes).length
      });
    }
    
    return quarterlyData;
  };

  // 获取年度统计数据
  const getYearlyStats = (years: number = 3) => {
    const yearlyData = [];
    const today = new Date();
    
    for (let i = years - 1; i >= 0; i--) {
      const year = today.getFullYear() - i;
      const yearKey = year.toString();
      
      let totalSessions = 0;
      let completedSessions = 0;
      let totalWorkTime = 0;
      let bestMonth = '';
      let bestMonthSessions = 0;
      const monthlyData: { [month: string]: number } = {};
      
      // 统计该年的数据
      Object.entries(detailedAnalytics.dailyStats).forEach(([dateKey, stats]) => {
        if (dateKey.startsWith(yearKey)) {
          const month = dateKey.substring(0, 7); // YYYY-MM
          totalSessions += stats.totalSessions;
          completedSessions += stats.completedSessions;
          totalWorkTime += stats.totalWorkTime;
          
          monthlyData[month] = (monthlyData[month] || 0) + stats.completedSessions;
        }
      });
      
      // 找出最佳月份
      Object.entries(monthlyData).forEach(([month, sessions]) => {
        if (sessions > bestMonthSessions) {
          bestMonthSessions = sessions;
          bestMonth = month;
        }
      });
      
      yearlyData.push({
        year: yearKey,
        sessions: totalSessions,
        completed: completedSessions,
        workTime: Math.round(totalWorkTime / 3600), // 小时
        efficiency: totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0,
        bestMonth: bestMonth || '无',
        averageMonthly: totalSessions > 0 ? Math.round(totalSessions / 12) : 0
      });
    }
    
    return yearlyData;
  };

  // 获取季节性关联分析
  const getSeasonalCorrelation = () => {
    const seasonalData = {
      spring: { sessions: 0, efficiency: 0, tasks: [] },
      summer: { sessions: 0, efficiency: 0, tasks: [] },
      autumn: { sessions: 0, efficiency: 0, tasks: [] },
      winter: { sessions: 0, efficiency: 0, tasks: [] }
    };
    
    const seasonNames = {
      spring: '春季', summer: '夏季', autumn: '秋季', winter: '冬季'
    };
    
    // 季节映射
    const getSeason = (month: number) => {
      if (month >= 3 && month <= 5) return 'spring';
      if (month >= 6 && month <= 8) return 'summer';
      if (month >= 9 && month <= 11) return 'autumn';
      return 'winter';
    };
    
    Object.entries(detailedAnalytics.dailyStats).forEach(([dateKey, stats]) => {
      const date = new Date(dateKey);
      const season = getSeason(date.getMonth());
      
      seasonalData[season].sessions += stats.totalSessions;
      
      if (stats.totalSessions > 0) {
        const efficiency = (stats.completedSessions / stats.totalSessions) * 100;
        seasonalData[season].efficiency += efficiency;
        
        if (stats.favoriteTask) {
          seasonalData[season].tasks.push(stats.favoriteTask);
        }
      }
    });
    
    // 计算平均值并添加季节名称
    return Object.entries(seasonalData).map(([key, data]) => ({
      season: seasonNames[key as keyof typeof seasonNames],
      seasonKey: key,
      sessions: data.sessions,
      efficiency: data.sessions > 0 ? Math.round(data.efficiency / Object.keys(detailedAnalytics.dailyStats).length) : 0,
      taskVariety: new Set(data.tasks).size,
      dominantTasks: [...new Set(data.tasks)].slice(0, 3)
    }));
  };

  // 获取任务完成度时间线
  const getTaskCompletionTimeline = (days: number = 30) => {
    const timeline = [];
    const today = new Date();
    
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      const dateKey = date.toISOString().split('T')[0];
      const stats = detailedAnalytics.dailyStats[dateKey];
      
      if (stats) {
        const taskCompletion = detailedAnalytics.allSessions
          .filter(session => session.date === dateKey && session.wasCompleted)
          .reduce((acc, session) => {
            if (session.taskId) {
              acc[session.taskId] = (acc[session.taskId] || 0) + 1;
            }
            return acc;
          }, {} as { [taskId: string]: number });
        
        timeline.push({
          date: dateKey,
          dateShort: date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' }),
          completed: stats.completedSessions,
          tasks: Object.keys(taskCompletion).length,
          efficiency: stats.totalSessions > 0 ? Math.round((stats.completedSessions / stats.totalSessions) * 100) : 0,
          topTasks: Object.entries(taskCompletion).sort(([,a], [,b]) => b - a).slice(0, 3)
        });
      } else {
        timeline.push({
          date: dateKey,
          dateShort: date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' }),
          completed: 0,
          tasks: 0,
          efficiency: 0,
          topTasks: []
        });
      }
    }
    
    return timeline;
  };

  // 获取专注效率雷达图数据
  const getProductivityRadar = () => {
    const today = new Date();
    const last30Days = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
    
    let totalSessions = 0;
    let completedSessions = 0;
    let totalPauseTime = 0;
    let taskVariety = 0;
    const uniqueTasks = new Set();
    let consistency = 0;
    let dailyAverage = 0;
    
    const dailyCompletions: number[] = [];
    
    // 计算最近30天的数据
    Object.entries(detailedAnalytics.dailyStats).forEach(([dateKey, stats]) => {
      const date = new Date(dateKey);
      if (date >= last30Days) {
        totalSessions += stats.totalSessions;
        completedSessions += stats.completedSessions;
        totalPauseTime += stats.totalPauseTime;
        dailyCompletions.push(stats.completedSessions);
        
        if (stats.favoriteTask) {
          uniqueTasks.add(stats.favoriteTask);
        }
      }
    });
    
    taskVariety = uniqueTasks.size;
    dailyAverage = dailyCompletions.length > 0 ? completedSessions / dailyCompletions.length : 0;
    
    // 计算一致性（连续完成天数）
    let consecutiveDays = 0;
    let maxConsecutive = 0;
    for (let i = 0; i < 30; i++) {
      const date = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
      const dateKey = date.toISOString().split('T')[0];
      const stats = detailedAnalytics.dailyStats[dateKey];
      
      if (stats && stats.completedSessions > 0) {
        consecutiveDays++;
        maxConsecutive = Math.max(maxConsecutive, consecutiveDays);
      } else {
        consecutiveDays = 0;
      }
    }
    consistency = Math.round((maxConsecutive / 30) * 100);
    
    return [
      { subject: '完成率', A: totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0 },
      { subject: '任务多样性', A: Math.min(taskVariety * 20, 100) }, // 转换为100分制
      { subject: '平均日完成', A: Math.min(dailyAverage * 25, 100) }, // 转换为100分制
      { subject: '专注连续性', A: consistency },
      { subject: '时间管理', A: totalPauseTime > 0 ? Math.max(100 - Math.min((totalPauseTime / completedSessions) / 60, 100), 0) : 100 }, // 暂停时间越少分数越高
      { subject: '整体效率', A: totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 80) : 0 }
    ];
  };

  // 导出数据功能
  const exportData = () => {
    const dataToExport = {
      exportDate: new Date().toISOString(),
      ...detailedAnalytics
    };
    
    return JSON.stringify(dataToExport, null, 2);
  };

  // 清除所有数据
  const clearAllData = () => {
    if (confirm('确定要清除所有数据吗？此操作不可恢复！')) {
      setDetailedAnalytics({
        dailyStats: {},
        allSessions: [],
        allTasks: [],
        settings: {
          workDuration: state.settings.workDuration,
          shortBreakDuration: state.settings.shortBreak || 5,
          longBreakDuration: state.settings.longBreak || 15,
          sessionsBeforeLongBreak: state.settings.longBreakInterval || 4,
          autoStartBreaks: state.settings.autoStartBreaks || false,
          autoStartSessions: false,
          soundEnabled: state.settings.soundEnabled || false,
          volume: state.settings.soundVolume || 50,
          notificationsEnabled: true,
          theme: 'light'
        },
        globalStats: {
          totalSessionsEver: 0,
          totalWorkTimeEver: 0,
          totalPausesEver: 0,
          averageSessionTime: 0,
          bestDay: { date: '', sessions: 0 },
          longestBreakStreak: 0,
          mostUsedMode: 'work'
        }
      });
      
      // 清除localStorage
      removeLocalStorageItem(STORAGE_KEYS.ANALYTICS);
      removeLocalStorageItem('pomodoro_tasks');
      removeLocalStorageItem('pomodoro_sessions');
      removeLocalStorageItem('pomodoro_current_task');
      
      showNotification('数据已清除', '所有统计数据已成功清除');
    }
  };

  const todayStats = getTodayStats();

  return (
    <div className="pomodoro-container">
      <div className="pomodoro-header">
        <div className="flex items-center gap-4 mb-6">
          <div className="pomodoro-icon">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">番茄钟</h1>
            <p className="text-gray-600">专注工作，高效休息</p>
          </div>
        </div>

        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setShowTasks(!showTasks)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
          >
            <Target className="w-4 h-4" />
            任务管理
          </button>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
          >
            <SettingsIcon className="w-4 h-4" />
            设置
          </button>
          <button
            onClick={() => setShowAnalytics(true)}
            className="flex items-center gap-2 px-4 py-2 bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 transition-colors"
          >
            <Brain className="w-4 h-4" />
            数据分析
          </button>
        </div>
      </div>

      {/* 模式选择器 */}
      <div className="mode-selector">
        <button
          onClick={() => handleSwitchMode('work')}
          className={`mode-button ${state.mode === 'work' ? 'active work' : ''}`}
        >
          <Brain className="w-4 h-4 mr-2" />
          专注工作
        </button>
        <button
          onClick={() => handleSwitchMode('shortBreak')}
          className={`mode-button ${state.mode === 'shortBreak' ? 'active short-break' : ''}`}
        >
          <Coffee className="w-4 h-4 mr-2" />
          短休息
        </button>
        <button
          onClick={() => handleSwitchMode('longBreak')}
          className={`mode-button ${state.mode === 'longBreak' ? 'active long-break' : ''}`}
        >
          <Zap className="w-4 h-4 mr-2" />
          长休息
        </button>
      </div>

      {/* 当前任务 */}
      {state.currentTask && (
        <div className="current-task">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-blue-600 font-medium">当前任务</div>
              <div className="font-semibold text-gray-900">{state.currentTask.title}</div>
            </div>
            <div className="text-sm text-gray-500">
              已完成 {state.currentTask.pomodoros} 个番茄
            </div>
          </div>
        </div>
      )}

      {/* 主要计时器 */}
      <div className="timer-main">
        <div className={`timer-circle bg-gradient-to-br ${getModeColor()}`}>
          <div className="timer-inner">
            <div className="timer-display">
              <div className="timer-time">{formatTime(state.timeLeft)}</div>
              <div className="timer-mode">
                {state.mode === 'work' ? '专注时间' : state.mode === 'shortBreak' ? '短休息' : '长休息'}
              </div>
            </div>
          </div>
          {/* 进度条 */}
          <div className="timer-progress">
            <div 
              className="progress-bar" 
              style={{ width: `${Math.max(0, Math.min(100, getProgress()))}%` }}
            />
          </div>
        </div>



        {/* 控制按钮 */}
        <div className="timer-controls">
          {!state.isRunning ? (
            <button onClick={handleStartTimer} className="control-button primary">
              <Play className="w-5 h-5" />
              开始
            </button>
          ) : (
            <>
              {state.isPaused ? (
                <button onClick={handleResumeTimer} className="control-button primary">
                  <Play className="w-5 h-5" />
                  继续
                </button>
              ) : (
                <button onClick={handlePauseTimer} className="control-button secondary">
                  <Pause className="w-5 h-5" />
                  暂停
                </button>
              )}
              <button onClick={handleResetTimer} className="control-button tertiary">
                <RotateCcw className="w-5 h-5" />
                重置
              </button>
            </>
          )}
        </div>

        {/* 会话笔记 */}
        {state.isRunning && state.mode === 'work' && (
          <div className="mb-4">
            <textarea
              value={state.sessionNotes}
              onChange={(e) => handleUpdateSessionNotes(e.target.value)}
              placeholder="记录本次专注的要点..."
              className="w-full p-3 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              rows={2}
            />
          </div>
        )}

        {/* 今日统计 */}
        <div className="timer-stats">
          <div className="stat-item">
            <div className="stat-value">{todayStats.completedSessions}</div>
            <div className="stat-label">今日完成</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">{Math.round((todayStats.totalWorkTime || 0) / 60)}</div>
            <div className="stat-label">专注分钟</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">{state.completedPomodoros}</div>
            <div className="stat-label">总计番茄</div>
          </div>
        </div>
      </div>

      {/* 任务管理弹窗 */}
      {showTasks && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4 max-h-96 overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">任务管理</h3>
              <button
                onClick={() => setShowTasks(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mb-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={state.newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="添加新任务..."
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  onKeyPress={(e) => e.key === 'Enter' && handleAddTask()}
                />
                <button
                  onClick={handleAddTask}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  添加
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {state.tasks.map(task => (
                <div key={task.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                  <input
                    type="checkbox"
                    checked={!!task.completedAt}
                    onChange={() => handleToggleTaskComplete(task.id)}
                    className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                  />
                  <div className="flex-1">
                    <div className={`font-medium ${task.completedAt ? 'line-through text-gray-500' : 'text-gray-900'}`}>
                      {task.title}
                    </div>
                    <div className="text-sm text-gray-500">
                      {task.pomodoros || 0} 个番茄
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleSelectCurrentTask(task)}
                      className={`px-2 py-1 text-xs rounded ${
                        state.currentTask?.id === task.id 
                          ? 'bg-blue-100 text-blue-700' 
                          : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
                      } transition-colors`}
                    >
                      {state.currentTask?.id === task.id ? '当前' : '选择'}
                    </button>
                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              {state.tasks.length === 0 && (
                <div className="text-center text-gray-500 py-8">
                  暂无任务，添加一个开始专注吧！
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 设置弹窗 */}
      {showSettings && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center pt-16 z-50 p-4" style={{ left: '256px' }}>
          <div className="bg-white rounded-lg w-full max-w-sm max-h-[90vh] overflow-hidden flex flex-col shadow-xl">
            <div className="flex items-center justify-between mb-4 p-6 pb-0">
              <h3 className="text-lg font-semibold">番茄钟设置</h3>
              <button
                onClick={() => setShowSettings(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">工作时间（分钟）</label>
                  <input
                    type="number"
                    value={state.settings.workDuration}
                    onChange={(e) => handleUpdateSettings({ workDuration: parseInt(e.target.value) || 25 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    min="1"
                    max="60"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">短休息（分钟）</label>
                  <input
                    type="number"
                    value={state.settings.shortBreak}
                    onChange={(e) => handleUpdateSettings({ shortBreakDuration: parseInt(e.target.value) || 5 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    min="1"
                    max="30"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">长休息（分钟）</label>
                  <input
                    type="number"
                    value={state.settings.longBreak}
                    onChange={(e) => handleUpdateSettings({ longBreakDuration: parseInt(e.target.value) || 15 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    min="1"
                    max="60"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">长休息间隔</label>
                  <input
                    type="number"
                    value={state.settings.longBreakInterval}
                    onChange={(e) => handleUpdateSettings({ sessionsBeforeLongBreak: parseInt(e.target.value) || 4 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    min="2"
                    max="10"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700">自动开始休息</label>
                  <button
                    onClick={() => handleUpdateSettings({ autoStartBreaks: !state.settings.autoStartBreaks })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      state.settings.autoStartBreaks ? 'bg-blue-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        state.settings.autoStartBreaks ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700">自动开始工作</label>
                  <button
                    onClick={() => handleUpdateSettings({ autoStartSessions: !state.settings.autoStartPomodoros })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      state.settings.autoStartPomodoros ? 'bg-blue-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        state.settings.autoStartPomodoros ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700">声音提示</label>
                  <button
                    onClick={() => handleUpdateSettings({ soundEnabled: !state.settings.soundEnabled })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      state.settings.soundEnabled ? 'bg-blue-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        state.settings.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700">浏览器通知</label>
                  <button
                    onClick={() => handleUpdateSettings({ notificationsEnabled: !state.settings.notificationsEnabled })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      state.settings.notificationsEnabled ? 'bg-blue-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        state.settings.notificationsEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {state.settings.soundEnabled && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">音量</label>
                    <input
                      type="range"
                      value={state.settings.soundVolume}
                      onChange={(e) => handleUpdateSettings({ volume: parseFloat(e.target.value) })}
                      className="w-full"
                      min="0"
                      max="1"
                      step="0.1"
                    />
                    <div className="text-xs text-gray-500 text-center">{Math.round(state.settings.soundVolume * 100)}%</div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-2 p-6 pt-4 border-t border-gray-200">
              <button
                onClick={() => {
                  handleUpdateSettings({
                    workDuration: 25,
                    shortBreakDuration: 5,
                    longBreakDuration: 15,
                    sessionsBeforeLongBreak: 4,
                    autoStartBreaks: true,
                    autoStartSessions: false,
                    soundEnabled: true,
                    notificationsEnabled: true,
                    volume: 0.5
                  });
                }}
                className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
              >
                重置默认
              </button>
              <button
                onClick={() => {
                  // 确保设置已保存（实际上设置已经在onChange时保存了）
                  // 这里可以添加一个提示，让用户知道设置已保存
                  console.log('设置已保存并应用');
                  setShowSettings(false);
                }}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 数据分析弹窗 */}
      {showAnalytics && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" style={{ left: '256px' }}>
          <div className="bg-white rounded-lg p-6 w-full max-w-3xl mx-4 max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">数据分析</h3>
              <button
                onClick={() => setShowAnalytics(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* 今日统计 */}
              <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg p-6">
                <h4 className="text-lg font-semibold mb-4 text-gray-800">今日统计</h4>
                {(() => {
                  const todayStats = getTodayStats();
                  return (
                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-gray-600">完成番茄钟：</span>
                        <span className="font-semibold text-green-600">{todayStats.completedSessions}次</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">总专注时间：</span>
                        <span className="font-semibold">{formatTimeDetailed(todayStats.totalWorkTime)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">提前终止：</span>
                        <span className="font-semibold text-red-600">{todayStats.interruptedSessions}次</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">暂停次数：</span>
                        <span className="font-semibold text-yellow-600">{todayStats.totalPauseCount}次</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">总暂停时间：</span>
                        <span className="font-semibold">{formatTimeDetailed(todayStats.totalPauseTime)}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* 本周统计 */}
              <div className="bg-gradient-to-r from-green-50 to-blue-50 rounded-lg p-6">
                <h4 className="text-lg font-semibold mb-4 text-gray-800">本周统计</h4>
                {(() => {
                  const weekStats = getWeekStats();
                  return (
                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-gray-600">完成番茄钟：</span>
                        <span className="font-semibold text-green-600">{weekStats.totalCompleted}次</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">总专注时间：</span>
                        <span className="font-semibold">{formatTimeDetailed(weekStats.totalWorkTime)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">平均每日完成：</span>
                        <span className="font-semibold">{weekStats.averagePerDay.toFixed(1)}次</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">最佳单日：</span>
                        <span className="font-semibold text-blue-600">{weekStats.bestDay?.count || 0}次</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">本周效率：</span>
                        <span className="font-semibold text-purple-600">{weekStats.efficiency}%</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* 任务分析 */}
              <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-lg p-6">
                <h4 className="text-lg font-semibold mb-4 text-gray-800">任务分析</h4>
                {(() => {
                  const favoriteTask = getFavoriteTask();
                  const taskStats = Object.entries(
                    detailedAnalytics.allSessions.reduce((acc, session) => {
                      if (session.taskId && session.wasCompleted) {
                        acc[session.taskId] = (acc[session.taskId] || 0) + 1;
                      }
                      return acc;
                    }, {} as Record<string, number>)
                  ).sort(([,a], [,b]) => b - a).slice(0, 5);
                  
                  return (
                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-gray-600">最喜爱任务：</span>
                        <span className="font-semibold text-purple-600">
                          {favoriteTask ? state.tasks.find(t => t.id === favoriteTask.taskId)?.title || '未知任务' : '暂无数据'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">最喜欢任务完成次数：</span>
                        <span className="font-semibold">{favoriteTask?.count || 0}次</span>
                      </div>
                      
                      <div className="mt-4">
                        <h5 className="text-sm font-medium text-gray-700 mb-2">Top 5 任务</h5>
                        {taskStats.length > 0 ? (
                          <div className="space-y-2">
                            {taskStats.map(([taskId, count], index) => {
                              const task = state.tasks.find(t => t.id === taskId);
                              return (
                                <div key={taskId} className="flex justify-between text-sm">
                                  <span className="text-gray-600">{index + 1}. {task?.title || '未知任务'}</span>
                                  <span className="font-medium">{count}次</span>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="text-gray-500 text-sm">暂无任务数据</div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* 效率趋势 */}
              <div className="bg-gradient-to-r from-orange-50 to-red-50 rounded-lg p-6">
                <h4 className="text-lg font-semibold mb-4 text-gray-800">效率趋势</h4>
                {(() => {
                  const trend = getEfficiencyTrend();
                  return (
                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-gray-600">总体效率：</span>
                        <span className="font-semibold text-orange-600">{trend.overall}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">最近7天：</span>
                        <span className="font-semibold text-green-600">{trend.recent}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">趋势方向：</span>
                        <span className={`font-semibold ${
                          trend.direction === 'up' ? 'text-green-600' : 
                          trend.direction === 'down' ? 'text-red-600' : 'text-gray-600'
                        }`}>
                          {trend.direction === 'up' ? '↗️ 上升' : 
                           trend.direction === 'down' ? '↘️ 下降' : '→ 稳定'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">总番茄钟数：</span>
                        <span className="font-semibold text-blue-600">{detailedAnalytics.allSessions.length}次</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">平均完成率：</span>
                        <span className="font-semibold text-purple-600">
                          {detailedAnalytics.allSessions.length > 0 ? 
                            Math.round((detailedAnalytics.allSessions.filter(s => s.wasCompleted).length / 
                            detailedAnalytics.allSessions.length) * 100) : 0}%
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* 图表展示区域 */}
            <div className="mt-8 space-y-8">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* 月度趋势图 */}
                <div className="bg-white rounded-lg p-6 border border-gray-200">
                  <div className="flex items-center gap-2 mb-4">
                    <TrendingUp className="w-5 h-5 text-blue-600" />
                    <h4 className="text-lg font-semibold">月度趋势分析</h4>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={getMonthlyTrend(12)}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="monthName" />
                        <YAxis />
                        <Tooltip 
                          formatter={(value, name) => [
                            name === 'sessions' ? `${value}次` : 
                            name === 'workTime' ? `${value}小时` : `${value}%`,
                            name === 'sessions' ? '完成次数' : 
                            name === 'workTime' ? '工作时长' : '效率'
                          ]}
                        />
                        <Legend />
                        <Line type="monotone" dataKey="completed" stroke="#10B981" strokeWidth={2} name="完成次数" />
                        <Line type="monotone" dataKey="efficiency" stroke="#3B82F6" strokeWidth={2} name="效率%" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* 季节性分析 */}
                <div className="bg-white rounded-lg p-6 border border-gray-200">
                  <div className="flex items-center gap-2 mb-4">
                    <BarChart3 className="w-5 h-5 text-green-600" />
                    <h4 className="text-lg font-semibold">季节关联分析</h4>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={getSeasonalCorrelation()}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="season" />
                        <YAxis />
                        <Tooltip 
                          formatter={(value, name) => [
                            name === 'sessions' ? `${value}次` : 
                            name === 'taskVariety' ? `${value}种任务` : `${value}%`,
                            name === 'sessions' ? '完成次数' : 
                            name === 'taskVariety' ? '任务多样性' : '效率'
                          ]}
                        />
                        <Legend />
                        <Bar dataKey="sessions" fill="#10B981" name="完成次数" />
                        <Bar dataKey="taskVariety" fill="#F59E0B" name="任务多样性" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* 专注效率雷达图 */}
                <div className="bg-white rounded-lg p-6 border border-gray-200">
                  <div className="flex items-center gap-2 mb-4">
                    <Activity className="w-5 h-5 text-purple-600" />
                    <h4 className="text-lg font-semibold">专注效率雷达</h4>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={getProductivityRadar()}>
                        <PolarGrid />
                        <PolarAngleAxis dataKey="subject" />
                        <PolarRadiusAxis angle={90} domain={[0, 100]} />
                        <Radar
                          name="效率指标"
                          dataKey="A"
                          stroke="#8B5CF6"
                          fill="#8B5CF6"
                          fillOpacity={0.3}
                        />
                        <Tooltip formatter={(value) => [`${value}分`, '效率指标']} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* 季度分析对比 */}
                <div className="bg-white rounded-lg p-6 border border-gray-200">
                  <div className="flex items-center gap-2 mb-4">
                    <Calendar className="w-5 h-5 text-indigo-600" />
                    <h4 className="text-lg font-semibold">季度分析</h4>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={getQuarterlyAnalysis(4)}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="quarter" />
                        <YAxis yAxisId="left" />
                        <YAxis yAxisId="right" orientation="right" />
                        <Tooltip 
                          formatter={(value, name) => [
                            name === 'sessions' ? `${value}次` : 
                            name === 'workTime' ? `${value}小时` : `${value}%`,
                            name === 'sessions' ? '完成次数' : 
                            name === 'workTime' ? '工作时长' : '效率'
                          ]}
                        />
                        <Legend />
                        <Bar yAxisId="left" dataKey="sessions" fill="#3B82F6" name="完成次数" />
                        <Bar yAxisId="left" dataKey="taskVariety" fill="#F59E0B" name="任务多样性" />
                        <Line yAxisId="right" type="monotone" dataKey="efficiency" stroke="#EF4444" strokeWidth={2} name="效率%" />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* 任务完成度时间线 */}
              <div className="bg-white rounded-lg p-6 border border-gray-200">
                <div className="flex items-center gap-2 mb-4">
                  <LineChart className="w-5 h-5 text-orange-600" />
                  <h4 className="text-lg font-semibold">30天任务完成趋势</h4>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={getTaskCompletionTimeline(30)}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="dateShort" />
                      <YAxis />
                      <Tooltip 
                        formatter={(value, name) => [
                          name === 'completed' ? `${value}次` : 
                          name === 'tasks' ? `${value}种任务` : `${value}%`,
                          name === 'completed' ? '完成次数' : 
                          name === 'tasks' ? '任务种类' : '效率'
                        ]}
                      />
                      <Legend />
                      <Area type="monotone" dataKey="completed" stackId="1" stroke="#F59E0B" fill="#FEF3C7" name="完成次数" />
                      <Area type="monotone" dataKey="tasks" stackId="1" stroke="#10B981" fill="#D1FAE5" name="任务种类" />
                      <Line type="monotone" dataKey="efficiency" stroke="#EF4444" strokeWidth={2} name="效率%" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* 年度对比分析 */}
              <div className="bg-white rounded-lg p-6 border border-gray-200">
                <div className="flex items-center gap-2 mb-4">
                  <PieChart className="w-5 h-5 text-pink-600" />
                  <h4 className="text-lg font-semibold">年度数据对比</h4>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={getYearlyStats(3)}
                          dataKey="sessions"
                          nameKey="year"
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          fill="#3B82F6"
                          label={({name, value}) => `${name}: ${value}次`}
                        >
                          {getYearlyStats(3).map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={['#3B82F6', '#10B981', '#F59E0B'][index % 3]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value) => [`${value}次`, '完成次数']} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="md:col-span-2 space-y-4">
                    <h5 className="font-medium text-gray-700">年度统计汇总</h5>
                    {getYearlyStats(3).map((year, index) => (
                      <div key={year.year} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <div className={`w-4 h-4 rounded-full ${
                            index === 0 ? 'bg-blue-500' : index === 1 ? 'bg-green-500' : 'bg-yellow-500'
                          }`}></div>
                          <span className="font-medium">{year.year}年</span>
                        </div>
                        <div className="text-right text-sm">
                          <div>完成: {year.completed}次 | 效率: {year.efficiency}%</div>
                          <div className="text-gray-600">最佳月份: {year.bestMonth} | 平均: {year.averageMonthly}/月</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* 数据操作按钮 */}
            <div className="flex gap-3 mt-8 pt-6 border-t border-gray-200">
              <button
                onClick={() => {
                  const dataStr = exportData();
                  const blob = new Blob([dataStr], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `pomodoro_data_${new Date().toISOString().split('T')[0]}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
              >
                导出数据
              </button>
              <button
                onClick={() => {
                  if (confirm('确定要清除所有数据吗？此操作不可撤销！')) {
                    clearAllData();
                    setShowAnalytics(false);
                    // 强制刷新组件状态
                    window.location.reload();
                  }
                }}
                className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors"
              >
                清除所有数据
              </button>
              <button
                onClick={() => setShowAnalytics(false)}
                className="px-4 py-2 bg-gray-500 hover:bg-gray-600 text-white rounded-lg transition-colors"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PomodoroTimerUI;