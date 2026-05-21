import Dexie, { Table } from 'dexie';

export interface Task {
  id?: number;
  uuid: string;
  title: string;
  description?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  dueDate: string | null;
  estimatedTime: number;
  actualTime: number;
  completedAt: string | null;
  isCalendarEvent: boolean;
  startDate?: string;
  endDate?: string;
  allDay: boolean;
  color?: string;
  location?: string;
  reminderMinutes?: number;
  parentId: string | null;
  isExpanded: boolean;
  level: number;
  progress: number;
  projectId: string | null;
  createdAt: string;
  updatedAt: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface CalendarEvent {
  id?: number;
  uuid: string;
  title: string;
  description?: string;
  startDate: string;
  endDate: string;
  allDay: boolean;
  color: string;
  location?: string;
  reminderMinutes?: number;
  relatedTaskId?: string;
  createdAt: string;
  updatedAt: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface PomodoroSession {
  id?: number;
  uuid: string;
  startTime: number;
  endTime: number;
  duration: number;
  mode: 'work' | 'shortBreak' | 'longBreak';
  taskId: string | null;
  completed: boolean;
  notes?: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface PomodoroSettings {
  id?: number;
  key: string;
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
  syncedAt?: number;
}

export interface Course {
  id?: number;
  uuid: string;
  name: string;
  totalHours: number;
  usedHours: number;
  remainingHours: number;
  status: 'not-started' | 'in-progress' | 'completed';
  price: number;
  externalLink: string;
  teachingPlanId?: string;
  classProgressIds: string[];
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface CourseAttendance {
  id?: number;
  uuid: string;
  courseId: string;
  date: number;
  attendance: 'present' | 'absent' | 'late';
  hoursUsed: number;
  notes: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface ExtraCourseHour {
  id?: number;
  uuid: string;
  courseId: string;
  date: number;
  hours: number;
  notes: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface TeachingPlan {
  id?: number;
  uuid: string;
  course: string;
  courseId?: string;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface ClassProgress {
  id?: number;
  uuid: string;
  classId: string;
  progress: string;
  lastUpdated: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface EmotionRecord {
  id?: number;
  uuid: string;
  date: number;
  mood: number;
  tags: string[];
  note?: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface Habit {
  id?: number;
  uuid: string;
  name: string;
  description?: string;
  frequency: string;
  reminderTime?: string;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface HabitLog {
  id?: number;
  uuid: string;
  habitId: string;
  date: number;
  completed: boolean;
  note?: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface FinancialAccount {
  id?: number;
  uuid: string;
  name: string;
  type: string;
  balance: number;
  currency: string;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface FinancialTransaction {
  id?: number;
  uuid: string;
  accountId: string;
  amount: number;
  type: 'income' | 'expense' | 'transfer';
  category: string;
  date: number;
  note?: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface Asset {
  id?: number;
  uuid: string;
  name: string;
  type: string;
  value: number;
  purchaseDate?: number;
  note?: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface SocialContact {
  id?: number;
  uuid: string;
  name: string;
  relationship: string;
  birthday?: number;
  contactInfo?: string;
  notes?: string;
  lastContactDate?: number;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface SocialGroup {
  id?: number;
  uuid: string;
  name: string;
  description?: string;
  memberIds: string[];
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface Gift {
  id?: number;
  uuid: string;
  contactId?: string;
  name: string;
  occasion: string;
  budget?: number;
  status: 'planning' | 'purchased' | 'given';
  purchasedDate?: number;
  givenDate?: number;
  note?: string;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface JournalEntry {
  id?: number;
  uuid: string;
  date: number;
  title?: string;
  content: string;
  tags: string[];
  mood?: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface ReadingItem {
  id?: number;
  uuid: string;
  title: string;
  author: string;
  type: 'book' | 'article' | 'course' | 'video';
  status: 'reading' | 'completed' | 'paused';
  progress: number;
  rating?: number;
  notes?: string;
  startedDate?: number;
  completedDate?: number;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface CreativeInspiration {
  id?: number;
  uuid: string;
  title: string;
  description: string;
  tags: string[];
  source?: string;
  implemented: boolean;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface LifeMapNode {
  id?: number;
  uuid: string;
  title: string;
  description?: string;
  year: number;
  category: string;
  x?: number;
  y?: number;
  color?: string;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface WishlistItem {
  id?: number;
  uuid: string;
  name: string;
  description?: string;
  price?: number;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'purchased' | 'archived';
  purchaseUrl?: string;
  purchasedDate?: number;
  note?: string;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface SettingItem {
  id?: number;
  key: string;
  value: string;
  category: string;
  updatedAt: number;
  syncedAt?: number;
  deleted?: boolean;
}

export interface AICConversation {
  id?: number;
  uuid: string;
  title: string;
  messages: string;
  modelId: string | null;
  createdAt: string;
  updatedAt: string;
  context?: string;
  tags: string[];
  isArchived: boolean;
  maxMessages: number;
  autoSave: boolean;
  enableHistory: boolean;
  syncedAt?: number;
  deleted: boolean;
}

export interface AIModel {
  id?: number;
  uuid: string;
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
  syncedAt?: number;
  deleted: boolean;
}

export interface FitnessProfile {
  id?: number;
  key: string;
  age?: number;
  gender?: string;
  height?: number;
  activityLevel?: string;
  goal?: string;
  syncedAt?: number;
}

export interface User {
  id?: number;
  uuid: string;
  username: string;
  email?: string;
  passwordHash: string;
  roles: string[];
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
}

export interface WeightRecord {
  id?: number;
  uuid: string;
  date: number;
  weight: number;
  note?: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface WorkoutPlan {
  id?: number;
  uuid: string;
  name: string;
  description?: string;
  exercises: string;
  schedule: string;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface WorkoutLog {
  id?: number;
  uuid: string;
  planId?: string;
  date: number;
  duration: number;
  exercises: string;
  calories?: number;
  note?: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface MealLog {
  id?: number;
  uuid: string;
  date: number;
  type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  foods: string;
  calories?: number;
  note?: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface HabitDefinition {
  id?: number;
  uuid: string;
  name: string;
  category: string;
  description?: string;
  definitionId?: string;
  backupPlan?: string;
  minimumDays: number;
  createdAt: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface DailyHabit {
  id?: number;
  uuid: string;
  date: string;
  habitId: string;
  completed: boolean;
  notes?: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface HabitGoal {
  id?: number;
  uuid: string;
  title: string;
  motivation: string;
  period: number;
  status: 'not-started' | 'in-progress' | 'completed' | 'cancelled';
  reward?: string;
  keyResults: Array<{
    id: string;
    title: string;
    status: 'not-started' | 'in-progress' | 'completed';
    targetValue: number;
    actualValue: number;
  }>;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface HealthRecord {
  id?: number;
  uuid: string;
  type: 'weight' | 'height' | 'exercise' | 'diet' | 'sleep' | 'mood';
  value: number;
  unit: string;
  date: number;
  notes?: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface CreativeProject {
  id?: number;
  uuid: string;
  title: string;
  description: string;
  category: string;
  status: 'not-started' | 'in-progress' | 'completed' | 'paused' | 'cancelled';
  progress: number;
  startDate?: number;
  targetDate?: number;
  completedDate?: number;
  tags: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface HistoricalPerson {
  id?: number;
  uuid: string;
  name: string;
  birthYear: number;
  deathYear?: number;
  nationality: string;
  events: string;
  notes: string;
  recentlyReading: boolean;
  tags: string;
  avatarUrl?: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface HistoricalEvent {
  id?: number;
  uuid: string;
  name: string;
  date: number;
  location: string;
  modernCountry: string;
  historicalCountry: string;
  city: string;
  people: string;
  description: string;
  sources: string;
  isFavorite: boolean;
  syncedAt?: number;
  deleted: boolean;
}

export interface HistoricalDocument {
  id?: number;
  uuid: string;
  title: string;
  author: string;
  historicalCountry: string;
  coverUrl?: string;
  isFavorite: boolean;
  readDate?: number;
  notes: string;
  relatedEvents: string;
  relatedPeople: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface LearningTask {
  id?: number;
  uuid: string;
  title: string;
  priority: 1 | 2 | 3;
  status: 'want-to-do' | 'in-progress' | 'completed';
  lastEdited: number;
  deadline?: number;
  resources: string; // JSON serialized LearningResource[]
  notes: string;
  tags: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface LearningResource {
  id?: number;
  uuid: string;
  title: string;
  type: 'video' | 'article' | 'course' | 'book' | 'other';
  url: string;
  status: 'not-started' | 'in-progress' | 'completed';
  progress: number;
  platform: 'bilibili' | 'youtube' | 'udemy' | 'coursera' | 'other';
  keywords: string;
  summary: string;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  syncedAt?: number;
  deleted: boolean;
}

export interface HappyActivity {
  id?: number;
  uuid: string;
  title: string;
  category: 'experience' | 'skill' | 'relationship' | 'health' | 'energy' | 'learning' | 'finance' | 'entertainment';
  energyValue: number;
  completed: boolean;
  completedDate?: number;
  photos: string; // JSON array
  notes: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface InBoxItem {
  id?: number;
  uuid: string;
  title: string;
  tags: string;
  domain: string;
  createdAt: number;
  updatedAt: number;
  category: string;
  content: string;
  type: 'field' | 'idea' | 'note';
  relatedItems: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface CreativeIdea {
  id?: number;
  uuid: string;
  title: string;
  description: string;
  status: 'not-started' | 'in-progress' | 'completed' | 'archived';
  priority: 'low' | 'medium' | 'high';
  domain: 'business' | 'hobby' | 'family' | 'personal' | 'finance' | 'other';
  implementationPlan: string;
  goals: string;
  createdAt: number;
  updatedAt: number;
  tags: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface FutureLetter {
  id?: number;
  uuid: string;
  title: string;
  content: string;
  createdAt: number;
  openDate: number;
  status: 'locked' | 'opened';
  type: 'goal' | 'reflection' | 'time-capsule' | 'encouragement' | 'memorial';
  tags: string;
  syncedAt?: number;
  deleted: boolean;
}

export interface Recipe {
  id?: number;
  uuid: string;
  name: string;
  category: 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'drink';
  cuisine: 'chinese' | 'western' | 'japanese' | 'korean' | 'italian' | 'other';
  difficulty: 'easy' | 'medium' | 'hard';
  rating: number;
  ingredients: string; // JSON array
  steps: string; // JSON array
  cookingTime: number;
  servings: number;
  photos: string; // JSON array
  notes: string;
  tags: string;
  createdAt: number;
  updatedAt: number;
  sourceUrl: string;
  nutrition: string; // JSON object
  syncedAt?: number;
  deleted: boolean;
}

export interface SyncHistory {
  id?: number;
  timestamp: number;
  type: string;
  direction: 'push' | 'pull';
  itemsCount: number;
  success: boolean;
  error?: string;
}

export class SOPDatabase extends Dexie {
  tasks!: Table<Task>;
  calendarEvents!: Table<CalendarEvent>;
  pomodoroSessions!: Table<PomodoroSession>;
  pomodoroSettings!: Table<PomodoroSettings>;
  courses!: Table<Course>;
  attendances!: Table<CourseAttendance>;
  extraHours!: Table<ExtraCourseHour>;
  teachingPlans!: Table<TeachingPlan>;
  classProgresses!: Table<ClassProgress>;
  emotionRecords!: Table<EmotionRecord>;
  habits!: Table<Habit>;
  habitLogs!: Table<HabitLog>;
  financialAccounts!: Table<FinancialAccount>;
  financialTransactions!: Table<FinancialTransaction>;
  assets!: Table<Asset>;
  socialContacts!: Table<SocialContact>;
  socialGroups!: Table<SocialGroup>;
  gifts!: Table<Gift>;
  journalEntries!: Table<JournalEntry>;
  readingItems!: Table<ReadingItem>;
  creativeInspirations!: Table<CreativeInspiration>;
  lifeMapNodes!: Table<LifeMapNode>;
  wishlistItems!: Table<WishlistItem>;
  settingItems!: Table<SettingItem>;
  aiConversations!: Table<AICConversation>;
  aiModels!: Table<AIModel>;
  fitnessProfiles!: Table<FitnessProfile>;
  users!: Table<User>;
  weightRecords!: Table<WeightRecord>;
  workoutPlans!: Table<WorkoutPlan>;
  workoutLogs!: Table<WorkoutLog>;
  mealLogs!: Table<MealLog>;
  syncHistory!: Table<SyncHistory>;

  // 新增的表
  learningTasks!: Table<LearningTask>;
  learningResources!: Table<LearningResource>;
  happyActivities!: Table<HappyActivity>;
  inboxItems!: Table<InBoxItem>;
  creativeIdeas!: Table<CreativeIdea>;
  futureLetters!: Table<FutureLetter>;
  recipes!: Table<Recipe>;
  habitDefinitions!: Table<HabitDefinition>;
  dailyHabits!: Table<DailyHabit>;
  habitGoals!: Table<HabitGoal>;
  healthRecords!: Table<HealthRecord>;
  creativeProjects!: Table<CreativeProject>;
  historicalPeople!: Table<HistoricalPerson>;
  historicalEvents!: Table<HistoricalEvent>;
  historicalDocuments!: Table<HistoricalDocument>;

  constructor() {
    super('SOPDatabase');
    this.version(1).stores({
      // 只保留查询必需的索引，大幅提升性能
      tasks: '++id, &uuid, status, syncedAt, deleted',  // 添加 syncedAt 和 deleted 索引
      calendarEvents: '++id, &uuid, startDate, syncedAt, deleted',  // 添加 syncedAt 和 deleted 索引
      pomodoroSessions: '++id, &uuid, taskId, startTime',
      pomodoroSettings: 'id, &key',
      courses: '++id, &uuid',
      attendances: '++id, &uuid, courseId',
      extraHours: '++id, &uuid, courseId',
      teachingPlans: '++id, &uuid',
      classProgresses: '++id, &uuid',
      emotionRecords: '++id, &uuid, date',
      habits: '++id, &uuid',
      habitLogs: '++id, &uuid, habitId, date',
      financialAccounts: '++id, &uuid',
      financialTransactions: '++id, &uuid, accountId',
      assets: '++id, &uuid',
      socialContacts: '++id, &uuid',
      socialGroups: '++id, &uuid',
      gifts: '++id, &uuid',
      journalEntries: '++id, &uuid, date',
      readingItems: '++id, &uuid',
      creativeInspirations: '++id, &uuid',
      lifeMapNodes: '++id, &uuid',
      wishlistItems: '++id, &uuid',
      settingItems: 'id, &key',
      aiConversations: '++id, &uuid, createdAt',
      aiModels: '++id, &uuid',
      fitnessProfiles: 'id, &key',
      users: '++id, &uuid, username',
      weightRecords: '++id, &uuid, date',
      workoutPlans: '++id, &uuid',
      workoutLogs: '++id, &uuid, date',
      mealLogs: '++id, &uuid, date',
      syncHistory: '++id, timestamp',

      // 新增的表 - 精简索引
      learningTasks: '++id, &uuid, status',
      learningResources: '++id, &uuid, type',
      happyActivities: '++id, &uuid, completed',
      inboxItems: '++id, &uuid, category',
      creativeIdeas: '++id, &uuid, status',
      futureLetters: '++id, &uuid, status',
      recipes: '++id, &uuid',
      habitDefinitions: '++id, &uuid',
      dailyHabits: '++id, &uuid, date',
      habitGoals: '++id, &uuid, status',
      healthRecords: '++id, &uuid, type',
      creativeProjects: '++id, &uuid, status',
      historicalPeople: '++id, &uuid',
      historicalEvents: '++id, &uuid',
      historicalDocuments: '++id, &uuid',
    });
  }
}

export const db = new SOPDatabase();

let initialized = false;

export async function ensureInitialized(): Promise<void> {
  if (initialized) return;
  initialized = true;
}

if (typeof window !== 'undefined') {
  (window as any).db = db;
}

// 批量操作优化方法
export async function bulkAddTasks(tasks: Task[]): Promise<number[]> {
  if (tasks.length === 0) return [];
  const start = performance.now();
  const ids = await db.tasks.bulkAdd(tasks);
  console.log(`[DB] bulkAddTasks: ${tasks.length} 条任务，耗时 ${(performance.now() - start).toFixed(2)}ms`);
  return ids;
}

export async function bulkUpdateTasks(updates: Array<{ id: number; changes: Partial<Task> }>): Promise<void> {
  if (updates.length === 0) return;
  const start = performance.now();
  await db.transaction('rw', db.tasks, async () => {
    for (const { id, changes } of updates) {
      await db.tasks.update(id, changes);
    }
  });
  console.log(`[DB] bulkUpdateTasks: ${updates.length} 条任务，耗时 ${(performance.now() - start).toFixed(2)}ms`);
}

export async function bulkDeleteTasks(ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  const start = performance.now();
  await db.tasks.bulkDelete(ids);
  console.log(`[DB] bulkDeleteTasks: ${ids.length} 条任务，耗时 ${(performance.now() - start).toFixed(2)}ms`);
}

export async function bulkAddEvents(events: CalendarEvent[]): Promise<number[]> {
  if (events.length === 0) return [];
  const start = performance.now();
  const ids = await db.calendarEvents.bulkAdd(events);
  console.log(`[DB] bulkAddEvents: ${events.length} 条事件，耗时 ${(performance.now() - start).toFixed(2)}ms`);
  return ids;
}

export async function bulkUpdateEvents(updates: Array<{ id: number; changes: Partial<CalendarEvent> }>): Promise<void> {
  if (updates.length === 0) return;
  const start = performance.now();
  await db.transaction('rw', db.calendarEvents, async () => {
    for (const { id, changes } of updates) {
      await db.calendarEvents.update(id, changes);
    }
  });
  console.log(`[DB] bulkUpdateEvents: ${updates.length} 条事件，耗时 ${(performance.now() - start).toFixed(2)}ms`);
}

export async function getAllTasks(): Promise<Task[]> {
  const start = performance.now();
  const tasks = await db.tasks.toArray();
  console.log(`[DB] getAllTasks: ${tasks.length} 条任务，耗时 ${(performance.now() - start).toFixed(2)}ms`);
  return tasks;
}

export async function getAllEvents(): Promise<CalendarEvent[]> {
  const start = performance.now();
  const events = await db.calendarEvents.toArray();
  console.log(`[DB] getAllEvents: ${events.length} 条事件，耗时 ${(performance.now() - start).toFixed(2)}ms`);
  return events;
}

export async function clearAllData(): Promise<void> {
  const start = performance.now();
  await db.transaction('rw', 
    db.tasks, db.calendarEvents, db.pomodoroSessions, db.pomodoroSettings,
    db.courses, db.attendances, db.extraHours, db.teachingPlans, db.classProgresses,
    db.emotionRecords, db.habits, db.habitLogs, db.financialAccounts, db.financialTransactions,
    db.assets, db.socialContacts, db.socialGroups, db.gifts, db.journalEntries,
    db.readingItems, db.creativeInspirations, db.lifeMapNodes, db.wishlistItems,
    db.settingItems, db.aiConversations, db.aiModels, db.fitnessProfiles, db.users,
    db.weightRecords, db.workoutPlans, db.workoutLogs, db.mealLogs, db.syncHistory,
    db.learningTasks, db.learningResources, db.happyActivities, db.inboxItems,
    db.creativeIdeas, db.futureLetters, db.recipes, db.habitDefinitions, db.dailyHabits,
    db.habitGoals, db.healthRecords, db.creativeProjects, db.historicalPeople,
    db.historicalEvents, db.historicalDocuments,
    async () => {
      await db.tasks.clear();
      await db.calendarEvents.clear();
      await db.pomodoroSessions.clear();
      await db.pomodoroSettings.clear();
      await db.courses.clear();
      await db.attendances.clear();
      await db.extraHours.clear();
      await db.teachingPlans.clear();
      await db.classProgresses.clear();
      await db.emotionRecords.clear();
      await db.habits.clear();
      await db.habitLogs.clear();
      await db.financialAccounts.clear();
      await db.financialTransactions.clear();
      await db.assets.clear();
      await db.socialContacts.clear();
      await db.socialGroups.clear();
      await db.gifts.clear();
      await db.journalEntries.clear();
      await db.readingItems.clear();
      await db.creativeInspirations.clear();
      await db.lifeMapNodes.clear();
      await db.wishlistItems.clear();
      await db.settingItems.clear();
      await db.aiConversations.clear();
      await db.aiModels.clear();
      await db.fitnessProfiles.clear();
      await db.users.clear();
      await db.weightRecords.clear();
      await db.workoutPlans.clear();
      await db.workoutLogs.clear();
      await db.mealLogs.clear();
      await db.syncHistory.clear();
      await db.learningTasks.clear();
      await db.learningResources.clear();
      await db.happyActivities.clear();
      await db.inboxItems.clear();
      await db.creativeIdeas.clear();
      await db.futureLetters.clear();
      await db.recipes.clear();
      await db.habitDefinitions.clear();
      await db.dailyHabits.clear();
      await db.habitGoals.clear();
      await db.healthRecords.clear();
      await db.creativeProjects.clear();
      await db.historicalPeople.clear();
      await db.historicalEvents.clear();
      await db.historicalDocuments.clear();
    }
  );
  console.log(`[DB] clearAllData: 耗时 ${(performance.now() - start).toFixed(2)}ms`);
}
