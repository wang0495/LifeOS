import React, { useState } from 'react';
import PomodoroTimerUI from '../components/PomodoroTimerUI';
import ResetButton from '../components/common/ResetButton';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { usePomodoroContext } from '../core/tasks/PomodoroContext';
import { dataManager } from '../core/data/DataManager';
import { FileFormat } from '../components/import-export/ImportExportButton';

const PomodoroPage: React.FC = () => {
  const { resetState } = usePomodoroContext();
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>(['PomodoroSessions', 'PomodoroTasks', 'PomodoroSettings']);
  const [dataStats, setDataStats] = useState<Record<string, number>>({});
  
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
    console.log('番茄钟数据导入完成:', result);
    // 数据会通过统一数据服务自动同步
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
            <h1>番茄钟</h1>
            <p>使用番茄工作法提高专注力和效率</p>
          </div>
          <div className="flex gap-2">
            <ImportExportButton
              operations={['import', 'export']}
              formats={['json', 'csv', 'excel']}
              onImport={handleImportClick}
              onExport={handleExportClick}
              buttonText="番茄钟数据管理"
              className=""
            />
            <ResetButton
              onReset={resetState}
              confirmMessage="确定要重置番茄钟吗？"
              successMessage="番茄钟重置成功"
              errorMessage="番茄钟重置失败"
            />
          </div>
        </div>
      </div>
      <div className="page-divider"></div>
      <div className="page-content">
        <PomodoroTimerUI />
      </div>
      
      {/* 导入模态框 */}
      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        format={selectedImportFormat}
        onImportComplete={handleImportComplete}
        onImport={handleImport}
        dataType="pomodoro"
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
          PomodoroSessions: '番茄钟会话',
          PomodoroTasks: '番茄钟任务',
          PomodoroSettings: '番茄钟设置'
        }}
      />
    </div>
  );
};

export default PomodoroPage;