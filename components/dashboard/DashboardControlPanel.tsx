import React from 'react';
import { Filter, Eye, EyeOff } from 'lucide-react';
import { format } from 'date-fns';

interface DashboardControlPanelProps {
  selectedTimeRange: 'daily' | 'weekly' | 'monthly';
  onTimeRangeChange: (range: 'daily' | 'weekly' | 'monthly') => void;
  predictionMethod: 'linear' | 'movingAverage' | 'exponential';
  onPredictionMethodChange: (method: 'linear' | 'movingAverage' | 'exponential') => void;
  lastUpdated: Date;
  visibleCards: Record<string, boolean>;
  onToggleCardVisibility: (cardKey: string) => void;
}

const DashboardControlPanel: React.FC<DashboardControlPanelProps> = ({
  selectedTimeRange,
  onTimeRangeChange,
  predictionMethod,
  onPredictionMethodChange,
  lastUpdated,
  visibleCards,
  onToggleCardVisibility
}) => {
  return (
    <div className="bg-white p-4 rounded-lg shadow-md border border-gray-200 mb-8">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        {/* 左侧：时间范围和预测方法 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-center space-x-2">
            <span className="text-sm font-medium text-gray-700">时间范围:</span>
            <select
              value={selectedTimeRange}
              onChange={(e) => onTimeRangeChange(e.target.value as any)}
              className="px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
            >
              <option value="daily">日</option>
              <option value="weekly">周</option>
              <option value="monthly">月</option>
            </select>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-sm font-medium text-gray-700">预测方法:</span>
            <select
              value={predictionMethod}
              onChange={(e) => onPredictionMethodChange(e.target.value as any)}
              className="px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
            >
              <option value="linear">线性回归</option>
              <option value="movingAverage">移动平均</option>
              <option value="exponential">指数平滑</option>
            </select>
            <span title="线性回归：拟合整体趋势；移动平均：平滑短期波动；指数平滑：更重近期数据。" className="text-xs text-gray-500 hover:text-gray-700 transition-colors">方法说明</span>
          </div>
        </div>
        
        {/* 中间：最后更新时间 */}
        <div className="text-sm text-gray-500 flex items-center justify-center">
          最后更新: {format(lastUpdated, 'HH:mm:ss')}
        </div>
        
        {/* 右侧：卡片显示控制 */}
        <div className="flex items-center justify-end space-x-2">
          <div className="relative group">
            <button
              className="flex items-center space-x-2 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-all duration-200"
            >
              <Filter className="w-4 h-4" />
              <span className="text-sm font-medium">卡片管理</span>
            </button>
            
            {/* 卡片显示控制下拉菜单 */}
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden z-10 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 transform origin-top-right group-hover:scale-100 scale-95">
              <div className="p-3 border-b border-gray-200">
                <h4 className="text-sm font-semibold text-gray-900">显示卡片</h4>
                <p className="text-xs text-gray-500">选择要在仪表板上显示的卡片</p>
              </div>
              <div className="p-2 max-h-60 overflow-y-auto">
                {Object.entries(visibleCards).map(([key, visible]) => (
                  <label key={key} className="flex items-center justify-between px-3 py-2 text-sm hover:bg-gray-50 rounded-md cursor-pointer">
                    <span className="text-gray-700 capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</span>
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        onToggleCardVisibility(key);
                      }}
                      className={`p-1 rounded-full transition-colors ${
                        visible 
                          ? 'bg-blue-100 text-blue-600 hover:bg-blue-200' 
                          : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                      }`}
                    >
                      {visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardControlPanel;