import React, { useState } from 'react';
import { CalendarEvent } from '../../features/calendar/types';
import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';

interface CalendarEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (event: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'>) => void;
  selectedDate?: Date;
  event?: CalendarEvent;
}

export const CalendarEventModal: React.FC<CalendarEventModalProps> = ({
  isOpen,
  onClose,
  onSave,
  selectedDate = new Date(),
  event
}) => {
  const [title, setTitle] = useState(event?.title || '');
  const [description, setDescription] = useState(event?.description || '');
  const [startDate, setStartDate] = useState(
    event?.startDate ? format(new Date(event.startDate), 'yyyy-MM-dd') : format(selectedDate, 'yyyy-MM-dd')
  );
  const [startTime, setStartTime] = useState(
    event?.startDate ? format(new Date(event.startDate), 'HH:mm') : '09:00'
  );
  const [endDate, setEndDate] = useState(
    event?.endDate ? format(new Date(event.endDate), 'yyyy-MM-dd') : format(selectedDate, 'yyyy-MM-dd')
  );
  const [endTime, setEndTime] = useState(
    event?.endDate ? format(new Date(event.endDate), 'HH:mm') : '10:00'
  );
  const [allDay, setAllDay] = useState(event?.allDay || false);
  const [category, setCategory] = useState(event?.category || 'meeting');
  const [color, setColor] = useState(event?.color || '#3b82f6');
  const [location, setLocation] = useState(event?.location || '');
  const [reminderMinutes, setReminderMinutes] = useState(event?.reminderMinutes || 15);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const startDateTime = new Date(`${startDate}T${startTime}`);
    const endDateTime = new Date(`${endDate}T${endTime}`);
    
    const newEvent: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'> = {
      title,
      description,
      startDate: startDateTime,
      endDate: allDay ? undefined : endDateTime,
      allDay,
      category,
      color,
      location,
      reminderMinutes,
      recurrence: null,
      userId: 'user1'
    };

    onSave(newEvent);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{event ? '编辑事件' : '创建事件'}</h3>
          <button className="modal-close" onClick={onClose}>
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-group">
            <label>标题 *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="输入事件标题"
            />
          </div>

          <div className="form-group">
            <label>描述</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="输入事件描述"
              rows={3}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>
                <input
                  type="checkbox"
                  checked={allDay}
                  onChange={(e) => setAllDay(e.target.checked)}
                />
                全天事件
              </label>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>开始日期</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            {!allDay && (
              <div className="form-group">
                <label>开始时间</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                />
              </div>
            )}
          </div>

          {!allDay && (
            <div className="form-row">
              <div className="form-group">
                <label>结束日期</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>结束时间</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          <div className="form-row">
            <div className="form-group">
              <label>分类</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="meeting">会议</option>
                <option value="work">工作</option>
                <option value="personal">个人</option>
                <option value="health">健康</option>
                <option value="education">教育</option>
                <option value="other">其他</option>
              </select>
            </div>
            <div className="form-group">
              <label>颜色</label>
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label>地点</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="输入地点"
            />
          </div>

          <div className="form-group">
            <label>提醒时间</label>
            <select
              value={reminderMinutes}
              onChange={(e) => setReminderMinutes(Number(e.target.value))}
            >
              <option value={0}>不提醒</option>
              <option value={5}>5分钟前</option>
              <option value={15}>15分钟前</option>
              <option value={30}>30分钟前</option>
              <option value={60}>1小时前</option>
              <option value={1440}>1天前</option>
            </select>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="btn-primary">
              {event ? '更新' : '创建'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};