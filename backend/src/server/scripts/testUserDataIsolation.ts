// 用户数据隔离测试脚本

import fileStorageService from '../storage/FileStorageService.js';
import { userDataStorage } from '../storage/UserDataStorage.js';

interface TestData {
  userId: string;
  username: string;
  tasks: any[];
  events: any[];
}

class UserDataIsolationTest {
  private testUsers: TestData[] = [
    {
      userId: 'test-user-1',
      username: '用户1',
      tasks: [
        { id: 'task-1-1', title: '用户1的任务1', status: 'pending', priority: 'high' },
        { id: 'task-1-2', title: '用户1的任务2', status: 'completed', priority: 'medium' }
      ],
      events: [
        { id: 'event-1-1', title: '用户1的事件1', startDate: '2024-01-01', endDate: '2024-01-02' }
      ]
    },
    {
      userId: 'test-user-2',
      username: '用户2',
      tasks: [
        { id: 'task-2-1', title: '用户2的任务1', status: 'in-progress', priority: 'low' },
        { id: 'task-2-2', title: '用户2的任务2', status: 'pending', priority: 'high' }
      ],
      events: [
        { id: 'event-2-1', title: '用户2的事件1', startDate: '2024-02-01', endDate: '2024-02-02' }
      ]
    }
  ];

  async setupTestData(): Promise<void> {
    console.log('🔧 设置测试数据...');
    
    // 清理现有测试数据
    await this.cleanupTestData();
    
    // 为每个用户创建测试数据
    for (const user of this.testUsers) {
      console.log(`📝 创建用户 ${user.username} 的测试数据...`);
      
      // 创建任务
      for (const task of user.tasks) {
        await userDataStorage.saveData(user.userId, `tasks_${task.id}`, task);
      }
      
      // 创建事件
      for (const event of user.events) {
        await userDataStorage.saveData(user.userId, `calendarEvents_${event.id}`, event);
      }
    }
    
    console.log('✅ 测试数据设置完成');
  }

  async cleanupTestData(): Promise<void> {
    console.log('🧹 清理测试数据...');
    
    for (const user of this.testUsers) {
      try {
        await userDataStorage.deleteAllData(user.userId);
      } catch (error) {
        console.error(`清理用户 ${user.userId} 数据失败:`, error);
      }
    }
  }

  async testDataIsolation(): Promise<boolean> {
    console.log('🔒 测试用户数据隔离...');
    
    let allTestsPassed = true;
    
    // 测试1: 验证每个用户只能访问自己的数据
    for (const user of this.testUsers) {
      console.log(`\n👤 测试用户 ${user.username} 的数据访问...`);
      
      const allData = await userDataStorage.getAllData(user.userId);
      const taskKeys = Object.keys(allData).filter(key => key.startsWith('tasks_'));
      const eventKeys = Object.keys(allData).filter(key => key.startsWith('calendarEvents_'));
      
      // 验证任务数量
      if (taskKeys.length !== user.tasks.length) {
        console.error(`❌ 用户 ${user.username} 任务数量不匹配: 期望 ${user.tasks.length}, 实际 ${taskKeys.length}`);
        allTestsPassed = false;
      } else {
        console.log(`✅ 用户 ${user.username} 任务数量正确: ${taskKeys.length}`);
      }
      
      // 验证事件数量
      if (eventKeys.length !== user.events.length) {
        console.error(`❌ 用户 ${user.username} 事件数量不匹配: 期望 ${user.events.length}, 实际 ${eventKeys.length}`);
        allTestsPassed = false;
      } else {
        console.log(`✅ 用户 ${user.username} 事件数量正确: ${eventKeys.length}`);
      }
      
      // 验证数据内容
      for (const task of user.tasks) {
        const taskKey = `tasks_${task.id}`;
        const savedTask = allData[taskKey];
        if (!savedTask) {
          console.error(`❌ 用户 ${user.username} 的任务 ${task.id} 未找到`);
          allTestsPassed = false;
        } else if (savedTask.userId !== user.userId) {
          console.error(`❌ 用户 ${user.username} 的任务 ${task.id} userId 不正确`);
          allTestsPassed = false;
        } else {
          console.log(`✅ 用户 ${user.username} 的任务 ${task.id} 数据正确`);
        }
      }
    }
    
    // 测试2: 验证用户无法访问其他用户的数据
    console.log('\n🔍 测试跨用户数据访问...');
    
    const user1Data = await userDataStorage.getAllData('test-user-1');
    const user2Data = await userDataStorage.getAllData('test-user-2');
    
    // 检查用户1的数据中是否包含用户2的数据
    const user1HasUser2Data = Object.values(user1Data).some(item => 
      item.userId === 'test-user-2'
    );
    
    if (user1HasUser2Data) {
      console.error('❌ 用户1的数据中包含用户2的数据，数据隔离失败！');
      allTestsPassed = false;
    } else {
      console.log('✅ 用户1的数据隔离正确');
    }
    
    // 检查用户2的数据中是否包含用户1的数据
    const user2HasUser1Data = Object.values(user2Data).some(item => 
      item.userId === 'test-user-1'
    );
    
    if (user2HasUser1Data) {
      console.error('❌ 用户2的数据中包含用户1的数据，数据隔离失败！');
      allTestsPassed = false;
    } else {
      console.log('✅ 用户2的数据隔离正确');
    }
    
    // 测试3: 验证直接数据库查询也按用户过滤
    console.log('\n🗄️ 测试数据库查询的用户过滤...');
    
    const allData = fileStorageService.getAll();
    const user1Tasks: any[] = [];
    const user2Tasks: any[] = [];
    for (const [key, value] of Object.entries(allData)) {
      if (key.startsWith('test-user-1_tasks_')) {
        user1Tasks.push(value);
      } else if (key.startsWith('test-user-2_tasks_')) {
        user2Tasks.push(value);
      }
    }
    
    if (user1Tasks.some(task => task.userId === 'test-user-2')) {
      console.error('❌ 数据库查询未正确过滤用户1的任务数据');
      allTestsPassed = false;
    } else {
      console.log('✅ 数据库查询正确过滤用户1的任务数据');
    }
    
    if (user2Tasks.some(task => task.userId === 'test-user-1')) {
      console.error('❌ 数据库查询未正确过滤用户2的任务数据');
      allTestsPassed = false;
    } else {
      console.log('✅ 数据库查询正确过滤用户2的任务数据');
    }
    
    return allTestsPassed;
  }

  async testCRUDOperations(): Promise<boolean> {
    console.log('\n🔧 测试CRUD操作的用户隔离...');
    
    let allTestsPassed = true;
    
    // 测试创建操作
    const newTask = {
      id: 'task-new',
      title: '新任务',
      status: 'pending',
      priority: 'medium'
    };
    
    await userDataStorage.saveData('test-user-1', 'tasks_task-new', newTask);
    
    // 验证任务被正确创建并分配给用户1
    const createdTask = await userDataStorage.getData('test-user-1', 'tasks_task-new');
    if (!createdTask || createdTask.userId !== 'test-user-1') {
      console.error('❌ 创建操作未正确设置userId');
      allTestsPassed = false;
    } else {
      console.log('✅ 创建操作正确设置userId');
    }
    
    // 验证用户2无法访问该任务
    const user2Access = await userDataStorage.getData('test-user-2', 'tasks_task-new');
    if (user2Access) {
      console.error('❌ 用户2可以访问用户1的任务，数据隔离失败');
      allTestsPassed = false;
    } else {
      console.log('✅ 用户2无法访问用户1的任务，数据隔离正确');
    }
    
    // 测试更新操作
    const updatedTask = { ...newTask, title: '更新的任务' };
    await userDataStorage.saveData('test-user-1', 'tasks_task-new', updatedTask);
    
    const retrievedTask = await userDataStorage.getData('test-user-1', 'tasks_task-new');
    if (!retrievedTask || retrievedTask.title !== '更新的任务') {
      console.error('❌ 更新操作失败');
      allTestsPassed = false;
    } else {
      console.log('✅ 更新操作成功');
    }
    
    // 测试删除操作
    await userDataStorage.deleteData('test-user-1', 'tasks_task-new');
    
    const deletedTask = await userDataStorage.getData('test-user-1', 'tasks_task-new');
    if (deletedTask) {
      console.error('❌ 删除操作失败');
      allTestsPassed = false;
    } else {
      console.log('✅ 删除操作成功');
    }
    
    return allTestsPassed;
  }

  async runAllTests(): Promise<void> {
    console.log('🚀 开始用户数据隔离测试...\n');
    
    try {
      // 设置测试数据
      await this.setupTestData();
      
      // 执行数据隔离测试
      const isolationTestPassed = await this.testDataIsolation();
      
      // 执行CRUD操作测试
      const crudTestPassed = await this.testCRUDOperations();
      
      // 清理测试数据
      await this.cleanupTestData();
      
      // 输出测试结果
      console.log('\n📊 测试结果:');
      console.log(`数据隔离测试: ${isolationTestPassed ? '✅ 通过' : '❌ 失败'}`);
      console.log(`CRUD操作测试: ${crudTestPassed ? '✅ 通过' : '❌ 失败'}`);
      
      const allTestsPassed = isolationTestPassed && crudTestPassed;
      console.log(`\n🎉 总体测试结果: ${allTestsPassed ? '✅ 所有测试通过' : '❌ 部分测试失败'}`);
      
      if (allTestsPassed) {
        console.log('\n✨ 用户数据隔离功能正常工作！');
      } else {
        console.log('\n⚠️ 用户数据隔离功能存在问题，需要修复！');
      }
      
    } catch (error) {
      console.error('❌ 测试执行失败:', error);
    }
  }
}

// 如果直接运行此脚本，执行测试
if (require.main === module) {
  const test = new UserDataIsolationTest();
  test.runAllTests()
    .then(() => {
      console.log('\n🏁 测试完成');
      process.exit(0);
    })
    .catch(error => {
      console.error('\n💥 测试异常:', error);
      process.exit(1);
    });
}

export { UserDataIsolationTest };