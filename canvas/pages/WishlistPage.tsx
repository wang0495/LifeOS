import React, { useState, useEffect } from 'react';
import { PageShell } from '../components/PageShell';
import { Row, Tag, Btn, Input, Select, FormBox, Empty } from '../components/Primitives';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { getLocalStorageItem, setLocalStorageItem } from '../../services/storageService';

const ff = { fontFamily: typography.fontFamily };

interface WishlistItem {
  id: string;
  name: string;
  description: string;
  category: string;
  priority: 'high' | 'medium' | 'low';
  estimatedPrice: number;
  status: 'planned' | 'saving' | 'purchased' | 'cancelled';
  createdAt: number;
}

const CATEGORIES = ['电子产品', '书籍', '服饰', '旅行', '美食', '学习', '生活', '其他'];
const STATUS_LABEL: Record<string, string> = { planned: '计划', saving: '攒钱', purchased: '已购', cancelled: '取消' };
const STATUS_COLOR: Record<string, string> = { planned: colors.pillBlue, saving: colors.pillOrange, purchased: colors.pillGreen, cancelled: colors.textMuted };

const emptyForm: { name: string; description: string; category: string; priority: WishlistItem['priority']; estimatedPrice: number; status: WishlistItem['status'] } = { name: '', description: '', category: '其他', priority: 'medium', estimatedPrice: 0, status: 'planned' };

const loadItems = () => getLocalStorageItem<WishlistItem[]>('wishlistItems', []);
const saveItems = (items: WishlistItem[]) => setLocalStorageItem('wishlistItems', items);

const WishlistPage: React.FC = () => {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState('all');

  useEffect(() => { setItems(loadItems()); }, []);

  const save = (u: WishlistItem[]) => { setItems(u); saveItems(u); };

  const handleSubmit = () => {
    if (!form.name.trim()) return;
    if (editingId) {
      save(items.map(i => i.id === editingId ? { ...i, ...form } : i));
    } else {
      save([...items, { ...form, id: Date.now().toString(), createdAt: Date.now() }]);
    }
    setForm(emptyForm); setEditingId(null); setShowForm(false);
  };

  const filtered = filter === 'all' ? items : items.filter(i => i.category === filter);
  const sorted = [...filtered].sort((a, b) => {
    const p = { high: 0, medium: 1, low: 2 };
    return p[a.priority] - p[b.priority] || b.createdAt - a.createdAt;
  });
  const totalPrice = items.reduce((s, i) => s + (i.estimatedPrice || 0), 0);

  return (
    <PageShell
      subtitle={`${items.length} 个心愿 · 预算 ¥${totalPrice.toLocaleString()}`}
      actions={<Btn size="sm" onClick={() => { setForm(emptyForm); setEditingId(null); setShowForm(!showForm); }}>{showForm ? '取消' : '+ 添加'}</Btn>}
    >
      {/* 分类标签 */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 10, flexWrap: 'wrap' }}>
        {['all', ...CATEGORIES].filter(c => c === 'all' || items.some(i => i.category === c)).map(c => (
          <span key={c} onClick={() => setFilter(c)} style={{
            padding: '3px 10px', borderRadius: 12, cursor: 'pointer',
            fontSize: 11, ...ff,
            background: filter === c ? `${colors.accent}12` : 'transparent',
            color: filter === c ? colors.accent : colors.textMuted,
          }}>{c === 'all' ? '全部' : c}</span>
        ))}
      </div>

      {/* 添加/编辑表单 */}
      {showForm && (
        <FormBox>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            <Input value={form.name} onChange={v => setForm({ ...form, name: v })} placeholder="心愿名称" style={{ flex: 1, minWidth: 120 }} />
            <Input type="number" value={form.estimatedPrice} onChange={v => setForm({ ...form, estimatedPrice: Number(v) })} placeholder="价格" style={{ width: 80 }} />
            <Select value={form.category} onChange={v => setForm({ ...form, category: v })} options={CATEGORIES.map(c => ({ value: c, label: c }))} />
            <Select value={form.status} onChange={v => setForm({ ...form, status: v as WishlistItem['status'] })} options={Object.entries(STATUS_LABEL).map(([v, l]) => ({ value: v, label: l }))} />
          </div>
          <Input value={form.description} onChange={v => setForm({ ...form, description: v })} placeholder="描述（可选）" style={{ marginBottom: 8 }} />
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Btn size="sm" onClick={handleSubmit}>{editingId ? '保存' : '添加'}</Btn>
          </div>
        </FormBox>
      )}

      {/* 列表 */}
      {sorted.length === 0 ? <Empty text="还没有心愿，点击右上角添加" /> : sorted.map(item => (
        <Row key={item.id} onClick={() => {
          setForm({ name: item.name, description: item.description, category: item.category, priority: item.priority, estimatedPrice: item.estimatedPrice, status: item.status });
          setEditingId(item.id); setShowForm(true);
        }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 500, color: colors.textPrimary, ...ff }}>{item.name}</span>
              <Tag label={STATUS_LABEL[item.status]} color={STATUS_COLOR[item.status]} />
            </div>
            {item.description && <div style={{ fontSize: 12, color: colors.textMuted, ...ff, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.description}</div>}
          </div>
          <span style={{ fontSize: 14, fontWeight: 600, color: colors.textSecondary, ...ff, flexShrink: 0 }}>
            {item.estimatedPrice ? `¥${item.estimatedPrice.toLocaleString()}` : ''}
          </span>
          <Btn variant="danger" size="sm" onClick={e => { e.stopPropagation(); save(items.filter(i => i.id !== item.id)); }}>×</Btn>
        </Row>
      ))}
    </PageShell>
  );
};

export default WishlistPage;
