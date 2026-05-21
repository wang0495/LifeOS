// 简单的用户数据隔离测试

import fetch from 'node-fetch';

class SimpleUserDataIsolationTest {
  private baseUrl = 'http://localhost:3001/api';

  async testUserDataIsolation(): Promise<void> {
    console.log('🔒 开始测试用户数据隔离...\n');

    try {
      // 测试1: 创建用户1的数据
      console.log('📝 创建用户1的数据...');
      const user1Task = {
        id: 'task-user1-1',
        title: '用户1的任务',
        status: 'pending',
        priority: 'high'
      };

      const saveResponse1 = await fetch(`${this.baseUrl}/data/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer user1-token'
        },
        body: JSON.stringify({
          key: 'tasks_task-user1-1',
          value: user1Task
        })
      });

      if (saveResponse1.ok) {
        console.log('✅ 用户1数据创建成功');
      } else {
        console.error('❌ 用户1数据创建失败');
        return;
      }

      // 测试2: 创建用户2的数据
      console.log('\n📝 创建用户2的数据...');
      const user2Task = {
        id: 'task-user2-1',
        title: '用户2的任务',
        status: 'completed',
        priority: 'low'
      };

      const saveResponse2 = await fetch(`${this.baseUrl}/data/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer user2-token'
        },
        body: JSON.stringify({
          key: 'tasks_task-user2-1',
          value: user2Task
        })
      });

      if (saveResponse2.ok) {
        console.log('✅ 用户2数据创建成功');
      } else {
        console.error('❌ 用户2数据创建失败');
        return;
      }

      // 测试3: 验证用户1只能访问自己的数据
      console.log('\n🔍 验证用户1的数据访问...');
      const user1DataResponse = await fetch(`${this.baseUrl}/data/all`, {
        headers: {
          'Authorization': 'Bearer user1-token'
        }
      });

      if (user1DataResponse.ok) {
        const user1Data = await user1DataResponse.json();
        const user1Tasks = Object.keys(user1Data.data).filter(key => key.startsWith('tasks_'));
        
        if (user1Tasks.length === 1 && user1Tasks[0] === 'tasks_task-user1-1') {
          console.log('✅ 用户1只能访问自己的数据');
        } else {
          console.error('❌ 用户1数据隔离失败，获取到的任务:', user1Tasks);
        }
      } else {
        console.error('❌ 获取用户1数据失败');
      }

      // 测试4: 验证用户2只能访问自己的数据
      console.log('\n🔍 验证用户2的数据访问...');
      const user2DataResponse = await fetch(`${this.baseUrl}/data/all`, {
        headers: {
          'Authorization': 'Bearer user2-token'
        }
      });

      if (user2DataResponse.ok) {
        const user2Data = await user2DataResponse.json();
        const user2Tasks = Object.keys(user2Data.data).filter(key => key.startsWith('tasks_'));
        
        if (user2Tasks.length === 1 && user2Tasks[0] === 'tasks_task-user2-1') {
          console.log('✅ 用户2只能访问自己的数据');
        } else {
          console.error('❌ 用户2数据隔离失败，获取到的任务:', user2Tasks);
        }
      } else {
        console.error('❌ 获取用户2数据失败');
      }

      // 测试5: 验证用户1无法访问用户2的数据
      console.log('\n🚫 验证跨用户数据访问限制...');
      const user1TryAccessUser2Response = await fetch(`${this.baseUrl}/data/get/tasks_task-user2-1`, {
        headers: {
          'Authorization': 'Bearer user1-token'
        }
      });

      if (user1TryAccessUser2Response.ok) {
        const result = await user1TryAccessUser2Response.json();
        if (result.data === null) {
          console.log('✅ 用户1无法访问用户2的数据');
        } else {
          console.error('❌ 用户1可以访问用户2的数据，数据隔离失败！');
        }
      } else {
        console.log('✅ 用户1无法访问用户2的数据（请求失败）');
      }

      console.log('\n🎉 用户数据隔离测试完成！');

    } catch (error) {
      console.error('❌ 测试执行失败:', error);
    }
  }
}

// 运行测试
const test = new SimpleUserDataIsolationTest();
test.testUserDataIsolation();