import { createContext, useContext, useReducer, ReactNode, useEffect, useRef } from 'react';
import { useTasks, CreateTaskInput, UpdateTaskInput } from '../../../hooks/useTasks';
import { usePomodoro as usePomodoroHook } from '../../../hooks/usePomodoro';
import { PomodoroState, PomodoroAction, PomodoroContextType } from '../types/pomodoro';
import { pomodoroReducer, initialState } from '../reducers/pomodoroReducer';
import { eventBus } from '../../../core/events/EventBus';

const PomodoroContext = createContext<PomodoroContextType | undefined>(undefined);

export const usePomodoroContext = () => {
  const context = useContext(PomodoroContext);
  if (!context) {
    throw new Error('usePomodoroContext must be used within a PomodoroProvider');
  }
  return context;
};

interface PomodoroProviderProps {
  children: ReactNode;
}

export const PomodoroProvider: React.FC<PomodoroProviderProps> = ({ children }) => {
  const [state, dispatch] = useReducer(pomodoroReducer, initialState);
  const { tasks, createTask, updateTask, deleteTask } = useTasks();
  const { sessions, settings, createSession, updateSettings: updatePomodoroSettings } = usePomodoroHook();

  useEffect(() => {
    dispatch({ type: 'SET_TASKS', payload: tasks });
  }, [tasks]);

  useEffect(() => {
    dispatch({ type: 'SET_SESSIONS', payload: sessions });
  }, [sessions]);

  useEffect(() => {
    if (settings) {
      dispatch({ type: 'UPDATE_SETTINGS', payload: settings });
    }
  }, [settings]);

  useEffect(() => {
    const handleUserLoggedIn = () => {
      eventBus.emit('dataNeedsRefresh', { source: 'pomodoro' });
    };

    const handleUserLoggedOut = () => {
      dispatch({ type: 'RESET_STATE' });
    };

    const unsubscribeLoggedIn = eventBus.on('userLoggedIn', handleUserLoggedIn);
    const unsubscribeLoggedOut = eventBus.on('userLoggedOut', handleUserLoggedOut);

    return () => {
      unsubscribeLoggedIn();
      unsubscribeLoggedOut();
    };
  }, []);

  const startTimer = () => {
    const now = Date.now();
    const duration =
      state.mode === 'work'
        ? state.settings.workDuration * 60
        : state.mode === 'shortBreak'
          ? state.settings.shortBreak * 60
          : state.settings.longBreak * 60;

    const timerEndTime = now + state.timeLeft * 1000;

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

  let isCompletingPomodoro = false;

  const completePomodoro = async () => {
    if (isCompletingPomodoro) {
      return;
    }
    isCompletingPomodoro = true;

    try {
      dispatch({ type: 'INCREMENT_COMPLETED_POMODOROS' });

      if (state.currentTask) {
        const updatedPomodoros = (state.currentTask.pomodoros || 0) + 1;
        await updateTask(state.currentTask.uuid, { pomodoros: updatedPomodoros });

        dispatch({
          type: 'UPDATE_TASK',
          payload: {
            id: state.currentTask.id,
            updates: { pomodoros: updatedPomodoros },
          },
        });

        await createSession({
          startTime: Date.now() - state.settings.workDuration * 60 * 1000,
          endTime: Date.now(),
          duration: state.settings.workDuration * 60,
          mode: 'work',
          taskId: state.currentTask.id,
          completed: true,
          notes: state.sessionNotes,
        });
      } else {
        await createSession({
          startTime: Date.now() - state.settings.workDuration * 60 * 1000,
          endTime: Date.now(),
          duration: state.settings.workDuration * 60,
          mode: 'work',
          taskId: null,
          completed: true,
          notes: state.sessionNotes,
        });
      }

      dispatch({ type: 'SET_SESSION_NOTES', payload: '' });
    } finally {
      setTimeout(() => {
        isCompletingPomodoro = false;
      }, 1000);
    }
  };

  const setCurrentTask = (task: any) => {
    dispatch({ type: 'SET_CURRENT_TASK', payload: task });
  };

  const addTask = async (taskData: any) => {
    const input: CreateTaskInput = {
      title: taskData.title,
      description: taskData.description,
      priority: taskData.priority || 'medium',
      status: taskData.status || 'pending',
      dueDate: taskData.dueDate,
      estimatedTime: taskData.estimatedTime || 30,
      isCalendarEvent: taskData.isCalendarEvent,
      startDate: taskData.startDate,
      endDate: taskData.endDate,
      allDay: taskData.allDay,
      color: taskData.color,
      parentId: taskData.parentId,
      projectId: taskData.projectId,
    };

    const result = await createTask(input);
    return result;
  };

  const updateTaskLocal = (id: string, updates: Partial<any>) => {
    const task = tasks.find(t => t.id === id || t.uuid === id);
    if (task) {
      updateTask(task.uuid, updates);
    }
    dispatch({ type: 'UPDATE_TASK', payload: { id, updates } });
  };

  const deleteTaskLocal = (id: string) => {
    const task = tasks.find(t => t.id === id || t.uuid === id);
    if (task) {
      deleteTask(task.uuid);
    }
    dispatch({ type: 'DELETE_TASK', payload: id });
  };

  const addSession = async (sessionData: any) => {
    await createSession(sessionData);
  };

  const updateSettingsLocal = async (settings: Partial<any>) => {
    await updatePomodoroSettings(settings);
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
    updateTask: updateTaskLocal,
    deleteTask: deleteTaskLocal,
    addSession,
    updateSettings: updateSettingsLocal,
    setSessionNotes,
    setNewTaskTitle,
    setTimerStartTime,
    setTimerEndTime,
    setRemainingTimeWhenPaused,
    updateTimeLeft,
  };

  return <PomodoroContext.Provider value={value}>{children}</PomodoroContext.Provider>;
};
