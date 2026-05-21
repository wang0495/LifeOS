import React from 'react';
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ScatterChart,
  Scatter
} from 'recharts';

// 基础数据类型
export interface TimeSeriesData {
  date: string;
  value: number;
  category?: string;
  isPrediction?: boolean;
}

export interface CategoryData {
  name: string;
  value: number;
  color?: string;
  [key: string]: any;
}

export interface ScatterData {
  x: number;
  y: number;
  label?: string;
}

// 趋势线图组件
export const TrendLineChart: React.FC<{
  data: TimeSeriesData[];
  title: string;
  color?: string;
  height?: number;
  showPrediction?: boolean;
  predictionData?: TimeSeriesData[];
  onPointClick?: (payload: any) => void;
}> = ({ data, title, color = '#3B82F6', height = 300, showPrediction = false, predictionData = [], onPointClick }) => {
  const combinedData = [...data];
  if (showPrediction && predictionData.length > 0) {
    // 添加预测数据，用虚线表示
    predictionData.forEach(point => {
      combinedData.push({ ...point, isPrediction: true });
    });
  }

  // 确保data是有效的数组
  const validData = Array.isArray(data) ? data : [];
  const validCombinedData = Array.isArray(combinedData) ? combinedData : [];

  // 空数据处理
  if (validData.length === 0 && (!showPrediction || predictionData.length === 0)) {
    return (
      <div className="w-full">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">{title}</h3>
        <div className="flex items-center justify-center h-[${height}px] bg-gray-50 border border-gray-200 rounded-lg">
          <p className="text-gray-500">暂无数据</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">{title}</h3>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={validCombinedData} onClick={(payload) => { if (onPointClick) onPointClick(payload); }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
          <XAxis 
            dataKey="date" 
            stroke="#6B7280"
            fontSize={12}
            tickFormatter={(value) => new Date(value).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
          />
          <YAxis stroke="#6B7280" fontSize={12} />
          <Tooltip 
            labelFormatter={(value) => new Date(value).toLocaleDateString('zh-CN')}
            formatter={(value: number) => [value.toFixed(2), '数值']}
          />
          <Legend />
          <Line 
            type="monotone" 
            dataKey="value" 
            stroke={color} 
            strokeWidth={2}
            dot={{ fill: color, strokeWidth: 2, r: 4 }}
            activeDot={{ r: 6, stroke: color, strokeWidth: 2 }}
            name="实际数据"
          />
          {showPrediction && (
            <Line 
              type="monotone" 
              dataKey={(dataPoint: any) => dataPoint.isPrediction ? dataPoint.value : null}
              stroke={color} 
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={{ fill: color, strokeWidth: 2, r: 3 }}
              name="预测趋势"
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

// 面积图组件
export const AreaChartComponent: React.FC<{
  data: TimeSeriesData[];
  title: string;
  color?: string;
  height?: number;
}> = ({ data, title, color = '#10B981', height = 300 }) => {
  // 确保data是有效的数组
  const validData = Array.isArray(data) ? data : [];

  // 空数据处理
  if (validData.length === 0) {
    return (
      <div className="w-full">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">{title}</h3>
        <div className="flex items-center justify-center h-[${height}px] bg-gray-50 border border-gray-200 rounded-lg">
          <p className="text-gray-500">暂无数据</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">{title}</h3>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={validData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
          <XAxis 
            dataKey="date" 
            stroke="#6B7280"
            fontSize={12}
            tickFormatter={(value) => new Date(value).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
          />
          <YAxis stroke="#6B7280" fontSize={12} />
          <Tooltip 
            labelFormatter={(value) => new Date(value).toLocaleDateString('zh-CN')}
            formatter={(value: number) => [value.toFixed(2), '数值']}
          />
          <Area 
            type="monotone" 
            dataKey="value" 
            stroke={color} 
            fill={`${color}20`}
            fillOpacity={0.3}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

// 柱状图组件
export const BarChartComponent: React.FC<{
  data: CategoryData[];
  title: string;
  height?: number;
}> = ({ data, title, height = 300 }) => {
  // 确保data是有效的数组
  const validData = Array.isArray(data) ? data : [];

  // 空数据处理
  if (validData.length === 0) {
    return (
      <div className="w-full">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">{title}</h3>
        <div className="flex items-center justify-center h-[${height}px] bg-gray-50 border border-gray-200 rounded-lg">
          <p className="text-gray-500">暂无数据</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">{title}</h3>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={validData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
          <XAxis 
            dataKey="name" 
            stroke="#6B7280"
            fontSize={12}
            angle={-45}
            textAnchor="end"
            height={80}
          />
          <YAxis stroke="#6B7280" fontSize={12} />
          <Tooltip formatter={(value: number) => [value.toFixed(0), '数量']} />
          <Bar 
            dataKey="value" 
            fill="#3B82F6"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

// 饼图组件
export const PieChartComponent: React.FC<{
  data: CategoryData[];
  title: string;
  height?: number;
}> = ({ data, title, height = 300 }) => {
  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#F97316'];
  
  // 确保data是有效的数组
  const validData = Array.isArray(data) ? data : [];

  // 空数据处理
  if (validData.length === 0) {
    return (
      <div className="w-full">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">{title}</h3>
        <div className="flex items-center justify-center h-[${height}px] bg-gray-50 border border-gray-200 rounded-lg">
          <p className="text-gray-500">暂无数据</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">{title}</h3>
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie
            data={validData}
            cx="50%"
            cy="50%"
            labelLine={false}
            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
            outerRadius={80}
            fill="#8884d8"
            dataKey="value"
          >
            {validData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip formatter={(value: number) => [value.toFixed(0), '数量']} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};

// 雷达图组件
export const RadarChartComponent: React.FC<{
  data: Array<{ subject: string; value: number; fullMark: number }>;
  title: string;
  height?: number;
}> = ({ data, title, height = 300 }) => {
  // 确保data是有效的数组
  const validData = Array.isArray(data) ? data : [];

  // 空数据处理
  if (validData.length === 0) {
    // 创建默认的雷达图数据
    const defaultData = [
      { subject: '连续性', value: 0, fullMark: 30 },
      { subject: '一致性', value: 0, fullMark: 100 },
      { subject: '改善度', value: 0, fullMark: 100 },
      { subject: '专注效率', value: 0, fullMark: 100 },
      { subject: '任务完成率', value: 0, fullMark: 100 }
    ];
    
    return (
      <div className="w-full">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">{title}</h3>
        <ResponsiveContainer width="100%" height={height}>
          <RadarChart data={defaultData}>
            <PolarGrid stroke="#E5E7EB" />
            <PolarAngleAxis dataKey="subject" tick={{ fontSize: 12, fill: '#6B7280' }} />
            <PolarRadiusAxis 
              angle={90} 
              domain={[0, 100]} 
              tick={{ fontSize: 10, fill: '#6B7280' }}
            />
            <Radar
              name="表现指标"
              dataKey="value"
              stroke="#3B82F6"
              fill="#3B82F6"
              fillOpacity={0.3}
              strokeWidth={2}
            />
            <Tooltip formatter={(value: number) => [value.toFixed(1), '分数']} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div className="w-full">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">{title}</h3>
      <ResponsiveContainer width="100%" height={height}>
        <RadarChart data={validData}>
          <PolarGrid stroke="#E5E7EB" />
          <PolarAngleAxis dataKey="subject" tick={{ fontSize: 12, fill: '#6B7280' }} />
          <PolarRadiusAxis 
            angle={90} 
            domain={[0, 100]} 
            tick={{ fontSize: 10, fill: '#6B7280' }}
          />
          <Radar
            name="表现指标"
            dataKey="value"
            stroke="#3B82F6"
            fill="#3B82F6"
            fillOpacity={0.3}
            strokeWidth={2}
          />
          <Tooltip formatter={(value: number) => [value.toFixed(1), '分数']} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
};

// 散点图组件
export const ScatterChartComponent: React.FC<{
  data: ScatterData[];
  title: string;
  xAxisLabel?: string;
  yAxisLabel?: string;
  height?: number;
}> = ({ data, title, xAxisLabel = 'X轴', yAxisLabel = 'Y轴', height = 300 }) => {
  // 确保data是有效的数组
  const validData = Array.isArray(data) ? data : [];

  // 空数据处理
  if (validData.length === 0) {
    return (
      <div className="w-full">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">{title}</h3>
        <div className="flex items-center justify-center h-[${height}px] bg-gray-50 border border-gray-200 rounded-lg">
          <p className="text-gray-500">暂无数据</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">{title}</h3>
      <ResponsiveContainer width="100%" height={height}>
        <ScatterChart data={validData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
          <XAxis 
            type="number" 
            dataKey="x" 
            name={xAxisLabel}
            stroke="#6B7280"
            fontSize={12}
          />
          <YAxis 
            type="number" 
            dataKey="y" 
            name={yAxisLabel}
            stroke="#6B7280"
            fontSize={12}
          />
          <Tooltip cursor={{ strokeDasharray: '3 3' }} />
          <Scatter 
            name="数据点" 
            dataKey="y" 
            fill="#3B82F6"
          />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
};