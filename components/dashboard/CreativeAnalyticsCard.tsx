import React from 'react';
import { Lightbulb, Sparkles } from 'lucide-react';
import {
  TrendLineChart,
  AreaChartComponent,
  BarChartComponent,
  PieChartComponent
} from '../charts/ChartTypes';

interface CreativeAnalyticsCardProps {
  creativeStats: any;
  visible: boolean;
  chartType: string;
  onToggleChartType: (chartKey: string) => void;
}

const CreativeAnalyticsCard: React.FC<CreativeAnalyticsCardProps> = ({
  creativeStats,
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
          <Lightbulb className="w-5 h-5 text-yellow-600" />
          <span>创意分析</span>
        </h3>
        <button
          onClick={() => onToggleChartType('creativeTrend')}
          className="p-2 text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors [var(--transition-default)] rounded-[var(--radius-md)] hover:bg-[var(--background-hover)]"
          title="切换图表类型"
        >
          <span className="text-xl">{getChartTypeIcon(chartType)}</span>
        </button>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="min-h-[300px]">
          {renderChart(
            creativeStats.ideaTrend,
            chartType,
            '创意灵感趋势',
            'var(--color-warning)'
          )}
        </div>
        <div className="bg-yellow-50 p-6 rounded-[var(--radius-lg)]">
          <div className="flex items-center space-x-2 mb-4">
            <Sparkles className="w-5 h-5 text-yellow-600" />
            <h4 className="font-medium text-yellow-900">创意统计</h4>
          </div>
          <div className="space-y-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-yellow-800">总创意数量:</span>
                <span className="text-2xl font-bold text-yellow-900">{creativeStats.totalIdeas}</span>
              </div>
              <div className="h-2 bg-yellow-200 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-yellow-600 transition-all duration-500 rounded-full"
                  style={{ width: `${Math.min(100, creativeStats.totalIdeas / 10 * 100)}%` }}
                ></div>
              </div>
              <p className="text-xs text-yellow-700 mt-1">创意总数进度</p>
            </div>
            
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-yellow-800">平均每周创意数:</span>
                <span className="text-xl font-bold text-yellow-900">
                  {Math.round(creativeStats.totalIdeas / 4 * 10) / 10}
                </span>
              </div>
              <p className="text-sm text-yellow-700">基于最近4周的数据</p>
            </div>
            
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-yellow-800">创意活跃度:</span>
                <span className="text-xl font-bold text-yellow-900">
                  {creativeStats.ideaTrend.length > 0 ? 
                    `${creativeStats.ideaTrend[creativeStats.ideaTrend.length - 1].value}个/天` : 
                    '0个/天'}
                </span>
              </div>
              <p className="text-sm text-yellow-700">最近一天的创意数量</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreativeAnalyticsCard;