import React, { useState, useEffect } from 'react';
import { Plus, Check, X, Edit3, Trash2, Calendar, Clock, Flag, Filter, Search, BarChart3, Target, AlertCircle } from 'lucide-react';
import { Task, TaskPriority, TaskStatus } from '../../core/unified/UnifiedDataModel';

interface SubTask {
  id: string;
  title: string;
  completed: boolean;
  createdAt: Date;
}

interface TaskStats {
  total: number;
  completed: number;
  inProgress: number;
  overdue: number;
  completionRate: number;
}

const TaskManagerUI: React.FC = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filteredTasks, setFilteredTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'dueDate' | 'priority' | 'createdAt' | 'title'>('createdAt');
  const [viewMode, setViewMode] = useState<'list' | 'kanban' | 'calendar'>('list');

  // 表单状态
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    priority: 'medium' as Task['priority'],
    category: '工作',
    dueDate: '',
    tags: '',
    estimatedTime: '',
    notes: '',
    reminder: '',
    repeat: '' as Task['repeat'] | ''
  });

  // 预设分类
  const categories = ['工作', '学习', '生活', '健康', '娱乐', '社交', '家庭'];
  
  // 优先级配置
  const priorityConfig = {
    urgent: { label: '紧急', color: '#EF4444', icon: '🚨' },
    high: { label: '高', color: '#F59E0B', icon: '🔴' },
    medium: { label: '中', color: '#10B981', icon: '🟡' },
    low: { label: '低', color: '#6B7280', icon: '🟢' }
  };

  // 状态配置
  const statusConfig = {
    pending: { label: '待办', color: '#3B82F6', icon: '⏳' },
    'in-progress': { label: '进行中', color: '#F59E0B', icon: '🔄' },
    completed: { label: '已完成', color: '#10B981', icon: '✅' },
    cancelled: { label: '已取消', color: '#6B7280', icon: '❌' }
  };

  // 加载任务数据
  // 模拟任务数据，实际应从统一数据服务获取
  const loadTasks = async () => {
    setIsLoading(true);
    try {
      // 模拟从统一数据服务获取任务数据
      const mockTasks: Task[] = [];
      
      setTasks(mockTasks);
      applyFilters(mockTasks);
    } catch (error) {
      console.error('加载任务失败:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // 应用过滤和排序
  const applyFilters = (taskList: Task[]) => {
    let filtered = [...taskList];

    // 搜索过滤
    if (searchTerm) {
      filtered = filtered.filter(task => 
        task.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    // 状态过滤
    if (filterStatus !== 'all') {
      filtered = filtered.filter(task => task.status === filterStatus);
    }

    // 优先级过滤
    if (filterPriority !== 'all') {
      filtered = filtered.filter(task => task.priority === filterPriority);
    }

    // 分类过滤
    if (filterCategory !== 'all') {
      filtered = filtered.filter(task => task.category === filterCategory);
    }

    // 排序
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'dueDate':
          if (!a.dueDate && !b.dueDate) return 0;
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
        case 'priority':
          const priorityOrder = { urgent: 4, high: 3, medium: 2, low: 1 };
          return priorityOrder[b.priority] - priorityOrder[a.priority];
        case 'createdAt':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'title':
          return a.title.localeCompare(b.title);
        default:
          return 0;
      }
    });

    setFilteredTasks(filtered);
  };

  // 添加任务
  const handleAddTask = async () => {
    if (!formData.title.trim()) return;

    const newTask: Task = {
      id: `task_${Date.now()}`,
      title: formData.title,
      description: formData.description,
      priority: formData.priority,
      status: 'pending',
      category: formData.category,
      dueDate: formData.dueDate ? new Date(formData.dueDate).toISOString() : null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      tags: formData.tags ? formData.tags.split(',').map(tag => tag.trim()) : [],
      estimatedTime: formData.estimatedTime ? parseInt(formData.estimatedTime) : 0,
      actualTime: 0,
      completedAt: null,
      reminders: formData.reminder ? [{ id: `reminder_${Date.now()}`, minutes: 0, enabled: true }] : [],
      repeat: formData.repeat || null,
      subtasks: [],
      parentId: null,
      isExpanded: true,
      level: 0,
      progress: 0,
      pomodoros: 0,
      projectId: null,
      isCalendarEvent: false,
      location: undefined,
      attendees: undefined,
      color: undefined,
      allDay: undefined,
      recurrence: undefined,
      reminderMinutes: undefined,
      userId: 'user_123'
    };

    const updatedTasks = [newTask, ...tasks];
    setTasks(updatedTasks);
    applyFilters(updatedTasks);

    // 重置表单
    setFormData({
      title: '',
      description: '',
      priority: 'medium',
      category: '工作',
      dueDate: '',
      tags: '',
      estimatedTime: '',
      notes: '',
      reminder: '',
      repeat: ''
    });
    setShowAddForm(false);
  };

  // 更新任务状态
  const updateTaskStatus = (taskId: string, newStatus: Task['status']) => {
    const updatedTasks = tasks.map(task => {
      if (task.id === taskId) {
        return {
          ...task,
          status: newStatus,
          completedAt: newStatus === 'completed' ? new Date().toISOString() : null,
          updatedAt: new Date().toISOString()
        };
      }
      return task;
    });
    setTasks(updatedTasks);
    applyFilters(updatedTasks);
  };

  // 删除任务
  const deleteTask = (taskId: string) => {
    const updatedTasks = tasks.filter(task => task.id !== taskId);
    setTasks(updatedTasks);
    applyFilters(updatedTasks);
  };

  // 获取任务统计
  const getTaskStats = (): TaskStats => {
    const total = tasks.length;
    const completed = tasks.filter(task => task.status === 'completed').length;
    const inProgress = tasks.filter(task => task.status === 'in_progress').length;
    const now = new Date();
    const overdue = tasks.filter(task => 
      task.dueDate && new Date(task.dueDate) < now && task.status !== 'completed'
    ).length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    return { total, completed, inProgress, overdue, completionRate };
  };

  // 计算过期任务
  const isOverdue = (task: Task) => {
    if (!task.dueDate || task.status === 'completed') return false;
    return new Date() > new Date(task.dueDate);
  };

  // 格式化日期
  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('zh-CN', { 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // 格式化时间
  const formatTime = (minutes: number) => {
    if (minutes < 60) return `${minutes}分钟`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return remainingMinutes > 0 ? `${hours}小时${remainingMinutes}分钟` : `${hours}小时`;
  };

  useEffect(() => {
    loadTasks();
  }, []);

  useEffect(() => {
    applyFilters(tasks);
  }, [searchTerm, filterStatus, filterPriority, filterCategory, sortBy]);

  const stats = getTaskStats();

  if (isLoading) {
    return (
      <div className="task-manager-loading">
        <div className="loading-spinner">⟳</div>
        <p>正在加载任务数据...</p>
      </div>
    );
  }

  return (
    <div className="task-manager-ui">
      {/* 头部统计 */}
      <div className="task-stats">
        <div className="stat-card">
          <div className="stat-icon">📊</div>
          <div className="stat-content">
            <div className="stat-number">{stats.total}</div>
            <div className="stat-label">总任务</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">✅</div>
          <div className="stat-content">
            <div className="stat-number">{stats.completed}</div>
            <div className="stat-label">已完成</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🔄</div>
          <div className="stat-content">
            <div className="stat-number">{stats.inProgress}</div>
            <div className="stat-label">进行中</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">⚠️</div>
          <div className="stat-content">
            <div className="stat-number">{stats.overdue}</div>
            <div className="stat-label">已逾期</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">📈</div>
          <div className="stat-content">
            <div className="stat-number">{stats.completionRate}%</div>
            <div className="stat-label">完成率</div>
          </div>
        </div>
      </div>

      {/* 工具栏 */}
      <div className="task-toolbar">
        <div className="toolbar-left">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="搜索任务..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
            />
          </div>
          
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="filter-select"
          >
            <option value="all">所有状态</option>
            <option value="pending">待办</option>
            <option value="in-progress">进行中</option>
            <option value="completed">已完成</option>
            <option value="cancelled">已取消</option>
          </select>

          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className="filter-select"
          >
            <option value="all">所有优先级</option>
            <option value="urgent">紧急</option>
            <option value="high">高</option>
            <option value="medium">中</option>
            <option value="low">低</option>
          </select>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="filter-select"
          >
            <option value="all">所有分类</option>
            {categories.map(category => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="sort-select"
          >
            <option value="createdAt">创建时间</option>
            <option value="dueDate">截止日期</option>
            <option value="priority">优先级</option>
            <option value="title">标题</option>
          </select>
        </div>

        <div className="toolbar-right">
          <button
            onClick={() => setShowAddForm(true)}
            className="add-task-btn"
          >
            <Plus size={16} />
            添加任务
          </button>
        </div>
      </div>

      {/* 任务列表 */}
      <div className="task-list">
        {filteredTasks.length === 0 ? (
          <div className="empty-state">
            <Target size={48} />
            <h3>暂无任务</h3>
            <p>点击"添加任务"开始创建您的第一个任务</p>
          </div>
        ) : (
          filteredTasks.map(task => (
            <div key={task.id} className={`task-card ${task.status} ${isOverdue(task) ? 'overdue' : ''}`}>
              <div className="task-header">
                <div className="task-title-section">
                  <h3 className="task-title">{task.title}</h3>
                  <div className="task-meta">
                    <span className={`priority-badge priority-${task.priority}`}>
                      {priorityConfig[task.priority].icon} {priorityConfig[task.priority].label}
                    </span>
                    <span className="category-badge">{task.category}</span>
                    {task.tags.map(tag => (
                      <span key={tag} className="tag-badge">{tag}</span>
                    ))}
                  </div>
                </div>
                
                <div className="task-actions">
                  {task.status === 'pending' && (
                    <button
                      onClick={() => updateTaskStatus(task.id, 'in_progress')}
                      className="action-btn start-btn"
                      title="开始任务"
                    >
                      🚀
                    </button>
                  )}
                  {task.status === 'in_progress' && (
                    <button
                      onClick={() => updateTaskStatus(task.id, 'completed')}
                      className="action-btn complete-btn"
                      title="完成任务"
                    >
                      <Check size={16} />
                    </button>
                  )}
                  <button
                    onClick={() => deleteTask(task.id)}
                    className="action-btn delete-btn"
                    title="删除任务"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              <div className="task-content">
                <p className="task-description">{task.description}</p>
                
                {task.subtasks.length > 0 && (
                  <div className="subtasks">
                    <h4>子任务:</h4>
                    {task.subtasks.map(subtask => (
                      <div key={subtask.id} className="subtask">
                        <input
                            type="checkbox"
                            checked={!!subtask.completedAt}
                            onChange={() => {}}
                            className="subtask-checkbox"
                          />
                          <span className={subtask.completedAt ? 'completed' : ''}>
                            {subtask.title}
                          </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="task-details">
                  {task.dueDate && (
                    <div className={`due-date ${isOverdue(task) ? 'overdue' : ''}`}>
                      <Calendar size={14} />
                      <span>截止: {formatDate(task.dueDate)}</span>
                      {isOverdue(task) && <AlertCircle size={14} className="overdue-icon" />}
                    </div>
                  )}
                  
                  {task.estimatedTime && (
                    <div className="time-estimate">
                      <Clock size={14} />
                      <span>预计: {formatTime(task.estimatedTime)}</span>
                    </div>
                  )}

                  <div className="task-status">
                    <span className={`status-badge status-${task.status}`}>
                      {statusConfig[task.status].icon} {statusConfig[task.status].label}
                    </span>
                  </div>
                </div>

                {task.description && (
                  <div className="task-notes">
                    <strong>备注:</strong> {task.description}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* 添加任务表单 */}
      {showAddForm && (
        <div className="task-form-overlay">
          <div className="task-form">
            <div className="form-header">
              <h3>添加新任务</h3>
              <button
                onClick={() => setShowAddForm(false)}
                className="close-btn"
              >
                <X size={20} />
              </button>
            </div>

            <div className="form-content">
              <div className="form-group">
                <label>任务标题 *</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="输入任务标题"
                  className="form-input"
                  required
                />
              </div>

              <div className="form-group">
                <label>任务描述</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="输入任务描述"
                  rows={3}
                  className="form-textarea"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>优先级</label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData(prev => ({ ...prev, priority: e.target.value as Task['priority'] }))}
                    className="form-select"
                  >
                    <option value="low">低优先级</option>
                    <option value="medium">中优先级</option>
                    <option value="high">高优先级</option>
                    <option value="urgent">紧急</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>分类</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                    className="form-select"
                  >
                    {categories.map(category => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>截止日期</label>
                  <input
                    type="datetime-local"
                    value={formData.dueDate}
                    onChange={(e) => setFormData(prev => ({ ...prev, dueDate: e.target.value }))}
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label>预计时间（分钟）</label>
                  <input
                    type="number"
                    value={formData.estimatedTime}
                    onChange={(e) => setFormData(prev => ({ ...prev, estimatedTime: e.target.value }))}
                    placeholder="60"
                    min="1"
                    className="form-input"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>标签</label>
                <input
                  type="text"
                  value={formData.tags}
                  onChange={(e) => setFormData(prev => ({ ...prev, tags: e.target.value }))}
                  placeholder="用逗号分隔，如：重要, 长期"
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label>备注</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="添加备注信息"
                  rows={2}
                  className="form-textarea"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>提醒时间</label>
                  <input
                    type="datetime-local"
                    value={formData.reminder}
                    onChange={(e) => setFormData(prev => ({ ...prev, reminder: e.target.value }))}
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label>重复</label>
                  <select
                    value={formData.repeat}
                    onChange={(e) => setFormData(prev => ({ ...prev, repeat: e.target.value as Task['repeat'] | '' }))}
                    className="form-select"
                  >
                    <option value="">不重复</option>
                    <option value="daily">每天</option>
                    <option value="weekly">每周</option>
                    <option value="monthly">每月</option>
                    <option value="yearly">每年</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="form-actions">
              <button
                onClick={handleAddTask}
                className="submit-btn"
                disabled={!formData.title.trim()}
              >
                <Plus size={16} />
                创建任务
              </button>
              <button
                onClick={() => setShowAddForm(false)}
                className="cancel-btn"
              >
                取消
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TaskManagerUI;