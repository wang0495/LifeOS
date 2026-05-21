import React, { useState } from 'react';
import { useTaskContext } from '../core/tasks/TaskContext';
import { Task } from '../core/unified/UnifiedDataModel';
import ResetButton from '../components/common/ResetButton';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { dataManager } from '../core/data/DataManager';
import { FileFormat } from '../components/import-export/ImportExportButton';
import './TodayTaskPage.css';

const TodayTaskPage: React.FC = () => {
  // 使用统一的任务上下文
  const { 
    todayTasks, 
    createTask, 
    updateTask, 
    deleteTask, 
    toggleTaskStatus,
    resetState
  } = useTaskContext();
  
  const [selectedTask, setSelectedTask] = useState<Partial<Task>>({});
  const [showForm, setShowForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  
  // 导入导出所需的数据配置
  const dataTypes = ['tasks'];
  const dataStats = {
    tasks: todayTasks.length
  };
  const dataTypeLabels = {
    tasks: '任务数据'
  };

  // 任务类型选项
  const categoryOptions = [
    { value: 'work', label: '工作', icon: '💼' },
    { value: 'health', label: '健康', icon: '🏥' },
    { value: 'reading', label: '阅读', icon: '📚' },
    { value: 'life', label: '生活', icon: '🏠' },
    { value: 'entertainment', label: '娱乐', icon: '🎮' }
  ];

  // 优先级选项
  const priorityOptions = [
    { value: 'high', label: 'P1', color: '#ff4757', description: '紧急且重要' },
    { value: 'medium', label: 'P2', color: '#ffa502', description: '重要不紧急' },
    { value: 'medium', label: 'P3', color: '#2ed573', description: '紧急不重要' },
    { value: 'low', label: 'P4', color: '#1e90ff', description: '不紧急不重要' }
  ];

  // 重置表单
  const resetForm = () => {
    setSelectedTask({
      title: '',
      priority: 'low',
      category: 'life',
      isToday: true,
      description: ''
    });
    setIsEditing(false);
    setShowForm(false);
  };

  // 保存任务
  const saveTask = (task: Partial<Task>) => {
    if (isEditing && selectedTask.id) {
      // 更新现有任务
      updateTask(selectedTask.id, {
        title: task.title || '',
        description: task.description || '',
        priority: task.priority || 'low',
        category: task.category || 'life',
        status: (task as any).completed ? 'completed' : 'pending'
      });
    } else {
      // 创建新任务
      createTask({
        title: task.title || '',
        description: task.description || '',
        priority: task.priority || 'low',
        category: task.category || 'life',
        status: 'pending',
        isToday: true,
        estimatedTime: 30,
        dueDate: new Date().toISOString()
      });
    }
    resetForm();
  };

  // 编辑任务
  const handleEditTask = (task: Task) => {
    setSelectedTask(task);
    setIsEditing(true);
    setShowForm(true);
  };

  // 过滤任务
  const filteredTasks = todayTasks.filter(task => {
    const matchesSearch = !searchQuery || 
      task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (task.description && task.description.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesFilter = activeFilter === 'all' || 
      (activeFilter === 'completed' && task.status === 'completed') ||
      (activeFilter === 'incomplete' && task.status !== 'completed');
    
    return matchesSearch && matchesFilter;
  });

  // 按优先级和创建时间排序
  const sortedTasks = [...filteredTasks].sort((a, b) => {
    // 先按优先级排序
    const priorityOrder = { high: 1, medium: 2, low: 3 };
    const priorityCompare = priorityOrder[a.priority] - priorityOrder[b.priority];
    
    if (priorityCompare !== 0) return priorityCompare;
    
    // 再按创建时间排序
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  // 统计数据
  const stats = {
    total: todayTasks.length,
    completed: todayTasks.filter(t => t.status === 'completed').length,
    incomplete: todayTasks.filter(t => t.status !== 'completed').length,
    byPriority: {
      P1: todayTasks.filter(t => t.priority === 'high').length,
      P2: todayTasks.filter(t => t.priority === 'medium').length,
      P3: todayTasks.filter(t => t.priority === 'medium').length,
      P4: todayTasks.filter(t => t.priority === 'low').length
    },
    byCategory: todayTasks.reduce((acc, task) => {
      acc[task.category] = (acc[task.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>)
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
    console.log('任务数据导入完成:', result);
    // 导入完成后刷新页面数据
    window.location.reload();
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

  return (
    <div className="today-task-page">
      <div className="page-content">
        {/* 页面顶部按钮 */}
        <div className="top-buttons">
          <ImportExportButton
            operations={['import', 'export']}
            formats={['json', 'csv', 'excel']}
            onImport={handleImportClick}
            onExport={handleExportClick}
            buttonText="今日任务数据管理"
            className=""
          />
          <ResetButton
            onReset={resetState}
            confirmMessage="确定要重置所有今日任务吗？"
            successMessage="今日任务重置成功"
            errorMessage="今日任务重置失败"
          />
          <button 
            className="btn btn-primary" 
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
          >
            添加任务
          </button>
        </div>
        
        <div className="page-header">
          <h1>今天页任务管理</h1>
          <p>高效管理今日任务，提升工作效率</p>
          
          <div className="header-actions">
            <div className="stats-overview">
              <div className="stat-item">
                <span className="stat-number">{stats.total}</span>
                <span className="stat-label">总任务</span>
              </div>
              <div className="stat-item">
                <span className="stat-number">{stats.completed}</span>
                <span className="stat-label">已完成</span>
              </div>
              <div className="stat-item">
                <span className="stat-number">{stats.incomplete}</span>
                <span className="stat-label">未完成</span>
              </div>
            </div>
          </div>
        </div>
        {/* 搜索和过滤 */}
        <div className="filter-section">
          <div className="search-bar">
            <input 
              type="text" 
              placeholder="搜索任务..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          
          <div className="filter-controls">
            <button 
              className={`filter-btn ${activeFilter === 'all' ? 'active' : ''}`}
              onClick={() => setActiveFilter('all')}
            >
              全部
            </button>
            <button 
              className={`filter-btn ${activeFilter === 'completed' ? 'active' : ''}`}
              onClick={() => setActiveFilter('completed')}
            >
              已完成
            </button>
            <button 
              className={`filter-btn ${activeFilter === 'incomplete' ? 'active' : ''}`}
              onClick={() => setActiveFilter('incomplete')}
            >
              未完成
            </button>
          </div>
        </div>

        {/* 表单部分 */}
        {showForm && selectedTask && (
          <div className="form-section">
            <form onSubmit={(e) => {
              e.preventDefault();
              saveTask(selectedTask);
            }} className="today-task-form">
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
                    {isEditing ? '更新' : '保存'}
                  </button>
                </div>
              </div>
              
              <div className="form-content">
                <div className="form-group">
                  <label>任务标题</label>
                  <input
                    type="text"
                    value={selectedTask.title}
                    onChange={(e) => setSelectedTask({ ...selectedTask, title: e.target.value })}
                    required
                  />
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>优先级</label>
                    <select
                      value={selectedTask.priority}
                      onChange={(e) => setSelectedTask({ ...selectedTask, priority: e.target.value as Task['priority'] })}
                    >
                      {priorityOptions.map(priority => (
                        <option key={priority.value} value={priority.value}>
                          <span className="priority-dot" style={{ backgroundColor: priority.color }}></span>
                          {priority.label} - {priority.description}
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  <div className="form-group">
                    <label>分类</label>
                    <select
                      value={selectedTask.category}
                      onChange={(e) => setSelectedTask({ ...selectedTask, category: e.target.value as Task['category'] })}
                    >
                      {categoryOptions.map(category => (
                        <option key={category.value} value={category.value}>
                          {category.icon} {category.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                
                <div className="form-group">
                  <label>描述（可选）</label>
                  <textarea
                    value={selectedTask.description || ''}
                    onChange={(e) => setSelectedTask({ ...selectedTask, description: e.target.value })}
                    placeholder="添加任务描述..."
                    rows={3}
                  />
                </div>
                

              </div>
            </form>
          </div>
        )}

        {/* 任务列表 */}
        <div className="tasks-section">
          <h2>任务列表</h2>
          
          {sortedTasks.length === 0 ? (
            <div className="empty-state">
              <h3>暂无任务</h3>
              <p>点击"添加任务"按钮开始创建你的第一个任务</p>
            </div>
          ) : (
            <div className="tasks-grid">
              {sortedTasks.map(task => {
                const categoryInfo = categoryOptions.find(cat => cat.value === task.category);
                const priorityInfo = priorityOptions.find(p => {
                  // 映射优先级
                  if (task.priority === 'high') return p.value === 'high';
                  if (task.priority === 'medium') return p.label === 'P2' || p.label === 'P3';
                  return p.value === 'low';
                });
                
                return (
                  <div key={task.id} className="task-card">
                    <div className="task-header">
                      <div className="task-checkbox">
                        <input
                          type="checkbox"
                          checked={task.status === 'completed'}
                          onChange={() => toggleTaskStatus(task.id)}
                        />
                      </div>
                      
                      <div className="task-content">
                        <div className="task-title">
                          <span className={task.status === 'completed' ? 'task-completed' : ''}>
                            {task.title}
                          </span>
                        </div>
                        
                        <div className="task-meta">
                          <div className="task-category">
                            {categoryInfo?.icon} {categoryInfo?.label}
                          </div>
                          <div className="task-priority" style={{ color: priorityInfo?.color }}>
                            <span className="priority-dot" style={{ backgroundColor: priorityInfo?.color }}></span>
                            {priorityInfo?.label}
                          </div>
                          {task.createdAt && (
                            <div className="task-date">
                              {new Date(task.createdAt).toLocaleString()}
                            </div>
                          )}
                        </div>
                        
                        {task.description && (
                          <div className="task-description">
                            {task.description}
                          </div>
                        )}
                        

                      </div>
                      
                      <div className="task-actions">
                        <button 
                          className="btn btn-sm btn-edit"
                          onClick={() => handleEditTask(task)}
                        >
                          编辑
                        </button>
                        <button 
                          className="btn btn-sm btn-delete"
                          onClick={() => deleteTask(task.id)}
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 统计图表 */}
        <div className="stats-section">
          <h2>统计分析</h2>
          <div className="stats-grid">
            {/* 按优先级统计 */}
            <div className="stat-card">
              <h3>按优先级分布</h3>
              <div className="priority-stats">
                {priorityOptions.map(priority => {
                  // 计算该优先级的任务数量
                  let count = 0;
                  if (priority.label === 'P1') {
                    count = stats.byPriority.P1;
                  } else if (priority.label === 'P2' || priority.label === 'P3') {
                    count = stats.byPriority.P2;
                  } else {
                    count = stats.byPriority.P4;
                  }
                  
                  return (
                    <div key={priority.label} className="priority-stat-item">
                      <span className="priority-info">
                        <span className="priority-dot" style={{ backgroundColor: priority.color }}></span>
                        {priority.label}
                      </span>
                      <div className="stat-bar">
                        <div 
                          className="stat-bar-fill" 
                          style={{ 
                            width: `${stats.total > 0 ? (count / stats.total) * 100 : 0}%`,
                            backgroundColor: priority.color 
                          }}
                        ></div>
                        <span className="stat-number">
                          {count}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            
            {/* 按分类统计 */}
            <div className="stat-card">
              <h3>按分类分布</h3>
              <div className="category-stats">
                {categoryOptions.map(category => (
                  <div key={category.value} className="category-stat-item">
                    <span className="category-info">
                      {category.icon} {category.label}
                    </span>
                    <div className="stat-bar">
                      <div 
                        className="stat-bar-fill" 
                        style={{ 
                          width: `${stats.total > 0 ? ((stats.byCategory[category.value] || 0) / stats.total) * 100 : 0}%`
                        }}
                      ></div>
                      <span className="stat-number">
                        {stats.byCategory[category.value] || 0}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 导入模态框 */}
        <ImportModal
          isOpen={importModalOpen}
          onClose={() => setImportModalOpen(false)}
          format={selectedImportFormat}
          onImportComplete={handleImportComplete}
          onImport={handleImport}
          dataType="tasks"
        />

        {/* 导出模态框 */}
        <ExportModal
          isOpen={exportModalOpen}
          onClose={() => setExportModalOpen(false)}
          defaultFormat={selectedExportFormat}
          dataTypes={dataTypes}
          onExport={handleExport}
          dataStats={dataStats}
          dataTypeLabels={dataTypeLabels}
        />
      </div>
    </div>
  );
};

export default TodayTaskPage;