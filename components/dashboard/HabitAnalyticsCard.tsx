import React from 'react';
import { Zap, Target } from 'lucide-react';
import {
  RadarChartComponent,
  PieChartComponent
} from '../charts/ChartTypes';

interface HabitAnalyticsCardProps {
  habitStats: any;
  visible: boolean;
}

const HabitAnalyticsCard: React.FC<HabitAnalyticsCardProps> = ({
  habitStats,
  visible
}) => {
  if (!visible) return null;

  return (
    <div className="bg-[var(--background-primary)] p-6 rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] border border-[var(--border-color)] overflow-hidden hover:shadow-[var(--shadow-xl)] transition-all [var(--transition-default)] transform hover:-translate-y-1">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-[var(--text-primary)] flex items-center space-x-2">
          <Zap className="w-5 h-5 text-orange-600" />
          <span>习惯分析</span>
        </h3>
        <Target className="w-5 h-5 text-[var(--text-light)]" />
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="min-h-[300px]">
          <RadarChartComponent 
            data={habitStats.habitRadar} 
            title="习惯雷达图" 
            height={300}
          />
        </div>
        <div>
          {/* 习惯统计 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div className="bg-orange-50 p-4 rounded-[var(--radius-lg)]">
              <p className="text-sm text-orange-900">连续天数</p>
              <p className="text-2xl font-bold text-orange-600">{habitStats.streak}</p>
            </div>
            <div className="bg-blue-50 p-4 rounded-[var(--radius-lg)]">
              <p className="text-sm text-blue-900">一致性</p>
              <p className="text-2xl font-bold text-blue-600">{habitStats.consistency}%</p>
            </div>
            <div className="bg-green-50 p-4 rounded-[var(--radius-lg)]">
              <p className="text-sm text-green-900">改善度</p>
              <p className="text-2xl font-bold text-green-600">{habitStats.improvement}%</p>
            </div>
            <div className="bg-purple-50 p-4 rounded-[var(--radius-lg)]">
              <p className="text-sm text-purple-900">专注效率</p>
              <p className="text-2xl font-bold text-purple-600">{habitStats.patterns.length}个模式</p>
            </div>
          </div>
          
          {/* 习惯模式 */}
          <div>
            <h4 className="font-medium text-[var(--text-primary)] mb-3">习惯模式</h4>
            <ul className="space-y-2">
              {habitStats.patterns.map((pattern: string, index: number) => (
                <li key={index} className="flex items-center space-x-2 text-sm">
                  <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                  <span className="text-[var(--text-secondary)]">{pattern}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HabitAnalyticsCard;