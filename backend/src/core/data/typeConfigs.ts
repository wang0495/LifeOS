/**
 * 数据类型配置模块
 * 定义所有数据类型的配置信息
 */

/**
 * 数据类型配置接口
 */
export interface DataTypeConfig {
  type: string;
  collection: string;
  schema: any;
  indexes?: string[];
  defaultValues?: any;
}

/**
 * 所有数据类型配置
 */
export const allTypeConfigs: DataTypeConfig[] = [
  // 任务类型配置
  {
    type: 'task',
    collection: 'tasks',
    schema: {
      id: { type: 'string', required: true },
      title: { type: 'string', required: true },
      description: { type: 'string', required: false },
      completed: { type: 'boolean', required: false, default: false },
      createdAt: { type: 'date', required: true },
      updatedAt: { type: 'date', required: true },
    },
    indexes: ['id', 'createdAt', 'completed'],
  },
  // 日历事件类型配置
  {
    type: 'calendarEvent',
    collection: 'calendarEvents',
    schema: {
      id: { type: 'string', required: true },
      title: { type: 'string', required: true },
      start: { type: 'date', required: true },
      end: { type: 'date', required: true },
      allDay: { type: 'boolean', required: false, default: false },
      description: { type: 'string', required: false },
    },
    indexes: ['id', 'start', 'end'],
  },
  // 番茄钟会话类型配置
  {
    type: 'pomodoroSession',
    collection: 'pomodoroSessions',
    schema: {
      id: { type: 'string', required: true },
      startTime: { type: 'date', required: true },
      endTime: { type: 'date', required: true },
      duration: { type: 'number', required: true },
      completed: { type: 'boolean', required: false, default: true },
      taskId: { type: 'string', required: false },
    },
    indexes: ['id', 'startTime', 'completed'],
  },
  // 情绪记录类型配置
  {
    type: 'emotion',
    collection: 'emotions',
    schema: {
      id: { type: 'string', required: true },
      timestamp: { type: 'date', required: true },
      type: { type: 'string', required: true },
      intensity: { type: 'number', required: true, min: 1, max: 5 },
      note: { type: 'string', required: false },
    },
    indexes: ['id', 'timestamp', 'type'],
  },
];

/**
 * 根据类型获取配置
 * @param type 数据类型
 * @returns 数据类型配置
 */
export function getTypeConfig(type: string): DataTypeConfig | undefined {
  return allTypeConfigs.find(config => config.type === type);
}

/**
 * 根据集合名称获取配置
 * @param collection 集合名称
 * @returns 数据类型配置
 */
export function getConfigByCollection(collection: string): DataTypeConfig | undefined {
  return allTypeConfigs.find(config => config.collection === collection);
}





