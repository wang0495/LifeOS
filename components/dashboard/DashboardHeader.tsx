import React from 'react';
import { BarChart3, RefreshCw, Download, Zap } from 'lucide-react';
import { format } from 'date-fns';

interface DashboardHeaderProps {
  isLoading: boolean;
  onRefresh: () => void;
  onExportReport: () => void;
  onExportAllData: () => void;
  onImportData: () => void;
  onExportWeeklyReport: () => void;
  onExportMonthlyReport: () => void;
  onTestData: () => void;
}

const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  isLoading,
  onRefresh,
  onExportReport,
  onExportAllData,
  onImportData,
  onExportWeeklyReport,
  onExportMonthlyReport,
  onTestData
}) => {
  // 副标题折叠状态
  const [isSubtitleCollapsed, setIsSubtitleCollapsed] = React.useState(false);

  return (
    <div className="mb-8">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setIsSubtitleCollapsed(!isSubtitleCollapsed)}>
            <h1 className="text-3xl font-bold text-[var(--text-primary)] flex items-center space-x-3">
              <BarChart3 className="w-8 h-8 text-[var(--color-primary)]" />
              <span>智能数据分析仪表板</span>
              <span className="text-sm bg-green-100 text-green-800 px-2 py-1 rounded-full">新版</span>
            </h1>
            <button 
              className="text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors [var(--transition-default)]"
              title={isSubtitleCollapsed ? "展开详情" : "收起详情"}
            >
              {isSubtitleCollapsed ? "▼" : "▲"}
            </button>
          </div>
          <div 
            className={`transition-all [var(--transition-default)] overflow-hidden ${isSubtitleCollapsed ? 'max-h-0 opacity-0' : 'max-h-20 opacity-100'}`}
          >
            <p className="text-[var(--text-muted)] mt-2">基于AI深度学习的个人表现分析与预测 - 数据来源于本地存储</p>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isLoading ? '刷新中...' : '刷新数据'}</span>
          </button>
          <button
            onClick={onExportReport}
            className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>导出报告</span>
          </button>
          <button
            onClick={onExportAllData}
            className="flex items-center space-x-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>导出所有数据</span>
          </button>
          <button
            onClick={onImportData}
            className="flex items-center space-x-2 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>导入数据</span>
          </button>
          <button
            onClick={onExportWeeklyReport}
            className="flex items-center space-x-2 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>导出周报</span>
          </button>
          <button
            onClick={onExportMonthlyReport}
            className="flex items-center space-x-2 px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-800 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>导出月报</span>
          </button>
          <button
            onClick={onTestData}
            className="flex items-center space-x-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
          >
            <Zap className="w-4 h-4" />
            <span>测试数据</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default DashboardHeader;