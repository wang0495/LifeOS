import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import ReactDOM from 'react-dom';
import { Plus, Search, Filter, Calendar, Clock, Flag, CheckCircle, Circle, Edit3, Trash2, BarChart3, Settings, Download, Upload, ChevronRight, ChevronDown } from 'lucide-react';
import { useTaskContext } from '../core/tasks/TaskContext';
import { Task } from '../core/unified/UnifiedDataModel';
import GanttChart from './GanttChart';

interface TaskFilter {
  status?: string[];
  priority?: string[];
  category?: string[];
  tags?: string[];
  dueDate?: 'today' | 'week' | 'month' | 'overdue' | null;
  searchTerm?: string;
}

interface TaskStats {
  total: number;
  completed: number;
  pending: number;
  inProgress: number;
  overdue: number;
  completionRate: number;
  averageCompletionTime: number;
}

export const TaskManagerUI: React.FC = () => {
  // 使用全局任务上下文
  const { 
    tasks, 
    filteredTasks, 
    selectedTask, 
    isCreating, 
    isEditing,
    filter, 
    sortBy, 
    sortOrder, 
    viewMode, 
    stats,
    formData,
    setSelectedTask,
    setIsCreating,
    setIsEditing,
    setFilter,
    setSortBy,
    setSortOrder,
    setViewMode,
    setFormData,
    createTask,
    updateTask,
    deleteTask,
    toggleTaskStatus,
    addSubtask,
    updateSubtask,
    deleteSubtask,
    exportTasks,
    importTasks,
    resetFilters,
    applyFilters,
    sortTasks,
    toggleNodeExpansion,
    addChildNode,
    getChildTasks,
    buildTreeStructure
  } = useTaskContext();

  // 本地状态
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<string | null>(null);
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());
  
  // 使用 useRef 保存模态框状态，避免组件重新渲染时状态丢失
  const deleteModalRef = useRef({
    isOpen: false,
    taskId: null as string | null
  });
  
  // 同步状态到 useRef
  useEffect(() => {
    deleteModalRef.current.isOpen = showDeleteConfirm;
    deleteModalRef.current.taskId = taskToDelete;
  }, [showDeleteConfirm, taskToDelete]);
  // 甘特图相关状态
  const [showGanttChart, setShowGanttChart] = useState(false);
  const [selectedGanttTaskId, setSelectedGanttTaskId] = useState<string | null>(null);
  const [showAllTasksGantt, setShowAllTasksGantt] = useState(true);

  // 构建树形结构数据
  const treeData = useMemo(() => {
    return buildTreeStructure ? buildTreeStructure() : [];
  }, [tasks, buildTreeStructure]);

  // 识别需要显示甘特图的任务（顶级任务，或者有子任务的任务）
  const tasksWithMultipleSubtasks = useMemo(() => {
    // 情况1：有顶级任务，且至少有一个任务有子任务
    const hasTasksWithChildren = tasks.some(task => {
      const childCount = tasks.filter(child => child.parentId === task.id).length;
      return childCount > 0;
    });
    
    if (hasTasksWithChildren) {
      // 如果有任务有子任务，显示所有顶级任务的甘特图
      return tasks.filter(task => !task.parentId);
    } 
    // 情况2：没有任务有子任务，但有至少2个任务，显示所有任务的甘特图
    else if (tasks.length >= 2) {
      // 创建一个虚拟顶级任务来包裹所有任务
      return [{ 
        id: 'virtual-top',
        title: '所有任务',
        parentId: null,
        level: 0,
        status: 'pending',
        priority: 'medium',
        progress: 0,
        startDate: null,
        endDate: null,
        dueDate: null,
        estimatedTime: 0,
        actualTime: 0,
        category: 'general',
        tags: [],
        description: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isExpanded: true,
        completedAt: null,
        assignedTo: null,
        isCalendarEvent: false,
        userId: ''
      }];
    }
    
    return [];
  }, [tasks]);

  // 获取所有需要显示在甘特图中的任务（包括顶级任务和其子任务）
  const getGanttChartTasks = (parentTask: Task): Task[] => {
    if (!parentTask) return [];
    
    if (parentTask.id === 'virtual-top') {
      // 如果是虚拟顶级任务，返回所有任务
      return tasks;
    }
    
    const childTasks = tasks.filter(task => task.parentId === parentTask.id);
    return [parentTask, ...childTasks.flatMap(getGanttChartTasks)];
  };

  // 当点击甘特图中的任务时
  const handleGanttTaskClick = (task: Task) => {
    setSelectedTask(task);
    setFormData(task);
    setIsEditing(true);
  };

  // 处理节点展开/折叠
  const handleToggleExpansion = (taskId: string) => {
    if (toggleNodeExpansion) {
      toggleNodeExpansion(taskId);
    } else {
      // 本地状态管理展开/折叠
      setExpandedNodes(prev => {
        const newSet = new Set(prev);
        if (newSet.has(taskId)) {
          newSet.delete(taskId);
        } else {
          newSet.add(taskId);
        }
        return newSet;
      });
    }
  };

  // 渲染任务项
  const renderTaskItem = (task: Task, level: number = 0) => {
    const isExpanded = task.isExpanded !== undefined ? task.isExpanded : expandedNodes.has(task.id);
    const hasChildren = getChildTasks ? getChildTasks(task.id).length > 0 : false;
    const paddingLeft = 16 + (level * 24); // 基础左边距 + 层级缩进
    const isCompleted = task.status === 'completed';
    
    // 检查父任务是否应该标记为已完成（当所有子任务都完成时）
    const shouldShowAsCompleted = isCompleted || (hasChildren && getChildTasks && 
      getChildTasks(task.id).every(child => child.status === 'completed'));

    return (
      <div key={task.id} className="mb-2">
        <div 
          className={`task-item bg-white p-4 rounded-lg shadow-sm border cursor-pointer transition-all hover:shadow-md ${
            shouldShowAsCompleted ? 'opacity-60 bg-gray-50 border-gray-200' : ''
          }`}
          style={{ marginLeft: `${paddingLeft}px` }}
          onClick={() => setSelectedTask(task)}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-start flex-1">
              {hasChildren && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleExpansion(task.id);
                  }}
                  className="mr-2 p-1 text-gray-400 hover:text-gray-600"
                >
                  {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
              )}
              <div className="flex items-center mr-3 mt-1">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleTaskStatus(task.id, task.status);
                  }}
                  className="p-1 text-gray-400 hover:text-blue-500 transition-colors"
                >
                  {shouldShowAsCompleted ? (
                    <CheckCircle className="w-5 h-5 text-green-500" />
                  ) : task.status === 'in_progress' ? (
                    <Circle className="w-5 h-5 text-blue-500 fill-current" />
                  ) : (
                    <Circle className="w-5 h-5 text-gray-400" />
                  )}
                </button>
              </div>
              <div className="flex-1">
                <div className="flex items-center mb-1">
                  <h3 className={`font-medium ${shouldShowAsCompleted ? 'line-through text-gray-500' : 'text-gray-800'}`}>
                    {task.title}
                  </h3>
                  <span className={`ml-2 px-2 py-1 text-xs rounded-full ${
                    task.priority === 'urgent' ? 'bg-red-100 text-red-800' :
                    task.priority === 'high' ? 'bg-orange-100 text-orange-800' :
                    task.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-gray-100 text-gray-800'
                  } ${shouldShowAsCompleted ? 'opacity-60' : ''}`}>
                    {task.priority === 'urgent' ? '紧急' :
                     task.priority === 'high' ? '高' :
                     task.priority === 'medium' ? '中' : '低'}
                  </span>
                  {task.progress !== undefined && (
                    <div className="ml-2 flex items-center">
                      <div className="w-16 h-2 bg-gray-200 rounded-full mr-1">
                        <div 
                          className={`h-2 rounded-full ${shouldShowAsCompleted ? 'bg-green-500' : 'bg-blue-500'}`} 
                          style={{ width: `${task.progress}%` }}
                        ></div>
                      </div>
                      <span className={`text-xs ${shouldShowAsCompleted ? 'text-gray-400' : 'text-gray-500'}`}>{task.progress}%</span>
                    </div>
                  )}
                </div>
                <p className={`text-sm mb-2 ${shouldShowAsCompleted ? 'text-gray-400 line-through' : 'text-gray-600'}`}>{task.description}</p>
                <div className={`flex items-center space-x-4 text-sm ${shouldShowAsCompleted ? 'text-gray-400' : 'text-gray-500'}`}>
                  <span className={`text-sm ${shouldShowAsCompleted ? 'text-gray-400' : 'text-gray-500'}`}>{task.category}</span>
                  {task.dueDate && (
                    <div className={`flex items-center text-sm ${shouldShowAsCompleted ? 'text-gray-400' : 'text-gray-500'}`}>
                      <Calendar className="w-4 h-4 mr-1" />
                      {new Date(task.dueDate).toLocaleDateString()}
                    </div>
                  )}
                  {task.estimatedTime > 0 && (
                    <div className={`flex items-center text-sm ${shouldShowAsCompleted ? 'text-gray-400' : 'text-gray-500'}`}>
                      <Clock className="w-4 h-4 mr-1" />
                      {task.estimatedTime}分钟
                    </div>
                  )}
                </div>
                {task.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {task.tags.map(tag => (
                      <span key={tag} className={`px-2 py-1 text-xs rounded ${shouldShowAsCompleted ? 'bg-gray-50 text-gray-400' : 'bg-gray-100 text-gray-600'}`}>
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center space-x-2">
              {/* 添加子任务按钮 - 只对有子任务或顶级任务显示 */}
              {(!task.parentId || (getChildTasks && getChildTasks(task.id).length > 0)) && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAddChildTask(task.id);
                  }}
                  className={`p-2 transition-colors ${shouldShowAsCompleted ? 'text-gray-300 hover:text-green-400' : 'text-gray-400 hover:text-green-500'}`}
                  title="添加子任务"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedTask(task);
                  setFormData(task);
                  setIsEditing(true);
                }}
                className={`p-2 transition-colors ${shouldShowAsCompleted ? 'text-gray-300 hover:text-blue-400' : 'text-gray-400 hover:text-blue-500'}`}
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteClick(task.id);
                }}
                className={`p-2 transition-colors ${shouldShowAsCompleted ? 'text-gray-300 hover:text-red-400' : 'text-gray-400 hover:text-red-500'}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
        
        {/* 递归渲染子任务 - 确保子任务也符合筛选条件 */}
        {hasChildren && isExpanded && (
          <div className="mt-2">
            {getChildTasks && getChildTasks(task.id)
              // 确保子任务也符合当前的筛选条件
              .filter(childTask => {
                // 检查子任务是否在filteredTasks中（即是否符合筛选条件）
                return filteredTasks.some(filteredTask => filteredTask.id === childTask.id);
              })
              .map(childTask => 
                renderTaskItem(childTask, level + 1)
              )}
          </div>
        )}
      </div>
    );
  };

  // 表单重置函数
  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      priority: 'medium',
      status: 'pending',
      category: 'general',
      dueDate: null,
      estimatedTime: 30,
      tags: [],
      parentId: null,
      isExpanded: true,
      level: 0,
      progress: 0
    });
  };

  // 监听来自 PageAIAssistant 的自定义事件
  useEffect(() => {
    // 处理过滤高优先级任务
    const handleFilterHighPriorityTasks = () => {
      setFilter({
        ...filter,
        priority: ['high', 'urgent']
      });
    };

    // 处理查看今日任务
    const handleViewTodayTasks = () => {
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      
      setFilter({
        ...filter,
        dueDate: 'today'
      });
    };

    // 处理创建新任务
    const handleCreateNewTask = () => {
      setIsCreating(true);
      resetForm();
    };

    // 处理查看任务统计
    const handleViewTaskStats = () => {
      // 这里可以显示任务统计面板或导航到统计页面
      console.log('显示任务统计:', stats);
    };

    // 添加事件监听器
    window.addEventListener('filterHighPriorityTasks', handleFilterHighPriorityTasks);
    window.addEventListener('viewTodayTasks', handleViewTodayTasks);
    window.addEventListener('createNewTask', handleCreateNewTask);
    window.addEventListener('viewTaskStats', handleViewTaskStats);

    // 清理函数
    return () => {
      window.removeEventListener('filterHighPriorityTasks', handleFilterHighPriorityTasks);
      window.removeEventListener('viewTodayTasks', handleViewTodayTasks);
      window.removeEventListener('createNewTask', handleCreateNewTask);
      window.removeEventListener('viewTaskStats', handleViewTaskStats);
    };
  }, [filter, stats, setFilter, setIsCreating]);

  // 处理任务提交
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (isCreating) {
      createTask(formData);
    } else if (isEditing && selectedTask) {
      updateTask(selectedTask.id, formData);
    }
    
    resetForm();
    setIsCreating(false);
    setIsEditing(false);
  };

  // 处理任务删除
  const handleDeleteClick = (taskId: string) => {
    setTaskToDelete(taskId);
    setShowDeleteConfirm(true);
  };

  const handleDeleteTask = () => {
    if (taskToDelete) {
      deleteTask(taskToDelete);
      setShowDeleteConfirm(false);
      setTaskToDelete(null);
    }
  };

  const handleCancelDelete = () => {
    setShowDeleteConfirm(false);
    setTaskToDelete(null);
  };

  // 处理导出任务
  const handleExportTasks = () => {
    exportTasks();
  };

  const handleImportTasks = (event: React.ChangeEvent<HTMLInputElement>) => {
    importTasks(event);
  };

  // 处理任务状态切换
  const handleToggleTaskStatus = (taskId: string, currentStatus: string) => {
    toggleTaskStatus(taskId);
  };

  // 处理添加子任务
  const handleAddChildTask = (parentTaskId: string) => {
    if (addChildNode) {
      addChildNode(parentTaskId, {
        title: '新子任务',
        description: '',
        priority: 'medium',
        status: 'pending',
        category: 'general',
        dueDate: null,
        estimatedTime: 30,
        tags: [],
        parentId: parentTaskId,
        isExpanded: true,
        level: 0, // 将在addChildNode中计算
        progress: 0
      });
    }
  };

  return (
    <div className="card-container">
      <div className="card-header">
        <div className="flex items-center justify-between">
          <h2 className="card-title">任务管理</h2>
          <div className="flex items-center space-x-4">
            <button
              onClick={handleExportTasks}
              className="flex items-center px-3 py-2 text-sm bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
            >
              <Download className="w-4 h-4 mr-2" />
              导出
            </button>
            <label className="flex items-center px-3 py-2 text-sm bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors cursor-pointer">
              <Upload className="w-4 h-4 mr-2" />
              导入
              <input
                type="file"
                accept=".json"
                onChange={handleImportTasks}
                className="hidden"
              />
            </label>
            <button
              onClick={() => setIsCreating(true)}
              className="flex items-center px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
            >
              <Plus className="w-5 h-5 mr-2" />
              新建任务
            </button>
          </div>
        </div>
      </div>

      <div className="card-body">
        {/* 统计信息 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white p-4 rounded-lg shadow-sm border">
            <div className="text-2xl font-bold text-gray-800">{stats.total}</div>
            <div className="text-sm text-gray-600">总任务</div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-sm border">
            <div className="text-2xl font-bold text-green-600">{stats.completed}</div>
            <div className="text-sm text-gray-600">已完成</div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-sm border">
            <div className="text-2xl font-bold text-blue-600">{stats.inProgress}</div>
            <div className="text-sm text-gray-600">进行中</div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-sm border">
            <div className="text-2xl font-bold text-red-600">{stats.overdue}</div>
            <div className="text-sm text-gray-600">已逾期</div>
          </div>
        </div>

        {/* 甘特图控制区域 */}
        <div className="bg-white p-4 rounded-lg shadow-sm border mb-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setShowGanttChart(!showGanttChart)}
                className="flex items-center px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                {showGanttChart ? '隐藏甘特图' : '显示甘特图'}
              </button>
              
              {/* 模式切换 */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowAllTasksGantt(true)}
                  className={`px-4 py-2 rounded-lg transition-colors ${showAllTasksGantt ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                >
                  总甘特图
                </button>
                <button
                  onClick={() => setShowAllTasksGantt(false)}
                  className={`px-4 py-2 rounded-lg transition-colors ${!showAllTasksGantt ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                >
                  单个任务
                </button>
              </div>
            </div>
            
            {/* 任务选择器 - 仅在单个任务模式下显示 */}
            {!showAllTasksGantt && (
              <div className="flex-1 md:max-w-xs">
                <select
                  value={selectedGanttTaskId || ''}
                  onChange={(e) => setSelectedGanttTaskId(e.target.value || null)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">选择任务</option>
                  {/* 只显示顶级任务 */}
                  {tasks.filter(task => !task.parentId).map(task => (
                    <option key={task.id} value={task.id}>
                      {task.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* 甘特图 - 只有当显示甘特图且有任务时显示 */}
        {showGanttChart && tasks.length > 0 && (
          <div className="mb-8">
            {/* 总甘特图模式 */}
            {showAllTasksGantt && (
              <div className="mb-6">
                <h3 className="text-xl font-semibold text-gray-800 mb-2">
                  所有任务甘特图
                </h3>
                <GanttChart 
                  tasks={tasks} 
                  onTaskClick={handleGanttTaskClick}
                />
              </div>
            )}
            
            {/* 单个任务模式 */}
            {!showAllTasksGantt && selectedGanttTaskId && (
              <div className="mb-6">
                <h3 className="text-xl font-semibold text-gray-800 mb-2">
                  任务甘特图: {tasks.find(task => task.id === selectedGanttTaskId)?.title}
                </h3>
                <GanttChart 
                  tasks={getGanttChartTasks(tasks.find(task => task.id === selectedGanttTaskId) as Task)} 
                  onTaskClick={handleGanttTaskClick}
                />
              </div>
            )}
            
            {/* 单个任务模式但未选择任务时的提示 */}
            {!showAllTasksGantt && !selectedGanttTaskId && (
              <div className="p-8 bg-gray-50 rounded-lg border border-gray-200 text-center">
                <p className="text-gray-500">请选择一个任务查看甘特图</p>
              </div>
            )}
          </div>
        )}

        {/* 搜索和过滤 */}
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="搜索任务..."
              value={filter.searchTerm || ''}
              onChange={(e) => setFilter({ ...filter, searchTerm: e.target.value })}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <select
            value={filter.status?.join(',') || ''}
            onChange={(e) => setFilter({ 
              ...filter, 
              status: e.target.value ? e.target.value.split(',') : undefined 
            })}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="">所有状态</option>
            <option value="pending">待处理</option>
            <option value="in_progress">进行中</option>
            <option value="completed">已完成</option>
            <option value="cancelled">已取消</option>
          </select>
          <select
            value={filter.priority?.join(',') || ''}
            onChange={(e) => setFilter({ 
              ...filter, 
              priority: e.target.value ? e.target.value.split(',') : undefined 
            })}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="">所有优先级</option>
            <option value="urgent">紧急</option>
            <option value="high">高</option>
            <option value="medium">中</option>
            <option value="low">低</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="createdAt">创建时间</option>
            <option value="dueDate">截止日期</option>
            <option value="priority">优先级</option>
            <option value="title">标题</option>
          </select>
          <button
            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            {sortOrder === 'asc' ? '↑' : '↓'}
          </button>
        </div>

        {/* 任务列表 - 树形结构 */}
        <div className="task-list">
          {filteredTasks.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>暂无任务</p>
              <button
                onClick={() => setIsCreating(true)}
                className="mt-2 text-blue-500 hover:text-blue-700"
              >
                创建第一个任务
              </button>
            </div>
          ) : (
            <div>
              {/* 只渲染顶级任务，子任务通过递归渲染 */}
              {filteredTasks.filter(task => !task.parentId).map(task => 
                renderTaskItem(task)
              )}
            </div>
          )}
        </div>
      </div>

      {/* 创建/编辑任务模态框 */}
      {(isCreating || isEditing) && ReactDOM.createPortal(
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
          onClick={() => {
            resetForm();
            setIsCreating(false);
            setIsEditing(false);
          }}
        >
          <div
            className="modal-content task-modal"
            style={{
              maxWidth: '600px',
              padding: '2rem',
              backgroundColor: 'white',
              borderRadius: '8px',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
              position: 'relative',
              width: '100%',
              margin: '0 1rem',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-semibold mb-6">
              {isCreating ? '创建新任务' : '编辑任务'}
            </h3>
            <form onSubmit={handleSubmit}>
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  标题
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  描述
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div className="grid grid-cols-2 gap-6 mb-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    优先级
                  </label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value as any })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="low">低</option>
                    <option value="medium">中</option>
                    <option value="high">高</option>
                    <option value="urgent">紧急</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    分类
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="工作">工作</option>
                    <option value="个人">个人</option>
                    <option value="学习">学习</option>
                    <option value="健康">健康</option>
                    <option value="其他">其他</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-6 mb-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    截止日期
                  </label>
                  <input
                    type="date"
                    value={formData.dueDate || ''}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    预计时间 (分钟)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.estimatedTime || 0}
                    onChange={(e) => setFormData({ ...formData, estimatedTime: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  标签 (用逗号分隔)
                </label>
                <input
                  type="text"
                  value={formData.tags.join(', ')}
                  onChange={(e) => setFormData({ 
                    ...formData, 
                    tags: e.target.value.split(',').map(tag => tag.trim()).filter(Boolean)
                  })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              {/* 父任务选择 */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  父任务 (可选)
                </label>
                <select
                  value={formData.parentId || ''}
                  onChange={(e) => setFormData({ 
                    ...formData, 
                    parentId: e.target.value ? e.target.value : null
                  })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">无父任务 (顶级任务)</option>
                  {tasks.filter(task => task.id !== selectedTask?.id).map(task => (
                    <option key={task.id} value={task.id}>
                      {'  '.repeat(task.level || 0)}{task.title}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">选择父任务将使此任务成为子任务</p>
              </div>
              
              <div className="flex justify-end space-x-4 mt-8">
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setIsCreating(false);
                    setIsEditing(false);
                  }}
                  className="px-6 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
                >
                  {isCreating ? '创建' : '更新'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* 删除确认对话框 - 使用 React.createPortal 渲染到 body */}
      {showDeleteConfirm && ReactDOM.createPortal(
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
          }}
          onMouseUp={(e) => {
            e.stopPropagation();
            e.preventDefault();
          }}
          onMouseOver={(e) => {
            e.stopPropagation();
          }}
          onMouseOut={(e) => {
            e.stopPropagation();
          }}
          onTouchStart={(e) => {
            e.stopPropagation();
            e.preventDefault();
          }}
          onTouchEnd={(e) => {
            e.stopPropagation();
            e.preventDefault();
          }}
        >
          <div
            style={{
              backgroundColor: 'white',
              borderRadius: '8px',
              padding: '24px',
              maxWidth: '400px',
              width: '100%',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
              position: 'relative',
            }}
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
            }}
            onMouseDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
            }}
            onMouseUp={(e) => {
              e.stopPropagation();
              e.preventDefault();
            }}
            onMouseOver={(e) => {
              e.stopPropagation();
            }}
            onMouseOut={(e) => {
              e.stopPropagation();
            }}
            onTouchStart={(e) => {
              e.stopPropagation();
              e.preventDefault();
            }}
            onTouchEnd={(e) => {
              e.stopPropagation();
              e.preventDefault();
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{
                width: '48px',
                height: '48px',
                backgroundColor: '#fee2e2',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: '16px',
              }}>
                <Trash2 style={{ width: '24px', height: '24px', color: '#dc2626' }} />
              </div>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '4px' }}>确认删除任务</h3>
                <p style={{ color: '#6b7280' }}>此操作不可恢复，确定要删除这个任务吗？</p>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button
                onClick={handleCancelDelete}
                style={{
                  padding: '8px 16px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  backgroundColor: 'white',
                  color: '#374151',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '500',
                }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                }}
                onTouchStart={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                }}
              >
                取消
              </button>
              <button
                onClick={handleDeleteTask}
                style={{
                  padding: '8px 16px',
                  backgroundColor: '#ef4444',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '500',
                }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                }}
                onTouchStart={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                }}
              >
                确认删除
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      <style>{`
        .task-manager-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 20px;
        }
        
        .task-manager-header {
          margin-bottom: 24px;
        }
        
        .task-list {
          background: #f8fafc;
          padding: 20px;
          border-radius: 12px;
        }
        
        .task-item {
          cursor: pointer;
          transition: all 0.2s ease;
        }
        
        .task-item:hover {
          transform: translateY(-1px);
        }
      `}</style>
    </div>
  );
};

export default TaskManagerUI;