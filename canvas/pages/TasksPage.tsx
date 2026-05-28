import React, { useState, useEffect, useMemo, useRef } from 'react';
import { PageShell } from '../components/PageShell';
import { Row, Tag, Btn, Input, Select, Check, Stat, Tabs, Empty, Overlay } from '../components/Primitives';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { useTaskContext } from '../../core/tasks/TaskContext';
import { Task } from '../../core/unified/UnifiedDataModel';

const ff = { fontFamily: typography.fontFamily };

const PRIORITIES = [
  { value: 'urgent', label: '紧急', color: colors.pillRed },
  { value: 'high', label: '高', color: colors.pillOrange },
  { value: 'medium', label: '中', color: colors.pillBlue },
  { value: 'low', label: '低', color: colors.textMuted },
];
const CATEGORIES = ['学习', '工作', '生活', '其他'];
const STATUS_TABS = [
  { key: 'all', label: '全部' },
  { key: 'pending', label: '待处理' },
  { key: 'in_progress', label: '进行中' },
  { key: 'completed', label: '已完成' },
];
const SORT_OPTIONS = [
  { value: 'createdAt', label: '创建时间' },
  { value: 'dueDate', label: '截止日期' },
  { value: 'priority', label: '优先级' },
];

const emptyForm = {
  title: '', description: '', priority: 'medium' as Task['priority'],
  status: 'pending' as Task['status'], category: '学习',
  dueDate: '', estimatedTime: 30, tags: '', parentId: null as string | null,
};

const prioColor = (p: string) => PRIORITIES.find(x => x.value === p)?.color ?? colors.textMuted;

const TasksPage: React.FC = () => {
  const {
    tasks, stats, selectedTask,
    createTask, updateTask, deleteTask, toggleTaskStatus,
    getChildTasks, exportTasks, importTasks,
  } = useTaskContext();

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDesc, setSortDesc] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);

  // 筛选 + 排序
  const filtered = useMemo(() => {
    let result = [...tasks];
    if (statusFilter !== 'all') result = result.filter(t => t.status === statusFilter);
    if (search) result = result.filter(t => t.title.includes(search) || (t.description || '').includes(search));
    const prioOrder: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
    result.sort((a, b) => {
      let cmp: number = 0;
      if (sortBy === 'priority') cmp = prioOrder[a.priority] - prioOrder[b.priority];
      else if (sortBy === 'dueDate') cmp = (a.dueDate || 'z').localeCompare(b.dueDate || 'z');
      else cmp = Number(b.createdAt || 0) - Number(a.createdAt || 0);
      return sortDesc ? -cmp : cmp;
    });
    return result;
  }, [tasks, statusFilter, search, sortBy, sortDesc]);

  // 顶层任务（无 parentId）
  const topLevel = filtered.filter(t => !t.parentId);

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleSubmit = () => {
    if (!form.title.trim()) return;
    const tags = form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : [];
    if (editingId) {
      updateTask(editingId, { title: form.title, description: form.description, priority: form.priority, category: form.category, dueDate: form.dueDate || null, estimatedTime: form.estimatedTime, tags });
    } else {
      createTask({ title: form.title, description: form.description, priority: form.priority, status: form.status, category: form.category, dueDate: form.dueDate || null, estimatedTime: form.estimatedTime, tags, parentId: form.parentId });
    }
    setForm(emptyForm); setEditingId(null); setShowForm(false);
  };

  const startEdit = (task: Task) => {
    setForm({
      title: task.title, description: task.description || '', priority: task.priority,
      status: task.status, category: task.category || '学习',
      dueDate: task.dueDate || '', estimatedTime: task.estimatedTime || 30,
      tags: (task.tags || []).join(', '), parentId: task.parentId,
    });
    setEditingId(task.id); setShowForm(true);
  };

  const startCreate = (parentId?: string) => {
    setForm({ ...emptyForm, parentId: parentId ?? null });
    setEditingId(null); setShowForm(true);
  };

  // AI 事件监听
  useEffect(() => {
    const handlers: Record<string, EventListener> = {
      filterHighPriorityTasks: () => setStatusFilter('all'),
      viewTodayTasks: () => setSearch(''),
      createNewTask: () => startCreate(),
    };
    Object.entries(handlers).forEach(([evt, fn]) => window.addEventListener(evt, fn));
    return () => Object.entries(handlers).forEach(([evt, fn]) => window.removeEventListener(evt, fn));
  }, []);

  // 递归渲染任务树
  const renderTask = (task: Task, depth: number = 0): React.ReactNode => {
    const children = getChildTasks(task.id);
    const hasChildren = children.length > 0;
    const isExpanded = expandedIds.has(task.id);
    const isCompleted = task.status === 'completed';

    return (
      <React.Fragment key={task.id}>
        <Row onClick={() => startEdit(task)} style={{ paddingLeft: depth * 20 }}>
          {/* 展开/收起 */}
          {hasChildren ? (
            <span onClick={e => { e.stopPropagation(); toggleExpand(task.id); }} style={{ cursor: 'pointer', fontSize: 10, color: colors.textMuted, width: 14, flexShrink: 0, textAlign: 'center' }}>
              {isExpanded ? '▼' : '▶'}
            </span>
          ) : <span style={{ width: 14, flexShrink: 0 }} />}

          {/* 完成状态 */}
          <Check checked={isCompleted} onClick={() => toggleTaskStatus(task.id)} />

          {/* 内容 */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{
                fontSize: 13, fontWeight: 500, ...ff,
                color: isCompleted ? colors.textMuted : colors.textPrimary,
                textDecoration: isCompleted ? 'line-through' : 'none',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>{task.title}</span>
              <Tag label={PRIORITIES.find(p => p.value === task.priority)?.label ?? task.priority} color={prioColor(task.priority)} />
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
              {task.category && <span style={{ fontSize: 10, color: colors.textMuted, ...ff }}>{task.category}</span>}
              {task.dueDate && <span style={{ fontSize: 10, color: colors.textMuted, ...ff }}>{task.dueDate.slice(0, 10)}</span>}
            </div>
          </div>

          {/* 操作按钮 */}
          <Btn variant="ghost" size="sm" onClick={e => { e.stopPropagation(); startCreate(task.id); }}>+</Btn>
          <Btn variant="danger" size="sm" onClick={e => { e.stopPropagation(); deleteTask(task.id); }}>×</Btn>
        </Row>

        {/* 子任务 */}
        {hasChildren && isExpanded && children
          .filter(child => statusFilter === 'all' || child.status === statusFilter)
          .map(child => renderTask(child, depth + 1))
        }
      </React.Fragment>
    );
  };

  return (
    <PageShell
      subtitle={`${stats?.total ?? tasks.length} 个任务，${stats?.completed ?? 0} 个已完成`}
      actions={
        <div style={{ display: 'flex', gap: 4 }}>
          <Btn variant="secondary" size="sm" onClick={() => exportTasks()}>导出</Btn>
          <Btn variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>导入</Btn>
          <input ref={fileRef} type="file" accept=".json" style={{ display: 'none' }} onChange={e => importTasks(e)} />
          <Btn size="sm" onClick={() => startCreate()}>+ 新建</Btn>
        </div>
      }
    >
      {/* 统计 */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 10, flexWrap: 'wrap' }}>
        <Stat value={stats?.total ?? 0} label="总任务" />
        <Stat value={stats?.completed ?? 0} label="已完成" color={colors.pillGreen} />
        <Stat value={stats?.inProgress ?? 0} label="进行中" color={colors.pillBlue} />
        <Stat value={stats?.overdue ?? 0} label="已逾期" color={colors.pillRed} />
      </div>

      {/* 状态 Tab */}
      <Tabs items={STATUS_TABS} active={statusFilter} onChange={setStatusFilter} />

      {/* 搜索 + 排序 */}
      <div style={{ display: 'flex', gap: 6, marginTop: 8, marginBottom: 8 }}>
        <Input value={search} onChange={setSearch} placeholder="搜索任务..." style={{ flex: 1 }} />
        <Select value={sortBy} onChange={setSortBy} options={SORT_OPTIONS} />
        <Btn variant="ghost" size="sm" onClick={() => setSortDesc(!sortDesc)}>{sortDesc ? '↓' : '↑'}</Btn>
      </div>

      {/* 任务列表 */}
      {topLevel.length === 0 ? <Empty text="暂无任务" /> : topLevel.map(task => renderTask(task))}

      {/* 新建/编辑弹窗 */}
      {showForm && (
        <Overlay onClose={() => { setShowForm(false); setEditingId(null); }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: colors.textPrimary, ...ff, marginBottom: 12 }}>
            {editingId ? '编辑任务' : '新建任务'}
          </div>
          <Input value={form.title} onChange={v => setForm({ ...form, title: v })} placeholder="任务标题（必填）" style={{ marginBottom: 8 }} />
          <Input value={form.description} onChange={v => setForm({ ...form, description: v })} placeholder="描述（可选）" multiline style={{ marginBottom: 8 }} />
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <Select value={form.priority} onChange={v => setForm({ ...form, priority: v as Task['priority'] })} options={PRIORITIES.map(p => ({ value: p.value, label: p.label }))} style={{ flex: 1 }} />
            <Select value={form.category} onChange={v => setForm({ ...form, category: v })} options={CATEGORIES.map(c => ({ value: c, label: c }))} style={{ flex: 1 }} />
          </div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <input type="date" value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })} style={{
              flex: 1, padding: '5px 10px', borderRadius: 8, border: `1px solid ${colors.inputBorder}`,
              background: colors.inputBg, fontSize: 13, color: colors.textPrimary, ...ff,
            }} />
            <Input type="number" value={form.estimatedTime} onChange={v => setForm({ ...form, estimatedTime: Number(v) })} placeholder="分钟" style={{ width: 70 }} />
          </div>
          <Input value={form.tags} onChange={v => setForm({ ...form, tags: v })} placeholder="标签（逗号分隔）" style={{ marginBottom: 10 }} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Btn variant="secondary" size="sm" onClick={() => { setShowForm(false); setEditingId(null); }}>取消</Btn>
            <Btn size="sm" onClick={handleSubmit}>{editingId ? '保存' : '添加'}</Btn>
          </div>
        </Overlay>
      )}
    </PageShell>
  );
};

export default TasksPage;
