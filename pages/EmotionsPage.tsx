import React, { useState, useEffect } from 'react';
import EmotionMonitorUI from '../components/EmotionMonitorUI';
import PageAIAssistant from '../components/PageAIAssistant';
import { getData } from '../features/social/utils/DataStoreAccess';
import ResetButton from '../components/common/ResetButton';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { dataManager } from '../core/data/DataManager';
import { FileFormat } from '../components/import-export/ImportExportButton';

const EmotionsPage: React.FC = () => {
  const [pageData, setPageData] = useState<any>({});
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>(['EmotionMonitor']);
  const [dataStats, setDataStats] = useState<Record<string, number>>({});

  // 准备页面数据供AI使用
  useEffect(() => {
    const loadEmotionData = async () => {
      try {
        const emotionRecords = await getData('EmotionMonitor', 'records', []) || [];
        
        // 计算情绪统计数据
        const emotionStats = {
          totalRecords: emotionRecords.length,
          recentEmotions: emotionRecords.slice(-10), // 最近10条记录
          emotionDistribution: emotionRecords.reduce((acc: any, record: any) => {
            if (record && record.emotion) {
              acc[record.emotion] = (acc[record.emotion] || 0) + 1;
            }
            return acc;
          }, {}),
          averageIntensity: emotionRecords.length > 0 
            ? emotionRecords.reduce((sum: number, record: any) => sum + (record.intensity || 0), 0) / emotionRecords.length 
            : 0
        };
        
        setPageData(emotionStats);
        
        // 更新数据统计
        setDataStats({
          EmotionMonitor: emotionRecords.length
        });
      } catch (error) {
        console.error('加载情绪数据失败:', error);
        setPageData({ totalRecords: 0, recentEmotions: [], emotionDistribution: {}, averageIntensity: 0 });
        setDataStats({
          EmotionMonitor: 0
        });
      }
    };
    
    loadEmotionData();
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
  const handleImportComplete = (result: any) => {
    console.log('情绪数据导入完成:', result);
    // 刷新页面数据
    const loadEmotionData = async () => {
      try {
        const emotionRecords = await getData('EmotionMonitor', 'records', []) || [];
        
        // 计算情绪统计数据
        const emotionStats = {
          totalRecords: emotionRecords.length,
          recentEmotions: emotionRecords.slice(-10), // 最近10条记录
          emotionDistribution: emotionRecords.reduce((acc: any, record: any) => {
            if (record && record.emotion) {
              acc[record.emotion] = (acc[record.emotion] || 0) + 1;
            }
            return acc;
          }, {}),
          averageIntensity: emotionRecords.length > 0 
            ? emotionRecords.reduce((sum: number, record: any) => sum + (record.intensity || 0), 0) / emotionRecords.length 
            : 0
        };
        
        setPageData(emotionStats);
        
        // 更新数据统计
        setDataStats({
          EmotionMonitor: emotionRecords.length
        });
      } catch (error) {
        console.error('加载情绪数据失败:', error);
      }
    };
    
    loadEmotionData();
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

  // 重置情绪数据
  const resetEmotionData = async () => {
    try {
      // 导入saveData函数
      const { saveData } = await import('../features/social/utils/DataStoreAccess.js');
      // 清空本地存储数据
      await saveData('EmotionMonitor', 'records', []);
      // 重置页面数据
      setPageData({ totalRecords: 0, recentEmotions: [], emotionDistribution: {}, averageIntensity: 0 });
      
      // 清除所有与情绪相关的日记数据
      const { getData, saveData: saveDataToStorage } = await import('../services/storageService');
      const diaryEntries = await getData<any[]>('diaryEntries', []);
      const updatedDiaryEntries = diaryEntries.map(entry => ({
        ...entry,
        emotionType: undefined,
        emotionIntensity: undefined,
        emotionTriggers: [],
        emotionNotes: ''
      }));
      await saveDataToStorage('diaryEntries', updatedDiaryEntries);
    } catch (error) {
      console.error('重置情绪数据失败:', error);
      throw error;
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="flex justify-between items-center">
          <div>
            <h1>情绪监测</h1>
            <p>记录和分析您的情绪变化，提升情绪健康</p>
          </div>
          <div className="flex space-x-2">
            <ResetButton
              onReset={resetEmotionData}
              confirmMessage="确定要重置情绪数据吗？"
              successMessage="情绪数据重置成功"
              errorMessage="情绪数据重置失败"
            />
            <ImportExportButton
              operations={['import', 'export']}
              formats={['json', 'csv', 'excel']}
              onImport={handleImportClick}
              onExport={handleExportClick}
              buttonText="情绪数据管理"
              className=""
            />
          </div>
        </div>
      </div>
      <div className="page-divider"></div>
      <div className="page-content">
        <EmotionMonitorUI />
      </div>
      <PageAIAssistant 
        pageType="emotions" 
        pageData={pageData}
        userContext={{
          currentMood: pageData.recentEmotions?.[0]?.emotion || '平静',
          goals: ['提高情绪认知', '改善情绪健康'],
          recentActivities: ['记录情绪', '查看情绪趋势']
        }}
      />
      
      {/* 导入模态框 */}
      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        format={selectedImportFormat}
        onImportComplete={handleImportComplete}
        onImport={handleImport}
        dataType="emotions"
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
          EmotionMonitor: '情绪记录'
        }}
      />
    </div>
  );
};

export default EmotionsPage;