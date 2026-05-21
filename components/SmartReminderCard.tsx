import React from 'react';
import './SmartReminderCard.css';

interface SmartReminderCardProps {
  className?: string;
}

const SmartReminderCard: React.FC<SmartReminderCardProps> = ({ 
  className = ''
}) => {
  return (
    <div className={`smart-reminder-card ${className}`}>
      <h2 className="card-title">📌 智能提醒</h2>
      <div className="card-content">
        <div className="no-reminders">
          <p>暂无智能提醒</p>
        </div>
      </div>
    </div>
  );
};

export default SmartReminderCard;