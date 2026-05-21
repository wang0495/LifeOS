import React from 'react';
import { Book, FileText } from 'lucide-react';
import {
  TrendLineChart,
  AreaChartComponent,
  BarChartComponent,
  PieChartComponent
} from '../charts/ChartTypes';

interface JournalAnalyticsCardProps {
  journalStats: any;
  visible: boolean;
  chartType: string;
  onToggleChartType: (chartKey: string) => void;
}

const JournalAnalyticsCard: React.FC<JournalAnalyticsCardProps> = ({
  journalStats,
  visible,
  chartType,
  onToggleChartType
}) => {
  if (!visible) return null;

  // 获取当前图表类型对应的图标
  const getChartTypeIcon = (type: string) => {
    return type === 'line' ? '📈' : type === 'area' ? '📊' : '📋';
  };

  // 渲染图表
  const renderChart = (data: any[], type: string, title: string, color: string) => {
    switch (type) {
      case 'area':
        return <AreaChartComponent data={data} title={title} color={color} />;
      case 'bar':
        return <BarChartComponent data={data} title={title} />;
      default:
        return <TrendLineChart 
          data={data} 
          title={title}
          color={color}
          showPrediction={false}
          predictionData={[]}
          onPointClick={() => {}}
        />;
    }
  };

  return (
    <div className="bg-[var(--background-primary)] p-6 rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] border border-[var(--border-color)] overflow-hidden hover:shadow-[var(--shadow-xl)] transition-all [var(--transition-default)] transform hover:-translate-y-1">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-[var(--text-primary)] flex items-center space-x-2">
          <Book className="w-5 h-5 text-blue-600" />
          <span>日记分析</span>
        </h3>
        <button
          onClick={() => onToggleChartType('journalTrend')}
          className="p-2 text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors [var(--transition-default)] rounded-[var(--radius-md)] hover:bg-[var(--background-hover)]"
          title="切换图表类型"
        >
          <span className="text-xl">{getChartTypeIcon(chartType)}</span>
        </button>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="min-h-[300px]">
          {renderChart(
            journalStats.entryTrend,
            chartType,
            '日记条目趋势',
            'var(--color-info)'
          )}
        </div>
        <div className="grid grid-cols-1 gap-4">
          {/* 日记统计 */}
          <div className="bg-blue-50 p-6 rounded-[var(--radius-lg)]">
            <div className="flex items-center space-x-2 mb-3">
              <FileText className="w-5 h-5 text-blue-600" />
              <h4 className="font-medium text-blue-900">日记统计</h4>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-blue-800">总条目数:</span>
                <span className="text-lg font-bold text-blue-900">{journalStats.totalEntries}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-blue-800">最近7天条目数:</span>
                <span className="text-lg font-bold text-blue-900">{journalStats.recentEntries}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-blue-800">平均每天条目数:</span>
                <span className="text-lg font-bold text-blue-900">
                  {Math.round(journalStats.totalEntries / 30 * 10) / 10}
                </span>
              </div>
              <div className="pt-3 border-t border-blue-200">
                <span className="text-sm text-blue-700">记录活跃度:</span>
                <div className="mt-1 h-2 bg-blue-200 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-blue-600 transition-all duration-500 rounded-full"
                    style={{ width: `${Math.min(100, (journalStats.recentEntries / 7) * 100)}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default JournalAnalyticsCard;