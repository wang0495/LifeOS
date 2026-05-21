export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  startDate: Date;
  endDate: Date;
  allDay: boolean;
  color: string;
  category: string;
  location?: string;
  attendees?: string[];
  reminderMinutes?: number;
  recurrence?: RecurrenceRule;
  createdAt: string;
  updatedAt: string;
  userId: string;
}

export interface RecurrenceRule {
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval: number;
  daysOfWeek?: number[]; // 0-6, 0 is Sunday
  daysOfMonth?: number[]; // 1-31
  monthsOfYear?: number[]; // 1-12
  endDate?: Date;
  occurrenceCount?: number;
}

export interface CalendarTask {
  id: string;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  dueDate: string | null;
  estimatedTime: number;
  category: string;
  color: string;
  allDay: boolean;
  startTime?: string;
  endTime?: string;
}

export interface CalendarView {
  type: 'month' | 'week' | 'day';
  date: Date;
}

export interface CalendarFilter {
  categories?: string[];
  priorities?: string[];
  status?: string[];
  showTasks: boolean;
  showEvents: boolean;
  dateRange?: {
    start: Date;
    end: Date;
  };
}

export interface CalendarStats {
  totalEvents: number;
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  upcomingEvents: number;
  busiestDay: {
    date: Date;
    count: number;
  };
}