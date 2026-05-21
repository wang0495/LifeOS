import React from 'react';
import { Brain, TrendingUp } from 'lucide-react';
import {
  TrendLineChart,
  AreaChartComponent,
  BarChartComponent,
  PieChartComponent,
  TimeSeriesData,
  CategoryData
} from '../charts/ChartTypes';

interface EmotionAnalyticsCardProps {
  emotionStats: any;
  visible: boolean;
  chartType: string;
  onToggleChartType: (chartKey: string) => void;
  predictions: any;
}

const EmotionAnalyticsCard: React.FC<EmotionAnalyticsCardProps> = ({
  emotionStats,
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
          <Brain className="w-5 h-5 text-[var(--color-warning)]" />
          <span>情绪趋势分析</span>
        </h3>
        <button
          onClick={() => onToggleChartType('emotionTrend')}
          className="p-2 text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors [var(--transition-default)] rounded-[var(--radius-md)] hover:bg-[var(--background-hover)]"
          title="切换图表类型"
        >
          <span className="text-xl">{getChartTypeIcon(chartType)}</span>
        </button>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="min-h-[300px]">
          {renderChart(
            emotionStats.moodTrendData,
            chartType,
            '情绪趋势',
            'var(--color-warning)'
          )}
        </div>
        <div className="min-h-[300px]">
          <PieChartComponent 
            data={emotionStats.emotionDistribution} 
            title="情绪分布" 
            height={300}
          />
        </div>
      </div>

      {/* 情绪预测 */}
      <div className="mt-6 p-4 bg-yellow-50 rounded-[var(--radius-lg)]">
        <h4 className="font-medium text-yellow-900 mb-2 flex items-center space-x-2">
          <Brain className="w-4 h-4" />
          <span>情绪预测</span>
        </h4>
        <div className="text-sm text-yellow-800">
          <span className="font-medium">明日情绪预报:</span>
          <span className="ml-2 font-bold">{predictions.emotionForecast}</span>
        </div>
      </div>
    </div>
  );
};

export default EmotionAnalyticsCard;