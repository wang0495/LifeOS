import React, { useState, useEffect } from 'react';
import { PageShell } from '../components/PageShell';
import { Row, Tag, Btn, Input, Empty, Overlay } from '../components/Primitives';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { getLocalStorageItem, setLocalStorageItem } from '../../services/storageService';

const ff = { fontFamily: typography.fontFamily };

interface DiaryEntry {
  id: string; date: string; content: string; emotionType?: string;
  tags?: string[]; hasDiary: boolean; createdAt: number; updatedAt: number;
}

const EMOTIONS = ['开心', '平静', '兴奋', '感恩', '难过', '焦虑', '愤怒', '疲惫', '感动', '惊讶'];

const loadEntries = () => getLocalStorageItem<DiaryEntry[]>('diaryEntries', []);
const saveEntriesToStorage = (items: DiaryEntry[]) => setLocalStorageItem('diaryEntries', items);

const MultiYearDiaryPage: React.FC = () => {
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear] = useState(new Date().getFullYear());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editEmotion, setEditEmotion] = useState('');
  const [editTags, setEditTags] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => { setEntries(loadEntries()); }, []);
  const save = (u: DiaryEntry[]) => { setEntries(u); saveEntriesToStorage(u); };

  const monthEntries = entries.filter(e => {
    const d = new Date(e.date || e.createdAt);
    return d.getFullYear() === currentYear && d.getMonth() === currentMonth && e.hasDiary;
  });
  const getEntryForDate = (dateStr: string) => entries.find(e => e.date === dateStr && e.hasDiary);

  const openEditor = (dateStr: string) => {
    const existing = getEntryForDate(dateStr);
    setSelectedDate(dateStr);
    setEditContent(existing?.content || '');
    setEditEmotion(existing?.emotionType || '');
    setEditTags(existing?.tags?.join(', ') || '');
  };

  const saveEntry = () => {
    if (!selectedDate) return;
    const tags = editTags.split(/[,，]/).map(t => t.trim()).filter(Boolean);
    const existing = getEntryForDate(selectedDate);
    if (existing) {
      save(entries.map(e => e.id === existing.id ? { ...e, content: editContent, emotionType: editEmotion, tags, updatedAt: Date.now() } : e));
    } else {
      save([...entries, { id: Date.now().toString(), date: selectedDate, content: editContent, emotionType: editEmotion, tags, hasDiary: true, createdAt: Date.now(), updatedAt: Date.now() }]);
    }
    setSelectedDate(null);
  };

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDay = new Date(currentYear, currentMonth, 1).getDay();
  const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
  const monthNames = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
  const calendarDays: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) calendarDays.push(null);
  for (let d = 1; d <= daysInMonth; d++) calendarDays.push(d);
  const today = new Date();
  const todayStr = currentYear + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  const searchResults = search ? entries.filter(e => e.hasDiary && (e.content?.includes(search) || e.tags?.some(t => t.includes(search)))) : [];

  return (
    <PageShell subtitle={monthNames[currentMonth] + ' · ' + monthEntries.length + ' 篇日记'}>
      <Input value={search} onChange={setSearch} placeholder="搜索日记..." style={{ marginBottom: 10 }} />
      {search ? (
        searchResults.length === 0 ? <Empty text="没有找到匹配的日记" /> : searchResults.map(e => (
          <Row key={e.id} onClick={() => openEditor(e.date)}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: 12, color: colors.textMuted, ...ff }}>{e.date}</span>
              <div style={{ fontSize: 13, color: colors.textPrimary, ...ff, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{(e.content || '').substring(0, 80)}</div>
            </div>
            {e.emotionType && <Tag label={e.emotionType} color={colors.pillPurple} />}
          </Row>
        ))
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, marginBottom: 8 }}>
            <Btn variant="ghost" size="sm" onClick={() => setCurrentMonth(Math.max(0, currentMonth - 1))}>‹</Btn>
            <span style={{ fontSize: 14, fontWeight: 600, color: colors.textPrimary, ...ff }}>{monthNames[currentMonth]}</span>
            <Btn variant="ghost" size="sm" onClick={() => setCurrentMonth(Math.min(11, currentMonth + 1))}>›</Btn>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, marginBottom: 14 }}>
            {weekDays.map(d => <div key={d} style={{ textAlign: 'center', fontSize: 11, color: colors.textMuted, ...ff, padding: 4 }}>{d}</div>)}
            {calendarDays.map((day, i) => {
              if (day === null) return <div key={'e' + i} />;
              const dateStr = currentYear + '-' + String(currentMonth + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
              const hasEntry = monthEntries.some(e => e.date === dateStr);
              const isToday = dateStr === todayStr;
              return (
                <div key={dateStr} onClick={() => openEditor(dateStr)} style={{
                  textAlign: 'center', padding: '5px 0', borderRadius: 8, cursor: 'pointer',
                  fontSize: 13, ...ff,
                  background: hasEntry ? colors.accent + '12' : isToday ? colors.pillBlue + '08' : 'transparent',
                  color: hasEntry ? colors.accent : isToday ? colors.pillBlue : colors.textPrimary,
                  fontWeight: hasEntry || isToday ? 600 : 400,
                }}>{day}</div>
              );
            })}
          </div>
          {monthEntries.length === 0 ? <Empty text="本月还没有日记，点击日期开始写" /> : (
            [...monthEntries].sort((a, b) => String(b.date || b.createdAt).localeCompare(String(a.date || a.createdAt))).slice(0, 10).map(e => (
              <Row key={e.id} onClick={() => openEditor(e.date)}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 12, color: colors.textMuted, ...ff }}>{e.date}</span>
                    {e.emotionType && <Tag label={e.emotionType} color={colors.pillPurple} />}
                  </div>
                  <div style={{ fontSize: 13, color: colors.textPrimary, ...ff, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{(e.content || '').substring(0, 60)}</div>
                </div>
              </Row>
            ))
          )}
        </>
      )}
      {selectedDate && (
        <Overlay onClose={() => setSelectedDate(null)}>
          <div style={{ fontSize: 15, fontWeight: 600, ...ff, marginBottom: 10 }}>{selectedDate}</div>
          <textarea value={editContent} onChange={e => setEditContent(e.target.value)} placeholder="今天发生了什么..." rows={6} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid ' + colors.inputBorder, background: colors.inputBg, ...ff, fontSize: 14, resize: 'vertical', lineHeight: 1.6 }} />
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', margin: '8px 0' }}>
            {EMOTIONS.map(emo => (
              <span key={emo} onClick={() => setEditEmotion(editEmotion === emo ? '' : emo)} style={{
                padding: '2px 8px', borderRadius: 10, fontSize: 11, cursor: 'pointer', ...ff,
                background: editEmotion === emo ? colors.accent + '18' : 'transparent',
                color: editEmotion === emo ? colors.accent : colors.textMuted,
              }}>{emo}</span>
            ))}
          </div>
          <Input value={editTags} onChange={setEditTags} placeholder="标签（逗号分隔）" />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
            <Btn variant="ghost" onClick={() => setSelectedDate(null)}>取消</Btn>
            <Btn onClick={saveEntry}>保存</Btn>
          </div>
        </Overlay>
      )}
    </PageShell>
  );
};
export default MultiYearDiaryPage;
