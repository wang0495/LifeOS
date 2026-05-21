import { DiaryEntry } from '../types';
import { getData, saveData } from './storageService';
import { getData as getDataFromStore, saveData as saveDataToStore } from '../features/social/utils/DataStoreAccess.js';

/**
 * 情绪监测到多年日记单向同步服务
 * 功能：将情绪监测中的情绪记录自动同步到多年日记系统
 * 特点：单向同步，情绪监测数据不会被多年日记污染
 */
export class EmotionToDiarySync {
  private initialized: boolean = false;
  private lastSyncTime: number = 0;

  /**
   * 初始化同步服务
   */
  initialize(): void {
    if (this.initialized) {
      console.warn('[EmotionToDiarySync] 同步服务已初始化');
      return;
    }

    this.setupDataListeners();
    this.syncHistoricalEmotions();
    this.initialized = true;
    console.log('[EmotionToDiarySync] 同步服务初始化完成');
  }

  /**
   * 设置数据监听器
   */
  private setupDataListeners(): void {
    // 监听情绪记录数据变化
    // 由于DataStoreCenter没有事件系统，我们使用定时检查的方式
    const checkInterval = setInterval(() => {
      this.checkForNewEmotions();
    }, 30000); // 每30秒检查一次

    console.log('[EmotionToDiarySync] 数据监听器已设置');
  }

  /**
   * 检查是否有新的情绪记录
   */
  private async checkForNewEmotions(): Promise<void> {
    try {
      // 获取情绪记录
      const emotions = await getDataFromStore('EmotionMonitor', 'records', []);
      
      if (emotions && emotions.length > 0) {
        // 按时间戳排序，只处理新记录
        const newEmotions = emotions.filter((emotion: any) => 
          emotion.timestamp > this.lastSyncTime
        );
        
        if (newEmotions.length > 0) {
          // 同步新记录
          for (const emotion of newEmotions) {
            await this.syncEmotionToDiary(emotion);
          }
          
          // 更新最后同步时间
          this.lastSyncTime = Math.max(...emotions.map((e: any) => e.timestamp));
        }
      }
    } catch (error) {
      console.error('[EmotionToDiarySync] 检查情绪记录失败:', error);
    }
  }

  /**
   * 核心同步逻辑：将情绪记录同步到日记系统
   * @param emotion 情绪记录数据
   */
  private async syncEmotionToDiary(emotion: any): Promise<void> {
    try {
      console.log('[EmotionToDiarySync] 开始同步情绪记录到日记系统:', emotion.id);
      
      // 1. 从情绪记录中提取日期信息
      const emotionDate = new Date(emotion.timestamp);
      const year = emotionDate.getFullYear();
      const month = emotionDate.getMonth() + 1;
      const day = emotionDate.getDate();
      
      // 2. 格式化为日记系统所需的格式
      const dateStr = `${month.toString().padStart(2, '0')}/${day.toString().padStart(2, '0')}`;
      const fullDateStr = `${year}年${month}月${day}日`;
      const diaryId = `diary-${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
      
      // 3. 获取现有日记条目列表
      const existingEntries = await getData<DiaryEntry[]>('diaryEntries', []);
      
      // 4. 查找是否已有对应日期的日记条目
      const existingEntryIndex = existingEntries.findIndex(e => e.id === diaryId);
      const existingEntry = existingEntries[existingEntryIndex];
      
      // 5. 创建或更新日记条目
      const updatedEntry: DiaryEntry = {
        id: diaryId,
        date: dateStr,
        isToday: false, // 日记系统会实时计算
        hasDiary: existingEntry?.hasDiary || false,
        diaryList: existingEntry?.diaryList || '',
        timeDesign: existingEntry?.timeDesign || '',
        fullDate: fullDateStr,
        content: existingEntry?.content || '', // 保留现有日记内容，不覆盖
        createdAt: existingEntry?.createdAt || Date.now(),
        updatedAt: Date.now(),
        // 从情绪记录同步情绪相关数据
        emotionType: emotion.emotion as DiaryEntry['emotionType'],
        emotionIntensity: emotion.intensity as DiaryEntry['emotionIntensity'],
        emotionTriggers: emotion.trigger ? [emotion.trigger] : [],
        emotionNotes: emotion.note || '',
        tags: existingEntry?.tags || [] // 保留现有标签
      };
      
      // 6. 保存到日记系统
      let updatedEntries: DiaryEntry[];
      if (existingEntryIndex >= 0) {
        // 更新现有条目
        updatedEntries = [...existingEntries];
        updatedEntries[existingEntryIndex] = updatedEntry;
      } else {
        // 添加新条目
        updatedEntries = [...existingEntries, updatedEntry];
      }
      
      await saveData('diaryEntries', updatedEntries);
      console.log('[EmotionToDiarySync] 情绪记录同步成功:', emotion.id);
      
    } catch (error) {
      console.error('[EmotionToDiarySync] 同步情绪记录到日记系统失败:', error);
    }
  }

  /**
   * 手动触发历史情绪记录同步
   * 用于首次启用同步功能时同步历史数据
   */
  async syncHistoricalEmotions(): Promise<void> {
    try {
      console.log('[EmotionToDiarySync] 开始同步历史情绪记录');
      
      // 获取所有情绪记录
      const emotions = await getDataFromStore('EmotionMonitor', 'records', []);
      
      if (emotions && emotions.length > 0) {
        // 逐个同步
        for (const emotion of emotions) {
          await this.syncEmotionToDiary(emotion);
        }
        
        // 更新最后同步时间
        this.lastSyncTime = Math.max(...emotions.map((e: any) => e.timestamp));
        
        console.log('[EmotionToDiarySync] 历史情绪记录同步完成，共同步', emotions.length, '条记录');
      }
      
    } catch (error) {
      console.error('[EmotionToDiarySync] 同步历史情绪记录失败:', error);
    }
  }
}

// 导出单例实例
export const emotionToDiarySync = new EmotionToDiarySync();
