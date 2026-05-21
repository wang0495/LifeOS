import React, { useState, useEffect, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Calendar, Clock, Plus, Filter, Settings, Download, Upload, ChevronDown, TrendingUp, Lightbulb, X } from 'lucide-react';
import PageAIAssistant from './PageAIAssistant';
import { useCalendarContext } from '@/features/calendar/CalendarContext';
import { useTaskContext } from '@/core/tasks/TaskContext';
import { CalendarView } from './calendar/CalendarView';
import { CalendarEventModal } from './calendar/CalendarEventModal';
import { CalendarTaskModal } from './calendar/CalendarTaskModal';
import { callQwenModel, AI_ASSISTANTS } from '@/services/AIService';
import './CalendarUI.css';

export const CalendarUI: React.FC = () => {
  const { 
    view, 
    filter, 
    selectedDate, 
    setView, 
    setFilter, 
    setSelectedDate,
    createEvent,
    syncTasksWithCalendar,
    getEventsForDate,
    getTasksForDate,
    getEventsForDateRange,
    getTasksForDateRange
  } = useCalendarContext();
  
  const { tasks } = useTaskContext();
  
  const [showEventModal, setShowEventModal] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showFilterMenu, setShowFilterMenu] = useState(false);


  // 同步任务数据到日历
  useEffect(() => {
    syncTasksWithCalendar(tasks);
  }, [tasks, syncTasksWithCalendar]);

  // 导航到上一个月/周/日
  const navigatePrevious = () => {
    const newDate = new Date(selectedDate);
    switch (view.type) {
      case 'month':
        newDate.setMonth(newDate.getMonth() - 1);
        break;
      case 'week':
        newDate.setDate(newDate.getDate() - 7);
        break;
      case 'day':
        newDate.setDate(newDate.getDate() - 1);
        break;
    }
    setSelectedDate(newDate);
  };

  // 导航到下一个月/周/日
  const navigateNext = () => {
    const newDate = new Date(selectedDate);
    switch (view.type) {
      case 'month':
        newDate.setMonth(newDate.getMonth() + 1);
        break;
      case 'week':
        newDate.setDate(newDate.getDate() + 7);
        break;
      case 'day':
        newDate.setDate(newDate.getDate() + 1);
        break;
    }
    setSelectedDate(newDate);
  };

  // 导航到当前日期
  const navigateToToday = () => {
    setSelectedDate(new Date());
  };

  // 获取当前视图的时间范围
  const getDateRange = useMemo(() => {
    const startDate = new Date(selectedDate);
    const endDate = new Date(selectedDate);

    switch (view.type) {
      case 'month':
        startDate.setDate(1);
        endDate.setMonth(endDate.getMonth() + 1);
        endDate.setDate(0);
        break;
      case 'week':
        const dayOfWeek = startDate.getDay();
        startDate.setDate(startDate.getDate() - dayOfWeek);
        endDate.setDate(endDate.getDate() + (6 - dayOfWeek));
        break;
      case 'day':
        // 单日视图 - 设置为当天0点到23:59:59
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);
        break;
    }

    return { startDate, endDate };
  }, [selectedDate, view.type]);

  // 获取当前视图的显示文本
  const getDisplayText = useMemo(() => {
    const date = selectedDate;
    switch (view.type) {
      case 'month':
        return date.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' });
      case 'week':
        const startOfWeek = new Date(date);
        const dayOfWeek = startOfWeek.getDay();
        startOfWeek.setDate(startOfWeek.getDate() - dayOfWeek);
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(endOfWeek.getDate() + 6);
        return `${startOfWeek.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })} - ${endOfWeek.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}`;
      case 'day':
        return date.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
      default:
        return '';
    }
  }, [selectedDate, view.type]);

  // 获取当前日期的事件和任务
  const currentEvents = getEventsForDate(selectedDate);
  const currentTasks = getTasksForDate(selectedDate);

  // 处理日期点击
  const handleDateClick = (date: Date) => {
    setSelectedDate(date);
  };

  // 处理创建事件
  const handleCreateEvent = () => {
    setShowEventModal(true);
  };

  // 处理创建任务
  const handleCreateTask = () => {
    setShowTaskModal(true);
  };

  return (
    <div className="calendar-ui">
      {/* 日历头部 */}
      <div className="calendar-header">
        <div className="calendar-nav">
          <button className="nav-button" onClick={navigatePrevious}>
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button className="today-button" onClick={navigateToToday}>
            今天
          </button>
          <button className="nav-button" onClick={navigateNext}>
            <ChevronRight className="w-5 h-5" />
          </button>
          <h2 className="calendar-title">{getDisplayText}</h2>
        </div>

        <div className="calendar-controls">
          {/* 视图切换 */}
          <div className="view-switcher">
            <button
              className={`view-button ${view.type === 'month' ? 'active' : ''}`}
              onClick={() => setView({ type: 'month', date: selectedDate })}
            >
              月
            </button>
            <button
              className={`view-button ${view.type === 'week' ? 'active' : ''}`}
              onClick={() => setView({ type: 'week', date: selectedDate })}
            >
              周
            </button>
            <button
              className={`view-button ${view.type === 'day' ? 'active' : ''}`}
              onClick={() => setView({ type: 'day', date: selectedDate })}
            >
              日
            </button>
          </div>

          {/* 快速添加 */}
          <div className="quick-add">
            <button className="add-button" onClick={handleCreateEvent}>
              <Plus className="w-4 h-4 mr-1" />
              事件
            </button>
            <button className="add-button" onClick={handleCreateTask}>
              <Plus className="w-4 h-4 mr-1" />
              任务
            </button>
          </div>

          {/* 筛选器 */}
          <div className="filter-controls">
            <button
              className={`filter-button ${showFilterMenu ? 'active' : ''}`}
              onClick={() => setShowFilterMenu(!showFilterMenu)}
            >
              <Filter className="w-4 h-4 mr-1" />
              筛选
              <ChevronDown className={`w-4 h-4 ml-1 transition-transform ${showFilterMenu ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      <PageAIAssistant 
        pageType="calendar" 
        pageData={{
          events: getEventsForDateRange(getDateRange.startDate, getDateRange.endDate),
          tasks: getTasksForDateRange(getDateRange.startDate, getDateRange.endDate),
          dateRange: getDateRange,
          viewType: view.type
        }}
        userContext={{
          goals: ['合理安排时间', '提高工作效率'],
          recentActivities: ['查看日历', '创建日程安排']
        }}
      />

      {/* 筛选器菜单 */}
      {showFilterMenu && (
        <div className="filter-menu">
          <div className="filter-section">
            <h4>显示选项</h4>
            <label className="filter-option">
              <input
                type="checkbox"
                checked={filter.showTasks}
                onChange={(e) => setFilter({ showTasks: e.target.checked })}
              />
              <span>显示任务</span>
            </label>
            <label className="filter-option">
              <input
                type="checkbox"
                checked={filter.showEvents}
                onChange={(e) => setFilter({ showEvents: e.target.checked })}
              />
              <span>显示事件</span>
            </label>
          </div>
        </div>
      )}

      {/* 日历内容区 */}
      <div className="calendar-content">
        {/* 日历主体 */}
        <div className="calendar-body">
          <CalendarView
            view={view.type}
            date={selectedDate}
            onDateClick={handleDateClick}
            events={getEventsForDateRange(getDateRange.startDate, getDateRange.endDate)}
            tasks={getTasksForDateRange(getDateRange.startDate, getDateRange.endDate)}
            filter={filter}
          />
        </div>

        {/* 侧边栏摘要 */}
        <div className="calendar-sidebar">
          <div className="sidebar-section">
            <h3>今日概览</h3>
            <div className="overview-stats">
              <div className="stat-item">
                <Calendar className="w-4 h-4" />
                <span>{currentEvents.length} 个事件</span>
              </div>
              <div className="stat-item">
                <Clock className="w-4 h-4" />
                <span>{currentTasks.length} 个任务</span>
              </div>
            </div>
          </div>

          {currentEvents.length > 0 && (
            <div className="sidebar-section">
              <h3>今日事件</h3>
              <div className="item-list">
                {currentEvents.map(event => (
                  <div key={event.id} className="item-card event-card">
                    <div className="item-time">
                      {event.allDay ? '全天' : `${new Date(event.startDate).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`}
                    </div>
                    <div className="item-title">{event.title}</div>
                    <div className="item-category">{event.category}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {currentTasks.length > 0 && (
            <div className="sidebar-section">
              <h3>今日任务</h3>
              <div className="item-list">
                {currentTasks.map(task => (
                  <div key={task.id} className={`item-card task-card priority-${task.priority}`}>
                    <div className="item-title">{task.title}</div>
                    <div className="item-category">{task.category}</div>
                    <div className="item-priority">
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

      {/* 模态框 */}
      {showEventModal && (
        <CalendarEventModal
          isOpen={showEventModal}
          onClose={() => setShowEventModal(false)}
          onSave={async (event) => {
            await createEvent(event);
            setShowEventModal(false);
          }}
          selectedDate={selectedDate}
        />
      )}

      {showTaskModal && (
        <CalendarTaskModal
          isOpen={showTaskModal}
          onClose={() => setShowTaskModal(false)}
          selectedDate={selectedDate}
        />
      )}
    </div>
  );
};