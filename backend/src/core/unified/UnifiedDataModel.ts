// 统一数据模型

// 基础数据项接口
interface BaseItem {
  id: string;
  title: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  category: string;
  tags?: string[];
  userId: string;
}

// 课程状态类型
type CourseStatus = 'not-started' | 'in-progress' | 'completed';

// 出勤类型
type AttendanceType = 'present' | 'absent' | 'late';

// 课程模型
interface Course {
  id: string;
  name: string;
  totalHours: number;
  usedHours: number;
  remainingHours: number;
  status: CourseStatus;
  price: number;
  externalLink: string;
  teachingPlanId?: string;
  classProgressIds: string[];
  createdAt: number;
  updatedAt: number;
}

// 课程出勤记录模型
interface CourseAttendance {
  id: string;
  courseId: string;
  date: number;
  attendance: AttendanceType;
  hoursUsed: number;
  notes: string;
}

// 额外课时模型
interface ExtraCourseHour {
  id: string;
  courseId: string;
  date: number;
  hours: number;
  notes: string;
}

// 教学计划模型
interface TeachingPlan {
  id: string;
  course: string;
  courseId?: string;
  createdAt: number;
  updatedAt: number;
}

// 班级进度模型
interface ClassProgress {
  id: string;
  classId: string;
  progress: string;
  lastUpdated: number;
}

// 任务优先级类型
type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

// 任务状态类型
type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';

// 统一任务模型
interface Task extends BaseItem {
  // 任务特有字段
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null;
  estimatedTime: number; // 分钟
  actualTime: number; // 分钟
  completedAt: string | null;

  // 日历相关字段
  isCalendarEvent?: boolean;
  startDate?: string;
  endDate?: string;
  allDay?: boolean;
  color?: string;
  location?: string;
  attendees?: string[];
  reminderMinutes?: number;
  recurrence?: RecurrenceRule;

  // 层级结构字段
  parentId: string | null;
  isExpanded: boolean;
  level: number;
  progress: number;
  subtasks: Task[];

  // 番茄钟相关字段
  pomodoros: number; // 完成的番茄钟数量
  projectId: string | null;

  // 提醒设置
  reminders: Array<{ id: string; minutes: number; enabled: boolean }>;
  repeat: string | null;

  // 今日任务标记
  isToday?: boolean;
}

// 日历事件模型
interface CalendarEvent extends BaseItem {
  startDate: string;
  endDate: string;
  allDay: boolean;
  color: string;
  location?: string;
  attendees?: string[];
  reminderMinutes?: number;
  recurrence?: RecurrenceRule;
  relatedTaskId?: string;
}

// 重复规则
interface RecurrenceRule {
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval: number;
  daysOfWeek?: number[]; // 0-6, 0 is Sunday
  daysOfMonth?: number[]; // 1-31
  monthsOfYear?: number[]; // 1-12
  endDate?: string;
  occurrenceCount?: number;
}

// 番茄钟会话类型
type PomodoroMode = 'work' | 'shortBreak' | 'longBreak';

// 番茄钟会话模型
interface PomodoroSession {
  id: string;
  startTime: number; // 时间戳
  endTime: number; // 时间戳
  duration: number; // 秒
  mode: PomodoroMode;
  taskId: string | null;
  completed: boolean;
  notes?: string;
}

// 番茄钟设置模型
interface PomodoroSettings {
  workDuration: number; // 分钟
  shortBreak: number; // 分钟
  longBreak: number; // 分钟
  longBreakInterval: number; // 个番茄钟
  autoStartBreaks: boolean;
  autoStartWork: boolean;
  autoStartPomodoros: boolean;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  soundVolume: number;
}

// AI消息模型
export interface AIMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

// AI对话模型
export interface AIConversation {
  id: string;
  title: string;
  messages: AIMessage[];
  modelId: string | null;
  createdAt: string;
  updatedAt: string;
  context?: Record<string, any>;
  tags?: string[];
  isArchived: boolean;
  settings: {
    maxMessages: number;
    autoSave: boolean;
    enableHistory: boolean;
  };
}

// AI模型配置
export interface AIModel {
  id: string;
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
  createdAt: string;
}

// 统一数据容器
interface UnifiedData {
  tasks: Task[];
  calendarEvents: CalendarEvent[];
  pomodoroSessions: PomodoroSession[];
  pomodoroSettings: PomodoroSettings;
  // 课程管理相关数据
  courses: Course[];
  attendances: CourseAttendance[];
  extraHours: ExtraCourseHour[];
  teachingPlans: TeachingPlan[];
  classProgresses: ClassProgress[];
  // AI相关数据
  aiConversations?: Record<string, AIConversation>;
  aiModels?: Record<string, AIModel>;
  stats: {
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    inProgressTasks: number;
    overdueTasks: number;
    totalEvents: number;
    totalPomodoros: number;
    completedPomodoros: number;
    // 课程管理相关统计
    totalCourses: number;
    activeCourses: number;
    completedCourses: number;
    // AI相关统计
    totalConversations?: number;
    activeModels?: number;
  };
}

// 数据变更事件类型
type DataChangeEventType =
  | 'taskAdded'
  | 'taskUpdated'
  | 'taskDeleted'
  | 'eventAdded'
  | 'eventUpdated'
  | 'eventDeleted'
  | 'sessionAdded'
  | 'sessionUpdated'
  | 'sessionDeleted'
  | 'settingsUpdated'
  | 'dataSync'
  | 'courseAdded'
  | 'courseUpdated'
  | 'courseDeleted'
  | 'attendanceAdded'
  | 'attendanceUpdated'
  | 'attendanceDeleted'
  | 'extraHourAdded'
  | 'extraHourUpdated'
  | 'extraHourDeleted'
  | 'teachingPlanAdded'
  | 'teachingPlanUpdated'
  | 'teachingPlanDeleted'
  | 'classProgressAdded'
  | 'classProgressUpdated'
  | 'classProgressDeleted';

// 数据变更事件
interface DataChangeEvent {
  type: DataChangeEventType;
  data: any;
  timestamp: number;
}

// 事件监听器类型
type DataChangeListener = (event: DataChangeEvent) => void;

export type {
  BaseItem,
  Task,
  TaskPriority,
  TaskStatus,
  CalendarEvent,
  RecurrenceRule,
  PomodoroSession,
  PomodoroMode,
  PomodoroSettings,
  UnifiedData,
  DataChangeEventType,
  DataChangeEvent,
  DataChangeListener,
  // 课程管理相关类型
  Course,
  CourseStatus,
  CourseAttendance,
  AttendanceType,
  ExtraCourseHour,
  TeachingPlan,
  ClassProgress,
};

export { AIMessage, AIConversation, AIModel };

// 需要同步的完整数据类型列表
export const SYNCABLE_DATA_TYPES = [
  // 任务管理
  'tasks',
  // 日历管理
  'calendarEvents',
  // 番茄钟
  'pomodoroSessions',
  'pomodoroSettings',
  // 课程管理
  'courses',
  'attendances',
  'extraHours',
  'teachingPlans',
  'classProgresses',
  // AI功能
  'aiConversations',
  'aiModels',
  // 统计数据
  'stats',
] as const;

export type SyncableDataType = typeof SYNCABLE_DATA_TYPES[number];

// 额外需要同步的localforage键（非Zustand存储）
export const SYNCABLE_STORAGE_KEYS = [
  'sop-emotion-records',
  'fitnessProfile',
  'weightRecords',
  'workoutPlans',
  'workoutLogs',
  'mealLogs',
  'socialContacts',
  'socialGroups',
  'gifts',
  'financialAccounts',
  'financialTransactions',
  'assets',
  'pomodoro_detailed_analytics',
  'ai_conversation_history',
  'sop-journal',
  'sop-readingmanagement',
  'sop-creativeinspiration',
  'sop-lifemap',
  'settingItems',
  'wishlistItems',
] as const;

export type SyncableStorageKey = typeof SYNCABLE_STORAGE_KEYS[number];

// 所有需要同步的完整键列表
export const ALL_SYNCABLE_KEYS = [
  ...SYNCABLE_DATA_TYPES,
  ...SYNCABLE_STORAGE_KEYS,
] as const;

export type AllSyncableKey = typeof ALL_SYNCABLE_KEYS[number];
