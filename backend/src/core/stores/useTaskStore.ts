import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Task, Subtask } from '../../types';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../database/db';
import { syncManager } from '../sync/syncManager';

export interface TaskState {
  tasks: Task[];
  filteredTasks: Task[];
  selectedTask: Task | null;

  filter: {
    status: string;
    priority: string;
    category: string;
    searchTerm: string;
    dueDate: string;
    tags: string[];
  };
  sortBy: 'dueDate' | 'priority' | 'createdAt' | 'title';
  sortOrder: 'asc' | 'desc';
  viewMode: 'list' | 'kanban' | 'calendar';

  isCreating: boolean;
  isEditing: boolean;
  formData: Partial<Task>;

  isLoading: boolean;
  error: string | null;

  stats: {
    total: number;
    completed: number;
    inProgress: number;
    pending: number;
    overdue: number;
    completionRate: number;
  };

  setTasks: (tasks: Task[]) => void;
  setSelectedTask: (task: Task | null) => void;
  setIsCreating: (isCreating: boolean) => void;
  setIsEditing: (isEditing: boolean) => void;
  setFormData: (data: Partial<Task>) => void;
  createTask: (task: Partial<Task>) => void;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  toggleTaskStatus: (id: string) => void;
  addSubtask: (taskId: string, subtask: { title: string }) => void;
  updateSubtask: (taskId: string, subtaskId: string, updates: Partial<Subtask>) => void;
  deleteSubtask: (taskId: string, subtaskId: string) => void;
  setFilter: (filter: Partial<TaskState['filter']>) => void;
  setSortBy: (sortBy: TaskState['sortBy']) => void;
  setSortOrder: (order: 'asc' | 'desc') => void;
  setViewMode: (viewMode: TaskState['viewMode']) => void;
  applyFilters: () => void;
  sortTasks: () => void;
  resetFilters: () => void;
  resetState: () => void;
  updateStats: () => void;
  getTodayTasks: () => Task[];
  toggleNodeExpansion: (id: string) => void;
  addChildNode: (parentId: string, childData: Partial<Task>) => void;
  getChildTasks: (parentId: string) => Task[];
  buildTreeStructure: () => Task[];
}

const generateId = () => uuidv4();

export const useTaskStore = create(
  persist<TaskState>(
    (set, get) => ({
      tasks: [],
      filteredTasks: [],
      selectedTask: null,
      filter: {
        status: 'all',
        priority: 'all',
        category: 'all',
        searchTerm: '',
        dueDate: '',
        tags: [],
      },
      sortBy: 'dueDate',
      sortOrder: 'asc',
      viewMode: 'list',
      isCreating: false,
      isEditing: false,
      formData: {},
      isLoading: false,
      error: null,
      stats: {
        total: 0,
        completed: 0,
        inProgress: 0,
        pending: 0,
        overdue: 0,
        completionRate: 0,
      },

      setTasks: (tasks: Task[]) => {
        set({ tasks });
        get().applyFilters();
        get().updateStats();
      },

      setSelectedTask: (task: Task | null) => set({ selectedTask: task }),

      setIsCreating: (isCreating: boolean) => set({ isCreating }),

      setIsEditing: (isEditing: boolean) => set({ isEditing }),

      setFormData: (data: Partial<Task>) => set({ formData: data }),

      createTask: (task: Partial<Task>) => {
        const newTask: Task = {
          ...task,
          id: generateId(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        } as Task;

        set((state: TaskState) => ({
          tasks: [...state.tasks, newTask],
          isCreating: false,
          formData: {
            title: '',
            description: '',
            priority: 'medium',
            status: 'pending',
            category: 'general',
            dueDate: null,
            estimatedTime: 30,
            tags: [],
            subtasks: [],
          },
        }));
        get().applyFilters();
        get().updateStats();

        db.tasks.put({
          uuid: newTask.id,
          title: newTask.title,
          description: newTask.description || '',
          priority: newTask.priority || 'medium',
          status: newTask.status || 'pending',
          dueDate: newTask.dueDate,
          estimatedTime: newTask.estimatedTime || 30,
          actualTime: 0,
          completedAt: null,
          isCalendarEvent: false,
          allDay: false,
          parentId: newTask.parentId || null,
          isExpanded: newTask.isExpanded !== undefined ? newTask.isExpanded : true,
          level: newTask.level || 0,
          progress: newTask.progress || 0,
          projectId: null,
          createdAt: newTask.createdAt,
          updatedAt: newTask.updatedAt,
          deleted: false,
        }).then(() => {
          syncManager.pushNow('tasks', 'create', {
            uuid: newTask.id,
            title: newTask.title,
            description: newTask.description || '',
            priority: newTask.priority || 'medium',
            status: newTask.status || 'pending',
            dueDate: newTask.dueDate,
            estimatedTime: newTask.estimatedTime || 30,
            level: newTask.level || 0,
            progress: newTask.progress || 0,
            parentId: newTask.parentId || null,
          });
        }).catch(err => console.error('保存任务到IndexedDB失败:', err));
      },

      updateTask: (id: string, updates: Partial<Task>) => {
        set((state: TaskState) => ({
          tasks: state.tasks.map((task) =>
            task.id === id ? { ...task, ...updates, updatedAt: new Date().toISOString() } : task
          ),
          selectedTask: state.selectedTask?.id === id
            ? { ...state.selectedTask, ...updates, updatedAt: new Date().toISOString() }
            : state.selectedTask,
          isEditing: false,
        }));
        get().applyFilters();
        get().updateStats();

        const task = get().tasks.find(t => t.id === id);
        if (task) {
          db.tasks.where('uuid').equals(id).first().then(existing => {
            if (existing) {
              db.tasks.update(existing.id!, {
                title: task.title,
                description: task.description || '',
                priority: task.priority,
                status: task.status,
                dueDate: task.dueDate,
                estimatedTime: task.estimatedTime || 30,
                updatedAt: new Date().toISOString(),
              }).then(() => {
                syncManager.pushNow('tasks', 'update', {
                  uuid: id,
                  title: task.title,
                  description: task.description || '',
                  priority: task.priority,
                  status: task.status,
                  dueDate: task.dueDate,
                  estimatedTime: task.estimatedTime || 30,
                });
              }).catch(err => console.error('更新任务到IndexedDB失败:', err));
            }
          });
        }
      },

      deleteTask: (id: string) => {
        set((state: TaskState) => ({
          tasks: state.tasks.filter((task) => task.id !== id),
          selectedTask: state.selectedTask?.id === id ? null : state.selectedTask,
        }));
        get().applyFilters();
        get().updateStats();

        db.tasks.where('uuid').equals(id).first().then(existing => {
          if (existing) {
            db.tasks.update(existing.id!, { deleted: true, updatedAt: new Date().toISOString() })
              .then(() => {
                syncManager.pushNow('tasks', 'delete', { uuid: id });
              })
              .catch(err => console.error('删除任务从IndexedDB失败:', err));
          }
        });
      },

      toggleTaskStatus: (id: string) => {
        const task = get().tasks.find((t) => t.id === id);
        if (!task) return;

        const newStatus = task.status === 'completed' ? 'pending' : 'completed';
        const completedAt = newStatus === 'completed' ? new Date().toISOString() : null;

        get().updateTask(id, { status: newStatus, completedAt });
      },

      addSubtask: (taskId: string, subtask: { title: string }) => {
        const newSubtask: Subtask = {
          id: generateId(),
          title: subtask.title,
          status: 'todo',
        };

        set((state: TaskState) => ({
          tasks: state.tasks.map((task) =>
            task.id === taskId
              ? { ...task, subtasks: [...(task.subtasks || []), newSubtask] }
              : task
          ),
        }));
        get().applyFilters();
      },

      updateSubtask: (taskId: string, subtaskId: string, updates: Partial<Subtask>) => {
        set((state: TaskState) => ({
          tasks: state.tasks.map((task) =>
            task.id === taskId
              ? {
                ...task,
                subtasks: task.subtasks?.map((subtask) =>
                  subtask.id === subtaskId ? { ...subtask, ...updates } : subtask
                ) || [],
              }
              : task
          ),
        }));
        get().applyFilters();
      },

      deleteSubtask: (taskId: string, subtaskId: string) => {
        set((state: TaskState) => ({
          tasks: state.tasks.map((task) =>
            task.id === taskId
              ? {
                ...task,
                subtasks: task.subtasks?.filter((subtask) => subtask.id !== subtaskId) || [],
              }
              : task
          ),
        }));
        get().applyFilters();
      },

      setFilter: (filter: Partial<TaskState['filter']>) => {
        set((state: TaskState) => ({
          filter: { ...state.filter, ...filter },
        }));
        get().applyFilters();
      },

      setSortBy: (sortBy: TaskState['sortBy']) => {
        set({ sortBy });
        get().sortTasks();
      },

      setSortOrder: (order: 'asc' | 'desc') => {
        set({ sortOrder: order });
        get().sortTasks();
      },

      setViewMode: (viewMode: TaskState['viewMode']) => {
        set({ viewMode });
      },

      applyFilters: () => {
        const { tasks, filter } = get();
        let filtered: Task[] = [...tasks];

        if (filter.status !== 'all') {
          filtered = filtered.filter((task: Task) => task.status === filter.status);
        }

        if (filter.priority !== 'all') {
          filtered = filtered.filter((task: Task) => task.priority === filter.priority);
        }

        if (filter.category !== 'all') {
          filtered = filtered.filter((task: Task) => task.category === filter.category);
        }

        if (filter.searchTerm) {
          const searchLower = filter.searchTerm.toLowerCase();
          filtered = filtered.filter((task: Task) =>
            task.title.toLowerCase().includes(searchLower) ||
            task.description?.toLowerCase().includes(searchLower) ||
            task.tags?.some((tag: string) => tag.toLowerCase().includes(searchLower))
          );
        }

        if (filter.dueDate) {
          const dueDate = new Date(filter.dueDate);
          filtered = filtered.filter((task: Task) => {
            if (!task.dueDate) return false;
            const taskDueDate = new Date(task.dueDate);
            return taskDueDate.toDateString() === dueDate.toDateString();
          });
        }

        if (filter.tags.length > 0) {
          filtered = filtered.filter((task: Task) => task.tags && task.tags.some((tag: string) => filter.tags.includes(tag)));
        }

        set({ filteredTasks: filtered });
        get().sortTasks();
        get().updateStats();
      },

      sortTasks: () => {
        const { filteredTasks, sortBy, sortOrder } = get();
        const sorted: Task[] = [...filteredTasks].sort((a: Task, b: Task) => {
          let aVal: number | string, bVal: number | string;

          switch (sortBy) {
            case 'dueDate':
              aVal = a.dueDate ? new Date(a.dueDate).getTime() : 0;
              bVal = b.dueDate ? new Date(b.dueDate).getTime() : 0;
              break;
            case 'priority':
              const priorityOrder: Record<string, number> = { urgent: 3, high: 2, medium: 1, low: 0 };
              aVal = priorityOrder[a.priority] || 0;
              bVal = priorityOrder[b.priority] || 0;
              break;
            case 'createdAt':
              aVal = new Date(a.createdAt).getTime();
              bVal = new Date(b.createdAt).getTime();
              break;
            case 'title':
              aVal = a.title.toLowerCase();
              bVal = b.title.toLowerCase();
              break;
            default:
              aVal = 0;
              bVal = 0;
          }

          if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
          if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
          return 0;
        });

        set({ filteredTasks: sorted });
      },

      resetFilters: () => {
        set({
          filter: {
            status: 'all',
            priority: 'all',
            category: 'all',
            searchTerm: '',
            dueDate: '',
            tags: [],
          },
        });
        get().applyFilters();
      },

      resetState: () => {
        set({
          tasks: [],
          filteredTasks: [],
          selectedTask: null,
          filter: {
            status: 'all',
            priority: 'all',
            category: 'all',
            searchTerm: '',
            dueDate: '',
            tags: [],
          },
          sortBy: 'dueDate',
          sortOrder: 'asc',
          viewMode: 'list',
          isCreating: false,
          isEditing: false,
          formData: {},
          isLoading: false,
          error: null,
          stats: {
            total: 0,
            completed: 0,
            inProgress: 0,
            pending: 0,
            overdue: 0,
            completionRate: 0,
          },
        });
      },

      updateStats: () => {
        const { tasks } = get();
        const total = tasks.length;
        const completed = tasks.filter((task: Task) => task.status === 'completed').length;
        const inProgress = tasks.filter((task: Task) => task.status === 'in_progress').length;
        const pending = tasks.filter((task: Task) => task.status === 'pending').length;
        const overdue = tasks.filter((task: Task) => {
          if (!task.dueDate) return false;
          return new Date(task.dueDate) < new Date() && task.status !== 'completed';
        }).length;
        const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

        set({
          stats: {
            total,
            completed,
            inProgress,
            pending,
            overdue,
            completionRate,
          },
        });
      },

      getTodayTasks: (): Task[] => {
        const today = new Date().toDateString();
        return get().tasks.filter((task: Task) => {
          if (!task.dueDate) return false;
          return new Date(task.dueDate).toDateString() === today;
        });
      },

      toggleNodeExpansion: (id: string) => {
        set((state: TaskState) => ({
          tasks: state.tasks.map((task) =>
            task.id === id ? { ...task, isExpanded: !task.isExpanded } : task
          ),
        }));
      },

      addChildNode: (parentId: string, childData: Partial<Task>) => {
        const childTask: Task = {
          ...childData,
          id: generateId(),
          parentId,
          level: (get().tasks.find((t) => t.id === parentId)?.level || 0) + 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        } as Task;

        set((state: TaskState) => ({
          tasks: [...state.tasks, childTask],
        }));
        get().applyFilters();
        get().updateStats();
      },

      getChildTasks: (parentId: string): Task[] => {
        return get().tasks.filter((task: Task) => task.parentId === parentId);
      },

      buildTreeStructure: (): Task[] => {
        const topLevelTasks: Task[] = get().tasks.filter((task: Task) => !task.parentId);

        const buildNodeTree = (task: Task): Task => {
          const children: Task[] = get().getChildTasks(task.id);
          return {
            ...task,
            subtasks: children.map((child: Task) => buildNodeTree(child)),
          } as Task;
        };

        return topLevelTasks.map((task: Task) => buildNodeTree(task));
      },
    }),
    {
      name: 'sop-task-state',
      version: 1,
      partialize: (state) => ({
        filter: state.filter,
        sortBy: state.sortBy,
        sortOrder: state.sortOrder,
        viewMode: state.viewMode,
      } as TaskState),
      onRehydrateStorage: () => (state) => {
        if (state) {
          console.log('[useTaskStore] Persist 重新水合完成');
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('zustand-persist-ready', { detail: { store: 'useTaskStore' } }));
          }
        }
      },
    }
  )
);

// Notify that persist is ready after a short delay
if (typeof window !== 'undefined') {
  setTimeout(() => {
    console.log('[useTaskStore] 延迟通知 Persist 就绪');
    window.dispatchEvent(new CustomEvent('zustand-persist-ready', { detail: { store: 'useTaskStore', delayed: true } }));
  }, 500);
}