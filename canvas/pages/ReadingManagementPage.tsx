import React, { useState, useEffect } from 'react';
import { PageShell } from '../components/PageShell';
import { Row, Tag, Btn, Input, Select, Progress, Tabs, FormBox, Empty, Overlay } from '../components/Primitives';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { getLocalStorageItem, setLocalStorageItem } from '../../services/storageService';

const ff = { fontFamily: typography.fontFamily };

interface Book {
  id: string; title: string; author: string;
  status: 'want-to-read' | 'reading' | 'completed' | 'paused' | 'abandoned';
  progress: number; totalPages?: number; rating?: number; notes?: string; createdAt: number;
}

const STATUS_LABEL: Record<string, string> = { 'want-to-read': '想读', reading: '在读', completed: '已读', paused: '暂停', abandoned: '弃读' };
const STATUS_COLOR: Record<string, string> = { 'want-to-read': colors.pillBlue, reading: colors.pillOrange, completed: colors.pillGreen, paused: colors.textMuted, abandoned: colors.pillRed };
const emptyForm = { title: '', author: '', totalPages: 0, status: 'want-to-read' as Book['status'] };

const loadBooks = () => getLocalStorageItem<Book[]>('readingBooks', []);
const saveBooks = (items: Book[]) => setLocalStorageItem('readingBooks', items);

const ReadingManagementPage: React.FC = () => {
  const [books, setBooks] = useState<Book[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [noteBook, setNoteBook] = useState<Book | null>(null);
  const [noteText, setNoteText] = useState('');

  useEffect(() => { setBooks(loadBooks()); }, []);
  const save = (u: Book[]) => { setBooks(u); saveBooks(u); };

  const handleSubmit = () => {
    if (!form.title.trim()) return;
    if (editingId) { save(books.map(b => b.id === editingId ? { ...b, ...form } : b)); }
    else { save([...books, { ...form, id: Date.now().toString(), progress: 0, createdAt: Date.now() }]); }
    setForm(emptyForm); setEditingId(null); setShowForm(false);
  };

  const filtered = books.filter(b => {
    if (tab === 'reading') return b.status === 'reading';
    if (tab === 'completed') return b.status === 'completed';
    if (tab === 'want') return b.status === 'want-to-read';
    return true;
  }).filter(b => !search || b.title.includes(search) || (b.author || '').includes(search));

  const stats = { reading: books.filter(b => b.status === 'reading').length, completed: books.filter(b => b.status === 'completed').length, want: books.filter(b => b.status === 'want-to-read').length };

  const subtitle = '在读 ' + stats.reading + ' · 已读 ' + stats.completed + ' · 想读 ' + stats.want;
  return (
    <PageShell subtitle={subtitle}
      actions={<Btn size="sm" onClick={() => { setForm(emptyForm); setEditingId(null); setShowForm(!showForm); }}>{showForm ? '取消' : '+ 添加'}</Btn>}>
      <Tabs items={[{ key: 'all', label: '全部 ' + books.length }, { key: 'reading', label: '在读 ' + stats.reading }, { key: 'completed', label: '已读 ' + stats.completed }, { key: 'want', label: '想读 ' + stats.want }]} active={tab} onChange={setTab} />
      <Input value={search} onChange={setSearch} placeholder="搜索书名或作者..." style={{ marginBottom: 10 }} />
      {showForm && (
        <FormBox>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            <Input value={form.title} onChange={v => setForm({ ...form, title: v })} placeholder="书名" style={{ flex: 1, minWidth: 120 }} />
            <Input value={form.author} onChange={v => setForm({ ...form, author: v })} placeholder="作者" style={{ flex: 1 }} />
            <Input type="number" value={form.totalPages} onChange={v => setForm({ ...form, totalPages: Number(v) })} placeholder="页数" style={{ width: 70 }} />
            <Select value={form.status} onChange={v => setForm({ ...form, status: v as Book['status'] })} options={Object.entries(STATUS_LABEL).map(([v, l]) => ({ value: v, label: l }))} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Btn size="sm" onClick={handleSubmit}>{editingId ? '保存' : '添加'}</Btn></div>
        </FormBox>
      )}
      {filtered.length === 0 ? <Empty text="暂无书籍" /> : filtered.map(book => (
        <Row key={book.id}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 500, color: colors.textPrimary, ...ff }}>{book.title}</span>
              {book.author && <span style={{ fontSize: 12, color: colors.textMuted, ...ff }}>{book.author}</span>}
              <Tag label={STATUS_LABEL[book.status]} color={STATUS_COLOR[book.status]} />
            </div>
            {book.status === 'reading' && (
              <div style={{ marginTop: 4 }}>
                <Progress value={book.progress} />
                <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                  <Btn variant="ghost" size="sm" onClick={() => save(books.map(b => b.id === book.id ? { ...b, progress: Math.min(100, b.progress + 10) } : b))}>+10%</Btn>
                  <Btn variant="ghost" size="sm" onClick={() => save(books.map(b => b.id === book.id ? { ...b, progress: 100, status: 'completed' as const } : b))}>读完</Btn>
                </div>
              </div>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flexShrink: 0 }}>
            <Btn variant="ghost" size="sm" onClick={() => { setNoteBook(book); setNoteText(book.notes || ''); }}>笔记</Btn>
            <Btn variant="danger" size="sm" onClick={() => save(books.filter(b => b.id !== book.id))}>x</Btn>
          </div>
        </Row>
      ))}
      {noteBook && (
        <Overlay onClose={() => setNoteBook(null)}>
          <div style={{ fontSize: 15, fontWeight: 600, ...ff, marginBottom: 10 }}>{noteBook.title}</div>
          <textarea value={noteText} onChange={e => setNoteText(e.target.value)} rows={6} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid ' + colors.inputBorder, background: colors.inputBg, ...ff, fontSize: 13, resize: 'vertical', lineHeight: 1.6 }} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
            <Btn variant="ghost" onClick={() => setNoteBook(null)}>取消</Btn>
            <Btn onClick={() => { save(books.map(b => b.id === noteBook.id ? { ...b, notes: noteText } : b)); setNoteBook(null); }}>保存</Btn>
          </div>
        </Overlay>
      )}
    </PageShell>
  );
};
export default ReadingManagementPage;
