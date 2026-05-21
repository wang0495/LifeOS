import React, { useState, useEffect } from 'react';
import { LearningTask, LearningResource } from '../types';
import { saveData, getData } from '../services/storageService';
import { TaskManager } from '../features/tasks/TaskManager';
import { LearningTaskSyncService } from '../services/LearningTaskSyncService';
import { pageAIIntegrationService, AIReminder } from '../services/PageAIIntegrationService';
import ResetButton from '../components/common/ResetButton';
import { dataManager } from '../core/data/DataManager';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal, { ExportScope } from '../components/import-export/ExportModal';
import { FileFormat } from '../components/import-export/ImportExportButton';

import './LearningPartnerPage.css';

// 初始化 TaskManager 和同步服务
const taskManager = new TaskManager();
taskManager.initialize();
const syncService = new LearningTaskSyncService(taskManager);

const LearningPartnerPage: React.FC = () => {
  const [tasks, setTasks] = useState<LearningTask[]>([]);
  const [resources, setResources] = useState<LearningResource[]>([]);
  const [editingTask, setEditingTask] = useState<LearningTask | null>(null);
  const [editingResource, setEditingResource] = useState<LearningResource | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isResourceModalOpen, setIsResourceModalOpen] = useState(false);
  const [reminders, setReminders] = useState<AIReminder[]>([]);
  const [isGeneratingReminder, setIsGeneratingReminder] = useState(false);
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>(['learningTasks', 'learningResources']);
  const [dataStats, setDataStats] = useState<any>({});
  
  // 任务表单数据
  const [taskFormData, setTaskFormData] = useState<{
    title: string;
    priority: 1 | 2 | 3;
    status: LearningTask['status'];
    lastEdited: number;
    deadline?: number;
    resources: LearningResource[];
    notes: string;
    tags: string;
  }>({
    title: '',
    priority: 2,
    status: 'want-to-do',
    lastEdited: Date.now(),
    deadline: undefined,
    resources: [],
    notes: '',
    tags: ''
  });

  // 筛选和排序状态
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('lastEdited');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filteredTasks, setFilteredTasks] = useState<LearningTask[]>(tasks);
  
  // 资源表单数据
  const [resourceFormData, setResourceFormData] = useState<{
    title: string;
    type: LearningResource['type'];
    url: string;
    status: LearningResource['status'];
    progress: number;
    platform: LearningResource['platform'];
    keywords: string;
    summary: string;
    createdAt: number;
    startedAt?: number;
    completedAt?: number;
  }>({
    title: '',
    type: 'video',
    url: '',
    status: 'not-started',
    progress: 0,
    platform: 'bilibili',
    keywords: '',
    summary: '',
    createdAt: Date.now(),
    startedAt: undefined,
    completedAt: undefined
  });

  useEffect(() => {
    const fetchData = async () => {
      const savedTasks = await getData<LearningTask[]>('learningTasks', []);
      const savedResources = await getData<LearningResource[]>('learningResources', []);
      setTasks(savedTasks);
      setResources(savedResources);
      
      // 更新数据统计
      setDataStats({
        learningTasks: savedTasks.length,
        learningResources: savedResources.length
      });
    };
    fetchData();
  }, []);

  // 筛选和排序任务
  useEffect(() => {
    let result = [...tasks];

    // 搜索筛选
    if (searchTerm) {
      result = result.filter(task => 
        task.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.notes.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    // 状态筛选
    if (filterStatus !== 'all') {
      result = result.filter(task => task.status === filterStatus);
    }

    // 优先级筛选
    if (filterPriority !== 'all') {
      result = result.filter(task => task.priority === parseInt(filterPriority));
    }

    // 排序
    result.sort((a, b) => {
      switch (sortBy) {
        case 'lastEdited':
          return b.lastEdited - a.lastEdited;
        case 'deadline':
          if (!a.deadline && !b.deadline) return 0;
          if (!a.deadline) return 1;
          if (!b.deadline) return -1;
          return a.deadline - b.deadline;
        case 'priority':
          return b.priority - a.priority;
        default:
          return 0;
      }
    });

    setFilteredTasks(result);
  }, [tasks, searchTerm, filterStatus, filterPriority, sortBy]);

  // 任务相关函数
  const handleSaveTask = async () => {
    const newTask: LearningTask = {
      id: editingTask?.id || crypto.randomUUID(),
      ...taskFormData,
      tags: taskFormData.tags.split(',').map(tag => tag.trim()).filter(tag => tag),
      lastEdited: Date.now()
    };

    let updatedTasks;
    if (editingTask) {
      updatedTasks = tasks.map(task => 
        task.id === editingTask.id ? newTask : task
      );
    } else {
      updatedTasks = [...tasks, newTask];
    }

    await saveData('learningTasks', updatedTasks);
    setTasks(updatedTasks);
    
    // 同步任务到任务管理系统
    await syncService.syncTask(newTask);
    
    setIsTaskModalOpen(false);
    resetTaskForm();
  };

  const handleDeleteTask = async (id: string) => {
    const updatedTasks = tasks.filter(task => task.id !== id);
    await saveData('learningTasks', updatedTasks);
    setTasks(updatedTasks);
    
    // 从任务管理系统中删除任务
    await syncService.deleteTask(id);
  };

  const handleEditTask = (task: LearningTask) => {
    setEditingTask(task);
    setTaskFormData({
      title: task.title,
      priority: task.priority,
      status: task.status,
      lastEdited: task.lastEdited,
      deadline: task.deadline,
      resources: task.resources,
      notes: task.notes,
      tags: task.tags.join(', ')
    });
    setIsTaskModalOpen(true);
  };

  const resetTaskForm = () => {
    setTaskFormData({
      title: '',
      priority: 2,
      status: 'want-to-do',
      lastEdited: Date.now(),
      deadline: undefined,
      resources: [],
      notes: '',
      tags: ''
    });
    setEditingTask(null);
  };

  // 资源相关函数
  const handleSaveResource = async () => {
    const newResource: LearningResource = {
      id: editingResource?.id || crypto.randomUUID(),
      ...resourceFormData,
      keywords: resourceFormData.keywords.split(',').map(keyword => keyword.trim()).filter(keyword => keyword),
      createdAt: editingResource?.createdAt || Date.now()
    };

    let updatedResources;
    if (editingResource) {
      updatedResources = resources.map(resource => 
        resource.id === editingResource.id ? newResource : resource
      );
    } else {
      updatedResources = [...resources, newResource];
    }

    await saveData('learningResources', updatedResources);
    setResources(updatedResources);
    setIsResourceModalOpen(false);
    resetResourceForm();
  };

  const handleDeleteResource = async (id: string) => {
    const updatedResources = resources.filter(resource => resource.id !== id);
    await saveData('learningResources', updatedResources);
    setResources(updatedResources);
  };

  const handleEditResource = (resource: LearningResource) => {
    setEditingResource(resource);
    setResourceFormData({
      title: resource.title,
      type: resource.type,
      url: resource.url,
      status: resource.status,
      progress: resource.progress,
      platform: resource.platform,
      keywords: resource.keywords.join(', '),
      summary: resource.summary,
      createdAt: resource.createdAt,
      startedAt: resource.startedAt,
      completedAt: resource.completedAt
    });
    setIsResourceModalOpen(true);
  };

  const resetResourceForm = () => {
    setResourceFormData({
      title: '',
      type: 'video',
      url: '',
      status: 'not-started',
      progress: 0,
      platform: 'bilibili',
      keywords: '',
      summary: '',
      createdAt: Date.now(),
      startedAt: undefined,
      completedAt: undefined
    });
    setEditingResource(null);
  };

  // 计算任务统计信息
  const taskStats = {
    total: tasks.length,
    wantToDo: tasks.filter(task => task.status === 'want-to-do').length,
    inProgress: tasks.filter(task => task.status === 'in-progress').length,
    completed: tasks.filter(task => task.status === 'completed').length,
    completionRate: tasks.length > 0 ? Math.round((tasks.filter(task => task.status === 'completed').length / tasks.length) * 100) : 0
  };

  // 构建页面数据供AI使用
  const pageData = {
    tasks,
    resources,
    taskStats
  };

  // 重置所有数据
  const resetAllData = async () => {
    try {
      // 重置本地存储
      await saveData('learningTasks', []);
      await saveData('learningResources', []);
      
      // 重置状态
      setTasks([]);
      setResources([]);
      setEditingTask(null);
      setEditingResource(null);
      setIsTaskModalOpen(false);
      setIsResourceModalOpen(false);
      setReminders([]);
      setSearchTerm('');
      setFilterStatus('all');
      setFilterPriority('all');
      setSortBy('lastEdited');
      resetTaskForm();
      resetResourceForm();
    } catch (error) {
      console.error('重置学习数据失败:', error);
      throw error;
    }
  };

  // 导入导出相关函数
  const handleImportClick = () => {
    setImportModalOpen(true);
  };

  const handleExportClick = () => {
    setExportModalOpen(true);
  };

  const handleImport = async (importedData: any, format: FileFormat) => {
    try {
      if (importedData.learningTasks) {
        await saveData('learningTasks', importedData.learningTasks);
        setTasks(importedData.learningTasks);
      }
      
      if (importedData.learningResources) {
        await saveData('learningResources', importedData.learningResources);
        setResources(importedData.learningResources);
      }
      
      // 更新数据统计
      setDataStats({
        learningTasks: tasks.length,
        learningResources: resources.length
      });
      
      return true;
    } catch (error) {
      console.error('导入学习数据失败:', error);
      return false;
    }
  };

  const handleExport = async (options: {
    format: FileFormat;
    types: string[];
    scope: ExportScope;
    filters?: Record<string, any>;
    progressCallback: (progress: number, message?: string) => void;
  }) => {
    try {
      const { format, types, progressCallback } = options;
      const exportData: any = {};
      
      progressCallback?.(0, '准备导出数据...');
      
      if (types.includes('learningTasks')) {
        exportData.learningTasks = tasks;
        progressCallback?.(50, '收集学习任务数据...');
      }
      
      if (types.includes('learningResources')) {
        exportData.learningResources = resources;
        progressCallback?.(75, '收集学习资源数据...');
      }
      
      progressCallback?.(100, '导出完成...');
      
      return {
        success: true,
        data: {
          fileContent: JSON.stringify(exportData, null, 2),
          metadata: {
            totalItems: Object.values(exportData).reduce((sum: number, items) => sum + (Array.isArray(items) ? items.length : 1), 0),
            types,
            format
          }
        }
      };
    } catch (error) {
      console.error('导出学习数据失败:', error);
      throw error;
    }
  };

  return (
    <div className="learning-partner-page">
      <header className="page-header">
        <div className="header-content">
          <h1>学习伴侣：个性化知识管理系统</h1>
          <div className="header-actions">
            <ImportExportButton
              operations={['import', 'export']}
              formats={['json', 'csv', 'excel']}
              onImport={handleImportClick}
              onExport={handleExportClick}
              buttonText="学习数据管理"
              className=""
            />
            <ResetButton
              onReset={resetAllData}
              confirmMessage="确定要重置所有学习数据吗？此操作不可撤销。"
              successMessage="学习数据重置成功"
              errorMessage="学习数据重置失败"
            />
          </div>
        </div>
        <div className="header-stats">
          <div className="stat-card">
            <h3>学习任务</h3>
            <p className="stat-value">{tasks.length}</p>
          </div>
          <div className="stat-card">
            <h3>学习资源</h3>
            <p className="stat-value">{resources.length}</p>
          </div>
        </div>
      </header>



      {/* 任务统计卡片 */}
      <div className="task-stats-section">
        <div className="stat-card">
          <h3>总任务数</h3>
          <p className="stat-value">{taskStats.total}</p>
        </div>
        <div className="stat-card">
          <h3>完成率</h3>
          <p className="stat-value">{taskStats.completionRate}%</p>
        </div>
        <div className="stat-card">
          <h3>进行中</h3>
          <p className="stat-value">{taskStats.inProgress}</p>
        </div>
        <div className="stat-card">
          <h3>待办</h3>
          <p className="stat-value">{taskStats.wantToDo}</p>
        </div>
        <div className="stat-card">
          <h3>已完成</h3>
          <p className="stat-value">{taskStats.completed}</p>
        </div>
      </div>

      <main className="page-content">
        {/* 学习任务部分 */}
        <section className="section">
          <div className="section-header">
            <h2>学习任务</h2>
            <button className="primary-button" onClick={() => setIsTaskModalOpen(true)}>
              添加任务
            </button>
          </div>

          {/* 筛选和排序控件 */}
          <div className="task-controls">
            {/* 搜索框 */}
            <div className="search-box">
              <input
                type="text"
                placeholder="搜索任务..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
            </div>

            {/* 筛选和排序 */}
            <div className="filters">
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="filter-select"
              >
                <option value="all">所有状态</option>
                <option value="want-to-do">想要做</option>
                <option value="in-progress">进行中</option>
                <option value="completed">已完成</option>
              </select>

              <select
                value={filterPriority}
                onChange={(e) => setFilterPriority(e.target.value)}
                className="filter-select"
              >
                <option value="all">所有优先级</option>
                <option value="1">⭐</option>
                <option value="2">⭐⭐</option>
                <option value="3">⭐⭐⭐</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="filter-select"
              >
                <option value="lastEdited">最近编辑</option>
                <option value="deadline">截止日期</option>
                <option value="priority">优先级</option>
              </select>
            </div>
          </div>

          <div className="tasks-grid">
            {filteredTasks.map(task => (
              <div key={task.id} className="task-card">
                <div className="task-header">
                  <div className="task-title">
                    <h3>{task.title}</h3>
                    <div className="task-priority" data-priority={task.priority}>
                      {Array(task.priority).fill('🌟')}
                    </div>
                  </div>
                  <div className="task-status-badge" data-status={task.status}>
                    {task.status === 'want-to-do' ? '想要做' : task.status === 'in-progress' ? '进行中' : '已完成'}
                  </div>
                </div>
                
                <div className="task-details">
                  {task.deadline && (
                    <div className="detail-item">
                      <span className="detail-label">截止日期:</span>
                      <span className="detail-value">{new Date(task.deadline).toLocaleDateString()}</span>
                    </div>
                  )}
                  <div className="detail-item">
                    <span className="detail-label">最后更新:</span>
                    <span className="detail-value">{new Date(task.lastEdited).toLocaleString()}</span>
                  </div>
                  <div className="task-tags">
                    {task.tags.length > 0 ? (
                      task.tags.map((tag, index) => (
                        <span key={index} className="tag">{tag}</span>
                      ))
                    ) : (
                      <span className="no-tags">无标签</span>
                    )}
                  </div>
                  {task.notes && (
                    <div className="task-notes">
                      <div className="detail-label">备注:</div>
                      <p>{task.notes}</p>
                    </div>
                  )}
                  {task.resources.length > 0 && (
                    <div className="detail-item">
                      <span className="detail-label">关联资源:</span>
                      <span className="detail-value">{task.resources.length}个</span>
                    </div>
                  )}
                </div>
                
                <div className="task-actions">
                  <button 
                    className="secondary-button" 
                    onClick={() => handleEditTask(task)}
                  >
                    编辑
                  </button>
                  <button 
                    className="danger-button" 
                    onClick={() => handleDeleteTask(task.id)}
                  >
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 学习资源部分 */}
        <section className="section">
          <div className="section-header">
            <h2>学习资源</h2>
            <button className="primary-button" onClick={() => setIsResourceModalOpen(true)}>
              添加资源
            </button>
          </div>

          <div className="resources-grid">
            {resources.map(resource => (
              <div key={resource.id} className="resource-card">
                <div className="resource-header">
                  <h3>{resource.title}</h3>
                  <div className="resource-type-badge" data-type={resource.type}>
                    {resource.type}
                  </div>
                </div>
                
                <div className="resource-details">
                  <div className="resource-progress">
                    <div className="progress-bar">
                      <div 
                        className="progress-fill" 
                        style={{ width: `${resource.progress}%` }}
                      ></div>
                    </div>
                    <span className="progress-text">{resource.progress}%</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">平台:</span>
                    <span className="detail-value">{resource.platform}</span>
                  </div>
                  <div className="resource-keywords">
                    {resource.keywords.slice(0, 3).map((keyword, index) => (
                      <span key={index} className="keyword">{keyword}</span>
                    ))}
                    {resource.keywords.length > 3 && (
                      <span className="more-keywords">+{resource.keywords.length - 3}</span>
                    )}
                  </div>
                </div>
                
                <div className="resource-actions">
                  <a 
                    href={resource.url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="secondary-button"
                  >
                    访问
                  </a>
                  <button 
                    className="secondary-button" 
                    onClick={() => handleEditResource(resource)}
                  >
                    编辑
                  </button>
                  <button 
                    className="danger-button" 
                    onClick={() => handleDeleteResource(resource.id)}
                  >
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* 任务模态框 */}
      {isTaskModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>{editingTask ? '编辑任务' : '添加任务'}</h2>
              <button 
                className="close-button" 
                onClick={() => setIsTaskModalOpen(false)}
              >
                ×
              </button>
            </div>
            
            <div className="modal-body">
              <form className="task-form">
                <div className="form-group">
                  <label htmlFor="task-title">任务标题</label>
                  <input
                    type="text"
                    id="task-title"
                    value={taskFormData.title}
                    onChange={(e) => setTaskFormData({...taskFormData, title: e.target.value})}
                    required
                  />
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="task-priority">优先级</label>
                    <select
                      id="task-priority"
                      value={taskFormData.priority}
                      onChange={(e) => setTaskFormData({...taskFormData, priority: parseInt(e.target.value) as 1 | 2 | 3})}
                      required
                    >
                      <option value={1}>1</option>
                      <option value={2}>2</option>
                      <option value={3}>3</option>
                    </select>
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="task-status">状态</label>
                    <select
                      id="task-status"
                      value={taskFormData.status}
                      onChange={(e) => setTaskFormData({...taskFormData, status: e.target.value as LearningTask['status']})}
                      required
                    >
                      <option value="want-to-do">想要做</option>
                      <option value="in-progress">进行中</option>
                      <option value="completed">已完成</option>
                    </select>
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="task-deadline">截止日期 (可选)</label>
                    <input
                      type="date"
                      id="task-deadline"
                      value={taskFormData.deadline ? new Date(taskFormData.deadline).toISOString().split('T')[0] : ''}
                      onChange={(e) => setTaskFormData({...taskFormData, deadline: e.target.value ? new Date(e.target.value).getTime() : undefined})}
                    />
                  </div>
                </div>
                
                <div className="form-group">
                  <label htmlFor="task-tags">标签 (逗号分隔)</label>
                  <input
                    type="text"
                    id="task-tags"
                    value={taskFormData.tags}
                    onChange={(e) => setTaskFormData({...taskFormData, tags: e.target.value})}
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="task-notes">备注</label>
                  <textarea
                    id="task-notes"
                    value={taskFormData.notes}
                    onChange={(e) => setTaskFormData({...taskFormData, notes: e.target.value})}
                    rows={3}
                  />
                </div>
              </form>
            </div>
            
            <div className="modal-footer">
              <button 
                className="secondary-button" 
                onClick={() => setIsTaskModalOpen(false)}
              >
                取消
              </button>
              <button 
                className="primary-button" 
                onClick={handleSaveTask}
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 资源模态框 */}
      {isResourceModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>{editingResource ? '编辑资源' : '添加资源'}</h2>
              <button 
                className="close-button" 
                onClick={() => setIsResourceModalOpen(false)}
              >
                ×
              </button>
            </div>
            
            <div className="modal-body">
              <form className="resource-form">
                <div className="form-group">
                  <label htmlFor="resource-title">资源标题</label>
                  <input
                    type="text"
                    id="resource-title"
                    value={resourceFormData.title}
                    onChange={(e) => setResourceFormData({...resourceFormData, title: e.target.value})}
                    required
                  />
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="resource-type">类型</label>
                    <select
                      id="resource-type"
                      value={resourceFormData.type}
                      onChange={(e) => setResourceFormData({...resourceFormData, type: e.target.value as LearningResource['type']})}
                      required
                    >
                      <option value="video">视频</option>
                      <option value="article">文章</option>
                      <option value="course">课程</option>
                      <option value="book">书籍</option>
                      <option value="other">其他</option>
                    </select>
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="resource-platform">平台</label>
                    <select
                      id="resource-platform"
                      value={resourceFormData.platform}
                      onChange={(e) => setResourceFormData({...resourceFormData, platform: e.target.value as LearningResource['platform']})}
                      required
                    >
                      <option value="bilibili">哔哩哔哩</option>
                      <option value="youtube">YouTube</option>
                      <option value="udemy">Udemy</option>
                      <option value="coursera">Coursera</option>
                      <option value="other">其他</option>
                    </select>
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="resource-status">状态</label>
                    <select
                      id="resource-status"
                      value={resourceFormData.status}
                      onChange={(e) => setResourceFormData({...resourceFormData, status: e.target.value as LearningResource['status']})}
                      required
                    >
                      <option value="not-started">未开始</option>
                      <option value="in-progress">进行中</option>
                      <option value="completed">已完成</option>
                    </select>
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="resource-progress">进度 (%)</label>
                    <input
                      type="number"
                      id="resource-progress"
                      value={resourceFormData.progress}
                      onChange={(e) => setResourceFormData({...resourceFormData, progress: parseInt(e.target.value) || 0})}
                      min="0"
                      max="100"
                      required
                    />
                  </div>
                </div>
                
                <div className="form-group">
                  <label htmlFor="resource-url">URL</label>
                  <input
                    type="url"
                    id="resource-url"
                    value={resourceFormData.url}
                    onChange={(e) => setResourceFormData({...resourceFormData, url: e.target.value})}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="resource-keywords">关键词 (逗号分隔)</label>
                  <input
                    type="text"
                    id="resource-keywords"
                    value={resourceFormData.keywords}
                    onChange={(e) => setResourceFormData({...resourceFormData, keywords: e.target.value})}
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="resource-summary">摘要</label>
                  <textarea
                    id="resource-summary"
                    value={resourceFormData.summary}
                    onChange={(e) => setResourceFormData({...resourceFormData, summary: e.target.value})}
                    rows={3}
                  />
                </div>
              </form>
            </div>
            
            <div className="modal-footer">
              <button 
                className="secondary-button" 
                onClick={() => setIsResourceModalOpen(false)}
              >
                取消
              </button>
              <button 
                className="primary-button" 
                onClick={handleSaveResource}
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 导入模态框 */}
      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        format="json"
        onImportComplete={() => {}}
        onImport={handleImport}
        dataType="learningTasks"
      />

      {/* 导出模态框 */}
      <ExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        defaultFormat="json"
        onExport={handleExport}
        dataTypes={dataTypes}
        dataStats={dataStats}
      />
    </div>
  );
};

export default LearningPartnerPage;