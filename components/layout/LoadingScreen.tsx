import React from 'react';

interface SystemStatus {
  intelligenceSystem: boolean;
  microservices: boolean;
  aiIntegration: boolean;
  smartReminders: boolean;
  nlp: boolean;
  mlPredictions: boolean;
}

interface LoadingScreenProps {
  systemStatus: SystemStatus;
}

const LoadingScreen: React.FC<LoadingScreenProps> = ({ systemStatus }) => {
  const getSystemStatusIcon = (status: boolean) => {
    return status ? '✅' : '⏳';
  };

  return (
    <div className="loading-container">
      <div className="loading-content">
        <div className="loading-icon">⚡</div>
        <h2>正在初始化智能系统...</h2>
        <div className="system-status">
          <div className="status-item">
            <span className="status-icon">{getSystemStatusIcon(systemStatus.intelligenceSystem)}</span>
            <span>智能系统核心</span>
          </div>
          <div className="status-item">
            <span className="status-icon">{getSystemStatusIcon(systemStatus.microservices)}</span>
            <span>微服务架构</span>
          </div>
          <div className="status-item">
            <span className="status-icon">{getSystemStatusIcon(systemStatus.aiIntegration)}</span>
            <span>AI集成</span>
          </div>
          <div className="status-item">
            <span className="status-icon">{getSystemStatusIcon(systemStatus.smartReminders)}</span>
            <span>智能提醒</span>
          </div>
          <div className="status-item">
            <span className="status-icon">{getSystemStatusIcon(systemStatus.nlp)}</span>
            <span>自然语言处理</span>
          </div>
          <div className="status-item">
            <span className="status-icon">{getSystemStatusIcon(systemStatus.mlPredictions)}</span>
            <span>机器学习预测</span>
          </div>
        </div>
        <p>请稍候，正在启动所有智能功能...</p>
      </div>
    </div>
  );
};

export default LoadingScreen;