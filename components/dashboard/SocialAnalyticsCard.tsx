import React from 'react';
import { Users, MessageSquare } from 'lucide-react';
import {
  TrendLineChart,
  AreaChartComponent,
  BarChartComponent,
  PieChartComponent
} from '../charts/ChartTypes';

interface SocialAnalyticsCardProps {
  socialStats: any;
  visible: boolean;
  chartType: string;
  onToggleChartType: (chartKey: string) => void;
}

const SocialAnalyticsCard: React.FC<SocialAnalyticsCardProps> = ({
  socialStats,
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
          <Users className="w-5 h-5 text-purple-600" />
          <span>社交分析</span>
        </h3>
        <button
          onClick={() => onToggleChartType('socialTrend')}
          className="p-2 text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors [var(--transition-default)] rounded-[var(--radius-md)] hover:bg-[var(--background-hover)]"
          title="切换图表类型"
        >
          <span className="text-xl">{getChartTypeIcon(chartType)}</span>
        </button>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="min-h-[300px]">
          {renderChart(
            socialStats.interactionTrend,
            chartType,
            '社交互动趋势',
            'var(--color-secondary)'
          )}
        </div>
        <div className="grid grid-cols-1 gap-4">
          <div className="min-h-[300px]">
            <PieChartComponent 
              data={socialStats.relationshipTypeDistribution} 
              title="关系类型分布" 
              height={300}
            />
          </div>
          
          {/* 社交统计 */}
          <div className="bg-purple-50 p-4 rounded-[var(--radius-lg)]">
            <div className="flex items-center space-x-2 mb-2">
              <MessageSquare className="w-4 h-4 text-purple-600" />
              <h4 className="font-medium text-purple-900">社交统计</h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="text-sm text-purple-800">
                <span className="font-medium">总联系人:</span>
                <span className="ml-2 font-bold">{socialStats.totalContacts}</span>
              </div>
              <div className="text-sm text-purple-800">
                <span className="font-medium">关系数:</span>
                <span className="ml-2 font-bold">{socialStats.relationshipCount}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SocialAnalyticsCard;