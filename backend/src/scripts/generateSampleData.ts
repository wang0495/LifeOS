import fileStorageService from '../storage/FileStorageService';

// 生成示例任务数据
const generateSampleTasks = () => {
  const userId = 'test-user';
  const timestamp = new Date().toISOString();
  
  return [
    {
      id: 'task-1',
      title: '完成项目文档',
      description: '编写项目需求文档和技术规范',
      createdAt: timestamp,
      updatedAt: timestamp,
      category: '工作',
      tags: ['文档', '项目'],
      userId: userId,
      priority: 'high',
      status: 'pending',
      dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      estimatedTime: 120,
      actualTime: 0,
      completedAt: null,
      isCalendarEvent: false
    },
    {
      id: 'task-2',
      title: '学习新技术',
      description: '学习React最新特性和最佳实践',
      createdAt: timestamp,
      updatedAt: timestamp,
      category: '学习',
      tags: ['React', '学习'],
      userId: userId,
      priority: 'medium',
      status: 'in_progress',
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      estimatedTime: 180,
      actualTime: 60,
      completedAt: null,
      isCalendarEvent: false
    },
    {
      id: 'task-3',
      title: '健身计划',
      description: '完成本周的健身计划',
      createdAt: timestamp,
      updatedAt: timestamp,
      category: '健康',
      tags: ['健身', '健康'],
      userId: userId,
      priority: 'low',
      status: 'completed',
      dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      estimatedTime: 60,
      actualTime: 60,
      completedAt: timestamp,
      isCalendarEvent: false
    }
  ];
};

// 生成示例习惯数据
const generateSampleHabits = () => {
  const userId = 'test-user';
  const timestamp = new Date().toISOString();
  
  return [
    {
      id: 'habit-1',
      name: '早起',
      description: '每天早上6点起床',
      frequency: 'daily',
      targetDays: [1, 2, 3, 4, 5, 6, 0], // 每天
      color: '#3b82f6',
      icon: 'sunrise',
      createdAt: timestamp,
      updatedAt: timestamp,
      userId: userId
    },
    {
      id: 'habit-2',
      name: '阅读',
      description: '每天阅读30分钟',
      frequency: 'daily',
      targetDays: [1, 2, 3, 4, 5, 6, 0], // 每天
      color: '#10b981',
      icon: 'book',
      createdAt: timestamp,
      updatedAt: timestamp,
      userId: userId
    },
    {
      id: 'habit-3',
      name: '运动',
      description: '每周运动3次',
      frequency: 'weekly',
      targetDays: [1, 3, 5], // 周一、周三、周五
      color: '#ef4444',
      icon: 'dumbbell',
      createdAt: timestamp,
      updatedAt: timestamp,
      userId: userId
    }
  ];
};

// 生成示例习惯日志数据
const generateSampleHabitLogs = () => {
  const userId = 'test-user';
  const timestamp = new Date().toISOString();
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  
  return [
    {
      id: 'log-1',
      habitId: 'habit-1',
      date: today,
      completed: true,
      notes: '今天早起感觉很好',
      createdAt: timestamp,
      userId: userId
    },
    {
      id: 'log-2',
      habitId: 'habit-2',
      date: today,
      completed: true,
      notes: '阅读了技术文章',
      createdAt: timestamp,
      userId: userId
    },
    {
      id: 'log-3',
      habitId: 'habit-1',
      date: yesterday,
      completed: true,
      notes: '昨天也早起了',
      createdAt: timestamp,
      userId: userId
    }
  ];
};

// 主函数：生成示例数据
async function generateSampleData() {
  try {
    console.log('🚀 开始生成示例数据...');
    
    // 生成数据
    const sampleTasks = generateSampleTasks();
    const sampleHabits = generateSampleHabits();
    const sampleHabitLogs = generateSampleHabitLogs();
    
    // 插入任务数据
    console.log('📝 插入任务数据...');
    for (const task of sampleTasks) {
      fileStorageService.set(`test-user_tasks_${task.id}`, task);
    }
    
    // 插入习惯数据
    console.log('📝 插入习惯数据...');
    for (const habit of sampleHabits) {
      fileStorageService.set(`test-user_habits_${habit.id}`, habit);
    }
    
    // 插入习惯日志数据
    console.log('📝 插入习惯日志数据...');
    for (const log of sampleHabitLogs) {
      fileStorageService.set(`test-user_habitLogs_${log.id}`, log);
    }
    
    console.log('✅ 示例数据生成完成！');
    console.log(`📊 任务数量: ${sampleTasks.length}`);
    console.log(`📊 习惯数量: ${sampleHabits.length}`);
    console.log(`📊 习惯数量: ${habitCount}`);
    console.log(`📊 习惯日志数量: ${habitLogCount}`);
    
  } catch (error) {
    console.error('❌ 生成示例数据失败:', error);
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  generateSampleData().then(() => {
    console.log('🎉 示例数据脚本执行完成');
    process.exit(0);
  }).catch((error) => {
    console.error('💥 示例数据脚本执行失败:', error);
    process.exit(1);
  });
}

export { generateSampleData };