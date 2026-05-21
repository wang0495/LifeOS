import { PomodoroState, PomodoroAction } from '../types/pomodoro';

export const defaultSettings = {
  workDuration: 25,
  shortBreak: 5,
  longBreak: 15,
  longBreakInterval: 4,
  autoStartBreaks: true,
  autoStartWork: false,
  autoStartPomodoros: false,
  soundEnabled: true,
  notificationsEnabled: true,
  soundVolume: 70
};

export const initialState: PomodoroState = {
  isRunning: false,
  isPaused: false,
  timeLeft: defaultSettings.workDuration * 60, // 使用默认工作时间设置初始剩余时间
  mode: 'work',
  completedPomodoros: 0,
  tasks: [],
  currentTask: null,
  sessions: [],
  settings: defaultSettings, // 使用默认设置
  sessionNotes: '',
  newTaskTitle: '',
  timerStartTime: null,
  timerEndTime: null,
  remainingTimeWhenPaused: 0
};

export function pomodoroReducer(state: PomodoroState, action: PomodoroAction): PomodoroState {
  switch (action.type) {
    case 'SET_RUNNING':
      return { ...state, isRunning: action.payload };
    
    case 'SET_PAUSED':
      return { ...state, isPaused: action.payload };
    
    case 'SET_TIME_LEFT':
      return { ...state, timeLeft: action.payload };
    
    case 'SET_MODE':
      return { 
        ...state, 
        mode: action.payload,
        timeLeft: action.payload === 'work' 
          ? state.settings.workDuration * 60 
          : action.payload === 'shortBreak' 
            ? state.settings.shortBreak * 60 
            : state.settings.longBreak * 60
      };
    
    case 'INCREMENT_COMPLETED_POMODOROS':
      return { ...state, completedPomodoros: state.completedPomodoros + 1 };
    
    case 'SET_CURRENT_TASK':
      return { ...state, currentTask: action.payload };
    
    case 'ADD_TASK':
      return { ...state, tasks: [...state.tasks, action.payload] };
    
    case 'SET_TASKS':
      return { ...state, tasks: action.payload };
    
    case 'SET_SESSIONS':
      return { ...state, sessions: action.payload };
    
    case 'UPDATE_TASK':
      return {
        ...state,
        tasks: state.tasks.map(task => 
          task.id === action.payload.id 
            ? { ...task, ...action.payload.updates }
            : task
        ),
        currentTask: state.currentTask?.id === action.payload.id 
          ? { ...state.currentTask, ...action.payload.updates }
          : state.currentTask
      };
    
    case 'DELETE_TASK':
      return {
        ...state,
        tasks: state.tasks.filter(task => task.id !== action.payload),
        currentTask: state.currentTask?.id === action.payload ? null : state.currentTask
      };
    
    case 'ADD_SESSION':
      return { ...state, sessions: [...state.sessions, action.payload] };
    
    case 'UPDATE_SETTINGS':
      const newSettings = { ...state.settings, ...action.payload };
      let newTimeLeft = state.timeLeft;
      
      // 如果当前模式的时间设置被修改，则更新剩余时间
      if (state.mode === 'work' && action.payload.workDuration !== undefined) {
        newTimeLeft = action.payload.workDuration * 60;
      } else if (state.mode === 'shortBreak' && action.payload.shortBreak !== undefined) {
        newTimeLeft = action.payload.shortBreak * 60;
      } else if (state.mode === 'longBreak' && action.payload.longBreak !== undefined) {
        newTimeLeft = action.payload.longBreak * 60;
      }
      
      return { 
        ...state, 
        settings: newSettings,
        timeLeft: newTimeLeft,
        // 如果正在运行，更新结束时间
        ...(state.isRunning && state.timerStartTime ? {
          timerEndTime: Date.now() + (newTimeLeft * 1000)
        } : {})
      };
    
    case 'SET_SESSION_NOTES':
      return { ...state, sessionNotes: action.payload };
    
    case 'SET_NEW_TASK_TITLE':
      return { ...state, newTaskTitle: action.payload };
    
    case 'SET_TIMER_START_TIME':
      return { ...state, timerStartTime: action.payload };
    
    case 'SET_TIMER_END_TIME':
      return { ...state, timerEndTime: action.payload };
    
    case 'SET_REMAINING_TIME_WHEN_PAUSED':
      return { ...state, remainingTimeWhenPaused: action.payload };
    
    case 'RESET_TIMER':
      return {
        ...state,
        timeLeft: state.mode === 'work' 
          ? state.settings.workDuration * 60 
          : state.mode === 'shortBreak' 
            ? state.settings.shortBreak * 60 
            : state.settings.longBreak * 60,
        isRunning: false,
        isPaused: false,
        timerStartTime: null,
        timerEndTime: null,
        remainingTimeWhenPaused: 0
      };
    
    case 'RESET_STATE':
      return initialState;
    
    default:
      return state;
  }
}
