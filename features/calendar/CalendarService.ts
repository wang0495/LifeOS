import { CalendarEvent, CalendarTask, CalendarStats } from './types';
import { UnifiedDataService } from '../../core/unified/UnifiedDataService';
import { CalendarEvent as UnifiedCalendarEvent } from '../../core/unified/UnifiedDataModel';

// 类型转换辅助函数
const convertToLocalCalendarEvent = (event: UnifiedCalendarEvent): CalendarEvent => {
  return {
    ...event,
    startDate: new Date(event.startDate!),
    endDate: new Date(event.endDate!),
    recurrence: event.recurrence ? {
      ...event.recurrence,
      endDate: event.recurrence.endDate ? new Date(event.recurrence.endDate) : undefined
    } : undefined
  };
};

const convertToUnifiedCalendarEvent = (event: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'>): Omit<UnifiedCalendarEvent, 'id' | 'createdAt' | 'updatedAt'> => {
  return {
    ...event,
    startDate: event.startDate.toISOString(),
    endDate: event.endDate.toISOString(),
    recurrence: event.recurrence ? {
      ...event.recurrence,
      endDate: event.recurrence.endDate ? event.recurrence.endDate.toISOString() : undefined
    } : undefined
  };
};

export class CalendarService {
  private static instance: CalendarService;
  private unifiedDataService: UnifiedDataService;
  private isInitialized: boolean = false;

  private constructor() {
    this.unifiedDataService = UnifiedDataService.getInstance();
  }

  static getInstance(): CalendarService {
    if (!CalendarService.instance) {
      CalendarService.instance = new CalendarService();
    }
    return CalendarService.instance;
  }

  // 初始化服务
  async initialize(): Promise<void> {
    if (this.isInitialized) return;
    
    // 初始化统一数据服务
    await this.unifiedDataService.initialize();
    
    this.isInitialized = true;
  }

  // 事件管理方法
  async getEvents(): Promise<CalendarEvent[]> {
    const unifiedEvents = this.unifiedDataService.getCalendarEvents();
    return unifiedEvents.map(convertToLocalCalendarEvent);
  }

  getAllEvents(): CalendarEvent[] {
    const unifiedEvents = this.unifiedDataService.getCalendarEvents();
    return unifiedEvents.map(convertToLocalCalendarEvent);
  }

  async createEvent(event: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'>): Promise<CalendarEvent> {
    const unifiedEvent = convertToUnifiedCalendarEvent(event);
    const createdEvent = await this.unifiedDataService.createEvent(unifiedEvent);
    return convertToLocalCalendarEvent(createdEvent);
  }

  async updateEvent(id: string, updates: Partial<CalendarEvent>): Promise<CalendarEvent | null> {
    // 转换日期字段
    const unifiedUpdates: Partial<UnifiedCalendarEvent> = {
      ...updates,
      startDate: updates.startDate ? updates.startDate.toISOString() : undefined,
      endDate: updates.endDate ? updates.endDate.toISOString() : undefined,
      recurrence: updates.recurrence ? {
        ...updates.recurrence,
        endDate: updates.recurrence.endDate ? updates.recurrence.endDate.toISOString() : undefined
      } : undefined
    };
    
    const updatedEvent = await this.unifiedDataService.updateEvent(id, unifiedUpdates);
    return updatedEvent ? convertToLocalCalendarEvent(updatedEvent) : null;
  }

  async deleteEvent(id: string): Promise<boolean> {
    return this.unifiedDataService.deleteEvent(id);
  }

  // 任务同步方法
  syncTasksWithCalendar(): CalendarTask[] {
    // 调用统一数据服务的同步方法
    this.unifiedDataService.syncTasksWithCalendar();
    
    // 从统一数据服务获取所有任务
    const tasks = this.unifiedDataService.getTasks();
    
    // 转换为日历任务格式
    return tasks.map(task => ({
      id: task.id,
      title: task.title,
      description: task.description || '',
      priority: task.priority,
      status: task.status,
      dueDate: task.dueDate,
      estimatedTime: task.estimatedTime,
      category: task.category,
      color: task.color || this.getTaskColor(task.priority),
      allDay: true
    }));
  }

  // 日期范围查询方法
  getEventsForDate(date: Date): CalendarEvent[] {
    const events = this.unifiedDataService.getCalendarEvents();
    return events
      .filter(event => {
        const eventDate = new Date(event.startDate);
        return this.isSameDay(eventDate, date);
      })
      .map(convertToLocalCalendarEvent);
  }

  getTasksForDate(date: Date): CalendarTask[] {
    const tasks = this.unifiedDataService.getTasks();
    return tasks
      .filter(task => task.dueDate && this.isSameDay(new Date(task.dueDate), date))
      .map(task => ({
        id: task.id,
        title: task.title,
        description: task.description || '',
        priority: task.priority,
        status: task.status,
        dueDate: task.dueDate,
        estimatedTime: task.estimatedTime,
        category: task.category,
        color: task.color || this.getTaskColor(task.priority),
        allDay: true
      }));
  }

  getEventsForDateRange(startDate: Date, endDate: Date): CalendarEvent[] {
    const events = this.unifiedDataService.getCalendarEvents();
    return events
      .map(convertToLocalCalendarEvent)
      .filter(event => {
        return (event.startDate >= startDate && event.startDate <= endDate) ||
               (event.endDate >= startDate && event.endDate <= endDate) ||
               (event.startDate <= startDate && event.endDate >= endDate);
      });
  }

  getTasksForDateRange(startDate: Date, endDate: Date): CalendarTask[] {
    const tasks = this.unifiedDataService.getTasks();
    return tasks
      .filter(task => {
        if (!task.dueDate) return false;
        const taskDate = new Date(task.dueDate);
        return taskDate >= startDate && taskDate <= endDate;
      })
      .map(task => ({
        id: task.id,
        title: task.title,
        description: task.description || '',
        priority: task.priority,
        status: task.status,
        dueDate: task.dueDate,
        estimatedTime: task.estimatedTime,
        category: task.category,
        color: task.color || this.getTaskColor(task.priority),
        allDay: true
      }));
  }

  // 统计方法
  getCalendarStats(): CalendarStats {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

    const events = this.unifiedDataService.getCalendarEvents();
    const tasks = this.unifiedDataService.getTasks();

    const upcomingEvents = events.filter(event => {
      const eventStart = new Date(event.startDate);
      return eventStart >= today && eventStart <= nextWeek;
    }).length;

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(task => task.status === 'completed').length;
    const overdueTasks = tasks.filter(task => {
      if (!task.dueDate) return false;
      const taskDate = new Date(task.dueDate);
      return taskDate < today && task.status !== 'completed';
    }).length;

    // 计算最繁忙的一天
    const dateCounts = new Map<string, number>();
    
    // 统计事件
    events.forEach(event => {
      const dateStr = this.formatDateKey(new Date(event.startDate));
      dateCounts.set(dateStr, (dateCounts.get(dateStr) || 0) + 1);
    });

    // 统计任务
    tasks.forEach(task => {
      if (task.dueDate) {
        const dateStr = this.formatDateKey(new Date(task.dueDate));
        dateCounts.set(dateStr, (dateCounts.get(dateStr) || 0) + 1);
      }
    });

    let busiestDay = { date: today, count: 0 };
    dateCounts.forEach((count, dateStr) => {
      if (count > busiestDay.count) {
        busiestDay = { date: new Date(dateStr), count };
      }
    });

    return {
      totalEvents: events.length,
      totalTasks,
      completedTasks,
      overdueTasks,
      upcomingEvents,
      busiestDay
    };
  }

  // 辅助方法
  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  private isSameDay(date1: Date, date2: Date): boolean {
    return date1.getFullYear() === date2.getFullYear() &&
           date1.getMonth() === date2.getMonth() &&
           date1.getDate() === date2.getDate();
  }

  private formatDateKey(date: Date): string {
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  }

  private getTaskColor(priority: 'low' | 'medium' | 'high' | 'urgent'): string {
    switch (priority) {
      case 'urgent': return '#ef4444'; // red-500
      case 'high': return '#f97316'; // orange-500
      case 'medium': return '#eab308'; // yellow-500
      case 'low': return '#6b7280'; // gray-500
      default: return '#6b7280';
    }
  }

  // 数据持久化方法（已由统一数据服务处理）
  async saveToStorage(): Promise<void> {
    // 数据持久化已由统一数据服务处理
    console.warn('CalendarService.saveToStorage() is deprecated. Use UnifiedDataService instead.');
  }

  async loadFromStorage(): Promise<void> {
    // 数据加载已由统一数据服务处理
    console.warn('CalendarService.loadFromStorage() is deprecated. Use UnifiedDataService instead.');
  }

  // 数据导出方法
  exportData(): { events: CalendarEvent[]; tasks: CalendarTask[] } {
    const events = this.unifiedDataService.getCalendarEvents()
      .map(convertToLocalCalendarEvent);
    const tasks = this.unifiedDataService.getTasks().map(task => ({
      id: task.id,
      title: task.title,
      description: task.description || '',
      priority: task.priority,
      status: task.status,
      dueDate: task.dueDate,
      estimatedTime: task.estimatedTime,
      category: task.category,
      color: task.color || this.getTaskColor(task.priority),
      allDay: true
    }));
    
    return {
      events,
      tasks
    };
  }

  // 数据导入方法
  importData(data: { events?: CalendarEvent[]; tasks?: CalendarTask[] }): void {
    console.warn('CalendarService.importData() is deprecated. Use UnifiedDataService instead.');
  }
}