import React, { useState, useEffect } from 'react';
import FutureLetterUI from '../components/FutureLetterUI';
import { getData } from '../features/social/utils/DataStoreAccess';
import { dataManager } from '../core/data/DataManager';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { FileFormat } from '../components/import-export/ImportExportButton';

const FutureLetterPage: React.FC = () => {
  const [pageData, setPageData] = useState<any>({});
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>(['FutureLetter']);
  const [dataStats, setDataStats] = useState<any>({});

  // 准备页面数据供AI使用
  useEffect(() => {
    const loadFutureLetterData = async () => {
      try {
        const letters = await getData('FutureLetter', 'letters', []) || [];
        const templates = await getData('FutureLetter', 'templates', []) || [];
        
        // 计算未来信件统计数据
        const futureLetterStats = {
          totalLetters: letters.length,
          scheduledLetters: letters.filter((l: any) => l && !l.isRead && new Date(l.targetDate) > new Date()).length,
          openedLetters: letters.filter((l: any) => l && l.isRead).length,
          overdueLetters: letters.filter((l: any) => l && !l.isRead && new Date(l.targetDate) <= new Date()).length,
          averageTimeSpan: letters.length > 0 
            ? letters.reduce((sum: number, letter: any) => {
                if (!letter || !letter.createdAt || !letter.targetDate) return sum;
                const created = new Date(letter.createdAt);
                const target = new Date(letter.targetDate);
                return sum + (target.getTime() - created.getTime()) / (1000 * 60 * 60 * 24); // 天数
              }, 0) / letters.length 
            : 0,
          recentLetters: letters.slice(-5).reverse(),
          letterThemes: letters.reduce((acc: any, letter: any) => {
            if (letter) {
              const theme = letter.theme || '未分类';
              acc[theme] = (acc[theme] || 0) + 1;
            }
            return acc;
          }, {}),
          availableTemplates: templates.length
        };
        
        setPageData(futureLetterStats);
        
        // 更新数据统计
        setDataStats({
          FutureLetter: letters.length + templates.length
        });
      } catch (error) {
        console.error('加载未来信件数据失败:', error);
        setPageData({ 
          totalLetters: 0, 
          scheduledLetters: 0, 
          openedLetters: 0, 
          overdueLetters: 0,
          averageTimeSpan: 0,
          recentLetters: [],
          letterThemes: {},
          availableTemplates: 0
        });
        setDataStats({
          FutureLetter: 0
        });
      }
    };
    
    loadFutureLetterData();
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
    const letters = await getData('FutureLetter', 'letters', []) || [];
    const templates = await getData('FutureLetter', 'templates', []) || [];
    
    setPageData({
      totalLetters: letters.length,
      scheduledLetters: letters.filter((l: any) => l && !l.isRead && new Date(l.targetDate) > new Date()).length,
      openedLetters: letters.filter((l: any) => l && l.isRead).length,
      overdueLetters: letters.filter((l: any) => l && !l.isRead && new Date(l.targetDate) <= new Date()).length,
      averageTimeSpan: letters.length > 0 
        ? letters.reduce((sum: number, letter: any) => {
            if (!letter || !letter.createdAt || !letter.targetDate) return sum;
            const created = new Date(letter.createdAt);
            const target = new Date(letter.targetDate);
            return sum + (target.getTime() - created.getTime()) / (1000 * 60 * 60 * 24); // 天数
          }, 0) / letters.length 
        : 0,
      recentLetters: letters.slice(-5).reverse(),
      letterThemes: letters.reduce((acc: any, letter: any) => {
        if (letter) {
          const theme = letter.theme || '未分类';
          acc[theme] = (acc[theme] || 0) + 1;
        }
        return acc;
      }, {}),
      availableTemplates: templates.length
    });
    
    setDataStats({
      FutureLetter: letters.length + templates.length
    });
    
    setImportModalOpen(false);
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
        <h1>未来信件</h1>
        <p>给未来的自己写信，记录成长与期待</p>
        <div className="header-actions">
          <ImportExportButton
            operations={['import', 'export']}
            formats={['json', 'csv', 'excel']}
            onImport={handleImportClick}
            onExport={handleExportClick}
            buttonText="未来信件管理"
            className=""
          />
        </div>
      </div>
      <div className="page-divider"></div>
      <div className="page-content">
        <FutureLetterUI />
      </div>
      
      {/* 导入模态框 */}
      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        format={selectedImportFormat}
        onImportComplete={handleImportComplete}
        onImport={handleImport}
        dataType="FutureLetter"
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
          FutureLetter: '未来信件'
        }}
      />
    </div>
  );
};

export default FutureLetterPage;