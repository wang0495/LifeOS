import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './RelationshipManagementPage.css';

const RelationshipManagementPage: React.FC = () => {
  const navigate = useNavigate();

  useEffect(() => {
    // 重定向到社交网络页面，因为功能已整合
    navigate('/social-network');
  }, [navigate]);

  return (
    <div className="relationship-management-page">
      <div className="redirect-message">
        <h1>🔄 页面重定向</h1>
        <p>人际关系管理功能已整合到社交关系管理系统中</p>
        <p>正在重定向到社交网络页面...</p>
      </div>
    </div>
  );
};

export default RelationshipManagementPage;