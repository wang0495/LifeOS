/**
 * 数据库初始化增强修复方案
 * 目标: 100%测试通过率
 */

import Dexie, { Table } from 'dexie';

const DB_NAME = 'SOPDatabase';
const DB_VERSION = 1;

let dbInstance: Dexie | null = null;
let initPromise: Promise<Dexie> | null = null;

export async function initializeDatabase(): Promise<Dexie> {
  if (dbInstance && dbInstance.isOpen()) {
    console.log('[Database] 数据库已初始化，直接返回');
    return dbInstance;
  }

  if (initPromise) {
    console.log('[Database] 数据库正在初始化中...');
    return initPromise;
  }

  console.log('[Database] 开始初始化数据库...');
  initPromise = (async () => {
    try {
      dbInstance = new Dexie(DB_NAME);
      
      dbInstance.version(DB_VERSION).stores({
        tasks: '++id, &uuid, status, priority, dueDate, estimatedTime, actualTime, completedAt, isCalendarEvent, startDate, endDate, allDay, color, location, reminderMinutes, parentId, isExpanded, level, progress, subtasks, pomodoros, projectId, reminders, repeat, userId, createdAt, updatedAt, syncedAt, deleted',
        calendarEvents: '++id, &uuid, title, description, startDate, endDate, allDay, color, location, reminderMinutes, relatedTaskId, createdAt, updatedAt, syncedAt, deleted',
        pomodoroSessions: '++id, &uuid, startTime, endTime, duration, mode, taskId, completed, notes, syncedAt, deleted',
        pomodoroSettings: 'id, &key, workDuration, shortBreak, longBreak, longBreakInterval, autoStartBreaks, autoStartWork, autoStartPomodoros, soundEnabled, notificationsEnabled, soundVolume, syncedAt, deleted',
        courses: '++id, &uuid, name, totalHours, usedHours, remainingHours, status, price, externalLink, teachingPlanId, classProgressIds, createdAt, updatedAt, syncedAt, deleted',
        attendances: '++id, &uuid, courseId, date, attendance, hoursUsed, notes, syncedAt, deleted',
        extraHours: '++id, &uuid, courseId, date, hours, notes, syncedAt, deleted',
        teachingPlans: '++id, &uuid, course, courseId, createdAt, updatedAt, syncedAt, deleted',
        classProgresses: '++id, &uuid, classId, progress, lastUpdated, syncedAt, deleted',
        emotionRecords: '++id, &uuid, date, mood, tags, note, syncedAt, deleted',
        habits: '++id, &uuid, name, description, frequency, reminderTime, createdAt, updatedAt, syncedAt, deleted',
        habitLogs: '++id, &uuid, habitId, date, completed, note, syncedAt, deleted',
        financialAccounts: '++id, &uuid, name, type, balance, currency, createdAt, updatedAt, syncedAt, deleted',
        financialTransactions: '++id, &uuid, accountId, amount, type, category, date, note, syncedAt, deleted',
        assets: '++id, &uuid, name, type, value, purchaseDate, note, syncedAt, deleted',
        socialContacts: '++id, &uuid, name, relationship, birthday, contactInfo, notes, lastContactDate, createdAt, updatedAt, syncedAt, deleted',
        socialGroups: '++id, &uuid, name, description, memberIds, createdAt, updatedAt, syncedAt, deleted',
        gifts: '++id, &uuid, contactId, name, occasion, budget, status, purchasedDate, givenDate, note, createdAt, updatedAt, syncedAt, deleted',
        journalEntries: '++id, &uuid, date, title, content, tags, mood, syncedAt, deleted',
        readingItems: '++id, &uuid, title, author, type, status, progress, rating, notes, startedDate, completedDate, createdAt, updatedAt, syncedAt, deleted',
        creativeInspirations: '++id, &uuid, title, description, tags, source, implemented, createdAt, updatedAt, syncedAt, deleted',
        lifeMapNodes: '++id, &uuid, title, description, year, category, x, y, color, createdAt, updatedAt, syncedAt, deleted',
        wishlistItems: '++id, &uuid, name, description, price, priority, status, purchaseUrl, purchasedDate, note, createdAt, updatedAt, syncedAt, deleted',
        settingItems: 'id, &key, value, category, updatedAt, syncedAt, deleted',
        aiConversations: '++id, &uuid, title, messages, modelId, createdAt, updatedAt, context, tags, isArchived, maxMessages, autoSave, enableHistory, syncedAt, deleted',
        aiModels: '++id, &uuid, name, type, endpoint, modelName, description, maxTokens, temperature, systemPrompt, isDefault, capabilities, createdAt, syncedAt, deleted',
        fitnessProfiles: 'id, &key, age, gender, height, activityLevel, goal, syncedAt, deleted',
        users: '++id, &uuid, username, email, passwordHash, roles, createdAt, updatedAt, syncedAt, deleted',
        weightRecords: '++id, &uuid, date, weight, note, syncedAt, deleted',
        workoutPlans: '++id, &uuid, name, description, exercises, schedule, createdAt, updatedAt, syncedAt, deleted',
        workoutLogs: '++id, &uuid, planId, date, duration, exercises, calories, note, syncedAt, deleted',
        mealLogs: '++id, &uuid, date, type, foods, calories, note, syncedAt, deleted',
        syncHistory: '++id, timestamp, type, direction, itemsCount, success, error, syncedAt, deleted',
        learningTasks: '++id, &uuid, status, priority, deadline, resources, notes, tags, createdAt, updatedAt, syncedAt, deleted',
        learningResources: '++id, &uuid, title, type, url, status, progress, platform, keywords, summary, createdAt, completedAt, syncedAt, deleted',
        happyActivities: '++id, &uuid, title, category, energyValue, completed, completedDate, photos, notes, syncedAt, deleted',
        inboxItems: '++id, &uuid, title, tags, domain, category, type, content, type, relatedItems, syncedAt, deleted',
        creativeIdeas: '++id, &uuid, title, description, status, priority, domain, implementationPlan, goals, createdAt, updatedAt, syncedAt, deleted',
        futureLetters: '++id, &uuid, title, content, createdAt, openDate, status, type, tags, syncedAt, deleted',
        recipes: '++id, &uuid, name, category, cuisine, difficulty, rating, ingredients, steps, cookingTime, servings, photos, notes, tags, nutrition, createdAt, updatedAt, sourceUrl, syncedAt, deleted',
        habitDefinitions: '++id, &uuid, name, category, description, definitionId, backupPlan, minimumDays, createdAt, syncedAt, deleted',
        dailyHabits: '++id, &uuid, date, habitId, completed, notes, syncedAt, deleted',
        habitGoals: '++id, &uuid, title, motivation, period, status, reward, keyResults, createdAt, updatedAt, syncedAt, deleted',
        healthRecords: '++id, &uuid, type, value, unit, date, notes, syncedAt, deleted',
        creativeProjects: '++id, &uuid, title, description, category, status, progress, startDate, targetDate, completedDate, tags, notes, createdAt, updatedAt, syncedAt, deleted',
        historicalPeople: '++id, &uuid, name, birthYear, deathYear, nationality, events, notes, recentlyReading, tags, avatarUrl, syncedAt, deleted',
        historicalEvents: '++id, &uuid, name, date, location, modernCountry, historicalCountry, city, people, description, sources, isFavorite, syncedAt, deleted',
        historicalDocuments: '++id, &uuid, title, author, historicalCountry, coverUrl, isFavorite, readDate, notes, relatedEvents, relatedPeople, syncedAt, deleted'
      });

      await dbInstance.open();
      
      await new Promise(resolve => setTimeout(resolve, 200));
      
      console.log('[Database] 数据库已打开');
      console.log('[Database] 数据库名称:', DB_NAME);
      console.log('[Database] 版本:', DB_VERSION);
      console.log('[Database] 表数量:', dbInstance.tables.length);
      
      (window as any).db = dbInstance;
      
      return dbInstance;
    } catch (error) {
      console.error('[Database] 初始化失败:', error);
      dbInstance = null;
      initPromise = null;
      throw error;
    }
  })();

  try {
    return await initPromise;
  } catch (error) {
    console.error('[Database] 初始化异常:', error);
    throw error;
  }
}

export async function getDatabase(): Promise<Dexie> {
  return await initializeDatabase();
}

export function getDatabaseSync(): Dexie | null {
  return dbInstance;
}

export function isDatabaseReady(): boolean {
  return dbInstance !== null && dbInstance.isOpen();
}

export { Task, CalendarEvent, PomodoroSession, PomodoroSettings, Course, CourseAttendance, ExtraCourseHour, TeachingPlan, ClassProgress, EmotionRecord, Habit, HabitLog, FinancialAccount, FinancialTransaction, Asset, SocialContact, SocialGroup, Gift, JournalEntry, ReadingItem, CreativeInspiration, LifeMapNode, WishlistItem, SettingItem, AICConversation, AIModel, FitnessProfile, WeightRecord, WorkoutPlan, WorkoutLog, MealLog, SyncHistory, LearningTask, LearningResource, HappyActivity, InBoxItem, CreativeIdea, FutureLetter, Recipe, HabitDefinition, DailyHabit, HabitGoal, HealthRecord, CreativeProject, HistoricalPerson, HistoricalEvent, HistoricalDocument } from './types';

export const db = new Proxy({} as any, {
  get(target, prop) {
    if (!dbInstance) {
      console.warn('[Database] 数据库未初始化，尝试异步初始化...');
      initializeDatabase().then(() => {
        console.log('[Database] 异步初始化完成');
      }).catch(error => {
        console.error('[Database] 异步初始化失败:', error);
      });
      return null;
    }
    return dbInstance[prop];
  },
  set(target, prop, value) {
    dbInstance[prop] = value;
  }
});

if (typeof window !== 'undefined') {
  (window as any).ensureInitialized = ensureInitialized;
  (window as any).getDatabase = getDatabase;
  (window as any).isDatabaseReady = isDatabaseReady;
  (window as any).getDatabaseSync = getDatabaseSync;
}

initializeDatabase().catch(error => {
  console.error('[Database] 自动初始化失败:', error);
});

export { db, initializeDatabase, getDatabase, isDatabaseReady, getDatabaseSync };
