import {
  PomodoroSession as UnifiedPomodoroSession,
  PomodoroSettings as UnifiedPomodoroSettings,
  Task as UnifiedTask,
} from '../../unified/UnifiedDataModel';

// 类型别名，简化类型引用
export type PomodoroSession = UnifiedPomodoroSession;
export type Task = UnifiedTask;
export type Settings = UnifiedPomodoroSettings;

export interface PomodoroState {
  isRunning: boolean;
  isPaused: boolean;
  timeLeft: number;
  mode: 'work' | 'shortBreak' | 'longBreak';
  completedPomodoros: number;
  tasks: Task[];
  currentTask: Task | null;
  sessions: PomodoroSession[];
  settings: Settings;
  sessionNotes: string;
  newTaskTitle: string;
  timerStartTime: number | null;
  timerEndTime: number | null;
  remainingTimeWhenPaused: number;
}

export type PomodoroAction =
  | { type: 'SET_RUNNING'; payload: boolean }
  | { type: 'SET_PAUSED'; payload: boolean }
  | { type: 'SET_TIME_LEFT'; payload: number }
  | { type: 'SET_MODE'; payload: 'work' | 'shortBreak' | 'longBreak' }
  | { type: 'INCREMENT_COMPLETED_POMODOROS' }
  | { type: 'SET_CURRENT_TASK'; payload: Task | null }
  | { type: 'ADD_TASK'; payload: Task }
  | { type: 'UPDATE_TASK'; payload: { id: string; updates: Partial<Task> } }
  | { type: 'DELETE_TASK'; payload: string }
  | { type: 'ADD_SESSION'; payload: PomodoroSession }
  | { type: 'UPDATE_SETTINGS'; payload: Partial<Settings> }
  | { type: 'SET_SESSION_NOTES'; payload: string }
  | { type: 'SET_NEW_TASK_TITLE'; payload: string }
  | { type: 'RESET_TIMER' }
  | { type: 'SET_TIMER_START_TIME'; payload: number | null }
  | { type: 'SET_TIMER_END_TIME'; payload: number | null }
  | { type: 'SET_REMAINING_TIME_WHEN_PAUSED'; payload: number }
  | { type: 'SET_TASKS'; payload: Task[] }
  | { type: 'SET_SESSIONS'; payload: PomodoroSession[] }
  | { type: 'RESET_STATE' };

export interface PomodoroContextType {
  state: PomodoroState;
  dispatch: React.Dispatch<PomodoroAction>;
  // 便捷方法
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  resetState: () => void;
  switchMode: (mode: 'work' | 'shortBreak' | 'longBreak') => void;
  completePomodoro: () => void;
  setCurrentTask: (task: Task | null) => void;
  addTask: (task: Omit<Task, 'id' | 'createdAt'>) => void;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  addSession: (session: Omit<PomodoroSession, 'id'>) => void;
  updateSettings: (settings: Partial<Settings>) => void;
  setSessionNotes: (notes: string) => void;
  setNewTaskTitle: (title: string) => void;
  setTimerStartTime: (time: number | null) => void;
  setTimerEndTime: (time: number | null) => void;
  setRemainingTimeWhenPaused: (time: number) => void;
  updateTimeLeft: (time: number) => void;
}
