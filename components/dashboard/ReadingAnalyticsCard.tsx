import React from 'react';
import { BookOpen, Bookmark } from 'lucide-react';
import {
  BarChartComponent,
  PieChartComponent
} from '../charts/ChartTypes';

interface ReadingAnalyticsCardProps {
  readingStats: any;
  visible: boolean;
}

const ReadingAnalyticsCard: React.FC<ReadingAnalyticsCardProps> = ({
  readingStats,
  visible
}) => {
  if (!visible) return null;

  // 为readingStats添加默认值，避免NaN警告
  const safeReadingStats = {
    totalBooks: readingStats?.totalBooks || 0,
    readingProgress: readingStats?.readingProgress || 0
  };

  // 创建阅读进度数据用于图表
  const progressData = [
    {
      name: '已完成',
      value: Math.round(safeReadingStats.readingProgress)
    },
    {
      name: '未完成',
      value: Math.round(100 - safeReadingStats.readingProgress)
    }
  ];

  return (
    <div className="bg-[var(--background-primary)] p-6 rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] border border-[var(--border-color)] overflow-hidden hover:shadow-[var(--shadow-xl)] transition-all [var(--transition-default)] transform hover:-translate-y-1">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-[var(--text-primary)] flex items-center space-x-2">
          <BookOpen className="w-5 h-5 text-teal-600" />
          <span>阅读分析</span>
        </h3>
        <Bookmark className="w-5 h-5 text-[var(--text-light)]" />
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="min-h-[300px]">
          <PieChartComponent 
            data={progressData} 
            title="整体阅读进度" 
            height={300}
          />
        </div>
        <div className="bg-teal-50 p-6 rounded-[var(--radius-lg)]">
          <div className="flex items-center space-x-2 mb-4">
            <BookOpen className="w-5 h-5 text-teal-600" />
            <h4 className="font-medium text-teal-900">阅读统计</h4>
          </div>
          <div className="space-y-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-teal-800">总书籍数量:</span>
                <span className="text-2xl font-bold text-teal-900">{safeReadingStats.totalBooks}</span>
              </div>
              <p className="text-sm text-teal-700">已添加到阅读列表的书籍总数</p>
            </div>
            
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-teal-800">平均阅读进度:</span>
                <span className="text-2xl font-bold text-teal-900">{Math.round(safeReadingStats.readingProgress)}%</span>
              </div>
              <div className="h-4 bg-teal-200 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-teal-600 transition-all duration-500 rounded-full"
                  style={{ width: `${safeReadingStats.readingProgress}%` }}
                ></div>
              </div>
              <p className="text-xs text-teal-700 mt-1">所有书籍的平均阅读进度</p>
            </div>
            
            <div className="pt-4 border-t border-teal-200">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white p-3 rounded-[var(--radius-md)] shadow-sm">
                  <p className="text-xs text-teal-700">已完成书籍</p>
                  <p className="text-xl font-bold text-teal-900">
                    {Math.round(safeReadingStats.totalBooks * safeReadingStats.readingProgress / 100)}
                  </p>
                </div>
                <div className="bg-white p-3 rounded-[var(--radius-md)] shadow-sm">
                  <p className="text-xs text-teal-700">未完成书籍</p>
                  <p className="text-xl font-bold text-teal-900">
                    {Math.round(safeReadingStats.totalBooks * (100 - safeReadingStats.readingProgress) / 100)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReadingAnalyticsCard;