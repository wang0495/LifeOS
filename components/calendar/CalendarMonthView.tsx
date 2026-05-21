import React from 'react';
import { CalendarEvent, CalendarTask, CalendarFilter } from '../../features/calendar/types';
import { isSameDay, isSameMonth, startOfMonth, endOfMonth, eachDayOfInterval, getDay, addDays } from 'date-fns';
import { zhCN } from 'date-fns/locale';

interface CalendarMonthViewProps {
  date: Date;
  onDateClick: (date: Date) => void;
  events: CalendarEvent[];
  tasks: CalendarTask[];
  filter: CalendarFilter;
}

export const CalendarMonthView: React.FC<CalendarMonthViewProps> = ({
  date,
  onDateClick,
  events,
  tasks,
  filter
}) => {
  const monthStart = startOfMonth(date);
  const monthEnd = endOfMonth(date);
  
  // 获取月份的第一天是星期几 (0 = 周日)
  const firstDayOfWeek = getDay(monthStart);
  
  // 计算日历的开始日期（周日开始）
  const calendarStart = addDays(monthStart, -firstDayOfWeek);
  
  // 生成42天的日历网格（6周）
  const calendarDays = eachDayOfInterval({
    start: calendarStart,
    end: addDays(calendarStart, 41)
  });
  
  // 调试：检查生成的天数
  console.log('生成的日历天数:', calendarDays.length);

  // 获取日期的事件和任务
  const getDayEvents = (day: Date) => {
    return events.filter(event => isSameDay(new Date(event.startDate), day));
  };

  const getDayTasks = (day: Date) => {
    return tasks.filter(task => task.dueDate && isSameDay(new Date(task.dueDate), day));
  };

  // 获取星期标题
  const weekDays = ['日', '一', '二', '三', '四', '五', '六'];

  return (
    <div className="calendar-month-view">
      <div className="calendar-grid">
        {/* 星期标题 */}
        <div className="weekday-header">
          {weekDays.map(day => (
            <div key={day} className="weekday-cell">
              {day}
            </div>
          ))}
        </div>

        {/* 日期网格 */}
        <div className="date-grid">
          {calendarDays.map((day, index) => {
            const dayEvents = filter.showEvents ? getDayEvents(day) : [];
            const dayTasks = filter.showTasks ? getDayTasks(day) : [];
            const isCurrentMonth = isSameMonth(day, date);
            const isToday = isSameDay(day, new Date());
            const isSelected = isSameDay(day, date);

            return (
              <div
                key={index}
                className={`date-cell ${
                  isCurrentMonth ? 'current-month' : 'other-month'
                } ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}`}
                onClick={() => onDateClick(day)}
              >
                <div className="date-number">{day.getDate()}</div>
                
                {/* 事件和任务指示器 */}
                <div className="date-indicators">
                  {dayEvents.length > 0 && filter.showEvents && (
                    <div className="event-indicators">
                      {dayEvents.slice(0, 2).map(event => (
                        <div
                          key={event.id}
                          className={`event-indicator ${event.category}`}
                          title={event.title}
                        >
                          {event.title}
                        </div>
                      ))}
                      {dayEvents.length > 2 && (
                        <div className="more-indicator">
                          +{dayEvents.length - 2}
                        </div>
                      )}
                    </div>
                  )}
                  
                  {dayTasks.length > 0 && filter.showTasks && (
                    <div className="task-indicators">
                      {dayTasks.slice(0, 2).map(task => (
                        <div
                          key={task.id}
                          className={`task-indicator priority-${task.priority}`}
                          title={task.title}
                        >
                          {task.title}
                        </div>
                      ))}
                      {dayTasks.length > 2 && (
                        <div className="more-indicator">
                          +{dayTasks.length - 2}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};