import React, { useState, useEffect } from 'react';
import LifeMapUI from '../components/LifeMapUI';
import PageAIAssistant from '../components/PageAIAssistant';
import { getData } from '../features/social/utils/DataStoreAccess';
import { callQwenModel } from '../services/AIService';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { dataManager } from '../core/data/DataManager';
import { FileFormat } from '../components/import-export/ImportExportButton';
import { getLocalStorageItem } from '../services/storageService';

const LifeMapPage: React.FC = () => {
  const [pageData, setPageData] = useState<any>({});
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>(['LifeMapEvents']);
  const [dataStats, setDataStats] = useState<Record<string, number>>({});
  
  // 更新数据统计
  useEffect(() => {
    setDataStats({
      LifeMapEvents: pageData.totalEvents || 0
    });
  }, [pageData.totalEvents]);

  // 人生地图AI调用预留接口
  const callLifeMapAI = async (prompt: string): Promise<string> => {
    try {
      // 这里是预留的AI调用接口，当前使用模拟实现
      // 未来可以替换为真实的AI API调用
      console.log('人生地图AI调用:', prompt);
      const response = await callQwenModel(prompt, 'life-coach');
      return response;
    } catch (error) {
      console.error('人生地图AI调用失败:', error);
      return 'AI调用失败，请稍后重试';
    }
  };

  // 准备页面数据供AI使用
  useEffect(() => {
    const loadLifeMapData = async () => {
      try {
        // 从localStorage获取人生地图事件数据
        const events = getLocalStorageItem('lifeMapEvents', []);
        
        // 计算人生地图统计数据
        const lifeMapStats = {
          totalEvents: events.length,
          completedEvents: events.filter((e: any) => e && e.status === 'completed').length,
          inProgressEvents: events.filter((e: any) => e && e.status === 'in-progress').length,
          plannedEvents: events.filter((e: any) => e && e.status === 'planned').length,
          cancelledEvents: events.filter((e: any) => e && e.status === 'cancelled').length,
          upcomingEvents: events.filter((e: any) => e && e.status === 'planned' && new Date(e.date) > new Date()).length,
          recentEvents: events.slice(-5).reverse(),
          categoryDistribution: events.reduce((acc: any, event: any) => {
            if (event && event.category) {
              acc[event.category] = (acc[event.category] || 0) + 1;
            }
            return acc;
          }, {}),
          averageImportance: events.length > 0 
            ? events.reduce((sum: number, event: any) => sum + (event.importance || 0), 0) / events.length
            : 0
        };
        
        setPageData(lifeMapStats);
      } catch (error) {
        console.error('加载人生地图数据失败:', error);
        setPageData({ 
          totalEvents: 0, 
          completedEvents: 0,
          inProgressEvents: 0,
          plannedEvents: 0,
          cancelledEvents: 0,
          upcomingEvents: 0,
          recentEvents: [],
          categoryDistribution: {},
          averageImportance: 0
        });
      }
    };
    
    loadLifeMapData();
  }, []);
  
  // 将AI调用方法挂载到window对象，以便其他组件或脚本调用
  useEffect(() => {
    // 为人生地图页面预留AI调用接口
    (window as any).lifeMapAI = {
      callAI: callLifeMapAI,
      currentData: pageData
    };
    
    return () => {
      // 清理挂载的方法
      delete (window as any).lifeMapAI;
    };
  }, [pageData]);
  
  // 重新加载页面数据
  const reloadPageData = async () => {
    try {
      // 从localStorage获取人生地图事件数据
      const events = getLocalStorageItem('lifeMapEvents', []);
      
      // 计算人生地图统计数据
      const lifeMapStats = {
        totalEvents: events.length,
        completedEvents: events.filter((e: any) => e && e.status === 'completed').length,
        inProgressEvents: events.filter((e: any) => e && e.status === 'in-progress').length,
        plannedEvents: events.filter((e: any) => e && e.status === 'planned').length,
        cancelledEvents: events.filter((e: any) => e && e.status === 'cancelled').length,
        upcomingEvents: events.filter((e: any) => e && e.status === 'planned' && new Date(e.date) > new Date()).length,
        recentEvents: events.slice(-5).reverse(),
        categoryDistribution: events.reduce((acc: any, event: any) => {
          if (event && event.category) {
            acc[event.category] = (acc[event.category] || 0) + 1;
          }
          return acc;
        }, {}),
        averageImportance: events.length > 0 
          ? events.reduce((sum: number, event: any) => sum + (event.importance || 0), 0) / events.length
          : 0
      };
      
      setPageData(lifeMapStats);
    } catch (error) {
      console.error('加载人生地图数据失败:', error);
      setPageData({ 
        totalEvents: 0, 
        completedEvents: 0,
        inProgressEvents: 0,
        plannedEvents: 0,
        cancelledEvents: 0,
        upcomingEvents: 0,
        recentEvents: [],
        categoryDistribution: {},
        averageImportance: 0
      });
    }
  };
  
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
    console.log('人生地图数据导入完成:', result);
    // 重新加载页面数据
    await reloadPageData();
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
            <h1>人生地图</h1>
            <p>规划您的人生目标，记录重要里程碑</p>
          </div>
          <div>
            <ImportExportButton
              operations={['import', 'export']}
              formats={['json', 'csv', 'excel']}
              onImport={handleImportClick}
              onExport={handleExportClick}
              buttonText="人生地图数据管理"
              className=""
            />
          </div>
        </div>
      </div>
      <div className="page-divider"></div>
      <div className="page-content">
        <LifeMapUI />
      </div>
      <PageAIAssistant 
        pageType="lifeMap" 
        pageData={pageData}
        userContext={{
          goals: ['实现职业目标', '平衡工作与生活'],
          recentActivities: ['更新人生目标', '回顾里程碑'],
          preferences: {
            lifeStage: '职业发展期'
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
        dataType="lifeMap"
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
          LifeMapEvents: '人生地图事件'
        }}
      />
    </div>
  );
};

export default LifeMapPage;