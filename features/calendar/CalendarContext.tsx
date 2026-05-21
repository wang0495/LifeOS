import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { CalendarService } from './CalendarService';
import { CalendarEvent, CalendarTask, CalendarView, CalendarFilter } from './types';
import { callQwenModel } from '../../services/AIService';

interface CalendarContextType {
  view: CalendarView;
  setView: (view: CalendarView) => void;
  selectedDate: Date;
  setSelectedDate: (date: Date) => void;
  events: CalendarEvent[];
  tasks: any[];
  showEventModal: boolean;
  setShowEventModal: (show: boolean) => void;
  showTaskModal: boolean;
  setShowTaskModal: (show: boolean) => void;
  selectedEvent: CalendarEvent | null;
  setSelectedEvent: (event: CalendarEvent | null) => void;
  showEvents: boolean;
  setShowEvents: (show: boolean) => void;
  showTasks: boolean;
  setShowTasks: (show: boolean) => void;
  filter: {
    showTasks: boolean;
    showEvents: boolean;
  };
  setFilter: (filter: any) => void;
  createEvent: (event: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateEvent: (id: string, updates: Partial<CalendarEvent>) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;
  refreshData: () => void;
  syncTasksWithCalendar: (tasks: any[]) => void;
  resetState: () => void;
  getEventsForDate: (date: Date) => CalendarEvent[];
  getTasksForDate: (date: Date) => any[];
  getEventsForDateRange: (startDate: Date, endDate: Date) => CalendarEvent[];
  getTasksForDateRange: (startDate: Date, endDate: Date) => any[];
  getNearbyFestivals: (startDate: Date, endDate: Date) => any[];
  getCalendarStats: () => Promise<any>;
  generateAIInsights: () => Promise<any>;
}

const CalendarContext = createContext<CalendarContextType | undefined>(undefined);

export const useCalendarContext = () => {
  const context = useContext(CalendarContext);
  if (!context) {
    throw new Error('useCalendarContext must be used within a CalendarProvider');
  }
  return context;
};

interface CalendarProviderProps {
  children: ReactNode;
}

export const CalendarProvider: React.FC<CalendarProviderProps> = ({ children }) => {
  const [view, setView] = useState<CalendarView>({ type: 'month', date: new Date() });
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [showEventModal, setShowEventModal] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [showEvents, setShowEvents] = useState(true);
  const [showTasks, setShowTasks] = useState(true);
  const [filter, setFilter] = useState({ showTasks: true, showEvents: true });

  const calendarService = CalendarService.getInstance();

  // 加载初始数据
  useEffect(() => {
    loadDataFromStorage();
  }, []);

  // 从本地存储加载数据
  const loadDataFromStorage = async () => {
    await calendarService.loadFromStorage();
    refreshData();
  };

  // 保存数据到本地存储
  const saveDataToStorage = async () => {
    await calendarService.saveToStorage();
  };

  const refreshData = () => {
    const allEvents = calendarService.getAllEvents();
    const allTasks = calendarService.syncTasksWithCalendar();
    setEvents(allEvents);
    setTasks(allTasks);
  };

  const createEvent = async (eventData: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'>) => {
    const newEvent = await calendarService.createEvent(eventData);
    setEvents(prev => [...prev, newEvent]);
    await saveDataToStorage();
  };

  const updateEvent = async (id: string, updates: Partial<CalendarEvent>) => {
    calendarService.updateEvent(id, updates);
    setEvents(prev => prev.map(event => 
      event.id === id ? { ...event, ...updates } : event
    ));
    await saveDataToStorage();
  };

  const deleteEvent = async (id: string) => {
    calendarService.deleteEvent(id);
    setEvents(prev => prev.filter(event => event.id !== id));
    await saveDataToStorage();
  };

  const syncTasksWithCalendar = (tasks: any[]) => {
    setTasks(tasks);
  };

  const getEventsForDate = (date: Date): CalendarEvent[] => {
    return events.filter(event => {
      const eventDate = new Date(event.startDate);
      return isSameDay(eventDate, date);
    });
  };

  const getTasksForDate = (date: Date): any[] => {
    return tasks.filter(task => {
      if (!task.dueDate) return false;
      const taskDate = new Date(task.dueDate);
      return isSameDay(taskDate, date);
    });
  };

  const getEventsForDateRange = (startDate: Date, endDate: Date): CalendarEvent[] => {
    // 直接从CalendarService获取最新事件数据
    return calendarService.getEventsForDateRange(startDate, endDate);
  };

  const getTasksForDateRange = (startDate: Date, endDate: Date): any[] => {
    // 直接从CalendarService获取最新任务数据
    return calendarService.getTasksForDateRange(startDate, endDate);
  };

  // 获取指定日期范围内的重要节日
  const getNearbyFestivals = (startDate: Date, endDate: Date): any[] => {
    // 重要节日列表（示例数据，可根据实际需求扩展）
    const festivals = [
      { name: '元旦', date: new Date(new Date().getFullYear(), 0, 1), importance: 'high' },
      { name: '春节', date: new Date(new Date().getFullYear(), 1, 10), importance: 'high' }, // 示例日期，实际每年不同
      { name: '清明节', date: new Date(new Date().getFullYear(), 3, 4), importance: 'medium' },
      { name: '劳动节', date: new Date(new Date().getFullYear(), 4, 1), importance: 'high' },
      { name: '端午节', date: new Date(new Date().getFullYear(), 5, 14), importance: 'medium' },
      { name: '中秋节', date: new Date(new Date().getFullYear(), 8, 15), importance: 'high' },
      { name: '国庆节', date: new Date(new Date().getFullYear(), 9, 1), importance: 'high' },
      { name: '圣诞节', date: new Date(new Date().getFullYear(), 11, 25), importance: 'low' },
    ];

    // 过滤出在指定日期范围内的节日
    return festivals.filter(festival => {
      const festivalDate = new Date(festival.date);
      return festivalDate >= startDate && festivalDate <= endDate;
    });
  };

  // 获取日历统计数据
  const getCalendarStats = async () => {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    
    const recentEvents = events.filter(event => {
      const eventDate = new Date(event.startDate);
      return eventDate >= thirtyDaysAgo && eventDate <= now;
    });
    
    const recentTasks = tasks.filter(task => {
      const taskDate = new Date(task.createdAt);
      return taskDate >= thirtyDaysAgo && taskDate <= now;
    });

    return {
      totalEvents: events.length,
      totalTasks: tasks.length,
      recentEvents: recentEvents.length,
      recentTasks: recentTasks.length,
      completedTasks: recentTasks.filter(task => task.status === 'completed').length,
      pendingTasks: recentTasks.filter(task => task.status === 'pending').length,
      eventsByCategory: recentEvents.reduce((acc, event) => {
        const category = event.category || '其他';
        acc[category] = (acc[category] || 0) + 1;
        return acc;
      }, {}),
      tasksByPriority: recentTasks.reduce((acc, task) => {
        const priority = task.priority || 'medium';
        acc[priority] = (acc[priority] || 0) + 1;
        return acc;
      }, {})
    };
  };

  // 生成AI洞察
  const generateAIInsights = async () => {
    try {
      const stats = await getCalendarStats();
      const prompt = `
        作为SOP智能系统的AI助手，请基于以下日历统计数据生成洞察：
        
        统计数据：
        ${JSON.stringify(stats, null, 2)}
        
        请提供：
        1. 时间管理效率分析
        2. 任务完成情况评估
        3. 未来一周的建议重点
        4. 需要关注的潜在问题
        
        以简洁、实用的方式返回，适合用于概览分析和智能提醒。
      `;

      const response = await callQwenModel(prompt, 'data-analyst');
      return response;
    } catch (error) {
      console.error('生成AI洞察失败:', error);
      return {
        efficiency: '数据不足，无法分析',
        completionRate: 0,
        suggestions: ['请添加更多日程数据以获得分析'],
        concerns: []
      };
    }
  };

  const resetState = async () => {
    // 清除所有日历事件
    const allEvents = calendarService.getAllEvents();
    for (const event of allEvents) {
      await calendarService.deleteEvent(event.id);
    }
    
    // 清除统一数据服务中的日历事件
    const unifiedDataService = (calendarService as any).unifiedDataService;
    if (unifiedDataService) {
      // 清除所有日历事件
      unifiedDataService.data.calendarEvents = [];
      
      // 清除所有与日历相关的任务
      unifiedDataService.data.tasks = unifiedDataService.data.tasks.filter((task: any) => !task.isCalendarEvent);
    }
    
    // 重置所有状态值
    setView({ type: 'month', date: new Date() });
    setSelectedDate(new Date());
    setEvents([]);
    setTasks([]);
    setShowEventModal(false);
    setShowTaskModal(false);
    setSelectedEvent(null);
    setShowEvents(true);
    setShowTasks(true);
    setFilter({ showTasks: true, showEvents: true });
  };

  const value: CalendarContextType = {
    view,
    setView,
    selectedDate,
    setSelectedDate,
    events,
    tasks,
    showEventModal,
    setShowEventModal,
    showTaskModal,
    setShowTaskModal,
    selectedEvent,
    setSelectedEvent,
    showEvents,
    setShowEvents,
    showTasks,
    setShowTasks,
    filter,
    setFilter,
    createEvent,
    updateEvent,
    deleteEvent,
    refreshData,
    syncTasksWithCalendar,
    resetState,
    getEventsForDate,
    getTasksForDate,
    getEventsForDateRange,
    getTasksForDateRange,
    getNearbyFestivals,
    getCalendarStats,
    generateAIInsights,
  };

  return (
    <CalendarContext.Provider value={value}>
      {children}
    </CalendarContext.Provider>
  );
};

// 辅助函数
function isSameDay(date1: Date, date2: Date): boolean {
  return date1.getFullYear() === date2.getFullYear() &&
         date1.getMonth() === date2.getMonth() &&
         date1.getDate() === date2.getDate();
}