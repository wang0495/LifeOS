import React from 'react';
import { Clock, TrendingUp } from 'lucide-react';
import {
  TrendLineChart,
  AreaChartComponent,
  BarChartComponent,
  PieChartComponent,
  TimeSeriesData,
  CategoryData
} from '../charts/ChartTypes';

interface PomodoroAnalyticsCardProps {
  pomodoroStats: any;
  visible: boolean;
  chartType: string;
  onToggleChartType: (chartKey: string) => void;
  predictions: any;
}

const PomodoroAnalyticsCard: React.FC<PomodoroAnalyticsCardProps> = ({
  pomodoroStats,
  visible,
  chartType,
  onToggleChartType,
  predictions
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
          <Clock className="w-5 h-5 text-purple-600" />
          <span>专注力分析</span>
        </h3>
        <button
          onClick={() => onToggleChartType('pomodoroTrend')}
          className="p-2 text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors [var(--transition-default)] rounded-[var(--radius-md)] hover:bg-[var(--background-hover)]"
          title="切换图表类型"
        >
          <span className="text-xl">{getChartTypeIcon(chartType)}</span>
        </button>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="min-h-[300px]">
          {renderChart(
            pomodoroStats.sessionTrend,
            chartType,
            '会话趋势',
            '#8B5CF6'
          )}
        </div>
        <div className="min-h-[300px]">
          <BarChartComponent 
            data={pomodoroStats.hourlyDistribution} 
            title="时段分布" 
            height={300}
          />
        </div>
      </div>

      {/* 专注预测 */}
      <div className="mt-6 p-4 bg-purple-50 rounded-[var(--radius-lg)]">
        <h4 className="font-medium text-purple-900 mb-2 flex items-center space-x-2">
          <Clock className="w-4 h-4" />
          <span>专注时段推荐</span>
        </h4>
        <div className="text-sm text-purple-800">
          <span className="font-medium">最佳专注时段:</span>
          <span className="ml-2 font-bold">{predictions.recommendedFocusTime}</span>
        </div>
      </div>
    </div>
  );
};

export default PomodoroAnalyticsCard;