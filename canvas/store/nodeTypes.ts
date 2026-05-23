import { colors } from '../theme/colors';

export type NodeId =
  | 'ai'
  | 'tasks'
  | 'calendar'
  | 'emotions'
  | 'pomodoro'
  | 'habits'
  | 'diary'
  | 'finance'
  | 'social'
  | 'fitness'
  | 'reading'
  | 'creative'
  | 'lifemap'
  | 'futureletter'
  | 'learning'
  | 'course'
  | 'happy'
  | 'recipe'
  | 'inbox'
  | 'wishlist'
  | 'settings'
  | 'work';

export interface NodeDefinition {
  id: NodeId;
  label: string;
  icon: string;
  color: string;
  /** Default collapsed size */
  collapsedWidth: number;
  collapsedHeight: number;
  /** Default expanded size */
  expandedWidth: number;
  expandedHeight: number;
  /** Ring position for default layout (0=AI center, 1=inner, 2=mid, 3=outer) */
  ring: number;
  /** Angle offset in degrees for layout positioning */
  angle: number;
}

export const NODE_DEFINITIONS: Record<NodeId, NodeDefinition> = {
  ai: {
    id: 'ai',
    label: '灵犀',
    icon: '🌟',
    color: colors.nodeAI,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 500,
    expandedHeight: 600,
    ring: 0,
    angle: 0,
  },
  tasks: {
    id: 'tasks',
    label: '任务管理',
    icon: '📋',
    color: colors.nodeTask,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 600,
    expandedHeight: 450,
    ring: 1,
    angle: 30,
  },
  calendar: {
    id: 'calendar',
    label: '日历',
    icon: '📅',
    color: colors.nodeCalendar,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 600,
    expandedHeight: 450,
    ring: 1,
    angle: 330,
  },
  emotions: {
    id: 'emotions',
    label: '情绪监测',
    icon: '💭',
    color: colors.nodeEmotion,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 600,
    expandedHeight: 450,
    ring: 1,
    angle: 210,
  },
  pomodoro: {
    id: 'pomodoro',
    label: '番茄钟',
    icon: '🍅',
    color: colors.nodePomodoro,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 400,
    expandedHeight: 400,
    ring: 1,
    angle: 240,
  },
  habits: {
    id: 'habits',
    label: '习惯管理',
    icon: '🎯',
    color: colors.nodeHabit,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 600,
    expandedHeight: 450,
    ring: 2,
    angle: 225,
  },
  diary: {
    id: 'diary',
    label: '日记',
    icon: '📖',
    color: colors.nodeDiary,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 600,
    expandedHeight: 450,
    ring: 2,
    angle: 10,
  },
  finance: {
    id: 'finance',
    label: '财务中心',
    icon: '💰',
    color: colors.nodeFinance,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 600,
    expandedHeight: 450,
    ring: 2,
    angle: 200,
  },
  social: {
    id: 'social',
    label: '社交关系',
    icon: '👥',
    color: colors.nodeSocial,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 600,
    expandedHeight: 450,
    ring: 2,
    angle: 250,
  },
  fitness: {
    id: 'fitness',
    label: '健身中心',
    icon: '💪',
    color: colors.nodeFitness,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 600,
    expandedHeight: 450,
    ring: 3,
    angle: 260,
  },
  reading: {
    id: 'reading',
    label: '阅读管理',
    icon: '📚',
    color: colors.nodeReading,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 600,
    expandedHeight: 450,
    ring: 2,
    angle: 160,
  },
  creative: {
    id: 'creative',
    label: '创意灵感',
    icon: '💡',
    color: colors.nodeCreative,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 600,
    expandedHeight: 450,
    ring: 2,
    angle: 150,
  },
  lifemap: {
    id: 'lifemap',
    label: '人生地图',
    icon: '🗺️',
    color: colors.nodeLifeMap,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 600,
    expandedHeight: 450,
    ring: 2,
    angle: 90,
  },
  futureletter: {
    id: 'futureletter',
    label: '给未来的信',
    icon: '✉️',
    color: colors.nodeFutureLetter,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 500,
    expandedHeight: 400,
    ring: 2,
    angle: 120,
  },
  learning: {
    id: 'learning',
    label: '学习伴侣',
    icon: '🎓',
    color: colors.nodeLearning,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 500,
    expandedHeight: 400,
    ring: 3,
    angle: 300,
  },
  course: {
    id: 'course',
    label: '课程管理',
    icon: '🏫',
    color: colors.nodeCourse,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 600,
    expandedHeight: 450,
    ring: 3,
    angle: 340,
  },
  happy: {
    id: 'happy',
    label: '能量小事',
    icon: '😊',
    color: colors.nodeHappy,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 500,
    expandedHeight: 400,
    ring: 3,
    angle: 180,
  },
  recipe: {
    id: 'recipe',
    label: 'YO食谱',
    icon: '🍳',
    color: colors.nodeRecipe,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 500,
    expandedHeight: 400,
    ring: 3,
    angle: 290,
  },
  inbox: {
    id: 'inbox',
    label: '灵感速记',
    icon: '📝',
    color: colors.nodeInbox,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 500,
    expandedHeight: 400,
    ring: 3,
    angle: 10,
  },
  wishlist: {
    id: 'wishlist',
    label: '愿望清单',
    icon: '🎁',
    color: colors.nodeWishlist,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 500,
    expandedHeight: 400,
    ring: 3,
    angle: 50,
  },
  settings: {
    id: 'settings',
    label: '设置',
    icon: '⚙️',
    color: colors.nodeSettings,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 500,
    expandedHeight: 400,
    ring: 3,
    angle: 70,
  },
  work: {
    id: 'work',
    label: '工作清单',
    icon: '🔧',
    color: colors.nodeWork,
    collapsedWidth: 200,
    collapsedHeight: 140,
    expandedWidth: 600,
    expandedHeight: 450,
    ring: 3,
    angle: 140,
  },
};
