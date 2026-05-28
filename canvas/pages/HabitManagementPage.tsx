import React, { useState, useEffect } from 'react';
import { PageShell } from '../components/PageShell';
import { Row, Btn, Input, Select, Check, FormBox, Empty } from '../components/Primitives';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { getLocalStorageItem, setLocalStorageItem } from '../../services/storageService';

const ff = { fontFamily: typography.fontFamily };

interface Habit {
  id: string; name: string; category: string; standard: string;
  type: 'daily' | 'weekly'; streak: number; totalDays: number; completedToday: boolean;
}

const emptyForm: { name: string; category: string; standard: string; type: Habit['type'] } = { name: '', category: '生活', standard: '', type: 'daily' };

const loadHabits = () => getLocalStorageItem<Habit[]>('habits', []);
const saveHabits = (items: Habit[]) => setLocalStorageItem('habits', items);

const HabitManagementPage: React.FC = () => {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => { setHabits(loadHabits()); }, []);
  const save = (u: Habit[]) => { setHabits(u); saveHabits(u); };

  const handleSubmit = () => {
    if (!form.name.trim()) return;
    save([...habits, { ...form, id: Date.now().toString(), streak: 0, totalDays: 0, completedToday: false }]);
    setForm(emptyForm); setShowForm(false);
  };

  const toggleToday = (id: string) => {
    save(habits.map(h => {
      if (h.id !== id) return h;
      const done = !h.completedToday;
      return { ...h, completedToday: done, streak: done ? h.streak + 1 : Math.max(0, h.streak - 1), totalDays: done ? h.totalDays + 1 : Math.max(0, h.totalDays - 1) };
    }));
  };

  const doneCount = habits.filter(h => h.completedToday).length;

  return (
    <PageShell subtitle={`${habits.length} 个习惯 · 今日 ${doneCount}/${habits.length}`}
      actions={<Btn size="sm" onClick={() => setShowForm(!showForm)}>{showForm ? '取消' : '+ 新习惯'}</Btn>}>
      {showForm && (
        <FormBox>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            <Input value={form.name} onChange={v => setForm({ ...form, name: v })} placeholder="习惯名称" style={{ flex: 1, minWidth: 100 }} />
            <Input value={form.standard} onChange={v => setForm({ ...form, standard: v })} placeholder="达标标准" style={{ flex: 1 }} />
            <Select value={form.category} onChange={v => setForm({ ...form, category: v })} options={['生活', '健康', '学习', '工作', '社交'].map(c => ({ value: c, label: c }))} />
            <Select value={form.type} onChange={v => setForm({ ...form, type: v as 'daily' | 'weekly' })} options={[{ value: 'daily', label: '每天' }, { value: 'weekly', label: '每周' }]} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Btn size="sm" onClick={handleSubmit}>创建</Btn></div>
        </FormBox>
      )}
      {habits.length === 0 ? <Empty text="还没有习惯，点击右上角创建" /> : habits.map(h => (
        <Row key={h.id}>
          <Check checked={h.completedToday} onClick={() => toggleToday(h.id)} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <span style={{ fontSize: 14, fontWeight: 500, color: h.completedToday ? colors.textSecondary : colors.textPrimary, ...ff, textDecoration: h.completedToday ? 'line-through' : 'none' }}>{h.name}</span>
            {h.standard && <span style={{ fontSize: 12, color: colors.textMuted, ...ff, marginLeft: 8 }}>{h.standard}</span>}
          </div>
          <span style={{ fontSize: 12, color: colors.textMuted, ...ff, flexShrink: 0 }}>{h.streak > 0 ? `${h.streak}天` : ''}</span>
          <Btn variant="danger" size="sm" onClick={() => save(habits.filter(x => x.id !== h.id))}>×</Btn>
        </Row>
      ))}
    </PageShell>
  );
};
export default HabitManagementPage;
