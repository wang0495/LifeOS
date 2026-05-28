import React, { useState, useEffect } from 'react';
import { PageShell } from '../components/PageShell';
import { Row, Tag, Btn, Input, FormBox, Empty } from '../components/Primitives';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { getLocalStorageItem, setLocalStorageItem } from '../../services/storageService';

const ff = { fontFamily: typography.fontFamily };

interface CreativeIdea {
  id: string;
  title: string;
  description: string;
  domain: string;
  status: 'idea' | 'exploring' | 'implementing' | 'completed' | 'archived';
  tags: string[];
  createdAt: number;
}

const STATUS_LABEL: Record<string, string> = { idea: '点子', exploring: '探索', implementing: '实施', completed: '完成', archived: '归档' };
const STATUS_COLOR: Record<string, string> = { idea: colors.pillBlue, exploring: colors.pillOrange, implementing: colors.pillPurple, completed: colors.pillGreen, archived: colors.textMuted };

const emptyForm = { title: '', description: '', domain: '', tags: '' };

const loadIdeas = () => getLocalStorageItem<CreativeIdea[]>('creativeIdeas', []);
const saveIdeas = (items: CreativeIdea[]) => setLocalStorageItem('creativeIdeas', items);

const CreativeIdeaPage: React.FC = () => {
  const [ideas, setIdeas] = useState<CreativeIdea[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => { setIdeas(loadIdeas()); }, []);

  const save = (u: CreativeIdea[]) => { setIdeas(u); saveIdeas(u); };

  const handleSubmit = () => {
    if (!form.title.trim()) return;
    const tags = form.tags.split(/[,，]/).map(t => t.trim()).filter(Boolean);
    if (editingId) {
      save(ideas.map(i => i.id === editingId ? { ...i, title: form.title, description: form.description, domain: form.domain, tags } : i));
    } else {
      save([...ideas, { id: Date.now().toString(), title: form.title, description: form.description, domain: form.domain, status: 'idea' as const, tags, createdAt: Date.now() }]);
    }
    setForm(emptyForm); setEditingId(null); setShowForm(false);
  };

  const filtered = search
    ? ideas.filter(i => i.title.includes(search) || i.description.includes(search) || i.tags.some(t => t.includes(search)))
    : ideas;

  return (
    <PageShell
      subtitle={`${ideas.length} 个创意`}
      actions={<Btn size="sm" onClick={() => { setForm(emptyForm); setEditingId(null); setShowForm(!showForm); }}>{showForm ? '取消' : '+ 新创意'}</Btn>}
    >
      <Input value={search} onChange={setSearch} placeholder="搜索..." style={{ marginBottom: 10 }} />

      {showForm && (
        <FormBox>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <Input value={form.title} onChange={v => setForm({ ...form, title: v })} placeholder="创意标题" style={{ flex: 1 }} />
            <Input value={form.domain} onChange={v => setForm({ ...form, domain: v })} placeholder="领域" style={{ width: 100 }} />
          </div>
          <Input value={form.description} onChange={v => setForm({ ...form, description: v })} placeholder="描述你的创意" multiline style={{ marginBottom: 8 }} />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Input value={form.tags} onChange={v => setForm({ ...form, tags: v })} placeholder="标签（逗号分隔）" style={{ flex: 1 }} />
            <Btn size="sm" onClick={handleSubmit}>{editingId ? '保存' : '添加'}</Btn>
          </div>
        </FormBox>
      )}

      {filtered.length === 0 ? <Empty text={search ? '没有匹配的创意' : '还没有创意，点击右上角添加'} /> : (
        [...filtered].sort((a, b) => b.createdAt - a.createdAt).map(idea => (
          <Row key={idea.id} onClick={() => {
            setForm({ title: idea.title, description: idea.description, domain: idea.domain, tags: idea.tags.join(',') });
            setEditingId(idea.id); setShowForm(true);
          }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 14, fontWeight: 500, color: colors.textPrimary, ...ff }}>{idea.title}</span>
                <Tag label={STATUS_LABEL[idea.status]} color={STATUS_COLOR[idea.status]} />
                {idea.domain && <span style={{ fontSize: 11, color: colors.textMuted, ...ff }}>{idea.domain}</span>}
              </div>
              {idea.description && <div style={{ fontSize: 12, color: colors.textMuted, ...ff, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{idea.description}</div>}
            </div>
            <Btn variant="danger" size="sm" onClick={e => { e.stopPropagation(); save(ideas.filter(i => i.id !== idea.id)); }}>×</Btn>
          </Row>
        ))
      )}
    </PageShell>
  );
};

export default CreativeIdeaPage;
