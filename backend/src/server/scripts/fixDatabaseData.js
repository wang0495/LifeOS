// 直接修复数据库数据的脚本
import axios from 'axios';

const API_BASE = 'http://localhost:3001/api';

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

// 通过API插入数据
async function insertDataViaAPI() {
  try {
    console.log('🚀 开始通过API插入示例数据...');
    
    const tasks = generateSampleTasks();
    const habits = generateSampleHabits();
    
    // 插入任务数据
    console.log('📝 插入任务数据...');
    for (const task of tasks) {
      const response = await axios.post(`${API_BASE}/rxdb/sync`, {
        collection: 'tasks',
        changes: [{
          id: task.id,
          data: task,
          operation: 'upsert'
        }],
        timestamp: Date.now()
      }, {
        headers: {
          'Authorization': 'Bearer test-token',
          'Content-Type': 'application/json'
        }
      });
      
      if (response.data.success) {
        console.log(`✅ 任务 ${task.title} 插入成功`);
      } else {
        console.log(`❌ 任务 ${task.title} 插入失败:`, response.data.message);
      }
    }
    
    // 插入习惯数据
    console.log('📝 插入习惯数据...');
    for (const habit of habits) {
      const response = await axios.post(`${API_BASE}/rxdb/sync`, {
        collection: 'habits',
        changes: [{
          id: habit.id,
          data: habit,
          operation: 'upsert'
        }],
        timestamp: Date.now()
      }, {
        headers: {
          'Authorization': 'Bearer test-token',
          'Content-Type': 'application/json'
        }
      });
      
      if (response.data.success) {
        console.log(`✅ 习惯 ${habit.name} 插入成功`);
      } else {
        console.log(`❌ 习惯 ${habit.name} 插入失败:`, response.data.message);
      }
    }
    
    console.log('✅ 示例数据插入完成！');
    
    // 验证数据插入
    console.log('🔍 验证数据插入...');
    const dbResponse = await axios.get(`${API_BASE}/monitor/database`);
    if (dbResponse.data.success) {
      const dbStats = dbResponse.data.data;
      const tasksCollection = dbStats.collections.find(c => c.name === 'tasks');
      const habitsCollection = dbStats.collections.find(c => c.name === 'habits');
      
      console.log(`📊 任务数量: ${tasksCollection ? tasksCollection.count : '未知'}`);
      console.log(`📊 习惯数量: ${habitsCollection ? habitsCollection.count : '未知'}`);
      console.log(`📊 任务schema状态: ${tasksCollection ? tasksCollection.schema : '未知'}`);
      console.log(`📊 习惯schema状态: ${habitsCollection ? habitsCollection.schema : '未知'}`);
    }
    
  } catch (error) {
    console.error('❌ 插入示例数据失败:', error.message);
  }
}

// 主函数
async function main() {
  try {
    // 检查后端服务是否运行
    console.log('🔍 检查后端服务状态...');
    const healthResponse = await axios.get(`${API_BASE}/health`);
    
    if (healthResponse.data.success) {
      console.log('✅ 后端服务正常运行');
      await insertDataViaAPI();
    } else {
      console.log('❌ 后端服务异常');
    }
  } catch (error) {
    console.error('❌ 无法连接到后端服务:', error.message);
    console.log('💡 请确保后端服务正在运行 (npm run start:backend)');
  }
}

// 运行脚本
main().then(() => {
  console.log('🎉 数据修复脚本执行完成');
  process.exit(0);
}).catch((error) => {
  console.error('💥 数据修复脚本执行失败:', error);
  process.exit(1);
});