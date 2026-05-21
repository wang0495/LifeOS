import React from 'react';
import { Target, TrendingUp } from 'lucide-react';
import {
  TrendLineChart,
  AreaChartComponent,
  BarChartComponent,
  PieChartComponent,
  TimeSeriesData,
  CategoryData
} from '../charts/ChartTypes';

interface TaskAnalyticsCardProps {
  taskStats: any;
  visible: boolean;
  chartType: string;
  onToggleChartType: (chartKey: string) => void;
  predictions: any;
}

const TaskAnalyticsCard: React.FC<TaskAnalyticsCardProps> = ({
  taskStats,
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
          <Target className="w-5 h-5 text-[var(--color-primary)]" />
          <span>任务完成分析</span>
        </h3>
        <button
          onClick={() => onToggleChartType('taskTrend')}
          className="p-2 text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
          title="切换图表类型"
        >
          <span className="text-xl">{getChartTypeIcon(chartType)}</span>
        </button>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="min-h-[300px]">
          {renderChart(
            taskStats.completionTrend,
            chartType,
            '完成趋势',
            'var(--color-primary)'
          )}
        </div>
        <div className="min-h-[300px]">
          <PieChartComponent 
            data={taskStats.priorityDistribution} 
            title="优先级分布" 
            height={300}
          />
        </div>
      </div>

      {/* 预测分析 */}
      <div className="mt-6 p-4 bg-blue-50 rounded-[var(--radius-lg)]">
        <h4 className="font-medium text-blue-900 mb-2 flex items-center space-x-2">
          <TrendingUp className="w-4 h-4" />
          <span>任务完成预测</span>
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="text-sm text-blue-800">
            <span className="font-medium">明日完成概率:</span>
            <span className="ml-2 font-bold">{(predictions.taskCompletionProbability * 100).toFixed(0)}%</span>
          </div>
          <div className="text-sm text-blue-800">
            <span className="font-medium">建议关注:</span>
            <span className="ml-2">{taskStats.overdue} 个逾期任务</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TaskAnalyticsCard;