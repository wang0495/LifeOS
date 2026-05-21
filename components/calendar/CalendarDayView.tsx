import React from 'react';
import { CalendarEvent, CalendarTask, CalendarFilter } from '../../features/calendar/types';
import { isSameDay, format, addHours, eachHourOfInterval } from 'date-fns';
import { zhCN } from 'date-fns/locale';

interface CalendarDayViewProps {
  date: Date;
  onDateClick: (date: Date) => void;
  events: CalendarEvent[];
  tasks: CalendarTask[];
  filter: CalendarFilter;
}

export const CalendarDayView: React.FC<CalendarDayViewProps> = ({
  date,
  onDateClick,
  events,
  tasks,
  filter
}) => {
  // 获取一天的时间槽（6:00 - 22:00）
  const getTimeSlots = () => {
    const start = new Date(date);
    start.setHours(6, 0, 0, 0);
    const end = new Date(date);
    end.setHours(22, 0, 0, 0);
    
    return eachHourOfInterval({ start, end });
  };

  // 获取特定时间的事件
  const getEventsForTimeSlot = (hour: number) => {
    return events.filter(event => {
      const eventHour = new Date(event.startDate).getHours();
      const eventEndHour = event.endDate ? new Date(event.endDate).getHours() : eventHour + 1;
      
      return eventHour <= hour && hour < eventEndHour;
    });
  };

  // 获取当天的任务
  const getTasksForDay = () => {
    return tasks.filter(task => 
      task.dueDate && isSameDay(new Date(task.dueDate), date)
    );
  };

  const timeSlots = getTimeSlots();
  const dayTasks = filter.showTasks ? getTasksForDay() : [];
  const dayEvents = filter.showEvents ? events : [];

  const formatHour = (hour: number) => {
    return `${hour.toString().padStart(2, '0')}:00`;
  };

  return (
    <div className="calendar-day-view">
      <div className="day-header">
        <div className="day-info">
          <div className="day-name">
            {format(date, 'EEEE', { locale: zhCN })}
          </div>
          <div className="day-date">
            {format(date, 'yyyy年MM月dd日', { locale: zhCN })}
          </div>
        </div>
        <div className="day-stats">
          <div className="stat-item">
            <span className="stat-label">事件</span>
            <span className="stat-value">{dayEvents.length}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">任务</span>
            <span className="stat-value">{dayTasks.length}</span>
          </div>
        </div>
      </div>

      <div className="day-content">
        {/* 全天事件 */}
        {dayEvents.some(event => event.allDay) && (
          <div className="all-day-section">
            <h4>全天事件</h4>
            <div className="all-day-events">
              {dayEvents.filter(event => event.allDay).map(event => (
                <div key={event.id} className={`all-day-event ${event.category}`}>
                  {event.title}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 时间槽 */}
        <div className="time-slots">
          {timeSlots.map((timeSlot, index) => {
            const hour = timeSlot.getHours();
            const hourEvents = getEventsForTimeSlot(hour);
            const isHourStart = hour % 2 === 0;

            return (
              <div key={index} className={`time-slot ${isHourStart ? 'hour-start' : ''}`}>
                <div className="time-label">
                  {formatHour(hour)}
                </div>
                <div className="time-content">
                  {hourEvents.map(event => (
                    <div
                      key={event.id}
                      className={`event-item ${event.category}`}
                      title={event.title}
                    >
                      <div className="event-title">{event.title}</div>
                      <div className="event-time">
                        {format(new Date(event.startDate), 'HH:mm')}
                        {event.endDate && ` - ${format(new Date(event.endDate), 'HH:mm')}`}
                      </div>
                      <div className="event-description">{event.description}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* 任务列表 */}
        {dayTasks.length > 0 && (
          <div className="tasks-section">
            <h4>今日任务</h4>
            <div className="task-list">
              {dayTasks.map(task => (
                <div key={task.id} className={`task-item priority-${task.priority}`}>
                  <div className="task-title">{task.title}</div>
                  <div className="task-category">{task.category}</div>
                  <div className="task-priority">
                    {task.priority === 'urgent' && '紧急'}
                    {task.priority === 'high' && '高'}
                    {task.priority === 'medium' && '中'}
                    {task.priority === 'low' && '低'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};