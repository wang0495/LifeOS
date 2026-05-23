import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DataAnalyticsDashboard from '../components/DataAnalyticsDashboard';
import { getData } from '../features/social/utils/DataStoreAccess';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { dataManager } from '../core/data/DataManager';
import { FileFormat } from '../components/import-export/ImportExportButton';
import ResetButton from '../components/common/ResetButton';
import { clearLocalStorage } from '../services/storageService';
import LingxiStatusCard from '../components/lingxi/LingxiStatusCard';

const Home: React.FC = () => {
  const navigate = useNavigate();
  const [pageData, setPageData] = useState<any>({});
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>([]);
  const [dataStats, setDataStats] = useState<Record<string, number>>({});

  // 加载首页数据
  const loadHomeData = async () => {
    try {
      // 从各个模块获取基本数据
      const tasks = await getData('Tasks', 'tasks', []) || [];
      const emotionRecords = await getData('EmotionMonitor', 'records', []) || [];
      const pomodoroSessions = await getData('PomodoroTimer', 'sessions', []) || [];
      const connections = await getData('SocialNetwork', 'connections', []) || [];
      const milestones = await getData('LifeMap', 'milestones', []) || [];
      
      // 构建首页数据
      const homeData = {
        overview: {
          totalTasks: tasks.length,
          completedTasks: tasks.filter((t: any) => t && t.status === 'completed').length,
          emotionRecords: emotionRecords.length,
          pomodoroSessions: pomodoroSessions.length,
          connections: connections.length,
          milestones: milestones.length
        },
        recentActivities: ['查看首页', '浏览功能模块']
      };
      
      setPageData(homeData);
    } catch (error) {
      console.error('加载首页数据失败:', error);
      // 使用默认空数据
      setPageData({
        overview: {
          totalTasks: 0,
          completedTasks: 0,
          emotionRecords: 0,
          pomodoroSessions: 0,
          connections: 0,
          milestones: 0
        },
        recentActivities: ['查看首页', '浏览功能模块']
      });
    }
  };
  
  // 获取数据类型和统计信息
  const loadDataTypesAndStats = async () => {
    try {
      // 导入存储服务
      const { getAllData } = await import('../services/storageService');
      
      // 获取所有旧存储方式中的数据
      const allOldData = await getAllData();
      
      // 从数据中提取所有旧存储方式中的数据键
      const oldStorageKeys = Object.keys(allOldData);
      
      // 获取所有注册的数据类型
      const registeredTypes = dataManager.getRegisteredTypes();
      
      // 获取注册数据类型的统计
      const registeredStats = await dataManager.getDataStats();
      
      // 合并所有数据类型和统计
      const allTypes = [...new Set([...registeredTypes, ...oldStorageKeys])];
      setDataTypes(allTypes);
      
      // 获取数据统计
      const stats: Record<string, number> = {};
      
      for (const type of allTypes) {
        if (registeredStats[type] !== undefined) {
          // 优先使用 dataManager 统计
          stats[type] = registeredStats[type];
        } else if (allOldData[type] !== undefined) {
          // 从旧存储方式获取统计
          const oldData = allOldData[type];
          stats[type] = Array.isArray(oldData) ? oldData.length : (typeof oldData === 'object' ? 1 : 0);
        } else {
          stats[type] = 0;
        }
      }
      
      setDataStats(stats);
    } catch (error) {
      console.error('加载数据类型和统计信息失败:', error);
    }
  };

  useEffect(() => {
    loadHomeData();
    loadDataTypesAndStats();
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
    console.log('导入完成:', result);
    // 导入完成后刷新数据
    await loadHomeData();
    await loadDataTypesAndStats();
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
    // 导入存储服务
    const { getAllData } = await import('../services/storageService');
    
    // 获取所有数据，包括旧存储方式中的数据
    const allData = await getAllData();
    
    // 使用 dataManager 导出数据
    const dataManagerResult = await dataManager.exportData({
      types: options.types,
      format: options.format,
      scope: options.scope,
      progressCallback: options.progressCallback
    });
    
    // 如果导出成功，合并旧存储方式中的数据
    if (dataManagerResult.success) {
      // 合并数据
      const mergedData = {
        ...dataManagerResult.data.data,
        ...allData
      };
      
      // 重新生成导出文件
      const { FileProcessor } = await import('../core/data/FileProcessor');
      const exportResult = await FileProcessor.exportData(mergedData, {
        format: options.format,
        includeHeaders: true,
        encoding: 'utf-8'
      });
      
      if (exportResult.success && exportResult.data) {
        // 更新结果
        return {
          ...dataManagerResult,
          data: {
            ...dataManagerResult.data,
            data: mergedData,
            fileContent: exportResult.data
          }
        };
      }
    }
    
    return dataManagerResult;
  };

  // 重置所有数据
  const resetAllData = async () => {
    try {
      // 重置页面状态
      setPageData({
        overview: {
          totalTasks: 0,
          completedTasks: 0,
          emotionRecords: 0,
          pomodoroSessions: 0,
          connections: 0,
          milestones: 0
        },
        recentActivities: ['查看首页', '浏览功能模块']
      });
      
      // 重置数据类型和统计
      setDataStats({});
      
      // 关闭所有模态框
      setImportModalOpen(false);
      setExportModalOpen(false);
      
      // 清除所有本地存储数据，只清除当前用户的数据
      clearLocalStorage();
    } catch (error) {
      console.error('重置数据失败:', error);
      throw error;
    }
  };

  const handleCardClick = (path: string) => {
    navigate(path);
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>欢迎来到SOP智能系统</h1>
        <p>您的个人智能助手，帮助管理生活、提高效率</p>
        <div className="mt-4 flex gap-2">
          <ImportExportButton
            operations={['import', 'export']}
            formats={['json', 'csv', 'excel']}
            onImport={handleImportClick}
            onExport={handleExportClick}
            buttonText="全局数据管理"
            className=""
          />
          <ResetButton
            onReset={resetAllData}
            confirmMessage="确定要重置所有数据吗？此操作不可撤销。"
            successMessage="数据重置成功"
            errorMessage="数据重置失败"
            className="ml-2"
          />
        </div>
      </div>
      
      <div className="page-divider"></div>
      
      {/* 数据分析仪表板 */}
      <div className="page-content">
        <h2 className="section-title">智能数据分析中心</h2>
        <DataAnalyticsDashboard />
      </div>
      
      <div className="page-divider"></div>

      {/* 灵犀状态 */}
      <div className="page-content">
        <LingxiStatusCard />
      </div>

      <div className="page-divider"></div>

      {/* 功能入口卡片 */}
      <div className="page-content">
        <h2 className="section-title">功能模块</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="card-container cursor-pointer hover:shadow-lg transition-shadow" onClick={() => handleCardClick('/tasks')}>
            <div className="card-header">
              <h3 className="card-title">任务管理</h3>
            </div>
            <div className="card-body">
              <p>高效管理您的日常任务，提高工作效率</p>
            </div>
          </div>
          <div className="card-container cursor-pointer hover:shadow-lg transition-shadow" onClick={() => handleCardClick('/pomodoro')}>
            <div className="card-header">
              <h3 className="card-title">番茄钟</h3>
            </div>
            <div className="card-body">
              <p>使用番茄工作法提高专注力和工作效率</p>
            </div>
          </div>
          <div className="card-container cursor-pointer hover:shadow-lg transition-shadow" onClick={() => handleCardClick('/emotions')}>
            <div className="card-header">
              <h3 className="card-title">情绪监测</h3>
            </div>
            <div className="card-body">
              <p>记录和分析您的情绪变化，提升情绪健康</p>
            </div>
          </div>
          <div className="card-container cursor-pointer hover:shadow-lg transition-shadow" onClick={() => handleCardClick('/life-map')}>
            <div className="card-header">
              <h3 className="card-title">人生地图</h3>
            </div>
            <div className="card-body">
              <p>规划和追踪您的人生目标和成长轨迹</p>
            </div>
          </div>
          <div className="card-container cursor-pointer hover:shadow-lg transition-shadow" onClick={() => handleCardClick('/social')}>
            <div className="card-header">
              <h3 className="card-title">社交网络</h3>
            </div>
            <div className="card-body">
              <p>管理和维护您的社交关系网络</p>
            </div>
          </div>
          <div className="card-container cursor-pointer hover:shadow-lg transition-shadow" onClick={() => handleCardClick('/ai-assistant')}>
            <div className="card-header">
              <h3 className="card-title">AI助手</h3>
            </div>
            <div className="card-body">
              <p>与智能助手对话，获取建议和帮助</p>
            </div>
          </div>
        </div>
      </div>
      
      {/* 导入模态框 */}
      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        format={selectedImportFormat}
        onImportComplete={handleImportComplete}
        onImport={handleImport}
        dataType="global"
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
          Tasks: '任务数据',
          EmotionMonitor: '情绪监测数据',
          PomodoroTimer: '番茄钟数据',
          SocialNetwork: '社交网络数据',
          LifeMap: '人生地图数据'
        }}
      />
    </div>
  );
};

export default Home;