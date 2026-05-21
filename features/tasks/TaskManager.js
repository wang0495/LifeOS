import { EventEmitter } from '../../utils/EventEmitter.js';
import { dataStoreCenter } from '../social/utils/DataStoreCenter.js';

export class TaskManager extends EventEmitter {
  constructor() {
    super();
    this.tasks = new Map();
    this.aiService = null;
    this.dataStore = null;
    this.initialized = false;
  }

  async initialize() {
    try {
      this.dataStore = dataStoreCenter;
      await this.dataStore.waitForInitialization();
      await this.loadTasks();
      this.initialized = true;
      this.emit('initialized');
      console.log('[TaskManager] 初始化完成');
    } catch (error) {
      console.error('[TaskManager] 初始化失败:', error);
      throw error;
    }
  }

  async loadTasks() {
    try {
      const tasksData = this.dataStore.getData('Tasks', 'tasks');
      if (tasksData) {
        this.tasks = new Map(Object.entries(tasksData));
      }
    } catch (error) {
      console.error('[TaskManager] 加载任务失败:', error);
    }
  }

  async saveTasks() {
    try {
      const tasksData = Object.fromEntries(this.tasks);
      await this.dataStore.saveData('Tasks', 'tasks', tasksData);
    } catch (error) {
      console.error('[TaskManager] 保存任务失败:', error);
    }
  }

  setAIService(aiService) {
    this.aiService = aiService;
  }

  createTask(taskData) {
    const task = {
      id: this.generateId(),
      title: taskData.title,
      description: taskData.description || '',
      priority: taskData.priority || 'medium',
      status: 'pending',
      category: taskData.category || 'general',
      tags: taskData.tags || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      dueDate: taskData.dueDate || null,
      estimatedTime: taskData.estimatedTime || null,
      actualTime: 0,
      subtasks: [],
      dependencies: taskData.dependencies || [],
      aiSuggestions: [],
      progress: 0,
      notes: taskData.notes || '',
      attachments: []
    };

    this.tasks.set(task.id, task);
    this.saveTasks();
    this.emit('taskCreated', task);
    
    if (this.aiService) {
      this.generateAISuggestions(task);
    }
    
    return task;
  }

  updateTask(taskId, updates) {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error(`任务 ${taskId} 不存在`);
    }

    const updatedTask = {
      ...task,
      ...updates,
      updatedAt: new Date().toISOString()
    };

    this.tasks.set(taskId, updatedTask);
    this.saveTasks();
    this.emit('taskUpdated', updatedTask);
    
    return updatedTask;
  }

  deleteTask(taskId) {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error(`任务 ${taskId} 不存在`);
    }

    this.tasks.delete(taskId);
    this.saveTasks();
    this.emit('taskDeleted', taskId);
    
    return true;
  }

  getTask(taskId) {
    return this.tasks.get(taskId);
  }

  getAllTasks(filters = {}) {
    let tasks = Array.from(this.tasks.values());
    
    if (filters.status) {
      tasks = tasks.filter(task => task.status === filters.status);
    }
    
    if (filters.priority) {
      tasks = tasks.filter(task => task.priority === filters.priority);
    }
    
    if (filters.category) {
      tasks = tasks.filter(task => task.category === filters.category);
    }
    
    if (filters.tags && filters.tags.length > 0) {
      tasks = tasks.filter(task => 
        filters.tags.some(tag => task.tags.includes(tag))
      );
    }
    
    if (filters.dateFrom) {
      tasks = tasks.filter(task => 
        new Date(task.createdAt) >= new Date(filters.dateFrom)
      );
    }
    
    if (filters.dateTo) {
      tasks = tasks.filter(task => 
        new Date(task.createdAt) <= new Date(filters.dateTo)
      );
    }
    
    return tasks;
  }

  async generateAISuggestions(task) {
    if (!this.aiService) {
      console.warn('[TaskManager] AI服务未配置');
      return;
    }

    try {
      const prompt = `
        请为以下任务提供智能建议：
        标题：${task.title}
        描述：${task.description}
        优先级：${task.priority}
        分类：${task.category}
        
        请提供：
        1. 任务分解建议
        2. 时间估算建议
        3. 执行策略建议
        4. 可能的风险和注意事项
        
        请以JSON格式返回，包含suggestions数组。
      `;

      const response = await this.aiService.callQwenModel(prompt, 'data-analyst');
      // 由于返回的不是JSON，我们直接使用文本作为建议
      task.aiSuggestions = [response];
      this.updateTask(task.id, { aiSuggestions: task.aiSuggestions });
      
      this.emit('aiSuggestionsGenerated', { taskId: task.id, suggestions: task.aiSuggestions });
    } catch (error) {
      console.error('[TaskManager] AI建议生成失败:', error);
    }
  }

  async autoPrioritizeTasks() {
    if (!this.aiService) {
      console.warn('[TaskManager] AI服务未配置');
      return;
    }

    try {
      const tasks = this.getAllTasks({ status: 'pending' });
      const prompt = `
        请为以下待处理任务进行智能优先级排序：
        ${tasks.map(task => `
          - ${task.title} (当前优先级: ${task.priority}, 截止日期: ${task.dueDate || '无'})
        `).join('\n')}
        
        请考虑以下因素：
        1. 任务紧急程度
        2. 任务重要性
        3. 截止日期
        4. 任务依赖关系
        
        请直接返回排序后的任务ID列表，每行一个ID。
      `;

      const response = await this.aiService.callQwenModel(prompt, 'data-analyst');
      // 解析返回的文本，提取任务ID
      const sortedTaskIds = response
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.startsWith('task_'));
      
      if (sortedTaskIds.length > 0) {
        this.emit('tasksAutoPrioritized', { sortedTaskIds });
      }
    } catch (error) {
      console.error('[TaskManager] 自动优先级排序失败:', error);
    }
  }

  addSubtask(taskId, subtaskData) {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error(`任务 ${taskId} 不存在`);
    }

    const subtask = {
      id: this.generateId(),
      title: subtaskData.title,
      description: subtaskData.description || '',
      completed: false,
      createdAt: new Date().toISOString()
    };

    task.subtasks.push(subtask);
    this.updateTask(taskId, { subtasks: task.subtasks });
    
    return subtask;
  }

  updateSubtask(taskId, subtaskId, updates) {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error(`任务 ${taskId} 不存在`);
    }

    const subtask = task.subtasks.find(st => st.id === subtaskId);
    if (!subtask) {
      throw new Error(`子任务 ${subtaskId} 不存在`);
    }

    Object.assign(subtask, updates);
    this.updateTask(taskId, { subtasks: task.subtasks });
    
    return subtask;
  }

  getTaskStats() {
    const tasks = Array.from(this.tasks.values());
    const stats = {
      total: tasks.length,
      pending: tasks.filter(t => t.status === 'pending').length,
      inProgress: tasks.filter(t => t.status === 'in_progress').length,
      completed: tasks.filter(t => t.status === 'completed').length,
      overdue: tasks.filter(t => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'completed').length,
      byPriority: {
        high: tasks.filter(t => t.priority === 'high').length,
        medium: tasks.filter(t => t.priority === 'medium').length,
        low: tasks.filter(t => t.priority === 'low').length
      },
      byCategory: {}
    };

    tasks.forEach(task => {
      if (!stats.byCategory[task.category]) {
        stats.byCategory[task.category] = 0;
      }
      stats.byCategory[task.category]++;
    });

    return stats;
  }

  generateId() {
    return 'task_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  exportTasks(format = 'json') {
    const tasks = Array.from(this.tasks.values());
    
    if (format === 'json') {
      return JSON.stringify(tasks, null, 2);
    } else if (format === 'csv') {
      const headers = ['ID', '标题', '描述', '优先级', '状态', '分类', '创建时间', '更新时间', '截止日期'];
      const rows = tasks.map(task => [
        task.id,
        task.title,
        task.description,
        task.priority,
        task.status,
        task.category,
        task.createdAt,
        task.updatedAt,
        task.dueDate || ''
      ]);
      
      return [headers, ...rows].map(row => 
        row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(',')
      ).join('\n');
    }
    
    throw new Error(`不支持的导出格式: ${format}`);
  }

  importTasks(data, format = 'json') {
    try {
      let tasks;
      
      if (format === 'json') {
        tasks = JSON.parse(data);
      } else {
        throw new Error(`不支持的导入格式: ${format}`);
      }
      
      if (!Array.isArray(tasks)) {
        throw new Error('无效的任务数据格式');
      }
      
      tasks.forEach(task => {
        if (task.id && task.title) {
          this.tasks.set(task.id, task);
        }
      });
      
      this.saveTasks();
      this.emit('tasksImported', { count: tasks.length });
      
      return tasks.length;
    } catch (error) {
      console.error('[TaskManager] 导入任务失败:', error);
      throw error;
    }
  }
}