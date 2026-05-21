import React from 'react';
import { TrendingUp, Activity } from 'lucide-react';
import {
  TrendLineChart,
  AreaChartComponent,
  BarChartComponent,
  BarChartComponent as BarChart
} from '../charts/ChartTypes';

interface ProductivityAnalyticsCardProps {
  productivityStats: any;
  visible: boolean;
  chartType: string;
  onToggleChartType: (chartKey: string) => void;
  predictions: any;
}

const ProductivityAnalyticsCard: React.FC<ProductivityAnalyticsCardProps> = ({
  productivityStats,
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
          showPrediction={true}
          predictionData={predictions.productivityForecast}
          onPointClick={() => {}}
        />;
    }
  };

  return (
    <div className="bg-[var(--background-primary)] p-6 rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] border border-[var(--border-color)] overflow-hidden hover:shadow-[var(--shadow-xl)] transition-all [var(--transition-default)] transform hover:-translate-y-1">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-[var(--text-primary)] flex items-center space-x-2">
          <TrendingUp className="w-5 h-5 text-green-600" />
          <span>生产力分析</span>
        </h3>
        <button
          onClick={() => onToggleChartType('productivityTrend')}
          className="p-2 text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors [var(--transition-default)] rounded-[var(--radius-md)] hover:bg-[var(--background-hover)]"
          title="切换图表类型"
        >
          <span className="text-xl">{getChartTypeIcon(chartType)}</span>
        </button>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="min-h-[300px]">
          {renderChart(
            productivityStats.daily,
            chartType,
            '生产力趋势',
            'var(--color-success)'
          )}
        </div>
        <div className="min-h-[300px]">
          <BarChart 
            data={productivityStats.peakHours} 
            title="高效时段分布" 
            height={300}
          />
        </div>
      </div>

      {/* 生产力预测 */}
      <div className="mt-6 p-4 bg-green-50 rounded-[var(--radius-lg)]">
        <h4 className="font-medium text-green-900 mb-2 flex items-center space-x-2">
          <Activity className="w-4 h-4" />
          <span>生产力预测</span>
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="text-sm text-green-800">
            <span className="font-medium">明日生产力得分:</span>
            <span className="ml-2 font-bold">{Math.round(predictions.tomorrowProductivity)}分</span>
          </div>
          <div className="text-sm text-green-800">
            <span className="font-medium">趋势:</span>
            <span className="ml-2 font-bold text-green-700">
              {productivityStats.trend === 'up' ? '上升' : productivityStats.trend === 'down' ? '下降' : '稳定'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductivityAnalyticsCard