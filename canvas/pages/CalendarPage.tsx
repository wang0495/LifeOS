import React, { useState, useEffect, useMemo } from 'react';
import { PageShell } from '../components/PageShell';
import { Row, Tag, Btn, Input, Select, Empty, Overlay } from '../components/Primitives';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { useCalendarContext } from '../../features/calendar/CalendarContext';

const ff = { fontFamily: typography.fontFamily };

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
const EVENT_COLORS = [colors.pillBlue, colors.pillGreen, colors.pillOrange, colors.pillPurple, colors.pillRed];
const CATEGORIES = ['学习', '工作', '生活', '社交', '其他'];

const CalendarPage: React.FC = () => {
  const {
    selectedDate, setSelectedDate, events,
    createEvent, deleteEvent, getEventsForDate,
  } = useCalendarContext();

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', date: '', time: '09:00', category: '生活', colorIdx: 0 });
  const [viewYear, setViewYear] = useState(selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(selectedDate.getMonth());

  // 当月天数和起始星期
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const today = new Date();

  // 选中日期的事件
  const selectedEvents = useMemo(() => {
    try { return getEventsForDate(selectedDate); } catch { return []; }
  }, [selectedDate, events]);

  const isSelected = (day: number) =>
    selectedDate.getFullYear() === viewYear && selectedDate.getMonth() === viewMonth && selectedDate.getDate() === day;
  const isToday = (day: number) =>
    today.getFullYear() === viewYear && today.getMonth() === viewMonth && today.getDate() === day;

  // 某天是否有事件
  const hasEvent = (day: number) => {
    const d = new Date(viewYear, viewMonth, day);
    return events.some(e => {
      const start = new Date(e.startDate);
      return start.getFullYear() === d.getFullYear() && start.getMonth() === d.getMonth() && start.getDate() === d.getDate();
    });
  };

  const monthLabel = `${viewYear}年${viewMonth + 1}月`;
  const prevMonth = () => { if (viewMonth === 0) { setViewMonth(11); setViewYear(viewYear - 1); } else setViewMonth(viewMonth - 1); };
  const nextMonth = () => { if (viewMonth === 11) { setViewMonth(0); setViewYear(viewYear + 1); } else setViewMonth(viewMonth + 1); };

  const handleSubmit = async () => {
    if (!form.title.trim() || !form.date) return;
    const [h, m] = form.time.split(':').map(Number);
    const start = new Date(form.date); start.setHours(h, m, 0);
    const end = new Date(start.getTime() + 3600000); // 默认1小时
    await createEvent({
      title: form.title, description: '', startDate: start, endDate: end,
      allDay: false, color: EVENT_COLORS[form.colorIdx], category: form.category,
    });
    setForm({ title: '', date: '', time: '09:00', category: '生活', colorIdx: 0 });
    setShowForm(false);
  };

  const handleDelete = async (id: string) => { await deleteEvent(id); };

  return (
    <PageShell
      subtitle={selectedDate.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' })}
      actions={
        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
          <Btn variant="ghost" size="sm" onClick={prevMonth}>&lt;</Btn>
          <span style={{ fontSize: 12, color: colors.textSecondary, ...ff, minWidth: 70, textAlign: 'center' }}>{monthLabel}</span>
          <Btn variant="ghost" size="sm" onClick={nextMonth}>&gt;</Btn>
          <Btn size="sm" onClick={() => { setForm({ ...form, date: selectedDate.toISOString().slice(0, 10) }); setShowForm(true); }}>+ 事件</Btn>
        </div>
      }
    >
      {/* 月历网格 */}
      <div style={{ marginBottom: 12 }}>
        {/* 星期头 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, marginBottom: 4 }}>
          {WEEKDAYS.map(w => (
            <div key={w} style={{ textAlign: 'center', fontSize: 10, color: colors.textMuted, ...ff, padding: '4px 0' }}>{w}</div>
          ))}
        </div>
        {/* 日期格子 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2 }}>
          {Array.from({ length: firstDayOfWeek }).map((_, i) => <div key={`blank-${i}`} />)}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const sel = isSelected(day);
            const tod = isToday(day);
            const has = hasEvent(day);
            return (
              <div key={day} onClick={() => setSelectedDate(new Date(viewYear, viewMonth, day))} style={{
                textAlign: 'center', padding: '4px 0', borderRadius: 8, cursor: 'pointer',
                background: sel ? colors.accent : 'transparent',
                transition: 'background 0.12s',
              }}>
                <div style={{
                  fontSize: 12, ...ff, fontWeight: sel ? 600 : (tod ? 600 : 400),
                  color: sel ? colors.textOnAccent : (tod ? colors.accent : colors.textPrimary),
                }}>{day}</div>
                {has && <div style={{ width: 4, height: 4, borderRadius: 2, background: sel ? colors.textOnAccent : colors.accent, margin: '2px auto 0' }} />}
              </div>
            );
          })}
        </div>
      </div>

      {/* 选中日期的事件 */}
      <div style={{ fontSize: 11, color: colors.textMuted, ...ff, marginBottom: 6 }}>
        {selectedDate.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })} 的事件
      </div>
      {selectedEvents.length === 0 ? <Empty text="今天没有事件" /> : selectedEvents.map(ev => (
        <Row key={ev.id}>
          <div style={{ width: 3, height: 24, borderRadius: 2, background: ev.color || colors.accent, flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 500, color: colors.textPrimary, ...ff }}>{ev.title}</span>
              {ev.category && <Tag label={ev.category} color={colors.textMuted} />}
            </div>
            <div style={{ fontSize: 11, color: colors.textMuted, ...ff, marginTop: 1 }}>
              {new Date(ev.startDate).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
          <Btn variant="danger" size="sm" onClick={() => handleDelete(ev.id)}>×</Btn>
        </Row>
      ))}

      {/* 新建事件弹窗 */}
      {showForm && (
        <Overlay onClose={() => setShowForm(false)}>
          <div style={{ fontSize: 15, fontWeight: 600, color: colors.textPrimary, ...ff, marginBottom: 12 }}>新建事件</div>
          <Input value={form.title} onChange={v => setForm({ ...form, title: v })} placeholder="事件标题（必填）" style={{ marginBottom: 8 }} />
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} style={{
              flex: 1, padding: '5px 10px', borderRadius: 8, border: `1px solid ${colors.inputBorder}`,
              background: colors.inputBg, fontSize: 13, color: colors.textPrimary, ...ff,
            }} />
            <input type="time" value={form.time} onChange={e => setForm({ ...form, time: e.target.value })} style={{
              width: 90, padding: '5px 10px', borderRadius: 8, border: `1px solid ${colors.inputBorder}`,
              background: colors.inputBg, fontSize: 13, color: colors.textPrimary, ...ff,
            }} />
          </div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <Select value={form.category} onChange={v => setForm({ ...form, category: v })} options={CATEGORIES.map(c => ({ value: c, label: c }))} style={{ flex: 1 }} />
          </div>
          {/* 颜色选择 */}
          <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
            {EVENT_COLORS.map((c, i) => (
              <div key={i} onClick={() => setForm({ ...form, colorIdx: i })} style={{
                width: 22, height: 22, borderRadius: 11, cursor: 'pointer', background: c,
                border: form.colorIdx === i ? `2px solid ${colors.textPrimary}` : '2px solid transparent',
              }} />
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Btn variant="secondary" size="sm" onClick={() => setShowForm(false)}>取消</Btn>
            <Btn size="sm" onClick={handleSubmit}>添加</Btn>
          </div>
        </Overlay>
      )}
    </PageShell>
  );
};

export default CalendarPage;
