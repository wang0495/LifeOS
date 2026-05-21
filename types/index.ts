// 核心功能类型定义

// AI助手相关类型
export interface AIConversation {
  id: string;
  messages: AIMessage[];
  assistantType: 'efficiency-coach' | 'emotion-partner' | 'creative-partner' | 'data-analyst' | 'health-advisor';
  model: 'ollama' | 'openai';
  createdAt: number;
  updatedAt: number;
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

// 任务管理相关类型
export interface Task {
  id: string;
  title: string;
  description: string;
  createdAt: number;
  dueDate: number;
  priority: 'high' | 'medium' | 'low';
  status: 'todo' | 'in-progress' | 'completed' | 'cancelled';
  tags: string[];
  category: 'work' | 'learning' | 'life' | 'health' | 'personal';
  subtasks: Subtask[];
  estimatedTime: number;
  actualTime: number;
  milestones: Milestone[];
}

export interface Subtask {
  id: string;
  title: string;
  status: 'todo' | 'completed';
}

export interface Milestone {
  id: string;
  title: string;
  dueDate: number;
  completed: boolean;
}

// 情绪监控相关类型
export interface EmotionRecord {
  id: string;
  timestamp: number;
  type: 'happy' | 'calm' | 'confident' | 'grateful' | 'neutral' | 'focused' | 'tired' | 'anxious' | 'frustrated' | 'angry' | 'sad';
  intensity: 1 | 2 | 3 | 4 | 5;
  triggers: string[];
  notes: string;
  associatedTasks: string[];
}

// 番茄工作法相关类型
export interface PomodoroSession {
  id: string;
  type: 'work' | 'short-break' | 'long-break';
  startTime: number;
  endTime: number;
  duration: number;
  completed: boolean;
  associatedTask: string;
  interruptions: Interruption[];
}

export interface Interruption {
  id: string;
  timestamp: number;
  reason: string;
  duration: number;
}

// 未来信件相关类型
export interface FutureLetter {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  openDate: number;
  status: 'locked' | 'opened';
  type: 'goal' | 'reflection' | 'time-capsule' | 'encouragement' | 'memorial';
  tags: string[];
}

// 人生地图相关类型
export interface LifeGoal {
  id: string;
  title: string;
  description: string;
  category: 'career' | 'learning' | 'health' | 'relationships' | 'finance' | 'personal';
  targetDate: number;
  status: 'not-started' | 'in-progress' | 'completed' | 'cancelled';
  milestones: LifeMilestone[];
  createdAt: number;
  updatedAt: number;
}

export interface LifeMilestone {
  id: string;
  title: string;
  description: string;
  date: number;
  completed: boolean;
  photos: string[];
  notes: string;
}

// 数据分析相关类型
export interface AnalyticsData {
  tasks: TaskAnalytics;
  emotions: EmotionAnalytics;
  pomodoro: PomodoroAnalytics;
  social: SocialAnalytics;
  goals: GoalAnalytics;
}

export interface TaskAnalytics {
  total: number;
  completed: number;
  inProgress: number;
  overdue: number;
  byCategory: Record<string, number>;
  byPriority: Record<string, number>;
  completionRate: number;
  averageCompletionTime: number;
}

export interface EmotionAnalytics {
  total: number;
  byType: Record<string, number>;
  averageIntensity: number;
  trends: EmotionTrend[];
}

export interface EmotionTrend {
  date: string;
  positive: number;
  neutral: number;
  negative: number;
  averageIntensity: number;
}

export interface PomodoroAnalytics {
  totalSessions: number;
  completedSessions: number;
  totalWorkTime: number;
  averageWorkTimePerSession: number;
  averageBreakTimePerSession: number;
  sessionsByDay: Record<string, number>;
}

export interface SocialAnalytics {
  totalContacts: number;
  totalInteractions: number;
  interactionsByType: Record<string, number>;
  averageResponseTime: number;
  mostActiveContacts: { contactId: string; count: number }[];
}

export interface GoalAnalytics {
  totalGoals: number;
  completedGoals: number;
  inProgressGoals: number;
  goalCompletionRate: number;
  averageTimeToComplete: number;
}

// 创意灵感集中营相关类型
export interface CreativeIdea {
  id: string;
  title: string;
  description: string;
  status: 'not-started' | 'in-progress' | 'completed' | 'archived';
  priority: 'low' | 'medium' | 'high';
  domain: 'business' | 'hobby' | 'family' | 'personal' | 'finance' | 'other';
  implementationPlan: string;
  goals: string[];
  createdAt: number;
  updatedAt: number;
  tags: string[];
}

// 100件让你开心的能量小事相关类型
export interface HappyActivity {
  id: string;
  title: string;
  category: 'experience' | 'skill' | 'relationship' | 'health' | 'energy' | 'learning' | 'finance' | 'entertainment';
  energyValue: number;
  completed: boolean;
  completedDate?: number;
  photos: string[];
  notes: string;
}

// 阅读管理系统相关类型
export interface Book {
  id: string;
  title: string;
  author: string;
  category: string;
  status: 'not-started' | 'reading' | 'completed';
  progress: {
    pages: { current: number; total: number };
    percentage: number;
    words: { current: number; total: number };
  };
  rating: number;
  notes: string;
  tags: string[];
  isbn: string;
  coverUrl: string;
  publishDate: number;
  addedAt: number;
  startedAt?: number;
  completedAt?: number;
  ebookDownloaded: boolean;
  physicalBookPurchased: boolean;
  referenceRating: number;
}

// 资产管理系统相关类型
export interface Asset {
  id: string;
  name: string;
  type: 'cash' | 'bank' | 'stock' | 'fund' | 'real-estate' | 'other';
  amount: number;
  yieldRate: number;
  purchaseDate: number;
  lastUpdate: number;
  tags: string[];
  notes: string;
}

export interface FinancialRecord {
  id: string;
  date: number;
  type: 'income' | 'expense';
  category: string;
  amount: number;
  description: string;
  assetId: string;
  tags: string[];
}

export interface Budget {
  id: string;
  category: string;
  amount: number;
  period: 'monthly' | 'yearly';
  startDate: number;
  endDate: number;
  actualAmount: number;
}

// YO食谱管理器相关类型
export interface Recipe {
  id: string;
  name: string;
  category: 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'drink';
  cuisine: 'chinese' | 'western' | 'japanese' | 'korean' | 'italian' | 'other';
  difficulty: 'easy' | 'medium' | 'hard';
  rating: number;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  cookingTime: number;
  servings: number;
  photos: string[];
  notes: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
  sourceUrl: string;
  // 营养信息（新增）
  nutrition: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber?: number;
    sugar?: number;
    sodium?: number;
  };
}

export interface RecipeIngredient {
  id: string;
  name: string;
  quantity: string;
  unit: string;
}

export interface RecipeStep {
  id: string;
  description: string;
  order: number;
  photo?: string;
}

// 食谱计划相关类型
export interface MealPlan {
  id: string;
  name: string;
  type: 'daily' | 'weekly' | 'monthly';
  startDate: number;
  endDate: number;
  description: string;
  meals: Meal[];
  notes: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface Meal {
  id: string;
  date: number;
  type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  recipes: {
    recipeId: string;
    quantity: number;
  }[];
  notes: string;
}

export interface MealPlanRecipe extends Recipe {
  quantity: number;
}

// 学习伴侣相关类型
export interface LearningTask {
  id: string;
  title: string;
  priority: 1 | 2 | 3;
  status: 'want-to-do' | 'in-progress' | 'completed';
  lastEdited: number;
  deadline?: number;
  resources: LearningResource[];
  notes: string;
  tags: string[];
}

export interface LearningResource {
  id: string;
  title: string;
  type: 'video' | 'article' | 'course' | 'book' | 'other';
  url: string;
  status: 'not-started' | 'in-progress' | 'completed';
  progress: number;
  platform: 'bilibili' | 'youtube' | 'udemy' | 'coursera' | 'other';
  keywords: string[];
  summary: string;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
}

// 史同资料馆相关类型
export interface HistoricalPerson {
  id: string;
  name: string;
  birthYear: number;
  deathYear: number;
  nationality: string;
  events: string[];
  notes: string;
  recentlyReading: boolean;
  tags: string[];
  avatarUrl?: string;
}

export interface HistoricalEvent {
  id: string;
  name: string;
  date: number;
  location: string;
  modernCountry: string;
  historicalCountry: string;
  city: string;
  people: string[];
  description: string;
  sources: string[];
  isFavorite: boolean;
}

export interface HistoricalDocument {
  id: string;
  title: string;
  author: string;
  historicalCountry: string;
  coverUrl?: string;
  isFavorite: boolean;
  readDate?: number;
  notes: string;
  relatedEvents: string[];
  relatedPeople: string[];
}

// 课时管理系统相关类型
export interface Course {
  id: string;
  name: string;
  totalHours: number;
  usedHours: number;
  remainingHours: number;
  status: 'not-started' | 'in-progress' | 'completed';
  price: number;
  externalLink: string;
  createdAt: number;
  updatedAt: number;
  teachingPlanId?: string; // 关联的教学计划ID
  classProgressIds: string[]; // 关联的班级进度ID列表
}

export interface CourseAttendance {
  id: string;
  courseId: string;
  date: number;
  attendance: 'present' | 'absent' | 'late';
  hoursUsed: number;
  notes: string;
}

export interface ExtraCourseHour {
  id: string;
  courseId: string;
  date: number;
  hours: number;
  notes: string;
}

// 多年日记系统相关类型
export interface DiaryEntry {
  id: string;
  date: string; // MM/DD format
  isToday: boolean;
  hasDiary: boolean;
  diaryList: string;
  timeDesign: string;
  fullDate: string; // YYYY年MM月DD日 format
  content?: string;
  createdAt: number;
  updatedAt: number;
  emotionType?: 'happy' | 'calm' | 'confident' | 'grateful' | 'neutral' | 'focused' | 'tired' | 'anxious' | 'frustrated' | 'angry' | 'sad';
  emotionIntensity?: 1 | 2 | 3 | 4 | 5;
  emotionTriggers?: string[];
  emotionNotes?: string;
  tags?: string[]; // 日记标签，用于分类和搜索
}

// 打工人的工作清单相关类型
export interface WorkTask {
  id: string;
  title: string;
  status: 'pending' | 'in-progress' | 'waiting-for-next' | 'finished' | 'out-of-time' | 'halt' | 'forgotten';
  priority: 'high' | 'medium' | 'low';
  project: string;
  dueDate: number;
  createdAt: number;
  updatedAt: number;
  milestones: string[];
  hoursSpent: number;
  notes: string;
}

// inBox Free 相关类型
export interface InBoxItem {
  id: string;
  title: string;
  tags: string[];
  domain: string;
  createdAt: number;
  updatedAt: number;
  category: string;
  content: string;
  type: 'field' | 'idea' | 'note';
  relatedItems: string[];
}

// 设置规划器相关类型
export interface SettingItem {
  id: string;
  name: string;
  status: 'owned' | 'ordered' | 'wishlist' | 'upgrade';
  category: 'furniture' | 'accessory' | 'peripheral' | 'other';
  price: number;
  imageUrl?: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

// 课程进度管理系统相关类型
export interface TeachingPlan {
  id: string;
  course: string; // format: [编号]_[课程名称]
  courseId?: string; // 关联的课程ID
  createdAt: number;
  updatedAt: number;
}

export interface ClassProgress {
  id: string;
  classId: string; // format: N.[序号]
  progress: string; // course identifier with resource link
  teachingPlanId?: string; // 关联的教学计划ID
  lastUpdated: number;
}

// SCAI Habit Tracking System 相关类型
export interface Habit {
  id: string;
  name: string;
  category: string;
  definitionId?: string;
  createdAt: number;
}

export interface DailyHabit {
  id: string;
  date: string;
  habits: HabitCompletion[];
  percentage: number;
  dayOfWeek: string;
  weeklyOverviewId: string;
  monthlyOverviewId: string;
}

export interface HabitCompletion {
  habitId: string;
  completed: boolean;
  notes?: string;
}

export interface WeeklyHabitOverview {
  id: string;
  startDate: string;
  endDate: string;
  dailyEntries: string[];
  completionRate: number;
  reflection: string;
  monthlyOverviewId: string;
}

export interface MonthlyHabitDashboard {
  id: string;
  month: string;
  year: number;
  weeklyOverviews: string[];
  completionRate: number;
  trendAnalysis: string;
}

// Notion「今天页」任务管理系统相关类型
export interface TodayTask {
  id: string;
  title: string;
  completed: boolean;
  priority: 'P1' | 'P2' | 'P3' | 'P4';
  category: 'work' | 'health' | 'reading' | 'life' | 'entertainment';
  isToday: boolean;
  isInbox: boolean;
  description: string;
  feedback: string;
  createdAt: number;
  updatedAt: number;
}

// 商品愿望清单相关类型
export interface WishlistItem {
  id: string;
  name: string;
  priority: 'high' | 'medium' | 'low';
  category: 'tech' | 'fashion' | 'beauty' | 'home' | 'other';
  price: number;
  imageUrl?: string;
  productUrl: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
  syncStatus?: SyncStatus; // 同步状态
}

// 同步状态相关类型
export interface SyncStatus {
  lastSynced?: number; // 上次同步时间戳
  syncedTo?: 'setting' | 'wishlist'; // 同步到哪个系统
  syncResult?: 'success' | 'failed' | 'duplicate'; // 同步结果
  errorMessage?: string; // 同步失败时的错误信息
}

// 同步历史记录类型
export interface SyncHistory {
  id: string;
  timestamp: number; // 同步时间
  direction: 'settingToWishlist' | 'wishlistToSetting'; // 同步方向
  syncedItems: number; // 同步成功的项目数
  duplicateItems: number; // 跳过的重复项数
  failedItems: number; // 同步失败的项目数
  status: 'success' | 'partial' | 'failed'; // 同步整体状态
  details?: string; // 同步详情
}

// 设置规划器相关类型扩展
export interface SettingItem {
  id: string;
  name: string;
  status: 'owned' | 'ordered' | 'wishlist' | 'upgrade';
  category: 'furniture' | 'accessory' | 'peripheral' | 'other';
  price: number;
  imageUrl?: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
  syncStatus?: SyncStatus; // 同步状态
}

// 创意验证日志相关类型
export interface CreativeProject {
  id: string;
  name: string;
  status: 'validated' | 'testing' | 'not-validated' | 'backlog';
  confidenceLevel: 'high' | 'medium' | 'low';
  targetAudience: string;
  solution: string;
  validationMethod: 'pre-sale' | 'survey' | 'prototype' | 'customer-interview';
  result: string;
  createdAt: number;
  updatedAt: number;
  tags: string[];
}

// 习惯养成系统相关类型
export interface HabitGoal {
  id: string;
  title: string;
  habits: string[];
  totalTasks: number;
  keyResults: KeyResult[];
  motivation: string;
  period: number;
  reward: string;
  status: 'not-started' | 'in-progress' | 'completed';
  createdAt: number;
  updatedAt: number;
}

export interface KeyResult {
  id: string;
  title: string;
  status: 'not-started' | 'in-progress' | 'completed';
  startDate: number;
  endDate: number;
  targetValue: number;
  actualValue: number;
}

export interface HabitDefinition {
  id: string;
  title: string;
  standard: string;
  type: 'behavior' | 'physical';
  status: 'active' | 'inactive';
  backupPlan: string;
  minimumDays: number;
  habitId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ExcuseSolution {
  id: string;
  excuse: string;
  solution: string;
  createdAt: number;
  updatedAt: number;
}

export interface Reward {
  id: string;
  title: string;
  points: number;
  description: string;
  available: boolean;
  createdAt: number;
  updatedAt: number;
}

// 财务管理系统相关类型
export interface Account {
  id: string;
  name: string;
  type: 'yunshanfu' | 'alipay' | 'wechat' | 'bank' | 'cash' | 'other';
  balance: number;
  lastUpdated: number;
  createdAt: number;
}

export interface Transaction {
  id: string;
  date: number;
  name: string;
  amount: number;
  category: string;
  nature: 'income' | 'expense';
  accountId: string;
  notes: string;
  tags: string[];
  createdAt: number;
}

// 家庭健身馆相关类型
export interface FitnessProfile {
  id: string;
  gender: 'male' | 'female' | 'other';
  age: number;
  height: number;
  weight: number;
  bmr: number;
  createdAt: number;
  updatedAt: number;
}

export interface WeightRecord {
  id: string;
  date: number;
  weight: number;
  notes: string;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  type: 'chest' | 'back' | 'shoulders' | 'legs' | 'arms' | 'abs';
  exercises: WorkoutExercise[];
  frequency: number;
  createdAt: number;
  updatedAt: number;
}

export interface WorkoutExercise {
  id: string;
  name: string;
  sets: number;
  reps: number;
  weight?: number;
  restTime: number;
  notes: string;
}

export interface WorkoutLog {
  id: string;
  date: number;
  planId: string;
  exercises: LoggedExercise[];
  duration: number;
  notes: string;
  feeling: 'great' | 'good' | 'average' | 'tired';
}

export interface LoggedExercise {
  exerciseId: string;
  sets: LoggedSet[];
}

export interface LoggedSet {
  setNumber: number;
  reps: number;
  weight?: number;
  completed: boolean;
}

export interface MealLog {
  id: string;
  date: number;
  type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  content: string;
  calories?: number;
  notes: string;
  // 关联食谱ID（新增）
  recipeId?: string;
}

// 十二周工作法 2.0 相关类型
export interface TwelveWeekGoal {
  id: string;
  title: string;
  description: string;
  startDate: number;
  endDate: number;
  status: 'active' | 'completed' | 'cancelled';
  tactics: TwelveWeekTactic[];
  completionRate: number;
  createdAt: number;
  updatedAt: number;
}

export interface TwelveWeekTactic {
  id: string;
  goalId: string;
  title: string;
  description: string;
  status: 'not-started' | 'in-progress' | 'completed' | 'overdue';
  deadline: number;
  tasks: TwelveWeekTask[];
  completionRate: number;
  createdAt: number;
  updatedAt: number;
}

export interface TwelveWeekTask {
  id: string;
  tacticId: string;
  title: string;
  completed: boolean;
  priority: 'high' | 'medium' | 'low';
  dueDate: number;
  createdAt: number;
  updatedAt: number;
  notes: string;
}

export interface WeeklyReview {
  id: string;
  weekStart: number;
  weekEnd: number;
  topThreeAccomplishments: string[];
  weekRating: number;
  improvementPlan: string;
  nextWeekFocus: string;
  createdAt: number;
  updatedAt: number;
}

// 米其林大厨清单相关类型
export interface ChefRecipe {
  id: string;
  name: string;
  tags: string[];
  isFavorite: boolean;
  category: string;
  ingredients: string[];
  steps: string[];
  duration: number;
  difficulty: 'low' | 'high';
  rating: number;
  sourceUrl: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

// 人生复盘工具包相关类型
export interface LifeEvent {
  id: string;
  date: number;
  title: string;
  emotionalScore: number;
  reason: string;
  category: 'health' | 'work' | 'entertainment' | 'love';
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface Reflection {
  id: string;
  type: 'project' | 'decision' | 'event';
  title: string;
  context: string;
  actions: string;
  results: string;
  learnings: string;
  improvements: string;
  date: number;
  createdAt: number;
  updatedAt: number;
}

export interface TriggerAnalysis {
  id: string;
  trigger: string;
  emotionalResponse: string;
  physicalResponse: string;
  thoughts: string;
  copingStrategies: string[];
  createdAt: number;
  updatedAt: number;
}

export interface ActionItem {
  id: string;
  title: string;
  description: string;
  deadline: number;
  completed: boolean;
  priority: 'high' | 'medium' | 'low';
  category: string;
  createdAt: number;
  updatedAt: number;
}

// 产品发布时间表跟踪器相关类型
export interface ReleaseTask {
  id: string;
  title: string;
  phase: 'pre-launch' | 'launch-week' | 'post-launch';
  category: 'marketing' | 'product' | 'operations' | 'sales';
  startDate: number;
  endDate: number;
  responsible: string;
  status: 'not-started' | 'in-progress' | 'completed' | 'at-risk';
  dependencies: string[];
  riskLevel: 'high' | 'medium' | 'low';
  notes: string;
  createdAt: number;
  updatedAt: number;
}

// 内容创作管理系统相关类型
export interface KnowledgeAsset {
  id: string;
  title: string;
  category: string;
  level: number;
  content: string;
  relatedAssets: string[];
  createdAt: number;
  updatedAt: number;
  tags: string[];
}

export interface ContentPlatform {
  id: string;
  name: string;
  type: 'wechat' | 'bilibili' | 'youtube' | 'other';
  followers: number;
  contentCount: number;
  description: string;
  positioning: string;
  data: PlatformData[];
  createdAt: number;
  updatedAt: number;
}

export interface PlatformData {
  date: number;
  followers: number;
  views: number;
  likes: number;
  comments: number;
  shares: number;
}

export interface ContentTask {
  id: string;
  title: string;
  status: 'not-started' | 'in-progress' | 'completed' | 'blocked';
  priority: 'P0' | 'P1';
  startDate: number;
  deadline: number;
  contentId?: string;
  createdAt: number;
  updatedAt: number;
  notes: string;
}

export interface Content {
  id: string;
  title: string;
  type: 'article' | 'video' | 'audio' | 'other';
  draft: string;
  final: string;
  status: 'draft' | 'in-review' | 'published' | 'archived';
  tasks: string[];
  bookmarks: string[];
  isFeatured: boolean;
  performance: ContentPerformance[];
  platforms: string[];
  publishDate?: number;
  createdAt: number;
  updatedAt: number;
  tags: string[];
}

export interface ContentPerformance {
  platformId: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  followersGained: number;
  date: number;
}

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  archived: boolean;
  contentId?: string;
  description: string;
  cardReference: string;
  taskId?: string;
  createdAt: number;
  updatedAt: number;
  tags: string[];
}

// 问题跟踪系统相关类型
export interface Issue {
  id: string;
  title: string;
  nextAction: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  dueDate: number;
  referenceUrl?: string;
  notes: string;
  impact: string[];
  status: 'triage' | 'investigating' | 'fixing' | 'blocked' | 'monitoring' | 'resolved';
  system: string;
  assignee: string;
  weeklyReportId: string;
  createdAt: number;
  updatedAt: number;
}

// 人生设计系统相关类型
export interface LifeAssessment {
  id: string;
  health: number;
  work: number;
  entertainment: number;
  love: number;
  gravityIssue: string;
  date: number;
  createdAt: number;
  updatedAt: number;
}

export interface LifeView {
  id: string;
  type: 'work' | 'life';
  content: string;
  createdAt: number;
  updatedAt: number;
}

export interface LifeDesign {
  id: string;
  reality: string;
  ideal: string;
  interests: string[];
  createdAt: number;
  updatedAt: number;
}

// 阅读清单追踪系统相关类型
export interface ReadingListBook {
  id: string;
  title: string;
  author: string;
  category: string;
  rating: number;
  status: 'not-started' | 'reading' | 'completed';
  notes: string;
  createdAt: number;
  updatedAt: number;
  startedAt?: number;
  completedAt?: number;
}

// PDCA循环工作法相关类型
export interface PDCAItem {
  id: string;
  phase: 'plan' | 'do' | 'check' | 'act';
  title: string;
  description: string;
  status: 'not-started' | 'in-progress' | 'completed';
  startDate: number;
  endDate: number;
  nextPhaseId?: string;
  previousPhaseId?: string;
  learnings: string;
  createdAt: number;
  updatedAt: number;
}

// 用户相关类型
export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  preferences: UserPreferences;
  createdAt: number;
  updatedAt: number;
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'auto';
  language: 'zh-CN' | 'en-US';
  notifications: {
    enabled: boolean;
    email: boolean;
    push: boolean;
  };
  ai: {
    defaultModel: 'ollama' | 'openai';
    defaultAssistant: 'efficiency-coach' | 'emotion-partner' | 'creative-partner' | 'data-analyst' | 'health-advisor';
    ollamaEndpoint: string;
    ollamaModel: string;
    openaiApiKey?: string;
    openaiModel: string;
  };
  pomodoro: {
    workDuration: number;
    shortBreakDuration: number;
    longBreakDuration: number;
    longBreakInterval: number;
    autoSwitch: boolean;
  };
}

// 通用类型
export interface Tag {
  id: string;
  name: string;
  color: string;
  count: number;
  createdAt: number;
  updatedAt: number;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  color: string;
  count: number;
  createdAt: number;
  updatedAt: number;
}
