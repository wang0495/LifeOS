import React from 'react';
import IntegratedView from '../components/IntegratedView';
import PageAIAssistant from '../components/PageAIAssistant';

const IntegratedViewPage: React.FC = () => {
  return (
    <div className="integrated-view-page">
      <h1>整合视图</h1>
      <p>统一管理您的任务、日历和番茄钟</p>
      <IntegratedView />
      <PageAIAssistant pageType="integrated" pageData={{}} />
    </div>
  );
};

export default IntegratedViewPage;