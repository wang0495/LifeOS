import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { UnifiedData, Task, CalendarEvent, PomodoroSession, PomodoroSettings, Course, CourseAttendance, ExtraCourseHour, TeachingPlan, ClassProgress } from './UnifiedDataModel';

// 默认番茄钟设置
const DEFAULT_POMODORO_SETTINGS: PomodoroSettings = {
  workDuration: 25,
  shortBreak: 5,
  longBreak: 15,
  longBreakInterval: 4,
  autoStartBreaks: true,
  autoStartWork: false,
  autoStartPomodoros: false,
  soundEnabled: true,
  notificationsEnabled: true,
  soundVolume: 70,
};

// 默认统一数据
const DEFAULT_UNIFIED_DATA: UnifiedData = {
  tasks: [],
  calendarEvents: [],
  pomodoroSessions: [],
  pomodoroSettings: DEFAULT_POMODORO_SETTINGS,
  // 课程管理相关默认数据
  courses: [],
  attendances: [],
  extraHours: [],
  teachingPlans: [],
  classProgresses: [],
  // AI相关默认数据
  aiConversations: {},
  aiModels: {},
  stats: {
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    inProgressTasks: 0,
    overdueTasks: 0,
    totalEvents: 0,
    totalPomodoros: 0,
    completedPomodoros: 0,
    // 课程管理相关统计
    totalCourses: 0,
    activeCourses: 0,
    completedCourses: 0,
    // AI相关统计
    totalConversations: 0,
    activeModels: 0,
  },
};

// 计算统计数据
const calculateStats = (data: UnifiedData): UnifiedData['stats'] => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  return {
    totalTasks: data.tasks.length,
    completedTasks: data.tasks.filter((task) => task.status === 'completed').length,
    pendingTasks: data.tasks.filter((task) => task.status === 'pending').length,
    inProgressTasks: data.tasks.filter((task) => task.status === 'in_progress').length,
    overdueTasks: data.tasks.filter((task) => {
      return task.dueDate && new Date(task.dueDate) < today && task.status !== 'completed';
    }).length,
    totalEvents: data.calendarEvents.length,
    totalPomodoros: data.pomodoroSessions.length,
    completedPomodoros: data.pomodoroSessions.filter((session) => session.completed).length,
    // 课程管理相关统计
    totalCourses: data.courses.length,
    activeCourses: data.courses.filter((course) => course.status === 'in-progress').length,
    completedCourses: data.courses.filter((course) => course.status === 'completed').length,
  };
};

// 生成唯一ID
const generateId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

// 定义store接口
type UnifiedDataStore = {
  // 状态
  data: UnifiedData;
  isInitialized: boolean;
  
  // 初始化
  initialize: () => Promise<void>;
  
  // 任务相关方法
  getTasks: () => Task[];
  getTaskById: (id: string) => Task | undefined;
  createTask: (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => Task;
  updateTask: (id: string, updates: Partial<Task>) => Task | null;
  deleteTask: (id: string) => boolean;
  
  // 日历事件相关方法
  getCalendarEvents: () => CalendarEvent[];
  createEvent: (event: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'>) => CalendarEvent;
  updateEvent: (id: string, updates: Partial<CalendarEvent>) => CalendarEvent | null;
  deleteEvent: (id: string) => boolean;
  
  // 番茄钟相关方法
  getPomodoroSettings: () => PomodoroSettings;
  updatePomodoroSettings: (settings: Partial<PomodoroSettings>) => PomodoroSettings;
  getPomodoroSessions: () => PomodoroSession[];
  createPomodoroSession: (session: Omit<PomodoroSession, 'id'>) => PomodoroSession;
  updatePomodoroSession: (id: string, updates: Partial<PomodoroSession>) => PomodoroSession | null;
  deletePomodoroSession: (id: string) => boolean;
  
  // 课程管理相关方法
  getCourses: () => Course[];
  getCourseById: (id: string) => Course | undefined;
  createCourse: (course: Omit<Course, 'id' | 'createdAt' | 'updatedAt' | 'remainingHours'>) => Course;
  updateCourse: (id: string, updates: Partial<Course>) => Course | null;
  deleteCourse: (id: string) => boolean;
  
  getAttendances: () => CourseAttendance[];
  createAttendance: (attendance: Omit<CourseAttendance, 'id'>) => CourseAttendance;
  updateAttendance: (id: string, updates: Partial<CourseAttendance>) => CourseAttendance | null;
  deleteAttendance: (id: string) => boolean;
  
  getExtraHours: () => ExtraCourseHour[];
  createExtraHour: (extraHour: Omit<ExtraCourseHour, 'id'>) => ExtraCourseHour;
  updateExtraHour: (id: string, updates: Partial<ExtraCourseHour>) => ExtraCourseHour | null;
  deleteExtraHour: (id: string) => boolean;
  
  getTeachingPlans: () => TeachingPlan[];
  getTeachingPlanById: (id: string) => TeachingPlan | undefined;
  createTeachingPlan: (plan: Omit<TeachingPlan, 'id' | 'createdAt' | 'updatedAt'>) => TeachingPlan;
  updateTeachingPlan: (id: string, updates: Partial<TeachingPlan>) => TeachingPlan | null;
  deleteTeachingPlan: (id: string) => boolean;
  
  getClassProgresses: () => ClassProgress[];
  createClassProgress: (progress: Omit<ClassProgress, 'id' | 'lastUpdated'>) => ClassProgress;
  updateClassProgress: (id: string, updates: Partial<ClassProgress>) => ClassProgress | null;
  deleteClassProgress: (id: string) => boolean;
  
  // 其他方法
  syncTasksWithCalendar: () => void;
  syncCourseDataToTasks: () => void;
  reset: () => Promise<void>;
  updateStats: () => void;
  updateTasksFromLocalStorage: (tasks: Task[]) => void;
  updateEventsFromLocalStorage: (events: CalendarEvent[]) => void;
  updateCoursesFromLocalStorage: (courses: Course[]) => void;
  updateAttendancesFromLocalStorage: (attendances: CourseAttendance[]) => void;
  updateExtraHoursFromLocalStorage: (extraHours: ExtraCourseHour[]) => void;
  updateTeachingPlansFromLocalStorage: (plans: TeachingPlan[]) => void;
  updateClassProgressesFromLocalStorage: (progresses: ClassProgress[]) => void;
  updatePomodoroSessionsFromLocalStorage: (sessions: PomodoroSession[]) => void;
};

// 创建store
export const useUnifiedDataStore = create<UnifiedDataStore>()(
  persist(
    (set, get) => ({
      // 初始状态
      data: DEFAULT_UNIFIED_DATA,
      isInitialized: false,
      
      // 初始化
      initialize: async () => {
        if (get().isInitialized) return;
        
        // 更新统计数据
        get().updateStats();
        
        // 执行课程数据到任务的同步
        get().syncCourseDataToTasks();
        
        set({ isInitialized: true });
      },
      
      // 更新统计数据
      updateStats: () => {
        const data = get().data;
        const newStats = calculateStats(data);
        
        set((state) => ({
          data: {
            ...state.data,
            stats: newStats
          }
        }));
      },
      
      // 任务相关方法
      getTasks: () => [...get().data.tasks],
      
      getTaskById: (id: string) => {
        return get().data.tasks.find((task) => task.id === id);
      },
      
      createTask: (task) => {
        const newTask: Task = {
          ...task,
          id: generateId(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        
        set((state) => ({
          data: {
            ...state.data,
            tasks: [...state.data.tasks, newTask]
          }
        }));
        
        get().updateStats();
        return newTask;
      },
      
      updateTask: (id, updates) => {
        const tasks = get().data.tasks;
        const index = tasks.findIndex((task) => task.id === id);
        
        if (index === -1) return null;
        
        const updatedTask = {
          ...tasks[index],
          ...updates,
          updatedAt: new Date().toISOString(),
        };
        
        const newTasks = [...tasks];
        newTasks[index] = updatedTask;
        
        set((state) => ({
          data: {
            ...state.data,
            tasks: newTasks
          }
        }));
        
        get().updateStats();
        return updatedTask;
      },
      
      deleteTask: (id) => {
        const initialLength = get().data.tasks.length;
        
        set((state) => ({
          data: {
            ...state.data,
            tasks: state.data.tasks.filter((task) => task.id !== id),
            // 同时删除相关的日历事件
            calendarEvents: state.data.calendarEvents.filter((event) => event.relatedTaskId !== id),
            // 更新所有引用该任务的番茄钟会话
            pomodoroSessions: state.data.pomodoroSessions.map((session) => 
              session.taskId === id ? { ...session, taskId: null } : session
            )
          }
        }));
        
        const deleted = initialLength > get().data.tasks.length;
        if (deleted) {
          get().updateStats();
        }
        
        return deleted;
      },
      
      // 日历事件相关方法
      getCalendarEvents: () => [...get().data.calendarEvents],
      
      createEvent: (event) => {
        const newEvent: CalendarEvent = {
          ...event,
          id: generateId(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        
        set((state) => ({
          data: {
            ...state.data,
            calendarEvents: [...state.data.calendarEvents, newEvent]
          }
        }));
        
        get().updateStats();
        return newEvent;
      },
      
      updateEvent: (id, updates) => {
        const calendarEvents = get().data.calendarEvents;
        const index = calendarEvents.findIndex((event) => event.id === id);
        
        if (index === -1) return null;
        
        const updatedEvent = {
          ...calendarEvents[index],
          ...updates,
          updatedAt: new Date().toISOString(),
        };
        
        const newCalendarEvents = [...calendarEvents];
        newCalendarEvents[index] = updatedEvent;
        
        set((state) => ({
          data: {
            ...state.data,
            calendarEvents: newCalendarEvents
          }
        }));
        
        get().updateStats();
        return updatedEvent;
      },
      
      deleteEvent: (id) => {
        const initialLength = get().data.calendarEvents.length;
        
        set((state) => ({
          data: {
            ...state.data,
            calendarEvents: state.data.calendarEvents.filter((event) => event.id !== id)
          }
        }));
        
        const deleted = initialLength > get().data.calendarEvents.length;
        if (deleted) {
          get().updateStats();
        }
        
        return deleted;
      },
      
      // 番茄钟相关方法
      getPomodoroSettings: () => ({ ...get().data.pomodoroSettings }),
      
      updatePomodoroSettings: (settings) => {
        const newSettings = {
          ...get().data.pomodoroSettings,
          ...settings,
        };
        
        set((state) => ({
          data: {
            ...state.data,
            pomodoroSettings: newSettings
          }
        }));
        
        return newSettings;
      },
      
      getPomodoroSessions: () => [...get().data.pomodoroSessions],
      
      createPomodoroSession: (session) => {
        const newSession: PomodoroSession = {
          ...session,
          id: generateId(),
        };
        
        set((state) => ({
          data: {
            ...state.data,
            pomodoroSessions: [...state.data.pomodoroSessions, newSession]
          }
        }));
        
        get().updateStats();
        return newSession;
      },
      
      updatePomodoroSession: (id, updates) => {
        const pomodoroSessions = get().data.pomodoroSessions;
        const index = pomodoroSessions.findIndex((session) => session.id === id);
        
        if (index === -1) return null;
        
        const updatedSession = {
          ...pomodoroSessions[index],
          ...updates,
        };
        
        const newPomodoroSessions = [...pomodoroSessions];
        newPomodoroSessions[index] = updatedSession;
        
        set((state) => ({
          data: {
            ...state.data,
            pomodoroSessions: newPomodoroSessions
          }
        }));
        
        get().updateStats();
        return updatedSession;
      },
      
      deletePomodoroSession: (id) => {
        const initialLength = get().data.pomodoroSessions.length;
        
        set((state) => ({
          data: {
            ...state.data,
            pomodoroSessions: state.data.pomodoroSessions.filter((session) => session.id !== id)
          }
        }));
        
        const deleted = initialLength > get().data.pomodoroSessions.length;
        if (deleted) {
          get().updateStats();
        }
        
        return deleted;
      },
      
      // 课程管理相关方法
      getCourses: () => [...get().data.courses],
      
      getCourseById: (id: string) => {
        return get().data.courses.find((course) => course.id === id);
      },
      
      createCourse: (course) => {
        const newCourse: Course = {
          ...course,
          id: generateId(),
          remainingHours: course.totalHours - course.usedHours,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        
        set((state) => ({
          data: {
            ...state.data,
            courses: [...state.data.courses, newCourse]
          }
        }));
        
        get().updateStats();
        return newCourse;
      },
      
      updateCourse: (id, updates) => {
        const courses = get().data.courses;
        const index = courses.findIndex((course) => course.id === id);
        
        if (index === -1) return null;
        
        const updatedCourse = {
          ...courses[index],
          ...updates,
          updatedAt: Date.now(),
          remainingHours:
            updates.totalHours !== undefined && updates.usedHours !== undefined
              ? updates.totalHours - updates.usedHours
              : updates.totalHours !== undefined
                ? updates.totalHours - courses[index].usedHours
                : updates.usedHours !== undefined
                  ? courses[index].totalHours - updates.usedHours
                  : courses[index].remainingHours,
        };
        
        const newCourses = [...courses];
        newCourses[index] = updatedCourse;
        
        set((state) => ({
          data: {
            ...state.data,
            courses: newCourses
          }
        }));
        
        get().updateStats();
        return updatedCourse;
      },
      
      deleteCourse: (id) => {
        const initialLength = get().data.courses.length;
        
        set((state) => ({
          data: {
            ...state.data,
            courses: state.data.courses.filter((course) => course.id !== id),
            // 同时删除相关的出勤记录
            attendances: state.data.attendances.filter((attendance) => attendance.courseId !== id),
            // 同时删除相关的额外课时
            extraHours: state.data.extraHours.filter((extraHour) => extraHour.courseId !== id)
          }
        }));
        
        const deleted = initialLength > get().data.courses.length;
        if (deleted) {
          get().updateStats();
        }
        
        return deleted;
      },
      
      getAttendances: () => [...get().data.attendances],
      
      createAttendance: (attendance) => {
        const newAttendance: CourseAttendance = {
          ...attendance,
          id: generateId(),
        };
        
        set((state) => ({
          data: {
            ...state.data,
            attendances: [...state.data.attendances, newAttendance]
          }
        }));
        
        get().syncCourseDataToTasks();
        return newAttendance;
      },
      
      updateAttendance: (id, updates) => {
        const attendances = get().data.attendances;
        const index = attendances.findIndex((attendance) => attendance.id === id);
        
        if (index === -1) return null;
        
        const updatedAttendance = {
          ...attendances[index],
          ...updates,
        };
        
        const newAttendances = [...attendances];
        newAttendances[index] = updatedAttendance;
        
        set((state) => ({
          data: {
            ...state.data,
            attendances: newAttendances
          }
        }));
        
        get().syncCourseDataToTasks();
        return updatedAttendance;
      },
      
      deleteAttendance: (id) => {
        const initialLength = get().data.attendances.length;
        
        set((state) => ({
          data: {
            ...state.data,
            attendances: state.data.attendances.filter((attendance) => attendance.id !== id)
          }
        }));
        
        const deleted = initialLength > get().data.attendances.length;
        if (deleted) {
          get().syncCourseDataToTasks();
        }
        
        return deleted;
      },
      
      getExtraHours: () => [...get().data.extraHours],
      
      createExtraHour: (extraHour) => {
        const newExtraHour: ExtraCourseHour = {
          ...extraHour,
          id: generateId(),
        };
        
        set((state) => ({
          data: {
            ...state.data,
            extraHours: [...state.data.extraHours, newExtraHour]
          }
        }));
        
        get().syncCourseDataToTasks();
        return newExtraHour;
      },
      
      updateExtraHour: (id, updates) => {
        const extraHours = get().data.extraHours;
        const index = extraHours.findIndex((extraHour) => extraHour.id === id);
        
        if (index === -1) return null;
        
        const updatedExtraHour = {
          ...extraHours[index],
          ...updates,
        };
        
        const newExtraHours = [...extraHours];
        newExtraHours[index] = updatedExtraHour;
        
        set((state) => ({
          data: {
            ...state.data,
            extraHours: newExtraHours
          }
        }));
        
        get().syncCourseDataToTasks();
        return updatedExtraHour;
      },
      
      deleteExtraHour: (id) => {
        const initialLength = get().data.extraHours.length;
        
        set((state) => ({
          data: {
            ...state.data,
            extraHours: state.data.extraHours.filter((extraHour) => extraHour.id !== id)
          }
        }));
        
        const deleted = initialLength > get().data.extraHours.length;
        if (deleted) {
          get().syncCourseDataToTasks();
        }
        
        return deleted;
      },
      
      getTeachingPlans: () => [...get().data.teachingPlans],
      
      getTeachingPlanById: (id: string) => {
        return get().data.teachingPlans.find((plan) => plan.id === id);
      },
      
      createTeachingPlan: (plan) => {
        const newPlan: TeachingPlan = {
          ...plan,
          id: generateId(),
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        
        set((state) => ({
          data: {
            ...state.data,
            teachingPlans: [...state.data.teachingPlans, newPlan]
          }
        }));
        
        get().syncCourseDataToTasks();
        return newPlan;
      },
      
      updateTeachingPlan: (id, updates) => {
        const teachingPlans = get().data.teachingPlans;
        const index = teachingPlans.findIndex((plan) => plan.id === id);
        
        if (index === -1) return null;
        
        const updatedPlan = {
          ...teachingPlans[index],
          ...updates,
          updatedAt: Date.now(),
        };
        
        const newTeachingPlans = [...teachingPlans];
        newTeachingPlans[index] = updatedPlan;
        
        set((state) => ({
          data: {
            ...state.data,
            teachingPlans: newTeachingPlans
          }
        }));
        
        get().syncCourseDataToTasks();
        return updatedPlan;
      },
      
      deleteTeachingPlan: (id) => {
        const initialLength = get().data.teachingPlans.length;
        
        set((state) => ({
          data: {
            ...state.data,
            teachingPlans: state.data.teachingPlans.filter((plan) => plan.id !== id)
          }
        }));
        
        // 同时更新相关课程的教学计划ID
        const courses = get().data.courses;
        courses.forEach((course) => {
          if (course.teachingPlanId === id) {
            get().updateCourse(course.id, { teachingPlanId: undefined });
          }
        });
        
        const deleted = initialLength > get().data.teachingPlans.length;
        if (deleted) {
          get().syncCourseDataToTasks();
        }
        
        return deleted;
      },
      
      getClassProgresses: () => [...get().data.classProgresses],
      
      createClassProgress: (progress) => {
        const newProgress: ClassProgress = {
          ...progress,
          id: generateId(),
          lastUpdated: Date.now(),
        };
        
        set((state) => ({
          data: {
            ...state.data,
            classProgresses: [...state.data.classProgresses, newProgress]
          }
        }));
        
        return newProgress;
      },
      
      updateClassProgress: (id, updates) => {
        const classProgresses = get().data.classProgresses;
        const index = classProgresses.findIndex((progress) => progress.id === id);
        
        if (index === -1) return null;
        
        const updatedProgress = {
          ...classProgresses[index],
          ...updates,
          lastUpdated: Date.now(),
        };
        
        const newClassProgresses = [...classProgresses];
        newClassProgresses[index] = updatedProgress;
        
        set((state) => ({
          data: {
            ...state.data,
            classProgresses: newClassProgresses
          }
        }));
        
        return updatedProgress;
      },
      
      deleteClassProgress: (id) => {
        const initialLength = get().data.classProgresses.length;
        
        set((state) => ({
          data: {
            ...state.data,
            classProgresses: state.data.classProgresses.filter((progress) => progress.id !== id)
          }
        }));
        
        // 同时从相关课程的classProgressIds中移除
        const courses = get().data.courses;
        courses.forEach((course) => {
          if (course.classProgressIds.includes(id)) {
            get().updateCourse(course.id, {
              classProgressIds: course.classProgressIds.filter((progressId) => progressId !== id),
            });
          }
        });
        
        return initialLength > get().data.classProgresses.length;
      },
      
      // 同步任务到日历
      syncTasksWithCalendar: () => {
        const data = get().data;
        
        // 清除所有与任务相关的日历事件
        const filteredEvents = data.calendarEvents.filter((event) => !event.relatedTaskId);
        
        // 为需要同步的任务创建日历事件
        const newEvents = [...filteredEvents];
        
        data.tasks.forEach((task) => {
          if (task.isCalendarEvent && task.dueDate) {
            const event: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'> = {
              title: task.title,
              description: task.description,
              category: task.category,
              startDate: task.dueDate,
              endDate: task.dueDate,
              allDay: true,
              color: task.color || (() => {
                switch (task.priority) {
                  case 'urgent':
                    return '#ef4444'; // red-500
                  case 'high':
                    return '#f97316'; // orange-500
                  case 'medium':
                    return '#eab308'; // yellow-500
                  case 'low':
                    return '#6b7280'; // gray-500
                  default:
                    return '#6b7280';
                }
              })(),
              userId: task.userId,
              relatedTaskId: task.id,
              tags: task.tags,
            };
            
            const newCalendarEvent: CalendarEvent = {
              ...event,
              id: generateId(),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            
            newEvents.push(newCalendarEvent);
          }
        });
        
        set((state) => ({
          data: {
            ...state.data,
            calendarEvents: newEvents
          }
        }));
        
        get().updateStats();
      },
      
      // 从课程管理到任务管理的单向数据同步
      syncCourseDataToTasks: () => {
        const data = get().data;
        
        // 创建一个映射，用于跟踪哪些课程数据已经同步为任务
        const syncedTasksMap: Map<string, string> = new Map();
        
        // 首先，收集所有已经同步的任务ID
        data.tasks.forEach((task) => {
          if (task.tags?.includes('synced-from-course')) {
            const sourceId = task.tags.find((tag) => tag.startsWith('source-id:'))?.split(':')[1];
            if (sourceId) {
              syncedTasksMap.set(sourceId, task.id);
            }
          }
        });
        
        // 1. 同步教学计划为任务
        data.teachingPlans.forEach((plan) => {
          if (syncedTasksMap.has(plan.id)) {
            // 更新现有任务
            const taskId = syncedTasksMap.get(plan.id)!;
            const existingTask = get().getTaskById(taskId);
            
            if (existingTask) {
              get().updateTask(taskId, {
                title: `执行教学计划: ${plan.course}`,
                description: `教学计划: ${plan.course}`,
                category: '教学',
              });
            }
          } else {
            // 创建新任务
            get().createTask({
              title: `执行教学计划: ${plan.course}`,
              description: `教学计划: ${plan.course}`,
              category: '教学',
              priority: 'medium',
              status: 'pending',
              dueDate: null,
              estimatedTime: 120, // 2小时
              actualTime: 0,
              completedAt: null,
              tags: ['教学计划', 'synced-from-course', `source-id:${plan.id}`, `source-type:teaching-plan`],
              userId: 'user1',
              projectId: null,
              parentId: null,
              isExpanded: true,
              level: 0,
              progress: 0,
              subtasks: [],
              pomodoros: 0,
              reminders: [],
              repeat: null,
            });
          }
        });
        
        // 2. 同步出勤记录为任务
        data.attendances.forEach((attendance) => {
          const course = data.courses.find((c) => c.id === attendance.courseId);
          if (course) {
            if (syncedTasksMap.has(attendance.id)) {
              // 更新现有任务
              const taskId = syncedTasksMap.get(attendance.id)!;
              const existingTask = get().getTaskById(taskId);
              
              if (existingTask) {
                get().updateTask(taskId, {
                  title: `课程出勤: ${course.name}`,
                  description: `出勤类型: ${attendance.attendance}, 课时: ${attendance.hoursUsed}小时${attendance.notes ? `, 备注: ${attendance.notes}` : ''}`,
                  category: '教学',
                });
              }
            } else {
              // 创建新任务
              get().createTask({
                title: `课程出勤: ${course.name}`,
                description: `出勤类型: ${attendance.attendance}, 课时: ${attendance.hoursUsed}小时${attendance.notes ? `, 备注: ${attendance.notes}` : ''}`,
                category: '教学',
                priority: 'medium',
                status: 'completed',
                dueDate: new Date(attendance.date).toISOString(),
                estimatedTime: attendance.hoursUsed * 60, // 转换为分钟
                actualTime: attendance.hoursUsed * 60,
                completedAt: new Date(attendance.date).toISOString(),
                tags: ['课程出勤', 'synced-from-course', `source-id:${attendance.id}`, `source-type:attendance`],
                userId: 'user1',
                projectId: null,
                parentId: null,
                isExpanded: true,
                level: 0,
                progress: 100,
                subtasks: [],
                pomodoros: 0,
                reminders: [],
                repeat: null,
              });
            }
          }
        });
        
        // 3. 同步额外课时为任务
        data.extraHours.forEach((extraHour) => {
          const course = data.courses.find((c) => c.id === extraHour.courseId);
          if (course) {
            if (syncedTasksMap.has(extraHour.id)) {
              // 更新现有任务
              const taskId = syncedTasksMap.get(extraHour.id)!;
              const existingTask = get().getTaskById(taskId);
              
              if (existingTask) {
                get().updateTask(taskId, {
                  title: `额外课时: ${course.name}`,
                  description: `额外课时: ${extraHour.hours}小时${extraHour.notes ? `, 备注: ${extraHour.notes}` : ''}`,
                  category: '教学',
                });
              }
            } else {
              // 创建新任务
              get().createTask({
                title: `额外课时: ${course.name}`,
                description: `额外课时: ${extraHour.hours}小时${extraHour.notes ? `, 备注: ${extraHour.notes}` : ''}`,
                category: '教学',
                priority: 'high',
                status: 'completed',
                dueDate: new Date(extraHour.date).toISOString(),
                estimatedTime: extraHour.hours * 60, // 转换为分钟
                actualTime: extraHour.hours * 60,
                completedAt: new Date(extraHour.date).toISOString(),
                tags: ['额外课时', 'synced-from-course', `source-id:${extraHour.id}`, `source-type:extra-hour`],
                userId: 'user1',
                projectId: null,
                parentId: null,
                isExpanded: true,
                level: 0,
                progress: 100,
                subtasks: [],
                pomodoros: 0,
                reminders: [],
                repeat: null,
              });
            }
          }
        });
      },
      
      updateTasksFromLocalStorage: (tasks) => {
        set((state) => ({
          data: {
            ...state.data,
            tasks: [...state.data.tasks, ...tasks.filter(
              (t) => !state.data.tasks.find((st) => st.id === t.id)
            )]
          }
        }));
        get().updateStats();
      },
      
      updateEventsFromLocalStorage: (events) => {
        set((state) => ({
          data: {
            ...state.data,
            calendarEvents: [...state.data.calendarEvents, ...events.filter(
              (e) => !state.data.calendarEvents.find((se) => se.id === e.id)
            )]
          }
        }));
        get().updateStats();
      },
      
      updateCoursesFromLocalStorage: (courses) => {
        set((state) => ({
          data: {
            ...state.data,
            courses: [...state.data.courses, ...courses.filter(
              (c) => !state.data.courses.find((sc) => sc.id === c.id)
            )]
          }
        }));
        get().updateStats();
      },
      
      updateAttendancesFromLocalStorage: (attendances) => {
        set((state) => ({
          data: {
            ...state.data,
            attendances: [...state.data.attendances, ...attendances.filter(
              (a) => !state.data.attendances.find((sa) => sa.id === a.id)
            )]
          }
        }));
      },
      
      updateExtraHoursFromLocalStorage: (extraHours) => {
        set((state) => ({
          data: {
            ...state.data,
            extraHours: [...state.data.extraHours, ...extraHours.filter(
              (eh) => !state.data.extraHours.find((seh) => seh.id === eh.id)
            )]
          }
        }));
      },
      
      updateTeachingPlansFromLocalStorage: (plans) => {
        set((state) => ({
          data: {
            ...state.data,
            teachingPlans: [...state.data.teachingPlans, ...plans.filter(
              (p) => !state.data.teachingPlans.find((sp) => sp.id === p.id)
            )]
          }
        }));
      },
      
      updateClassProgressesFromLocalStorage: (progresses) => {
        set((state) => ({
          data: {
            ...state.data,
            classProgresses: [...state.data.classProgresses, ...progresses.filter(
              (p) => !state.data.classProgresses.find((sp) => sp.id === p.id)
            )]
          }
        }));
      },
      
      updatePomodoroSessionsFromLocalStorage: (sessions) => {
        set((state) => ({
          data: {
            ...state.data,
            pomodoroSessions: [...state.data.pomodoroSessions, ...sessions.filter(
              (s) => !state.data.pomodoroSessions.find((ss) => ss.id === s.id)
            )]
          }
        }));
        get().updateStats();
      },
      
      // 重置数据，用于账号切换
      reset: async () => {
        set({ 
          data: DEFAULT_UNIFIED_DATA,
          isInitialized: false 
        });
      },
    }),
    {
      name: 'sop-unified-data', // 本地存储键名
      partialize: (state) => ({
        data: state.data
      }),
    }
  )
);
