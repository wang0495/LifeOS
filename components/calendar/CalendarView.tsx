import React from 'react';
import { CalendarEvent, CalendarTask, CalendarFilter } from '../../features/calendar/types';
import { CalendarMonthView } from './CalendarMonthView';
import { CalendarWeekView } from './CalendarWeekView';
import { CalendarDayView } from './CalendarDayView';

interface CalendarViewProps {
  view: 'month' | 'week' | 'day';
  date: Date;
  onDateClick: (date: Date) => void;
  events: CalendarEvent[];
  tasks: CalendarTask[];
  filter: CalendarFilter;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  view,
  date,
  onDateClick,
  events,
  tasks,
  filter
}) => {
  const commonProps = {
    date,
    onDateClick,
    events,
    tasks,
    filter
  };

  switch (view) {
    case 'month':
      return <CalendarMonthView {...commonProps} />;
    case 'week':
      return <CalendarWeekView {...commonProps} />;
    case 'day':
      return <CalendarDayView {...commonProps} />;
    default:
      return <CalendarMonthView {...commonProps} />;
  }
};