import React from 'react';
import { CalendarUI } from './CalendarUI';
import TaskManagerUI from './TaskManagerUI';
import PomodoroTimerUI from './PomodoroTimerUI';
import './IntegratedView.css';

interface IntegratedViewProps {
  // 可以添加任何需要的props
}

const IntegratedView: React.FC<IntegratedViewProps> = () => {
  return (
    <div className="integrated-view">
      {/* 左侧：任务列表 */}
      <div className="integrated-view__column integrated-view__tasks">
        <TaskManagerUI />
      </div>
      
      {/* 中间：日历 */}
      <div className="integrated-view__column integrated-view__calendar">
        <CalendarUI />
      </div>
      
      {/* 右侧：番茄钟 */}
      <div className="integrated-view__column integrated-view__pomodoro">
        <PomodoroTimerUI />
      </div>
    </div>
  );
};

export default IntegratedView;