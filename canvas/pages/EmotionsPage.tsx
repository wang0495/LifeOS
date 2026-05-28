import React, { useState, useEffect, useMemo } from 'react';
import { PageShell } from '../components/PageShell';
import { Row, Tag, Btn, Input, Select, Empty, Overlay, Stat } from '../components/Primitives';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { getLocalStorageItem, setLocalStorageItem } from '../../services/storageService';

const ff = { fontFamily: typography.fontFamily };

interface EmotionRecord {
  id: string;
  emoji: string;
  mood: string;
  note: string;
  intensity: number; // 1-5
  createdAt: number;
}

const MOODS = [
  { emoji: '😊', mood: '开心', color: colors.pillGreen },
  { emoji: '😌', mood: '平静', color: colors.pillBlue },
  { emoji: '😰', mood: '焦虑', color: colors.pillOrange },
  { emoji: '😢', mood: '低落', color: colors.pillPurple },
  { emoji: '😤', mood: '愤怒', color: colors.pillRed },
];

const emptyForm = { emoji: '😊', mood: '开心', note: '', intensity: 3 };

const load = () => getLocalStorageItem<EmotionRecord[]>('sop_emotions', []);
const save = (items: EmotionRecord[]) => setLocalStorageItem('sop_emotions', items);

const EmotionsPage: React.FC = () => {
  const [items, setItems] = useState<EmotionRecord[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState('all');

  useEffect(() => { setItems(load()); }, []);
  const doSave = (u: EmotionRecord[]) => { setItems(u); save(u); };

  const filtered = filter === 'all' ? items : items.filter(i => i.mood === filter);
  const sorted = [...filtered].sort((a, b) => b.createdAt - a.createdAt);

  // 统计
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todayItems = items.filter(i => i.createdAt >= today.getTime());
  const moodCount = (mood: string) => todayItems.filter(i => i.mood === mood).length;

  const handleSubmit = () => {
    if (!form.note.trim()) return;
    doSave([...items, { ...form, id: Date.now().toString(), createdAt: Date.now() }]);
    setForm(emptyForm); setShowForm(false);
  };

  const moodColor = (mood: string) => MOODS.find(m => m.mood === mood)?.color ?? colors.textMuted;

  return (
    <PageShell
      subtitle={`${items.length} 条记录 · 今日 ${todayItems.length} 条`}
      actions={<Btn size="sm" onClick={() => { setForm(emptyForm); setShowForm(true); }}>+ 记录</Btn>}
    >
      {/* 今日统计 */}
      {todayItems.length > 0 && (
        <div style={{ display: 'flex', gap: 16, marginBottom: 12, flexWrap: 'wrap' }}>
          {MOODS.map(m => moodCount(m.mood) > 0 ? (
            <Stat key={m.mood} value={moodCount(m.mood)} label={`${m.emoji} ${m.mood}`} color={m.color} />
          ) : null)}
        </div>
      )}

      {/* 筛选标签 */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 10, flexWrap: 'wrap' }}>
        {[{ mood: 'all', emoji: '📋' }, ...MOODS].map(m => (
          <span key={m.mood} onClick={() => setFilter(m.mood)} style={{
            padding: '3px 10px', borderRadius: 12, cursor: 'pointer', fontSize: 11, ...ff,
            background: filter === m.mood ? `${colors.accent}12` : 'transparent',
            color: filter === m.mood ? colors.accent : colors.textMuted,
          }}>{m.emoji} {m.mood === 'all' ? '全部' : m.mood}</span>
        ))}
      </div>

      {/* 记录列表 */}
      {sorted.length === 0 ? <Empty text="还没有情绪记录" /> : sorted.map(item => (
        <Row key={item.id}>
          <span style={{ fontSize: 20, flexShrink: 0 }}>{item.emoji}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Tag label={item.mood} color={moodColor(item.mood)} />
              <span style={{ fontSize: 11, color: colors.textMuted, ...ff }}>
                {'●'.repeat(item.intensity)}{'○'.repeat(5 - item.intensity)}
              </span>
            </div>
            {item.note && <div style={{ fontSize: 12, color: colors.textSecondary, ...ff, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.note}</div>}
            <div style={{ fontSize: 10, color: colors.textMuted, ...ff, marginTop: 1 }}>
              {new Date(item.createdAt).toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
          <Btn variant="danger" size="sm" onClick={() => doSave(items.filter(i => i.id !== item.id))}>×</Btn>
        </Row>
      ))}

      {/* 新建弹窗 */}
      {showForm && (
        <Overlay onClose={() => setShowForm(false)}>
          <div style={{ fontSize: 15, fontWeight: 600, color: colors.textPrimary, ...ff, marginBottom: 12 }}>记录情绪</div>

          {/* 表情选择网格 */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 12, justifyContent: 'center' }}>
            {MOODS.map(m => (
              <div key={m.mood} onClick={() => setForm({ ...form, emoji: m.emoji, mood: m.mood })} style={{
                fontSize: 28, cursor: 'pointer', padding: 6, borderRadius: 10,
                background: form.mood === m.mood ? `${m.color}18` : 'transparent',
                border: form.mood === m.mood ? `1.5px solid ${m.color}` : '1.5px solid transparent',
                transition: 'all 0.12s',
              }}>{m.emoji}</div>
            ))}
          </div>

          <div style={{ marginBottom: 8 }}>
            <div style={{ fontSize: 11, color: colors.textMuted, ...ff, marginBottom: 4 }}>强度</div>
            <div style={{ display: 'flex', gap: 4 }}>
              {[1, 2, 3, 4, 5].map(n => (
                <span key={n} onClick={() => setForm({ ...form, intensity: n })} style={{
                  width: 24, height: 24, borderRadius: 12, cursor: 'pointer', textAlign: 'center', lineHeight: '24px',
                  fontSize: 12, ...ff,
                  background: n <= form.intensity ? colors.accent : colors.inputBg,
                  color: n <= form.intensity ? colors.textOnAccent : colors.textMuted,
                }}>{n}</span>
              ))}
            </div>
          </div>

          <Input value={form.note} onChange={v => setForm({ ...form, note: v })} placeholder="记一笔（必填）" style={{ marginBottom: 10 }} />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Btn variant="secondary" size="sm" onClick={() => setShowForm(false)}>取消</Btn>
            <Btn size="sm" onClick={handleSubmit}>保存</Btn>
          </div>
        </Overlay>
      )}
    </PageShell>
  );
};

export default EmotionsPage;
