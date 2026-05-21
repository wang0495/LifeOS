import React from 'react';
import { CalendarEvent, CalendarTask, CalendarFilter } from '../../features/calendar/types';
import { isSameDay, format, addHours, eachHourOfInterval } from 'date-fns';
import { zhCN } from 'date-fns/locale';

interface CalendarWeekViewProps {
  date: Date;
  onDateClick: (date: Date) => void;
  events: CalendarEvent[];
  tasks: CalendarTask[];
  filter: CalendarFilter;
}

export const CalendarWeekView: React.FC<CalendarWeekViewProps> = ({
  date,
  onDateClick,
  events,
  tasks,
  filter
}) => {
  // 获取本周的日期范围
  const getWeekDays = () => {
    const startOfWeek = new Date(date);
    const dayOfWeek = startOfWeek.getDay();
    startOfWeek.setDate(startOfWeek.getDate() - dayOfWeek);
    
    const weekDays = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(startOfWeek);
      day.setDate(startOfWeek.getDate() + i);
      weekDays.push(day);
    }
    return weekDays;
  };

  // 获取一天的时间槽（6:00 - 22:00）
  const getTimeSlots = () => {
    const start = new Date();
    start.setHours(6, 0, 0, 0);
    const end = new Date();
    end.setHours(22, 0, 0, 0);
    
    return eachHourOfInterval({ start, end });
  };

  const weekDays = getWeekDays();
  const timeSlots = getTimeSlots();

  // 获取特定时间和日期的事件
  const getEventsForTimeSlot = (day: Date, hour: number) => {
    return events.filter(event => {
      if (!isSameDay(new Date(event.startDate), day)) return false;
      
      const eventHour = new Date(event.startDate).getHours();
      const eventEndHour = event.endDate ? new Date(event.endDate).getHours() : eventHour + 1;
      
      return eventHour <= hour && hour < eventEndHour;
    });
  };

  // 获取特定日期的任务
  const getTasksForDay = (day: Date) => {
    return tasks.filter(task => 
      task.dueDate && isSameDay(new Date(task.dueDate), day)
    );
  };

  const formatHour = (hour: number) => {
    return `${hour.toString().padStart(2, '0')}:00`;
  };

  return (
    <div className="calendar-week-view">
      <div className="week-grid">
        {/* 时间列标题 */}
        <div className="time-header">
          <div className="corner-cell"></div>
          {weekDays.map((day, index) => {
            const isToday = isSameDay(day, new Date());
            return (
              <div
                key={index}
                className={`day-header ${isToday ? 'today' : ''}`}
                onClick={() => onDateClick(day)}
              >
                <div className="day-name">
                  {format(day, 'EEE', { locale: zhCN })}
                </div>
                <div className="day-number">
                  {format(day, 'd', { locale: zhCN })}
                </div>
              </div>
            );
          })}
        </div>

        {/* 时间槽和事件 */}
        <div className="time-grid">
          {timeSlots.map((timeSlot, hourIndex) => {
            const hour = timeSlot.getHours();
            return (
              <div key={hourIndex} className="time-row">
                <div className="time-label">
                  {formatHour(hour)}
                </div>
                {weekDays.map((day, dayIndex) => {
                  const dayEvents = filter.showEvents ? getEventsForTimeSlot(day, hour) : [];
                  const isHourStart = hour % 2 === 0;
                  
                  return (
                    <div
                      key={`${hourIndex}-${dayIndex}`}
                      className={`time-cell ${isHourStart ? 'hour-start' : ''}`}
                      onClick={() => onDateClick(day)}
                    >
                      {dayEvents.map(event => (
                        <div
                          key={event.id}
                          className={`event-item ${event.category}`}
                          title={event.title}
                        >
                          <div className="event-title">{event.title}</div>
                          <div className="event-time">
                            {event.allDay ? '全天' : format(new Date(event.startDate), 'HH:mm')}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* 全天事件 */}
        <div className="all-day-events">
          <div className="all-day-label">全天</div>
          {weekDays.map((day, index) => {
            const dayEvents = filter.showEvents ? events.filter(event => 
              isSameDay(new Date(event.startDate), day) && event.allDay
            ) : [];
            
            return (
              <div key={index} className="all-day-cell">
                {dayEvents.map(event => (
                  <div
                    key={event.id}
                    className={`all-day-event ${event.category}`}
                    title={event.title}
                  >
                    {event.title}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};