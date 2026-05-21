import React, { useState, useEffect } from 'react';
import TaskManagerUI from '../components/TaskManagerUI';
import PageAIAssistant from '../components/PageAIAssistant';
import { useTaskContext } from '../core/tasks/TaskContext';
import { LocalDataService } from '../services/localDataService';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { dataManager } from '../core/data/DataManager';
import { FileFormat } from '../components/import-export/ImportExportButton';
import ResetButton from '../components/common/ResetButton';

const TasksPage: React.FC = () => {
  const { tasks, stats, resetState } = useTaskContext();
  const [pageData, setPageData] = useState<any>({});
  const [hierarchyStats, setHierarchyStats] = useState<any>({});
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');

  // 准备页面数据供AI使用
  useEffect(() => {
    const dataForAI = {
      tasks: tasks.map(task => ({
        id: task.id,
        title: task.title,
        priority: task.priority,
        status: task.status,
        dueDate: task.dueDate,
        category: task.category,
        parentId: task.parentId,
        level: task.level,
        progress: task.progress,
        isExpanded: task.isExpanded
      })),
      stats: {
        total: stats?.total || 0,
        completed: stats?.completed || 0,
        pending: stats?.pending || 0,
        inProgress: stats?.inProgress || 0,
        completionRate: stats?.completionRate || 0
      },
      hierarchyStats
    };
    setPageData(dataForAI);
  }, [tasks, stats, hierarchyStats]);

  // 获取层级统计信息
  useEffect(() => {
    const fetchHierarchyStats = async () => {
      try {
        const dataService = LocalDataService.getInstance();
        const statsResult = await dataService.getTaskStatsWithHierarchy();
        if (statsResult.success) {
          setHierarchyStats(statsResult.data);
        }
      } catch (error) {
        console.error('获取层级统计信息失败:', error);
      }
    };

    fetchHierarchyStats();
  }, [tasks]);
  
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
    console.log('任务数据导入完成:', result);
    // 导入完成后刷新数据
    window.location.reload();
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
  
  // 导入导出所需的数据配置
  const dataTypes = ['tasks'];
  const dataStats = {
    tasks: tasks.length
  };
  const dataTypeLabels = {
    tasks: '任务数据'
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>任务管理</h1>
        <p>管理您的日常任务，提高工作效率</p>
        <div className="mt-4 flex gap-2">
          <ImportExportButton
            operations={['import', 'export']}
            formats={['json', 'csv', 'excel']}
            onImport={handleImportClick}
            onExport={handleExportClick}
            buttonText="任务数据管理"
            className=""
          />
          <ResetButton
            onReset={resetState}
            confirmMessage="确定要重置所有任务数据吗？此操作不可撤销。"
            successMessage="任务数据重置成功"
            errorMessage="任务数据重置失败"
          />
        </div>
      </div>
      <div className="page-divider"></div>
      <div className="page-content">
        <TaskManagerUI />
      </div>
      <PageAIAssistant 
        pageType="tasks" 
        pageData={pageData}
        userContext={{
          goals: ['提高工作效率', '完成重要任务'],
          recentActivities: ['查看任务列表', '更新任务状态']
        }}
      />
      
      {/* 导入模态框 */}
      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        format={selectedImportFormat}
        onImportComplete={handleImportComplete}
        onImport={handleImport}
        dataType="tasks"
      />
      
      {/* 导出模态框 */}
      <ExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        defaultFormat={selectedExportFormat}
        dataTypes={dataTypes}
        onExport={handleExport}
        dataStats={dataStats}
        dataTypeLabels={dataTypeLabels}
      />
    </div>
  );
};

export default TasksPage;