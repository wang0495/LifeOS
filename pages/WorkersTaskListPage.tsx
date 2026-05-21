import React, { useState, useEffect } from 'react';
import { WorkTask } from '../types/index';
import { getData, saveData } from '../services/storageService';
import { LocalDataService } from '../services/localDataService';
import { dataManager } from '../core/data/DataManager';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { FileFormat } from '../components/import-export/ImportExportButton';
import './WorkersTaskListPage.css';

const WorkersTaskListPage: React.FC = () => {
  const [tasks, setTasks] = useState<WorkTask[]>([]);
  const [newTask, setNewTask] = useState<Partial<WorkTask>>({ 
    title: '',
    status: 'pending',
    priority: 'medium',
    project: '',
    dueDate: Date.now() + 7 * 24 * 60 * 60 * 1000, // 默认一周后
    milestones: [],
    hoursSpent: 0,
    notes: ''
  });
  
  // 本地数据服务实例
  const localDataService = LocalDataService.getInstance();
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  const [activeView, setActiveView] = useState<string>('pending');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>(['workersTasks']);
  const [dataStats, setDataStats] = useState<any>({});

  // 任务状态选项
  const statusOptions = [
    { value: 'pending', label: '待开始', color: '#9e9e9e' },
    { value: 'in-progress', label: '进行中', color: '#2196f3' },
    { value: 'waiting-for-next', label: '等待下一步', color: '#ff9800' },
    { value: 'finished', label: '已完成', color: '#4caf50' },
    { value: 'out-of-time', label: '过期', color: '#f44336' },
    { value: 'halt', label: '中止', color: '#9c27b0' },
    { value: 'forgotten', label: '搁置', color: '#795548' }
  ];

  // 优先级选项
  const priorityOptions = [
    { value: 'high', label: '高', color: '#f44336' },
    { value: 'medium', label: '中', color: '#ff9800' },
    { value: 'low', label: '低', color: '#4caf50' }
  ];

  // 视图选项
  const viewOptions = [
    { id: 'pending', label: '待处理任务', statuses: ['pending', 'in-progress'] },
    { id: 'waiting', label: '等待中任务', statuses: ['waiting-for-next'] },
    { id: 'completed', label: '已完成任务', statuses: ['finished'] },
    { id: 'overdue', label: '过期任务', statuses: ['out-of-time'] },
    { id: 'halted', label: '已中止任务', statuses: ['halt', 'forgotten'] },
    { id: 'all', label: '所有任务', statuses: [] }
  ];

  // 加载任务数据
  useEffect(() => {
    const loadTasks = async () => {
      const savedTasks = await getData<WorkTask[]>('workersTasks', []);
      setTasks(savedTasks);
      
      // 更新数据统计
      setDataStats({
        workersTasks: savedTasks.length
      });
    };
    
    loadTasks();
  }, []);

  // 保存任务数据
  const saveTasks = async (updatedTasks: WorkTask[]) => {
    await saveData('workersTasks', updatedTasks);
    setTasks(updatedTasks);
    // 同步到任务管理系统
    await syncToTaskManagement(updatedTasks);
  };

  // 单向同步：将工作清单任务同步到任务管理系统
  const syncToTaskManagement = async (workTasks: WorkTask[]) => {
    try {
      // 获取现有的任务管理数据
      const taskManagementResult = await localDataService.getTaskData();
      if (!taskManagementResult.success) {
        console.error('获取任务管理数据失败:', taskManagementResult.error);
        return;
      }

      const existingTasks = taskManagementResult.data || [];
      const syncedTasks: any[] = [];

      // 转换工作清单任务为任务管理格式
      for (const workTask of workTasks) {
        // 检查任务是否已经同步过
        const existingTask = existingTasks.find((t: any) => 
          t.tags?.includes(`synced-from-worker-task:${workTask.id}`)
        );

        const taskData = {
          title: workTask.title,
          description: workTask.notes || '',
          priority: workTask.priority as 'low' | 'medium' | 'high' | 'urgent',
          status: workTask.status.replace('-', '_') as 'pending' | 'in_progress' | 'completed' | 'cancelled',
          dueDate: workTask.dueDate ? new Date(workTask.dueDate).toISOString() : null,
          estimatedTime: workTask.hoursSpent * 60, // 转换为分钟
          actualTime: workTask.hoursSpent * 60, // 转换为分钟
          completedAt: workTask.status === 'finished' ? new Date(workTask.updatedAt || Date.now()).toISOString() : null,
          tags: ['工作清单', `synced-from-worker-task:${workTask.id}`],
          userId: 'user1',
          projectId: null,
          parentId: null,
          isExpanded: true,
          level: 0,
          progress: workTask.status === 'finished' ? 100 : 0,
          subtasks: [],
          pomodoros: 0,
          reminders: [],
          repeat: null
        };

        if (existingTask) {
          // 更新现有任务
          syncedTasks.push({ ...existingTask, ...taskData, updatedAt: new Date().toISOString() });
        } else {
          // 创建新任务
          syncedTasks.push({ 
            ...taskData,
            id: `worker-task-${workTask.id}`,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        }
      }

      // 保留未从工作清单同步的任务
      const nonSyncedTasks = existingTasks.filter((t: any) => 
        !t.tags?.some((tag: string) => tag.startsWith('synced-from-worker-task:'))
      );

      // 合并所有任务
      const allTasks = [...nonSyncedTasks, ...syncedTasks];

      // 保存到任务管理系统
      await localDataService.saveTaskData(allTasks);
      console.log('工作清单任务已同步到任务管理系统');
    } catch (error) {
      console.error('同步到任务管理系统失败:', error);
    }
  };

  // 处理表单提交
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newTask.title) return;

    const taskToSave: WorkTask = {
      id: editingId || Date.now().toString(),
      title: newTask.title,
      status: newTask.status as WorkTask['status'],
      priority: newTask.priority as WorkTask['priority'],
      project: newTask.project || '',
      dueDate: newTask.dueDate || Date.now(),
      createdAt: editingId ? tasks.find(t => t.id === editingId)?.createdAt || Date.now() : Date.now(),
      updatedAt: Date.now(),
      milestones: newTask.milestones || [],
      hoursSpent: newTask.hoursSpent || 0,
      notes: newTask.notes || ''
    };

    let updatedTasks;
    if (editingId) {
      updatedTasks = tasks.map(task => task.id === editingId ? taskToSave : task);
    } else {
      updatedTasks = [...tasks, taskToSave];
    }

    await saveTasks(updatedTasks);
    resetForm();
  };

  // 重置表单
  const resetForm = () => {
    setNewTask({ 
      title: '',
      status: 'pending',
      priority: 'medium',
      project: '',
      dueDate: Date.now() + 7 * 24 * 60 * 60 * 1000,
      milestones: [],
      hoursSpent: 0,
      notes: ''
    });
    setIsEditing(false);
    setEditingId('');
    setShowForm(false);
  };

  // 编辑任务
  const handleEdit = (task: WorkTask) => {
    setNewTask(task);
    setIsEditing(true);
    setEditingId(task.id);
    setShowForm(true);
  };

  // 删除任务
  const handleDelete = async (id: string) => {
    const updatedTasks = tasks.filter(task => task.id !== id);
    await saveTasks(updatedTasks);
  };

  // 更新任务状态
  const updateTaskStatus = async (id: string, status: WorkTask['status']) => {
    const updatedTasks = tasks.map(task => {
      if (task.id === id) {
        return {
          ...task,
          status,
          updatedAt: Date.now()
        };
      }
      return task;
    });
    await saveTasks(updatedTasks);
  };

  // 更新任务优先级
  const updateTaskPriority = async (id: string, priority: WorkTask['priority']) => {
    const updatedTasks = tasks.map(task => {
      if (task.id === id) {
        return {
          ...task,
          priority,
          updatedAt: Date.now()
        };
      }
      return task;
    });
    await saveTasks(updatedTasks);
  };

  // 过滤任务
  const filteredTasks = tasks.filter(task => {
    // 按搜索条件过滤
    const matchesSearch = !searchQuery || 
      task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.project.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.notes.toLowerCase().includes(searchQuery.toLowerCase());
    
    // 按视图过滤
    const currentView = viewOptions.find(v => v.id === activeView);
    if (currentView && currentView.statuses.length > 0) {
      return matchesSearch && currentView.statuses.includes(task.status);
    }
    
    return matchesSearch;
  });

  // 按优先级和截止日期排序
  const sortedTasks = [...filteredTasks].sort((a, b) => {
    // 先按状态排序
    const statusOrder = { pending: 0, 'in-progress': 1, 'waiting-for-next': 2, finished: 3, 'out-of-time': 4, halt: 5, forgotten: 6 };
    const statusDiff = statusOrder[a.status] - statusOrder[b.status];
    if (statusDiff !== 0) return statusDiff;
    
    // 再按优先级排序
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    const priorityDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
    if (priorityDiff !== 0) return priorityDiff;
    
    // 最后按截止日期排序
    return a.dueDate - b.dueDate;
  });

  // 添加里程碑
  const addMilestone = () => {
    setNewTask(prev => ({
      ...prev,
      milestones: [...(prev.milestones || []), '']
    }));
  };

  // 更新里程碑
  const updateMilestone = (index: number, value: string) => {
    setNewTask(prev => {
      const updatedMilestones = [...(prev.milestones || [])];
      updatedMilestones[index] = value;
      return {
        ...prev,
        milestones: updatedMilestones
      };
    });
  };

  // 删除里程碑
  const removeMilestone = (index: number) => {
    setNewTask(prev => {
      const updatedMilestones = [...(prev.milestones || [])];
      updatedMilestones.splice(index, 1);
      return {
        ...prev,
        milestones: updatedMilestones
      };
    });
  };

  // 生成周报数据
  const generateWeeklyReport = () => {
    const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const completedTasks = tasks.filter(task => 
      task.status === 'finished' && task.updatedAt >= oneWeekAgo
    );
    
    return {
      totalTasks: completedTasks.length,
      totalHours: completedTasks.reduce((sum, task) => sum + task.hoursSpent, 0),
      tasks: completedTasks
    };
  };

  // 处理导入按钮点击
  const handleImportClick = (format: FileFormat) => {
    setSelectedImportFormat(format);
    setImportModalOpen(true);
  };

  // 处理导出按钮点击
  const handleExportClick = (format: FileFormat) => {
    setSelectedExportFormat(format);
    setExportModalOpen(true);
  };

  // 处理导入完成
  const handleImportComplete = async (result: any) => {
    console.log('导入完成:', result);
    // 导入完成后刷新数据
    const savedTasks = await getData<WorkTask[]>('workersTasks', []);
    setTasks(savedTasks);
    
    // 更新数据统计
    setDataStats({
      workersTasks: savedTasks.length
    });
    
    setImportModalOpen(false);
  };

  // 处理导入
  const handleImport = async (fileContent: string | ArrayBuffer, format: FileFormat, options: any) => {
    return await dataManager.importData(fileContent, format, {
      mode: options.mode,
      validate: options.validate,
      skipExisting: options.skipExisting,
      progressCallback: options.progressCallback
    });
  };

  // 处理导出
  const handleExport = async (options: any) => {
    return await dataManager.exportData({
      types: options.types,
      format: options.format,
      scope: options.scope,
      progressCallback: options.progressCallback
    });
  };

  // 计算任务统计数据
  const calculateTaskStats = () => {
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(task => task.status === 'finished').length;
    const pendingTasks = tasks.filter(task => task.status === 'pending' || task.status === 'in-progress').length;
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    
    return {
      totalTasks,
      completedTasks,
      pendingTasks,
      completionRate
    };
  };

  const weeklyReport = generateWeeklyReport();
  const taskStats = calculateTaskStats();

  return (
    <div className="workers-task-list-page">
      <div className="page-header">
        <h1>打工人的工作清单</h1>
        <p>高效管理日常工作事项，支持任务状态跟踪、优先级管理和项目关联</p>
        
        <div className="header-actions">
          <button 
            className="btn btn-primary" 
            onClick={() => setShowForm(true)}
          >
            添加任务
          </button>
          <ImportExportButton
            operations={['import', 'export']}
            formats={['json', 'csv', 'excel']}
            onImport={handleImportClick}
            onExport={handleExportClick}
            buttonText="工作清单管理"
            className="ml-2"
          />
        </div>
      </div>

      <div className="page-content">
        {/* 搜索和视图切换 */}
        <div className="filter-section">
          <div className="search-bar">
            <input 
              type="text" 
              placeholder="搜索任务、项目或备注..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          
          <div className="view-navigation">
            {viewOptions.map(view => (
              <button 
                key={view.id}
                className={`view-btn ${activeView === view.id ? 'active' : ''}`}
                onClick={() => setActiveView(view.id)}
              >
                {view.label}
              </button>
            ))}
          </div>
        </div>

        {/* 表单部分 */}
        {showForm && (
          <div className="form-section">
            <form onSubmit={handleSubmit} className="task-form">
              <div className="form-header">
                <h2>{isEditing ? '编辑任务' : '添加任务'}</h2>
                <div className="form-actions">
                  <button 
                    className="btn btn-secondary" 
                    onClick={resetForm}
                  >
                    取消
                  </button>
                  <button 
                    className="btn btn-primary" 
                    type="submit"
                  >
                    {isEditing ? '更新任务' : '保存任务'}
                  </button>
                </div>
              </div>
              
              <div className="form-content">
                <div className="form-row">
                  <div className="form-group">
                    <label>任务标题</label>
                    <input
                      type="text"
                      value={newTask.title}
                      onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                      required
                    />
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>状态</label>
                    <select
                      value={newTask.status}
                      onChange={(e) => setNewTask({ ...newTask, status: e.target.value as WorkTask['status'] })}
                    >
                      {statusOptions.map(option => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  <div className="form-group">
                    <label>优先级</label>
                    <select
                      value={newTask.priority}
                      onChange={(e) => setNewTask({ ...newTask, priority: e.target.value as WorkTask['priority'] })}
                    >
                      {priorityOptions.map(option => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  <div className="form-group">
                    <label>项目</label>
                    <input
                      type="text"
                      value={newTask.project}
                      onChange={(e) => setNewTask({ ...newTask, project: e.target.value })}
                      placeholder="任务所属项目"
                    />
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>截止日期</label>
                    <input
                      type="date"
                      value={newTask.dueDate ? new Date(newTask.dueDate).toISOString().split('T')[0] : ''}
                      onChange={(e) => setNewTask({ ...newTask, dueDate: new Date(e.target.value).getTime() })}
                    />
                  </div>
                  
                  <div className="form-group">
                    <label>耗时 (小时)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={newTask.hoursSpent || 0}
                      onChange={(e) => setNewTask({ ...newTask, hoursSpent: parseFloat(e.target.value) || 0 })}
                    />
                  </div>
                </div>
                
                <div className="form-section">
                  <div className="section-header">
                    <h3>里程碑</h3>
                    <button 
                      type="button" 
                      className="btn btn-sm btn-secondary"
                      onClick={addMilestone}
                    >
                      添加里程碑
                    </button>
                  </div>
                  
                  {newTask.milestones?.map((milestone, index) => (
                    <div key={index} className="milestone-item">
                      <input
                        type="text"
                        value={milestone}
                        onChange={(e) => updateMilestone(index, e.target.value)}
                        placeholder={`里程碑 ${index + 1}`}
                      />
                      <button 
                        type="button" 
                        className="btn btn-sm btn-delete"
                        onClick={() => removeMilestone(index)}
                      >
                        删除
                      </button>
                    </div>
                  ))}
                </div>
                
                <div className="form-group">
                  <label>备注</label>
                  <textarea
                    value={newTask.notes}
                    onChange={(e) => setNewTask({ ...newTask, notes: e.target.value })}
                    placeholder="任务描述、执行要点等"
                    rows={4}
                  />
                </div>
              </div>
            </form>
          </div>
        )}

        {/* 任务列表 */}
        <div className="tasks-section">
          <div className="tasks-list">
            {sortedTasks.map(task => {
              const statusInfo = statusOptions.find(opt => opt.value === task.status);
              const priorityInfo = priorityOptions.find(opt => opt.value === task.priority);
              
              return (
                <div key={task.id} className={`task-card ${task.status}`}>
                  <div className="task-header">
                    <div className="task-title-row">
                      <h3>{task.title}</h3>
                      <div className="task-actions">
                        <button 
                          className="btn btn-sm btn-edit"
                          onClick={() => handleEdit(task)}
                        >
                          编辑
                        </button>
                        <button 
                          className="btn btn-sm btn-delete"
                          onClick={() => handleDelete(task.id)}
                        >
                          删除
                        </button>
                      </div>
                    </div>
                    
                    <div className="task-meta">
                      <span 
                        className="status-badge" 
                        style={{ backgroundColor: `${statusInfo?.color}33`, color: statusInfo?.color }}
                      >
                        {statusInfo?.label}
                      </span>
                      <span 
                        className="priority-badge" 
                        style={{ backgroundColor: `${priorityInfo?.color}33`, color: priorityInfo?.color }}
                      >
                        {priorityInfo?.label}优先级
                      </span>
                      {task.project && (
                        <span className="project-badge">
                          {task.project}
                        </span>
                      )}
                    </div>
                  </div>
                  
                  <div className="task-details">
                    <div className="task-due-date">
                      <strong>截止日期:</strong> {new Date(task.dueDate).toLocaleDateString()}
                    </div>
                    
                    {task.hoursSpent > 0 && (
                      <div className="task-hours">
                        <strong>耗时:</strong> {task.hoursSpent} 小时
                      </div>
                    )}
                    
                    {task.milestones && task.milestones.length > 0 && (
                      <div className="task-milestones">
                        <strong>里程碑:</strong>
                        <ul>
                          {task.milestones.map((milestone, index) => (
                            <li key={index}>{milestone}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    
                    {task.notes && (
                      <div className="task-notes">
                        <strong>备注:</strong> {task.notes}
                      </div>
                    )}
                  </div>
                  
                  <div className="task-footer">
                    <div className="task-date">
                      创建于: {new Date(task.createdAt).toLocaleDateString()}
                    </div>
                    
                    <div className="task-status-actions">
                      <select
                        value={task.status}
                        onChange={(e) => updateTaskStatus(task.id, e.target.value as WorkTask['status'])}
                      >
                        {statusOptions.map(option => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          
          {sortedTasks.length === 0 && (
            <div className="empty-state">
              <h3>暂无任务</h3>
              <p>点击"添加任务"按钮开始管理你的工作事项</p>
            </div>
          )}
        </div>

        {/* 周报数据 */}
        {activeView === 'completed' && (
          <div className="weekly-report">
            <div className="report-header">
              <h2>本周完成任务统计</h2>
            </div>
            <div className="report-content">
              <div className="report-stats">
                <div className="stat-item">
                  <span className="stat-number">{weeklyReport.totalTasks}</span>
                  <span className="stat-label">完成任务数</span>
                </div>
                <div className="stat-item">
                  <span className="stat-number">{weeklyReport.totalHours}</span>
                  <span className="stat-label">总耗时 (小时)</span>
                </div>
              </div>
              
              {weeklyReport.tasks.length > 0 && (
                <div className="report-tasks">
                  <h3>本周完成的任务</h3>
                  <ul>
                    {weeklyReport.tasks.map(task => (
                      <li key={task.id}>
                        <strong>{task.title}</strong>
                        <span className="task-hours">({task.hoursSpent}小时)</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      
      {/* 导入模态框 */}
      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        format={selectedImportFormat}
        onImportComplete={handleImportComplete}
        onImport={handleImport}
        dataType="workersTasks"
      />
      
      {/* 导出模态框 */}
      <ExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        defaultFormat={selectedExportFormat}
        dataTypes={dataTypes}
        onExport={handleExport}
        dataStats={dataStats}
        dataTypeLabels={{
          workersTasks: '工作清单'
        }}
      />
    </div>
  );
};

export default WorkersTaskListPage;