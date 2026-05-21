import { BaseDataItem } from './types';
import { 
  Task as LegacyTask, 
  CalendarEvent as LegacyCalendarEvent, 
  PomodoroSession as LegacyPomodoroSession, 
  PomodoroSettings as LegacyPomodoroSettings, 
  Course as LegacyCourse, 
  CourseAttendance as LegacyCourseAttendance, 
  ExtraCourseHour as LegacyExtraCourseHour, 
  TeachingPlan as LegacyTeachingPlan, 
  ClassProgress as LegacyClassProgress 
} from '../unified/UnifiedDataModel';

// 扩展现有模型以符合新的BaseDataItem接口

export interface Task extends BaseDataItem {
  title: string;
  description?: string;
  category: string;
  userId: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  dueDate: string | null;
  estimatedTime: number;
  actualTime: number;
  completedAt: string | null;
  isCalendarEvent?: boolean;
  startDate?: string;
  endDate?: string;
  allDay?: boolean;
  color?: string;
  location?: string;
  attendees?: string[];
  reminderMinutes?: number;
  recurrence?: {
    frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
    interval: number;
    daysOfWeek?: number[];
    daysOfMonth?: number[];
    monthsOfYear?: number[];
    endDate?: string;
    occurrenceCount?: number;
  };
  parentId: string | null;
  isExpanded: boolean;
  level: number;
  progress: number;
  subtasks: Task[];
  pomodoros: number;
  projectId: string | null;
  reminders: Array<{ id: string; minutes: number; enabled: boolean }>;
  repeat: string | null;
  isToday?: boolean;
  tags?: string[];
}

export interface CalendarEvent extends BaseDataItem {
  title: string;
  description?: string;
  category: string;
  userId: string;
  startDate: string;
  endDate: string;
  allDay: boolean;
  color: string;
  location?: string;
  attendees?: string[];
  reminderMinutes?: number;
  recurrence?: {
    frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
    interval: number;
    daysOfWeek?: number[];
    daysOfMonth?: number[];
    monthsOfYear?: number[];
    endDate?: string;
    occurrenceCount?: number;
  };
  relatedTaskId?: string;
}

export interface PomodoroSession extends BaseDataItem {
  startTime: number;
  endTime: number;
  duration: number;
  mode: 'work' | 'shortBreak' | 'longBreak';
  taskId: string | null;
  completed: boolean;
  notes?: string;
}

export interface PomodoroSettings extends BaseDataItem {
  workDuration: number;
  shortBreak: number;
  longBreak: number;
  longBreakInterval: number;
  autoStartBreaks: boolean;
  autoStartWork: boolean;
  autoStartPomodoros: boolean;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  soundVolume: number;
}

export interface Course extends BaseDataItem {
  name: string;
  totalHours: number;
  usedHours: number;
  remainingHours: number;
  status: 'not-started' | 'in-progress' | 'completed';
  price: number;
  externalLink: string;
  teachingPlanId?: string;
  classProgressIds: string[];
}

export interface CourseAttendance extends BaseDataItem {
  courseId: string;
  date: number;
  attendance: 'present' | 'absent' | 'late';
  hoursUsed: number;
  notes: string;
}

export interface ExtraCourseHour extends BaseDataItem {
  courseId: string;
  date: number;
  hours: number;
  notes: string;
}

export interface TeachingPlan extends BaseDataItem {
  course: string;
  courseId?: string;
}

export interface ClassProgress extends BaseDataItem {
  classId: string;
  progress: string;
  lastUpdated: number;
}

export interface AIMessage extends BaseDataItem {
  role: 'user' | 'assistant' | 'system';
  content: string;
  conversationId: string;
}

export interface AIConversation extends BaseDataItem {
  title: string;
  messages: string[]; // 存储消息ID数组
  modelId: string | null;
  context?: any;
  isArchived: boolean;
  settings: {
    maxMessages: number;
    autoSave: boolean;
    enableHistory: boolean;
  };
}

export interface AIModel extends BaseDataItem {
  name: string;
  type: string;
  endpoint: string;
  modelName: string;
  description?: string;
  maxTokens: number;
  temperature: number;
  systemPrompt?: string;
  isDefault: boolean;
  capabilities: string[];
}

// 数据转换函数：将旧模型转换为新模型
export const convertLegacyTaskToNew = (legacy: LegacyTask): Task => {
  return {
    id: legacy.id,
    type: 'task',
    createdAt: legacy.createdAt,
    updatedAt: legacy.updatedAt,
    version: 1,
    title: legacy.title,
    description: legacy.description,
    category: legacy.category,
    userId: legacy.userId,
    priority: legacy.priority,
    status: legacy.status,
    dueDate: legacy.dueDate,
    estimatedTime: legacy.estimatedTime,
    actualTime: legacy.actualTime,
    completedAt: legacy.completedAt,
    isCalendarEvent: legacy.isCalendarEvent,
    startDate: legacy.startDate,
    endDate: legacy.endDate,
    allDay: legacy.allDay,
    color: legacy.color,
    location: legacy.location,
    attendees: legacy.attendees,
    reminderMinutes: legacy.reminderMinutes,
    recurrence: legacy.recurrence,
    parentId: legacy.parentId,
    isExpanded: legacy.isExpanded,
    level: legacy.level,
    progress: legacy.progress,
    subtasks: legacy.subtasks.map(convertLegacyTaskToNew),
    pomodoros: legacy.pomodoros,
    projectId: legacy.projectId,
    reminders: legacy.reminders,
    repeat: legacy.repeat,
    isToday: legacy.isToday,
    tags: legacy.tags
  };
};

// 其他转换函数可以根据需要添加
