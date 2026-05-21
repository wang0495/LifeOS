import React from 'react';
import { Brain, Lightbulb } from 'lucide-react';
import {
  TrendLineChart,
  AreaChartComponent,
  BarChartComponent,
  PieChartComponent
} from '../charts/ChartTypes';

interface AIUsageAnalyticsCardProps {
  aiStats: any;
  visible: boolean;
  chartType: string;
  onToggleChartType: (chartKey: string) => void;
}

const AIUsageAnalyticsCard: React.FC<AIUsageAnalyticsCardProps> = ({
  aiStats,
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
          showPrediction={true}
          predictionData={[]}
          onPointClick={() => {}}
        />;
    }
  };

  return (
    <div className="bg-[var(--background-primary)] p-6 rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] border border-[var(--border-color)] overflow-hidden hover:shadow-[var(--shadow-xl)] transition-all [var(--transition-default)] transform hover:-translate-y-1">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-[var(--text-primary)] flex items-center space-x-2">
          <Brain className="w-5 h-5 text-[var(--color-secondary)]" />
          <span>AI智能分析</span>
        </h3>
        <button
          onClick={() => onToggleChartType('aiTrend')}
          className="p-2 text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors [var(--transition-default)] rounded-[var(--radius-md)] hover:bg-[var(--background-hover)]"
          title="切换图表类型"
        >
          <span className="text-xl">{getChartTypeIcon(chartType)}</span>
        </button>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="min-h-[300px]">
          {renderChart(
            aiStats.interactionTrend,
            chartType,
            '交互趋势',
            'var(--color-secondary)'
          )}
        </div>
        <div className="min-h-[300px]">
          <PieChartComponent 
            data={aiStats.featureUsage} 
            title="功能使用分布" 
            height={300}
          />
        </div>
      </div>

      {/* AI学习状态 */}
      <div className="mt-6 p-4 bg-green-50 rounded-[var(--radius-lg)]">
        <h4 className="font-medium text-green-900 mb-2 flex items-center space-x-2">
          <Lightbulb className="w-4 h-4" />
          <span>AI学习状态</span>
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-green-800">
          <div>
            <span className="font-medium">学习进度:</span>
            <span className="ml-2">{aiStats.learningProgress}%</span>
          </div>
          <div>
            <span className="font-medium">平均置信度:</span>
            <span className="ml-2">{(aiStats.averageConfidence * 100).toFixed(1)}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AIUsageAnalyticsCard;