import { LearningTask } from '../types';
import { TaskManager } from '../features/tasks/TaskManager';

/**
 * 学习任务同步服务
 * 负责将学习任务同步到任务管理系统
 */
export class LearningTaskSyncService {
  private taskManager: TaskManager;

  constructor(taskManager: TaskManager) {
    this.taskManager = taskManager;
  }

  /**
   * 将学习任务转换为任务管理系统的任务格式
   */
  private convertToTask(learningTask: LearningTask) {
    return {
      id: learningTask.id,
      title: learningTask.title,
      description: learningTask.notes || '',
      priority: this.mapPriority(learningTask.priority),
      status: this.mapStatus(learningTask.status),
      category: 'learning' as const,
      tags: learningTask.tags,
      createdAt: new Date().toISOString(),
      updatedAt: new Date(learningTask.lastEdited).toISOString(),
      dueDate: learningTask.deadline ? new Date(learningTask.deadline).toISOString() : null,
      estimatedTime: null,
      actualTime: 0,
      subtasks: [],
      dependencies: [],
      aiSuggestions: [],
      progress: this.calculateProgress(learningTask.status),
      notes: learningTask.notes || '',
      attachments: []
    };
  }

  /**
   * 映射学习任务优先级到任务管理系统优先级
   */
  private mapPriority(priority: 1 | 2 | 3) {
    switch (priority) {
      case 1:
        return 'low';
      case 2:
        return 'medium';
      case 3:
        return 'high';
      default:
        return 'medium';
    }
  }

  /**
   * 映射学习任务状态到任务管理系统状态
   */
  private mapStatus(status: LearningTask['status']) {
    switch (status) {
      case 'want-to-do':
        return 'pending';
      case 'in-progress':
        return 'in_progress';
      case 'completed':
        return 'completed';
      default:
        return 'pending';
    }
  }

  /**
   * 根据学习任务状态计算进度
   */
  private calculateProgress(status: LearningTask['status']) {
    switch (status) {
      case 'want-to-do':
        return 0;
      case 'in-progress':
        return 50;
      case 'completed':
        return 100;
      default:
        return 0;
    }
  }

  /**
   * 同步单个学习任务到任务管理系统
   */
  async syncTask(learningTask: LearningTask) {
    try {
      const task = this.convertToTask(learningTask);
      
      // 检查任务是否已存在
      const existingTask = this.taskManager.getTask(learningTask.id);
      
      if (existingTask) {
        // 更新现有任务
        this.taskManager.updateTask(learningTask.id, task);
      } else {
        // 创建新任务
        this.taskManager.createTask(task);
      }
      
      console.log('[LearningTaskSyncService] 任务同步成功:', learningTask.id);
    } catch (error) {
      console.error('[LearningTaskSyncService] 任务同步失败:', error);
    }
  }

  /**
   * 从任务管理系统中删除学习任务
   */
  async deleteTask(taskId: string) {
    try {
      this.taskManager.deleteTask(taskId);
      console.log('[LearningTaskSyncService] 任务删除成功:', taskId);
    } catch (error) {
      console.error('[LearningTaskSyncService] 任务删除失败:', error);
    }
  }

  /**
   * 同步所有学习任务到任务管理系统
   */
  async syncAllTasks(learningTasks: LearningTask[]) {
    try {
      for (const learningTask of learningTasks) {
        await this.syncTask(learningTask);
      }
      console.log('[LearningTaskSyncService] 所有任务同步成功');
    } catch (error) {
      console.error('[LearningTaskSyncService] 批量任务同步失败:', error);
    }
  }
}
