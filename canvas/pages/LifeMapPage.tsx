import React, { useState, useEffect } from 'react';
import { PageShell } from '../components/PageShell';
import { Row, Tag, Btn, Input, Select, Empty, Overlay } from '../components/Primitives';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { getLocalStorageItem, setLocalStorageItem } from '../../services/storageService';

const ff = { fontFamily: typography.fontFamily };

interface LifeEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  category: string;
  description: string;
  createdAt: number;
}

const CATEGORIES = [
  { value: '学业', color: colors.pillBlue },
  { value: '工作', color: colors.pillOrange },
  { value: '生活', color: colors.pillGreen },
  { value: '旅行', color: colors.pillPurple },
  { value: '成就', color: colors.pillRed },
];

const emptyForm = { title: '', date: '', category: '生活', description: '' };

const load = () => getLocalStorageItem<LifeEvent[]>('sop_life_events', []);
const save = (items: LifeEvent[]) => setLocalStorageItem('sop_life_events', items);

const catColor = (c: string) => CATEGORIES.find(x => x.value === c)?.color ?? colors.textMuted;

const LifeMapPage: React.FC = () => {
  const [items, setItems] = useState<LifeEvent[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState('all');

  useEffect(() => { setItems(load()); }, []);
  const doSave = (u: LifeEvent[]) => { setItems(u); save(u); };

  const filtered = filter === 'all' ? items : items.filter(i => i.category === filter);
  const sorted = [...filtered].sort((a, b) => b.date.localeCompare(a.date));

  // 按年份分组
  const grouped = sorted.reduce<Record<string, LifeEvent[]>>((acc, item) => {
    const year = item.date ? item.date.slice(0, 4) : '未知';
    if (!acc[year]) acc[year] = [];
    acc[year].push(item);
    return acc;
  }, {});

  const years = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

  const handleSubmit = () => {
    if (!form.title.trim() || !form.date) return;
    if (editingId) {
      doSave(items.map(i => i.id === editingId ? { ...i, ...form } : i));
    } else {
      doSave([...items, { ...form, id: Date.now().toString(), createdAt: Date.now() }]);
    }
    setForm(emptyForm); setEditingId(null); setShowForm(false);
  };

  const startEdit = (item: LifeEvent) => {
    setForm({ title: item.title, date: item.date, category: item.category, description: item.description });
    setEditingId(item.id); setShowForm(true);
  };

  return (
    <PageShell
      subtitle={`${items.length} 个人生事件`}
      actions={<Btn size="sm" onClick={() => { setForm(emptyForm); setEditingId(null); setShowForm(true); }}>+ 添加</Btn>}
    >
      {/* 分类筛选 */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 10, flexWrap: 'wrap' }}>
        {[{ value: 'all', color: colors.accent }, ...CATEGORIES].map(c => (
          <span key={c.value} onClick={() => setFilter(c.value)} style={{
            padding: '3px 10px', borderRadius: 12, cursor: 'pointer', fontSize: 11, ...ff,
            background: filter === c.value ? `${c.color}12` : 'transparent',
            color: filter === c.value ? c.color : colors.textMuted,
          }}>{c.value === 'all' ? '全部' : c.value}</span>
        ))}
      </div>

      {/* 时间线 */}
      {sorted.length === 0 ? <Empty text="还没有人生事件" /> : years.map(year => (
        <div key={year}>
          <div style={{ fontSize: 13, fontWeight: 600, color: colors.accent, ...ff, padding: '10px 0 4px', borderBottom: `1.5px solid ${colors.accent}20` }}>
            {year}
          </div>
          {grouped[year].map(item => (
            <Row key={item.id} onClick={() => startEdit(item)}>
              <div style={{ width: 40, flexShrink: 0, fontSize: 11, color: colors.textMuted, ...ff }}>
                {item.date.slice(5)}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 500, color: colors.textPrimary, ...ff }}>{item.title}</span>
                  <Tag label={item.category} color={catColor(item.category)} />
                </div>
                {item.description && <div style={{ fontSize: 11, color: colors.textMuted, ...ff, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.description}</div>}
              </div>
              <Btn variant="danger" size="sm" onClick={e => { e.stopPropagation(); doSave(items.filter(i => i.id !== item.id)); }}>×</Btn>
            </Row>
          ))}
        </div>
      ))}

      {/* 新建/编辑弹窗 */}
      {showForm && (
        <Overlay onClose={() => { setShowForm(false); setEditingId(null); }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: colors.textPrimary, ...ff, marginBottom: 12 }}>
            {editingId ? '编辑事件' : '添加事件'}
          </div>
          <Input value={form.title} onChange={v => setForm({ ...form, title: v })} placeholder="事件标题（必填）" style={{ marginBottom: 8 }} />
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} style={{
              flex: 1, padding: '5px 10px', borderRadius: 8, border: `1px solid ${colors.inputBorder}`,
              background: colors.inputBg, fontSize: 13, color: colors.textPrimary, ...ff,
            }} />
            <Select value={form.category} onChange={v => setForm({ ...form, category: v })} options={CATEGORIES.map(c => ({ value: c.value, label: c.value }))} />
          </div>
          <Input value={form.description} onChange={v => setForm({ ...form, description: v })} placeholder="描述（可选）" style={{ marginBottom: 10 }} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Btn variant="secondary" size="sm" onClick={() => { setShowForm(false); setEditingId(null); }}>取消</Btn>
            <Btn size="sm" onClick={handleSubmit}>{editingId ? '保存' : '添加'}</Btn>
          </div>
        </Overlay>
      )}
    </PageShell>
  );
};

export default LifeMapPage;
