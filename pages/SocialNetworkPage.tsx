import React, { useState, useEffect } from 'react';
import PageAIAssistant from '../components/PageAIAssistant';
import SocialNetworkUI from '../components/SocialNetworkUI';
import { getData, saveData } from '../services/storageService';
import { Contact, SocialGroup, Interaction } from '../types/socialNetwork';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { dataManager } from '../core/data/DataManager';
import { FileFormat } from '../components/import-export/ImportExportButton';
import '../styles/SocialNetworkPage.css';

const SocialNetworkPage: React.FC = () => {
  const [pageData, setPageData] = useState<any>({});
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>(['SocialContacts', 'SocialGroups', 'SocialInteractions', 'SocialMessages']);
  const [dataStats, setDataStats] = useState<Record<string, number>>({});

  // 准备页面数据供AI使用
  useEffect(() => {
    const loadSocialData = async () => {
      try {
        const connections = await getData('socialContacts', []) as Contact[] || [];
        const groups = await getData('socialGroups', []) as SocialGroup[] || [];
        const interactions = connections.flatMap(conn => conn.interactions) as Interaction[] || [];
        const messages = await getData('socialMessages', []) as any[] || [];
        
        // 计算社交网络统计数据
        const socialStats = {
          totalConnections: connections.length,
          recentConnections: connections.slice(-5).reverse(),
          totalInteractions: interactions.length,
          recentInteractions: interactions.slice(-10).reverse(),
          unreadMessages: messages.filter((msg: any) => !msg.read).length,
          totalMessages: messages.length,
          interactionFrequency: connections.length > 0 
            ? Math.round(interactions.length / connections.length) 
            : 0,
          connectionStrength: connections.length > 0
            ? connections.reduce((acc: number, conn: Contact) => acc + (conn.closeness || 0), 0) / connections.length
            : 0
        };
        
        setPageData(socialStats);
        
        // 更新数据统计
        setDataStats({
          SocialContacts: connections.length,
          SocialGroups: groups.length,
          SocialInteractions: interactions.length,
          SocialMessages: messages.length
        });
      } catch (error) {
        console.error('加载社交网络数据失败:', error);
        setPageData({ 
          totalConnections: 0, 
          recentConnections: [], 
          totalInteractions: 0, 
          recentInteractions: [], 
          unreadMessages: 0, 
          totalMessages: 0,
          interactionFrequency: 0,
          connectionStrength: 0
        });
        
        // 重置数据统计
        setDataStats({
          SocialContacts: 0,
          SocialGroups: 0,
          SocialInteractions: 0,
          SocialMessages: 0
        });
      }
    };
    
    loadSocialData();
  }, []);
  
  // 处理导入按钮点击
  const handleImportClick = (format: FileFormat) => {
    setSelectedImportFormat(format);
    setImportModalOpen(true);
  };
  
  // 处理导出按钮点击
  const handleExportClick = (format: FileFormat) => {
    setSelectedExportFormat(format);
    setExportModalOpen(true);
  };
  
  // 处理导入完成
  const handleImportComplete = async (result: any) => {
    console.log('社交网络数据导入完成:', result);
    // 重新加载页面数据
    const loadSocialData = async () => {
      try {
        const connections = await getData('socialContacts', []) as Contact[] || [];
        const groups = await getData('socialGroups', []) as SocialGroup[] || [];
        const interactions = connections.flatMap(conn => conn.interactions) as Interaction[] || [];
        const messages = await getData('socialMessages', []) as any[] || [];
        
        // 计算社交网络统计数据
        const socialStats = {
          totalConnections: connections.length,
          recentConnections: connections.slice(-5).reverse(),
          totalInteractions: interactions.length,
          recentInteractions: interactions.slice(-10).reverse(),
          unreadMessages: messages.filter((msg: any) => !msg.read).length,
          totalMessages: messages.length,
          interactionFrequency: connections.length > 0 
            ? Math.round(interactions.length / connections.length) 
            : 0,
          connectionStrength: connections.length > 0
            ? connections.reduce((acc: number, conn: Contact) => acc + (conn.closeness || 0), 0) / connections.length
            : 0
        };
        
        setPageData(socialStats);
        
        // 更新数据统计
        setDataStats({
          SocialContacts: connections.length,
          SocialGroups: groups.length,
          SocialInteractions: interactions.length,
          SocialMessages: messages.length
        });
      } catch (error) {
        console.error('加载社交网络数据失败:', error);
      }
    };
    
    await loadSocialData();
  };
  
  // 处理导入
  const handleImport = async (fileContent: string | ArrayBuffer, format: FileFormat, options: any) => {
    return await dataManager.importData(fileContent, format, {
      mode: options.mode,
      validate: options.validate,
      skipExisting: options.skipExisting,
      progressCallback: options.progressCallback
    });
  };
  
  // 处理导出
  const handleExport = async (options: any) => {
    return await dataManager.exportData({
      types: options.types,
      format: options.format,
      scope: options.scope,
      progressCallback: options.progressCallback
    });
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="flex justify-between items-center">
          <div>
            <h1>社交网络</h1>
            <p>管理您的社交关系，拓展人脉资源</p>
          </div>
          <div>
            <ImportExportButton
              operations={['import', 'export']}
              formats={['json', 'csv', 'excel']}
              onImport={handleImportClick}
              onExport={handleExportClick}
              buttonText="社交数据管理"
              className=""
            />
          </div>
        </div>
      </div>
      <div className="page-divider"></div>
      <div className="page-content">
        <SocialNetworkUI />
      </div>
      <PageAIAssistant 
        pageType="social" 
        pageData={pageData}
        userContext={{
          goals: ['维护重要关系', '提高社交质量'],
          recentActivities: ['查看联系人', '发送消息'],
          preferences: {
            socialGoal: '拓展职业人脉'
          }
        }}
      />
      
      {/* 导入模态框 */}
      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        format={selectedImportFormat}
        onImportComplete={handleImportComplete}
        onImport={handleImport}
        dataType="social"
      />
      
      {/* 导出模态框 */}
      <ExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        defaultFormat={selectedExportFormat}
        dataTypes={dataTypes}
        onExport={handleExport}
        dataStats={dataStats}
        dataTypeLabels={{
          SocialContacts: '社交联系人',
          SocialGroups: '社交群组',
          SocialInteractions: '社交互动',
          SocialMessages: '社交消息'
        }}
      />
    </div>
  );
};

export default SocialNetworkPage;