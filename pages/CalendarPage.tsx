import React, { useState } from 'react';
import { CalendarUI } from '../components/CalendarUI';
import { useCalendarContext } from '../features/calendar/CalendarContext';
import { useTaskContext } from '../core/tasks/TaskContext';
import ResetButton from '../components/common/ResetButton';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { dataManager } from '../core/data/DataManager';
import { FileFormat } from '../components/import-export/ImportExportButton';
import './CalendarPage.css';

const CalendarPage: React.FC = () => {
  const { 
    selectedDate, 
    getEventsForDateRange,
    getTasksForDateRange,
    getNearbyFestivals,
    resetState
  } = useCalendarContext();
  
  const { tasks } = useTaskContext();
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>(['CalendarEvents', 'CalendarTasks', 'CalendarSettings']);
  const [dataStats, setDataStats] = useState<Record<string, number>>({});
  
  // 获取当前日期前后7天的范围
  const dateRange = {
    startDate: new Date(selectedDate.getTime() - 7 * 24 * 60 * 60 * 1000),
    endDate: new Date(selectedDate.getTime() + 7 * 24 * 60 * 60 * 1000)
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
  const handleImportComplete = (result: any) => {
    console.log('日历数据导入完成:', result);
    // 数据会通过上下文自动同步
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
    <div className="calendar-page">
      <div className="page-header">
        <div className="flex justify-between items-center">
          <div>
            <h1>日历</h1>
            <p>管理您的事件和任务，让时间管理更高效</p>
          </div>
          <div className="flex gap-2">
            <ImportExportButton
              operations={['import', 'export']}
              formats={['json', 'csv', 'excel']}
              onImport={handleImportClick}
              onExport={handleExportClick}
              buttonText="日历数据管理"
              className=""
            />
            <ResetButton
              onReset={resetState}
              confirmMessage="确定要重置日历数据吗？"
              successMessage="日历数据重置成功"
              errorMessage="日历数据重置失败"
            />
          </div>
        </div>
      </div>
      <CalendarUI />
      
      {/* 导入模态框 */}
      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        format={selectedImportFormat}
        onImportComplete={handleImportComplete}
        onImport={handleImport}
        dataType="calendar"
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
          CalendarEvents: '日历事件',
          CalendarTasks: '日历任务',
          CalendarSettings: '日历设置'
        }}
      />
    </div>
  );
};

export default CalendarPage;