import React, { useState, useEffect } from 'react';
import { PageShell } from '../components/PageShell';
import { Row, Tag, Btn, Input, Select, Empty, Overlay } from '../components/Primitives';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { getLocalStorageItem, setLocalStorageItem } from '../../services/storageService';

const ff = { fontFamily: typography.fontFamily };

interface Contact {
  id: string;
  name: string;
  group: string;
  relation: string;
  note: string;
  phone: string;
  lastContact: string; // YYYY-MM-DD or ''
  createdAt: number;
}

const GROUPS = ['家人', '朋友', '同学', '同事', '老师', '其他'];
const RELATIONS = ['亲密', '熟悉', '一般', '认识'];

const GROUP_COLOR: Record<string, string> = {
  '家人': colors.pillRed, '朋友': colors.pillGreen, '同学': colors.pillBlue,
  '同事': colors.pillOrange, '老师': colors.pillPurple, '其他': colors.textMuted,
};

const emptyForm = { name: '', group: '朋友', relation: '一般', note: '', phone: '', lastContact: '' };

const load = () => getLocalStorageItem<Contact[]>('sop_social_contacts', []);
const save = (items: Contact[]) => setLocalStorageItem('sop_social_contacts', items);

const SocialNetworkPage: React.FC = () => {
  const [items, setItems] = useState<Contact[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => { setItems(load()); }, []);
  const doSave = (u: Contact[]) => { setItems(u); save(u); };

  const filtered = items
    .filter(i => filter === 'all' || i.group === filter)
    .filter(i => !search || i.name.includes(search) || i.note.includes(search));
  const sorted = [...filtered].sort((a, b) => b.createdAt - a.createdAt);

  const handleSubmit = () => {
    if (!form.name.trim()) return;
    if (editingId) {
      doSave(items.map(i => i.id === editingId ? { ...i, ...form } : i));
    } else {
      doSave([...items, { ...form, id: Date.now().toString(), createdAt: Date.now() }]);
    }
    setForm(emptyForm); setEditingId(null); setShowForm(false);
  };

  const startEdit = (item: Contact) => {
    setForm({ name: item.name, group: item.group, relation: item.relation, note: item.note, phone: item.phone, lastContact: item.lastContact });
    setEditingId(item.id); setShowForm(true);
  };

  return (
    <PageShell
      subtitle={`${items.length} 位联系人`}
      actions={<Btn size="sm" onClick={() => { setForm(emptyForm); setEditingId(null); setShowForm(true); }}>+ 添加</Btn>}
    >
      {/* 分组筛选 */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 8, flexWrap: 'wrap' }}>
        {['all', ...GROUPS].map(g => (
          <span key={g} onClick={() => setFilter(g)} style={{
            padding: '3px 10px', borderRadius: 12, cursor: 'pointer', fontSize: 11, ...ff,
            background: filter === g ? `${colors.accent}12` : 'transparent',
            color: filter === g ? colors.accent : colors.textMuted,
          }}>{g === 'all' ? '全部' : g}</span>
        ))}
      </div>

      {/* 搜索 */}
      <Input value={search} onChange={setSearch} placeholder="搜索联系人..." style={{ marginBottom: 8 }} />

      {/* 联系人列表 */}
      {sorted.length === 0 ? <Empty text="还没有联系人" /> : sorted.map(item => (
        <Row key={item.id} onClick={() => startEdit(item)}>
          <div style={{
            width: 32, height: 32, borderRadius: 16, flexShrink: 0,
            background: `${GROUP_COLOR[item.group] ?? colors.accent}18`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 14, color: GROUP_COLOR[item.group] ?? colors.accent, ...ff, fontWeight: 600,
          }}>
            {item.name.slice(0, 1)}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 500, color: colors.textPrimary, ...ff }}>{item.name}</span>
              <Tag label={item.group} color={GROUP_COLOR[item.group] ?? colors.textMuted} />
              <span style={{ fontSize: 10, color: colors.textMuted, ...ff }}>{item.relation}</span>
            </div>
            {item.note && <div style={{ fontSize: 11, color: colors.textMuted, ...ff, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.note}</div>}
          </div>
          <Btn variant="danger" size="sm" onClick={e => { e.stopPropagation(); doSave(items.filter(i => i.id !== item.id)); }}>×</Btn>
        </Row>
      ))}

      {/* 新建/编辑弹窗 */}
      {showForm && (
        <Overlay onClose={() => { setShowForm(false); setEditingId(null); }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: colors.textPrimary, ...ff, marginBottom: 12 }}>
            {editingId ? '编辑联系人' : '添加联系人'}
          </div>
          <Input value={form.name} onChange={v => setForm({ ...form, name: v })} placeholder="姓名（必填）" style={{ marginBottom: 8 }} />
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <Select value={form.group} onChange={v => setForm({ ...form, group: v })} options={GROUPS.map(g => ({ value: g, label: g }))} style={{ flex: 1 }} />
            <Select value={form.relation} onChange={v => setForm({ ...form, relation: v })} options={RELATIONS.map(r => ({ value: r, label: r }))} style={{ flex: 1 }} />
          </div>
          <Input value={form.phone} onChange={v => setForm({ ...form, phone: v })} placeholder="联系方式" style={{ marginBottom: 8 }} />
          <Input value={form.note} onChange={v => setForm({ ...form, note: v })} placeholder="备注" style={{ marginBottom: 8 }} />
          <input type="date" value={form.lastContact} onChange={e => setForm({ ...form, lastContact: e.target.value })} style={{
            width: '100%', padding: '5px 10px', borderRadius: 8, border: `1px solid ${colors.inputBorder}`,
            background: colors.inputBg, fontSize: 13, color: colors.textPrimary, ...ff, marginBottom: 10,
          }} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Btn variant="secondary" size="sm" onClick={() => { setShowForm(false); setEditingId(null); }}>取消</Btn>
            <Btn size="sm" onClick={handleSubmit}>{editingId ? '保存' : '添加'}</Btn>
          </div>
        </Overlay>
      )}
    </PageShell>
  );
};

export default SocialNetworkPage;
