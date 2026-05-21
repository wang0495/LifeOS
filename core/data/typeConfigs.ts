import { DataTypeConfig } from './types';

// 任务数据类型配置
export const taskTypeConfig: DataTypeConfig = {
  type: 'task',
  schema: {
    type: 'object',
    required: ['title', 'category', 'userId', 'priority', 'status'],
    properties: {
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 200
      },
      description: {
        type: 'string'
      },
      category: {
        type: 'string',
        minLength: 1
      },
      userId: {
        type: 'string',
        minLength: 1
      },
      priority: {
        type: 'string',
        enum: ['low', 'medium', 'high', 'urgent']
      },
      status: {
        type: 'string',
        enum: ['pending', 'in_progress', 'completed', 'cancelled']
      },
      dueDate: {
        type: 'string',
        format: 'date-time'
      },
      estimatedTime: {
        type: 'number',
        minimum: 0
      },
      actualTime: {
        type: 'number',
        minimum: 0
      },
      completedAt: {
        type: 'string',
        format: 'date-time'
      },
      isCalendarEvent: {
        type: 'boolean'
      },
      startDate: {
        type: 'string',
        format: 'date-time'
      },
      endDate: {
        type: 'string',
        format: 'date-time'
      },
      allDay: {
        type: 'boolean'
      },
      color: {
        type: 'string'
      },
      location: {
        type: 'string'
      },
      attendees: {
        type: 'array',
        items: {
          type: 'string'
        }
      },
      reminderMinutes: {
        type: 'number'
      },
      recurrence: {
        type: 'object'
      },
      parentId: {
        type: 'string'
      },
      isExpanded: {
        type: 'boolean'
      },
      level: {
        type: 'number',
        minimum: 0
      },
      progress: {
        type: 'number',
        minimum: 0,
        maximum: 100
      },
      subtasks: {
        type: 'array'
      },
      pomodoros: {
        type: 'number',
        minimum: 0
      },
      projectId: {
        type: 'string'
      },
      reminders: {
        type: 'array'
      },
      repeat: {
        type: 'string'
      },
      isToday: {
        type: 'boolean'
      }
    }
  },
  storage: {
    key: 'sop-tasks',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: [
      {
        fromVersion: 0,
        toVersion: 1,
        migrate: (data: any) => {
          return {
            ...data,
            version: 1
          };
        }
      }
    ]
  },
  cache: {
    enabled: true,
    ttl: 3600000 // 1小时
  }
};

// 日历事件数据类型配置
export const calendarEventTypeConfig: DataTypeConfig = {
  type: 'calendarEvent',
  schema: {
    type: 'object',
    required: ['title', 'category', 'userId', 'startDate', 'endDate', 'allDay', 'color'],
    properties: {
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 200
      },
      description: {
        type: 'string'
      },
      category: {
        type: 'string',
        minLength: 1
      },
      userId: {
        type: 'string',
        minLength: 1
      },
      startDate: {
        type: 'string',
        format: 'date-time'
      },
      endDate: {
        type: 'string',
        format: 'date-time'
      },
      allDay: {
        type: 'boolean'
      },
      color: {
        type: 'string'
      },
      location: {
        type: 'string'
      },
      attendees: {
        type: 'array',
        items: {
          type: 'string'
        }
      },
      reminderMinutes: {
        type: 'number'
      },
      recurrence: {
        type: 'object'
      },
      relatedTaskId: {
        type: 'string'
      }
    }
  },
  storage: {
    key: 'sop-calendar-events',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: [
      {
        fromVersion: 0,
        toVersion: 1,
        migrate: (data: any) => {
          return {
            ...data,
            version: 1
          };
        }
      }
    ]
  },
  cache: {
    enabled: true,
    ttl: 3600000 // 1小时
  }
};

// 番茄钟会话数据类型配置
export const pomodoroSessionTypeConfig: DataTypeConfig = {
  type: 'pomodoroSession',
  schema: {
    type: 'object',
    required: ['startTime', 'endTime', 'duration', 'mode', 'taskId', 'completed'],
    properties: {
      startTime: {
        type: 'number',
        minimum: 0
      },
      endTime: {
        type: 'number',
        minimum: 0
      },
      duration: {
        type: 'number',
        minimum: 0
      },
      mode: {
        type: 'string',
        enum: ['work', 'shortBreak', 'longBreak']
      },
      taskId: {
        type: 'string'
      },
      completed: {
        type: 'boolean'
      },
      notes: {
        type: 'string'
      }
    }
  },
  storage: {
    key: 'sop-pomodoro-sessions',
    backend: 'localStorage',
    compress: true
  },
  migration: {
    version: 1,
    migrations: [
      {
        fromVersion: 0,
        toVersion: 1,
        migrate: (data: any) => {
          return {
            ...data,
            version: 1
          };
        }
      }
    ]
  },
  cache: {
    enabled: true,
    ttl: 1800000 // 30分钟
  }
};

// 番茄钟设置数据类型配置
export const pomodoroSettingsTypeConfig: DataTypeConfig = {
  type: 'pomodoroSettings',
  schema: {
    type: 'object',
    required: ['workDuration', 'shortBreak', 'longBreak', 'longBreakInterval', 'autoStartBreaks', 'autoStartWork', 'autoStartPomodoros', 'soundEnabled', 'notificationsEnabled', 'soundVolume'],
    properties: {
      workDuration: {
        type: 'number',
        minimum: 1,
        maximum: 120
      },
      shortBreak: {
        type: 'number',
        minimum: 1,
        maximum: 30
      },
      longBreak: {
        type: 'number',
        minimum: 1,
        maximum: 60
      },
      longBreakInterval: {
        type: 'number',
        minimum: 1,
        maximum: 10
      },
      autoStartBreaks: {
        type: 'boolean'
      },
      autoStartWork: {
        type: 'boolean'
      },
      autoStartPomodoros: {
        type: 'boolean'
      },
      soundEnabled: {
        type: 'boolean'
      },
      notificationsEnabled: {
        type: 'boolean'
      },
      soundVolume: {
        type: 'number',
        minimum: 0,
        maximum: 100
      }
    }
  },
  storage: {
    key: 'sop-pomodoro-settings',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: [
      {
        fromVersion: 0,
        toVersion: 1,
        migrate: (data: any) => {
          return {
            ...data,
            version: 1
          };
        }
      }
    ]
  },
  cache: {
    enabled: true,
    ttl: 86400000 // 24小时
  }
};

// 任务数据类型配置
export const tasksTypeConfig: DataTypeConfig = {
  type: 'Tasks',
  schema: {
    type: 'object',
    required: ['title'],
    properties: {
      title: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'tasks',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 情绪记录数据类型配置
export const emotionMonitorTypeConfig: DataTypeConfig = {
  type: 'EmotionMonitor',
  schema: {
    type: 'object',
    required: ['type'],
    properties: {
      type: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'records',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 番茄钟数据类型配置
export const pomodoroTimerTypeConfig: DataTypeConfig = {
  type: 'PomodoroTimer',
  schema: {
    type: 'object',
    required: ['type'],
    properties: {
      type: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'sessions',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};



// 人生地图数据类型配置
export const lifeMapTypeConfig: DataTypeConfig = {
  type: 'LifeMap',
  schema: {
    type: 'object',
    required: ['type'],
    properties: {
      type: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'milestones',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 社交联系人数据类型配置
export const socialContactsTypeConfig: DataTypeConfig = {
  type: 'socialContacts',
  schema: {
    type: 'object',
    required: ['name'],
    properties: {
      name: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'socialContacts',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 社交群组数据类型配置
export const socialGroupsTypeConfig: DataTypeConfig = {
  type: 'socialGroups',
  schema: {
    type: 'object',
    required: ['name'],
    properties: {
      name: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'socialGroups',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 社交消息数据类型配置
export const socialMessagesTypeConfig: DataTypeConfig = {
  type: 'socialMessages',
  schema: {
    type: 'object',
    required: ['content'],
    properties: {
      content: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'socialMessages',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 健身资料数据类型配置
export const fitnessProfileTypeConfig: DataTypeConfig = {
  type: 'fitnessProfile',
  schema: {
    type: 'object',
    required: [],
    properties: {}
  },
  storage: {
    key: 'fitnessProfile',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 体重记录数据类型配置
export const weightRecordsTypeConfig: DataTypeConfig = {
  type: 'weightRecords',
  schema: {
    type: 'object',
    required: ['weight'],
    properties: {
      weight: {
        type: 'number'
      }
    }
  },
  storage: {
    key: 'weightRecords',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 锻炼计划数据类型配置
export const workoutPlansTypeConfig: DataTypeConfig = {
  type: 'workoutPlans',
  schema: {
    type: 'object',
    required: ['name'],
    properties: {
      name: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'workoutPlans',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 锻炼日志数据类型配置
export const workoutLogsTypeConfig: DataTypeConfig = {
  type: 'workoutLogs',
  schema: {
    type: 'object',
    required: ['type'],
    properties: {
      type: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'workoutLogs',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 饮食日志数据类型配置
export const mealLogsTypeConfig: DataTypeConfig = {
  type: 'mealLogs',
  schema: {
    type: 'object',
    required: ['type'],
    properties: {
      type: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'mealLogs',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 食谱数据类型配置
export const recipesTypeConfig: DataTypeConfig = {
  type: 'recipes',
  schema: {
    type: 'object',
    required: ['title'],
    properties: {
      title: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'recipes',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 阅读书籍数据类型配置
export const readingBooksTypeConfig: DataTypeConfig = {
  type: 'readingBooks',
  schema: {
    type: 'object',
    required: ['title'],
    properties: {
      title: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'readingBooks',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 学习任务数据类型配置
export const learningTasksTypeConfig: DataTypeConfig = {
  type: 'learningTasks',
  schema: {
    type: 'object',
    required: ['title'],
    properties: {
      title: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'learningTasks',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 学习资源数据类型配置
export const learningResourcesTypeConfig: DataTypeConfig = {
  type: 'learningResources',
  schema: {
    type: 'object',
    required: ['title'],
    properties: {
      title: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'learningResources',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 工作任务数据类型配置
export const workersTasksTypeConfig: DataTypeConfig = {
  type: 'workersTasks',
  schema: {
    type: 'object',
    required: ['title'],
    properties: {
      title: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'workersTasks',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 愿望清单数据类型配置
export const wishlistItemsTypeConfig: DataTypeConfig = {
  type: 'wishlistItems',
  schema: {
    type: 'object',
    required: ['name'],
    properties: {
      name: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'wishlistItems',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 财务账户数据类型配置
export const financialAccountsTypeConfig: DataTypeConfig = {
  type: 'financialAccounts',
  schema: {
    type: 'object',
    required: ['name'],
    properties: {
      name: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'financialAccounts',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 财务交易数据类型配置
export const financialTransactionsTypeConfig: DataTypeConfig = {
  type: 'financialTransactions',
  schema: {
    type: 'object',
    required: ['amount'],
    properties: {
      amount: {
        type: 'number'
      }
    }
  },
  storage: {
    key: 'financialTransactions',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 资产数据类型配置
export const assetsTypeConfig: DataTypeConfig = {
  type: 'assets',
  schema: {
    type: 'object',
    required: ['name'],
    properties: {
      name: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'assets',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 快乐活动数据类型配置
export const happyActivitiesTypeConfig: DataTypeConfig = {
  type: 'happyActivities',
  schema: {
    type: 'object',
    required: ['name'],
    properties: {
      name: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'happyActivities',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 设置项数据类型配置
export const settingItemsTypeConfig: DataTypeConfig = {
  type: 'settingItems',
  schema: {
    type: 'object',
    required: ['key'],
    properties: {
      key: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'settingItems',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 膳食计划数据类型配置
export const mealPlansTypeConfig: DataTypeConfig = {
  type: 'mealPlans',
  schema: {
    type: 'object',
    required: ['name'],
    properties: {
      name: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'mealPlans',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 日记条目数据类型配置
export const diaryEntriesTypeConfig: DataTypeConfig = {
  type: 'diaryEntries',
  schema: {
    type: 'object',
    required: ['date'],
    properties: {
      date: {
        type: 'string',
        format: 'date-time'
      }
    }
  },
  storage: {
    key: 'diaryEntries',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 未来信件数据类型配置
export const futureLetterTypeConfig: DataTypeConfig = {
  type: 'FutureLetter',
  schema: {
    type: 'object',
    required: ['type'],
    properties: {
      type: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'letters',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 收件箱数据类型配置
export const inBoxItemsTypeConfig: DataTypeConfig = {
  type: 'inBoxItems',
  schema: {
    type: 'object',
    required: ['title'],
    properties: {
      title: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'inBoxItems',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 创意想法数据类型配置
export const creativeIdeasTypeConfig: DataTypeConfig = {
  type: 'creativeIdeas',
  schema: {
    type: 'object',
    required: ['title'],
    properties: {
      title: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'creativeIdeas',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 创意项目数据类型配置
export const creativeProjectsTypeConfig: DataTypeConfig = {
  type: 'creativeProjects',
  schema: {
    type: 'object',
    required: ['title'],
    properties: {
      title: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'creativeProjects',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 习惯数据类型配置
export const habitsTypeConfig: DataTypeConfig = {
  type: 'habits',
  schema: {
    type: 'object',
    required: ['name'],
    properties: {
      name: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'habits',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 每日习惯数据类型配置
export const dailyHabitsTypeConfig: DataTypeConfig = {
  type: 'dailyHabits',
  schema: {
    type: 'object',
    required: ['date'],
    properties: {
      date: {
        type: 'string',
        format: 'date-time'
      }
    }
  },
  storage: {
    key: 'dailyHabits',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 周习惯概览数据类型配置
export const weeklyHabitOverviewsTypeConfig: DataTypeConfig = {
  type: 'weeklyHabitOverviews',
  schema: {
    type: 'object',
    required: ['week'],
    properties: {
      week: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'weeklyHabitOverviews',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 月习惯仪表板数据类型配置
export const monthlyHabitDashboardsTypeConfig: DataTypeConfig = {
  type: 'monthlyHabitDashboards',
  schema: {
    type: 'object',
    required: ['month'],
    properties: {
      month: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'monthlyHabitDashboards',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 课程数据类型配置
export const coursesTypeConfig: DataTypeConfig = {
  type: 'courses',
  schema: {
    type: 'object',
    required: ['name'],
    properties: {
      name: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'courses',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 课程考勤数据类型配置
export const courseAttendancesTypeConfig: DataTypeConfig = {
  type: 'courseAttendances',
  schema: {
    type: 'object',
    required: ['courseId'],
    properties: {
      courseId: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'courseAttendances',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 额外课时数据类型配置
export const extraCourseHoursTypeConfig: DataTypeConfig = {
  type: 'extraCourseHours',
  schema: {
    type: 'object',
    required: ['courseId'],
    properties: {
      courseId: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'extraCourseHours',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 习惯目标数据类型配置
export const habitGoalsTypeConfig: DataTypeConfig = {
  type: 'habitGoals',
  schema: {
    type: 'object',
    required: ['name'],
    properties: {
      name: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'habitGoals',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 习惯定义数据类型配置
export const habitDefinitionsTypeConfig: DataTypeConfig = {
  type: 'habitDefinitions',
  schema: {
    type: 'object',
    required: ['name'],
    properties: {
      name: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'habitDefinitions',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 借口解决方案数据类型配置
export const excuseSolutionsTypeConfig: DataTypeConfig = {
  type: 'excuseSolutions',
  schema: {
    type: 'object',
    required: ['excuse'],
    properties: {
      excuse: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'excuseSolutions',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 奖励数据类型配置
export const rewardsTypeConfig: DataTypeConfig = {
  type: 'rewards',
  schema: {
    type: 'object',
    required: ['name'],
    properties: {
      name: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'rewards',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 历史人物数据类型配置
export const historicalPeopleTypeConfig: DataTypeConfig = {
  type: 'historicalPeople',
  schema: {
    type: 'object',
    required: ['name'],
    properties: {
      name: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'historicalPeople',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 历史事件数据类型配置
export const historicalEventsTypeConfig: DataTypeConfig = {
  type: 'historicalEvents',
  schema: {
    type: 'object',
    required: ['title'],
    properties: {
      title: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'historicalEvents',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 历史文档数据类型配置
export const historicalDocumentsTypeConfig: DataTypeConfig = {
  type: 'historicalDocuments',
  schema: {
    type: 'object',
    required: ['title'],
    properties: {
      title: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'historicalDocuments',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 社交网络数据类型配置
export const socialNetworkTypeConfig: DataTypeConfig = {
  type: 'SocialNetwork',
  schema: {
    type: 'object',
    required: ['type'],
    properties: {
      type: {
        type: 'string',
        minLength: 1
      }
    }
  },
  storage: {
    key: 'connections',
    backend: 'localStorage',
    compress: false
  },
  migration: {
    version: 1,
    migrations: []
  },
  cache: {
    enabled: true,
    ttl: 3600000
  }
};

// 所有数据类型配置列表
export const allTypeConfigs: DataTypeConfig[] = [
  taskTypeConfig,
  calendarEventTypeConfig,
  pomodoroSessionTypeConfig,
  pomodoroSettingsTypeConfig,
  tasksTypeConfig,
  emotionMonitorTypeConfig,
  pomodoroTimerTypeConfig,
  socialNetworkTypeConfig,
  lifeMapTypeConfig,
  socialContactsTypeConfig,
  socialGroupsTypeConfig,
  socialMessagesTypeConfig,
  fitnessProfileTypeConfig,
  weightRecordsTypeConfig,
  workoutPlansTypeConfig,
  workoutLogsTypeConfig,
  mealLogsTypeConfig,
  recipesTypeConfig,
  readingBooksTypeConfig,
  learningTasksTypeConfig,
  learningResourcesTypeConfig,
  workersTasksTypeConfig,
  wishlistItemsTypeConfig,
  financialAccountsTypeConfig,
  financialTransactionsTypeConfig,
  assetsTypeConfig,
  happyActivitiesTypeConfig,
  settingItemsTypeConfig,
  mealPlansTypeConfig,
  diaryEntriesTypeConfig,
  futureLetterTypeConfig,
  inBoxItemsTypeConfig,
  creativeIdeasTypeConfig,
  creativeProjectsTypeConfig,
  habitsTypeConfig,
  dailyHabitsTypeConfig,
  weeklyHabitOverviewsTypeConfig,
  monthlyHabitDashboardsTypeConfig,
  coursesTypeConfig,
  courseAttendancesTypeConfig,
  extraCourseHoursTypeConfig,
  habitGoalsTypeConfig,
  habitDefinitionsTypeConfig,
  excuseSolutionsTypeConfig,
  rewardsTypeConfig,
  historicalPeopleTypeConfig,
  historicalEventsTypeConfig,
  historicalDocumentsTypeConfig
];
