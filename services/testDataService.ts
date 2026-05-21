import { LocalDataService } from './localDataService';

// 测试数据服务
export function testDataServices() {
  console.log('=== 测试数据服务开始 ===');
  
  try {
    const dataService = LocalDataService.getInstance();
    
    // 测试任务数据
    const taskData = dataService.getTaskData();
    console.log('任务数据:', taskData);
    
    // 测试情绪数据
    const emotionData = dataService.getEmotionData();
    console.log('情绪数据:', emotionData);
    
    // 测试番茄钟数据
    const pomodoroData = dataService.getPomodoroData();
    console.log('番茄钟数据:', pomodoroData);
    
    // 测试AI交互数据
    const aiData = dataService.getAIInteractionData();
    console.log('AI交互数据:', aiData);
    
    // 测试生产力数据
    const productivityData = dataService.getProductivityData();
    console.log('生产力数据:', productivityData);
    
    // 测试习惯数据
    const habitData = dataService.getHabitData();
    console.log('习惯数据:', habitData);
    
    console.log('=== 测试数据服务完成 ===');
    
    return {
      success: true,
      taskData,
      emotionData,
      pomodoroData,
      aiData,
      productivityData,
      habitData
    };
  } catch (error) {
    console.error('数据服务测试失败:', error);
    return {
      success: false,
      error: error
    };
  }
}

// 运行测试
if (typeof window !== 'undefined') {
  // @ts-ignore
  window.testDataServices = testDataServices;
}