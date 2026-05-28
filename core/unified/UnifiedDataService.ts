import { UnifiedData, Task, TaskPriority, TaskStatus, CalendarEvent, PomodoroSession, PomodoroSettings, DataChangeEvent, EventListener, DataChangeEventType, TeachingPlan, ClassProgress } from './UnifiedDataModel';
import { getLocalStorageItem, setLocalStorageItem } from '../../services/storageService';
import { dataManager } from '../data/DataManager';
import { HookEngine, HookInput, HookContext as HookExecContext, HookEventType } from '../hooks';
import { eventBus } from '../EventBus';

// 本地存储键名
const STORAGE_KEY = 'sop-unified-data';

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
  soundVolume: 70
};

// 默认统一数据
const DEFAULT_UNIFIED_DATA: UnifiedData = {
  tasks: [],
  calendarEvents: [],
  pomodoroSessions: [],
  pomodoroSettings: DEFAULT_POMODORO_SETTINGS,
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
    // AI相关统计
    totalConversations: 0,
    activeModels: 0
  }
};

export class UnifiedDataService {
  private static instance: UnifiedDataService;
  private data: UnifiedData;
  private listeners: Map<string, EventListener> = new Map();
  private isInitialized: boolean = false;

  private constructor() {
    this.data = { ...DEFAULT_UNIFIED_DATA };
  }

  // 获取单例实例
  static getInstance(): UnifiedDataService {
    if (!UnifiedDataService.instance) {
      UnifiedDataService.instance = new UnifiedDataService();
    }
    return UnifiedDataService.instance;
  }

  // 初始化服务
  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    // 加载数据
    await this.loadData();
    
    // 计算初始统计数据
    this.updateStats();

    this.isInitialized = true;
  }

  // 从本地存储加载数据
  private async loadData(): Promise<void> {
    try {
      // 1. 尝试加载统一数据
      const savedData = getLocalStorageItem<UnifiedData>(STORAGE_KEY, null);
      if (savedData) {
        this.data = savedData;
        return;
      }

      // 2. 如果没有统一数据，尝试从旧存储迁移
      await this.migrateFromLegacyStorage();
      
      // 3. 如果迁移后仍没有数据，尝试从SyncService同步的数据中加载
      if (this.data.tasks.length === 0) {
        await this.migrateFromSyncServiceData();
      }
    } catch (error) {
      console.error('Failed to load data:', error);
      this.data = { ...DEFAULT_UNIFIED_DATA };
    }
  }
  
  // 从SyncService同步的数据中迁移
  private async migrateFromSyncServiceData(): Promise<void> {
    try {
      console.log('尝试从SyncService同步的数据中加载...');
      
      // 获取所有可能的任务相关键
      const taskKeys = [
        'sop-tasks',
        'tasks',
        'sop-test-items',
        'sop-setting-items',
        'sop-wishlist-items'
      ];
      
      let tasksFound = false;
      
      for (const key of taskKeys) {
        const taskData = getLocalStorageItem<any>(key, null);
        if (Array.isArray(taskData) && taskData.length > 0) {
          console.log(`从键 '${key}' 加载到 ${taskData.length} 个任务`);
          
          // 转换为Task类型
          this.data.tasks = taskData.map((item: any) => ({
            ...item,
            id: item.id || this.generateId(),
            createdAt: item.createdAt || new Date().toISOString(),
            updatedAt: item.updatedAt || new Date().toISOString(),
            userId: item.userId || 'user1',
            projectId: item.projectId || null,
            parentId: item.parentId || null,
            isExpanded: item.isExpanded !== undefined ? item.isExpanded : true,
            level: item.level !== undefined ? item.level : 0,
            progress: item.progress !== undefined ? item.progress : 0,
            pomodoros: item.pomodoros || 0,
            isCalendarEvent: item.isCalendarEvent || false
          }));
          
          tasksFound = true;
          break;
        }
      }
      
      if (tasksFound) {
        // 保存迁移后的数据
        this.saveData();
        console.log('SyncService数据迁移完成');
      } else {
        console.log('没有找到SyncService同步的任务数据');
      }
    } catch (error) {
      console.error('从SyncService数据迁移失败:', error);
    }
  }

  // 从旧存储迁移数据
  private async migrateFromLegacyStorage(): Promise<void> {
    try {
      // 迁移任务数据
      const legacyTasks = getLocalStorageItem<string>('sop-tasks', null);
      if (legacyTasks) {
        const tasks = JSON.parse(legacyTasks);
        this.data.tasks = tasks.map((task: any) => ({
          ...task,
          pomodoros: task.pomodoros || 0,
          isCalendarEvent: false
        }));
      }

      // 迁移日历事件
      const legacyEvents = getLocalStorageItem<string>('calendar_events', null);
      if (legacyEvents) {
        this.data.calendarEvents = JSON.parse(legacyEvents);
      }

      // 迁移日历任务
      const legacyCalendarTasks = getLocalStorageItem<string>('calendar_tasks', null);
      if (legacyCalendarTasks) {
        const calendarTasks = JSON.parse(legacyCalendarTasks);
        // 日历任务将作为普通任务处理
        calendarTasks.forEach((calendarTask: any) => {
          const existingTask = this.data.tasks.find(task => task.id === calendarTask.id);
          if (existingTask) {
            // 更新现有任务的日历属性
            existingTask.isCalendarEvent = true;
            existingTask.color = calendarTask.color;
          } else {
            // 创建新任务
            this.data.tasks.push({
              id: calendarTask.id,
              title: calendarTask.title,
              description: calendarTask.description,
              priority: calendarTask.priority,
              status: calendarTask.status,
              category: calendarTask.category,
              dueDate: calendarTask.dueDate,
              estimatedTime: calendarTask.estimatedTime,
              actualTime: 0,
              tags: [],
              reminders: [],
              repeat: null,
              subtasks: [],
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              completedAt: null,
              userId: 'user1',
              projectId: null,
              parentId: null,
              isExpanded: true,
              level: 0,
              progress: calendarTask.status === 'completed' ? 100 : 0,
              pomodoros: 0,
              isCalendarEvent: true,
              color: calendarTask.color
            });
          }
        });
      }

      // 迁移番茄钟数据
      const legacyPomSettings = getLocalStorageItem<string>('sop-pomodoro-settings', null);
      if (legacyPomSettings) {
        this.data.pomodoroSettings = { ...DEFAULT_POMODORO_SETTINGS, ...JSON.parse(legacyPomSettings) };
      }

      const legacyPomSessions = getLocalStorageItem<string>('sop-pomodoro-sessions', null);
      if (legacyPomSessions) {
        this.data.pomodoroSessions = JSON.parse(legacyPomSessions);
      }

      // 迁移教学计划数据
      const legacyTeachingPlans = getLocalStorageItem<string>('teachingPlans', null);
      if (legacyTeachingPlans) {
        this.data.teachingPlans = JSON.parse(legacyTeachingPlans);
      }

      const legacyClassProgresses = getLocalStorageItem<string>('classProgresses', null);
      if (legacyClassProgresses) {
        this.data.classProgresses = JSON.parse(legacyClassProgresses);
      }

      // 保存迁移后的数据
      this.saveData();
      
      console.log('Data migration completed successfully');
    } catch (error) {
      console.error('Failed to migrate legacy data:', error);
    }
  }

  // 保存数据到本地存储
  private saveData(): void {
    try {
      setLocalStorageItem(STORAGE_KEY, this.data);
    } catch (error) {
      console.error('Failed to save data:', error);
    }
  }

  // 更新统计数据
  private updateStats(): void {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    this.data.stats = {
      totalTasks: this.data.tasks.length,
      completedTasks: this.data.tasks.filter(task => task.status === 'completed').length,
      pendingTasks: this.data.tasks.filter(task => task.status === 'pending').length,
      inProgressTasks: this.data.tasks.filter(task => task.status === 'in_progress').length,
      overdueTasks: this.data.tasks.filter(task => {
        return task.dueDate && new Date(task.dueDate) < today && task.status !== 'completed';
      }).length,
      totalEvents: this.data.calendarEvents.length,
      totalPomodoros: this.data.pomodoroSessions.length,
      completedPomodoros: this.data.pomodoroSessions.filter(session => session.completed).length
    };
  }

  // 触发数据变更事件
  private emitEvent(type: DataChangeEventType, data: any): void {
    const event: DataChangeEvent = {
      type,
      data,
      timestamp: Date.now()
    };

    // 通知所有监听器
    this.listeners.forEach(listener => {
      try {
        listener(event);
      } catch (error) {
        console.error('Error in event listener:', error);
      }
    });

    // 桥接到全局 EventBus，让 WorkflowEngine 等系统可以响应数据变更
    try {
      eventBus.emit(type, data);
      // 同时发布语义化事件名（兼容工作流的事件名）
      const aliasMap: Record<string, string> = {
        taskAdded: 'taskCreated',
        taskUpdated: 'taskUpdated',
        taskDeleted: 'taskDeleted',
        eventAdded: 'eventCreated',
        eventUpdated: 'eventUpdated',
        eventDeleted: 'eventDeleted',
      };
      if (aliasMap[type]) {
        eventBus.emit(aliasMap[type], data);
      }
    } catch (error) {
      console.error('Error bridging event to EventBus:', error);
    }

    // 保存数据
    this.saveData();

    // 更新统计数据
    this.updateStats();
  }

  // 注册事件监听器
  registerListener(id: string, listener: EventListener): void {
    this.listeners.set(id, listener);
  }

  // 移除事件监听器
  removeListener(id: string): void {
    this.listeners.delete(id);
  }

  // 获取所有数据
  getData(): UnifiedData {
    return { ...this.data };
  }

  // 任务相关方法
  
  // 获取所有任务
  getTasks(): Task[] {
    return [...this.data.tasks];
  }

  // 根据ID获取任务
  getTaskById(id: string): Task | undefined {
    return this.data.tasks.find(task => task.id === id);
  }

  // 创建任务
  createTask(task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Task {
    // ========== 触发 PreDataWrite Hook（数据写入前）==========
    HookEngine.getInstance().executeHooks('PreDataWrite', {
      event: 'PreDataWrite',
      timestamp: Date.now(),
      storageKey: STORAGE_KEY,
      data: { type: 'task', action: 'create', payload: task },
      metadata: { source: 'UnifiedDataService' }
    }, { sessionId: '', userId: task.userId }).catch((error) => {
      console.warn('[UnifiedDataService] PreDataWrite Hook 执行出错:', error);
    });

    const newTask: Task = {
      ...task,
      id: this.generateId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.data.tasks.push(newTask);
    this.emitEvent('taskAdded', newTask);

    // ========== 触发 PostDataWrite Hook（数据写入后）==========
    HookEngine.getInstance().executeHooks('PostDataWrite', {
      event: 'PostDataWrite',
      timestamp: Date.now(),
      storageKey: STORAGE_KEY,
      data: { type: 'task', action: 'create', payload: newTask },
      metadata: { source: 'UnifiedDataService' }
    }, { sessionId: '', userId: task.userId }).catch((error) => {
      console.warn('[UnifiedDataService] PostDataWrite Hook 执行出错:', error);
    });

    return newTask;
  }

  // 更新任务
  updateTask(id: string, updates: Partial<Task>): Task | null {
    const index = this.data.tasks.findIndex(task => task.id === id);
    if (index === -1) return null;

    const updatedTask = {
      ...this.data.tasks[index],
      ...updates,
      updatedAt: new Date().toISOString()
    };

    // ========== 触发 PreDataWrite Hook（数据写入前）==========
    HookEngine.getInstance().executeHooks('PreDataWrite', {
      event: 'PreDataWrite',
      timestamp: Date.now(),
      storageKey: STORAGE_KEY,
      data: { type: 'task', action: 'update', payload: { id, updates } },
      metadata: { source: 'UnifiedDataService' }
    }, { sessionId: '', userId: updatedTask.userId }).catch((error) => {
      console.warn('[UnifiedDataService] PreDataWrite Hook 执行出错:', error);
    });

    this.data.tasks[index] = updatedTask;
    this.emitEvent('taskUpdated', updatedTask);

    // ========== 触发 PostDataWrite Hook（数据写入后）==========
    HookEngine.getInstance().executeHooks('PostDataWrite', {
      event: 'PostDataWrite',
      timestamp: Date.now(),
      storageKey: STORAGE_KEY,
      data: { type: 'task', action: 'update', payload: updatedTask },
      metadata: { source: 'UnifiedDataService' }
    }, { sessionId: '', userId: updatedTask.userId }).catch((error) => {
      console.warn('[UnifiedDataService] PostDataWrite Hook 执行出错:', error);
    });

    return updatedTask;
  }

  // 删除任务
  deleteTask(id: string): boolean {
    // ========== 触发 PreDataDelete Hook（数据删除前）==========
    const taskToDelete = this.data.tasks.find(task => task.id === id);
    if (taskToDelete) {
      HookEngine.getInstance().executeHooks('PreDataDelete', {
        event: 'PreDataDelete',
        timestamp: Date.now(),
        storageKey: STORAGE_KEY,
        data: { type: 'task', action: 'delete', payload: { id, task: taskToDelete } },
        metadata: { source: 'UnifiedDataService' }
      }, { sessionId: '', userId: taskToDelete.userId }).catch((error) => {
        console.warn('[UnifiedDataService] PreDataDelete Hook 执行出错:', error);
      });
    }

    const initialLength = this.data.tasks.length;
    this.data.tasks = this.data.tasks.filter(task => task.id !== id);
    
    // 同时删除相关的日历事件
    this.data.calendarEvents = this.data.calendarEvents.filter(event => event.relatedTaskId !== id);
    
    // 更新所有引用该任务的番茄钟会话
    this.data.pomodoroSessions.forEach(session => {
      if (session.taskId === id) {
        session.taskId = null;
      }
    });
    
    const deleted = initialLength > this.data.tasks.length;
    if (deleted) {
      this.emitEvent('taskDeleted', { id });
      
      // ========== 触发 PostDataDelete Hook（数据删除后）==========
      HookEngine.getInstance().executeHooks('PostDataDelete', {
        event: 'PostDataDelete',
        timestamp: Date.now(),
        storageKey: STORAGE_KEY,
        data: { type: 'task', action: 'delete', payload: { id } },
        metadata: { source: 'UnifiedDataService' }
      }, { sessionId: '', userId: taskToDelete?.userId }).catch((error) => {
        console.warn('[UnifiedDataService] PostDataDelete Hook 执行出错:', error);
      });
      
      // 保存数据到本地存储
      this.saveData();
      
      // 直接使用已导入的dataManager触发数据变更事件
    dataManager.emit('dataChanged', {
      type: 'task',
      operation: 'delete',
      data: { id },
      timestamp: Date.now(),
      deletedItem: { id },
      storageKey: 'sop-unified-data'
    });
    dataManager.emit('dataDeleted', {
      type: 'task',
      id,
      timestamp: Date.now(),
      deletedItem: { id },
      storageKey: 'sop-unified-data'
    });
    }
    return deleted;
  }

  // 日历事件相关方法
  
  // 获取所有日历事件
  getCalendarEvents(): CalendarEvent[] {
    return [...this.data.calendarEvents];
  }

  // 创建日历事件
  createEvent(event: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'>): CalendarEvent {
    const newEvent: CalendarEvent = {
      ...event,
      id: this.generateId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.data.calendarEvents.push(newEvent);
    this.emitEvent('eventAdded', newEvent);
    return newEvent;
  }

  // 更新日历事件
  updateEvent(id: string, updates: Partial<CalendarEvent>): CalendarEvent | null {
    const index = this.data.calendarEvents.findIndex(event => event.id === id);
    if (index === -1) return null;

    const updatedEvent = {
      ...this.data.calendarEvents[index],
      ...updates,
      updatedAt: new Date().toISOString()
    };

    this.data.calendarEvents[index] = updatedEvent;
    this.emitEvent('eventUpdated', updatedEvent);
    return updatedEvent;
  }

  // 删除日历事件
  deleteEvent(id: string): boolean {
    const initialLength = this.data.calendarEvents.length;
    this.data.calendarEvents = this.data.calendarEvents.filter(event => event.id !== id);
    
    const deleted = initialLength > this.data.calendarEvents.length;
    if (deleted) {
      this.emitEvent('eventDeleted', { id });
    }
    return deleted;
  }

  // 番茄钟相关方法
  
  // 获取番茄钟设置
  getPomodoroSettings(): PomodoroSettings {
    return { ...this.data.pomodoroSettings };
  }

  // 更新番茄钟设置
  updatePomodoroSettings(settings: Partial<PomodoroSettings>): PomodoroSettings {
    this.data.pomodoroSettings = {
      ...this.data.pomodoroSettings,
      ...settings
    };
    this.emitEvent('settingsUpdated', this.data.pomodoroSettings);
    return this.data.pomodoroSettings;
  }

  // 获取所有番茄钟会话
  getPomodoroSessions(): PomodoroSession[] {
    return [...this.data.pomodoroSessions];
  }

  // 创建番茄钟会话
  createPomodoroSession(session: Omit<PomodoroSession, 'id'>): PomodoroSession {
    const newSession: PomodoroSession = {
      ...session,
      id: this.generateId()
    };

    this.data.pomodoroSessions.push(newSession);
    this.emitEvent('sessionAdded', newSession);
    return newSession;
  }

  // 更新番茄钟会话
  updatePomodoroSession(id: string, updates: Partial<PomodoroSession>): PomodoroSession | null {
    const index = this.data.pomodoroSessions.findIndex(session => session.id === id);
    if (index === -1) return null;

    const updatedSession = {
      ...this.data.pomodoroSessions[index],
      ...updates
    };

    this.data.pomodoroSessions[index] = updatedSession;
    this.emitEvent('sessionUpdated', updatedSession);
    return updatedSession;
  }

  // 删除番茄钟会话
  deletePomodoroSession(id: string): boolean {
    const initialLength = this.data.pomodoroSessions.length;
    this.data.pomodoroSessions = this.data.pomodoroSessions.filter(session => session.id !== id);
    
    const deleted = initialLength > this.data.pomodoroSessions.length;
    if (deleted) {
      this.emitEvent('sessionDeleted', { id });
    }
    return deleted;
  }

  // 同步任务到日历
  syncTasksWithCalendar(): void {
    // 清除所有与任务相关的日历事件
    this.data.calendarEvents = this.data.calendarEvents.filter(event => !event.relatedTaskId);
    
    // 为需要同步的任务创建日历事件
    this.data.tasks.forEach(task => {
      if (task.isCalendarEvent && task.dueDate) {
        const event: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'> = {
          title: task.title,
          description: task.description,
          category: task.category,
          startDate: task.dueDate,
          endDate: task.dueDate,
          allDay: true,
          color: task.color || this.getTaskColor(task.priority),
          userId: task.userId,
          relatedTaskId: task.id,
          tags: task.tags
        };
        
        this.createEvent(event);
      }
    });
    
    this.emitEvent('dataSync', { type: 'tasksToCalendar' });
  }

  // 重置数据，用于账号切换
  async reset(): Promise<void> {
    // 重置为默认数据
    this.data = { ...DEFAULT_UNIFIED_DATA };
    
    // 保存到本地存储
    this.saveData();
    
    // 触发数据同步事件
    this.emitEvent('dataSync', { type: 'reset' });
  }
  
  // 辅助方法
  
  // 生成唯一ID
  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
  
  // 根据优先级获取任务颜色
  private getTaskColor(priority: string): string {
    switch (priority) {
      case 'urgent': return '#ef4444'; // red-500
      case 'high': return '#f97316'; // orange-500
      case 'medium': return '#eab308'; // yellow-500
      case 'low': return '#6b7280'; // gray-500
      default: return '#6b7280';
    }
  }

}
