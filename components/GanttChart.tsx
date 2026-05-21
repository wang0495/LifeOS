import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell
} from 'recharts';
import { Task } from '../core/unified/UnifiedDataModel';
import { format, parseISO, addDays } from 'date-fns';

interface GanttChartProps {
  tasks: Task[];
  onTaskClick?: (task: Task) => void;
}

interface GanttDataItem {
  id: string;
  title: string;
  start: number;
  end: number;
  duration: number;
  progress: number;
  status: Task['status'];
  level: number;
  task: Task;
  // 用于甘特图的起始位置占位
  placeholder: number;
}

const GanttChart: React.FC<GanttChartProps> = ({ tasks, onTaskClick }) => {
  // 确保任务有 startDate 和 endDate，否则使用 dueDate
  const ensureTaskDates = (task: Task): Task => {
    if (task.startDate && task.endDate) {
      return task;
    }
    
    const dueDate = task.dueDate ? parseISO(task.dueDate) : new Date();
    const startDate = task.startDate ? parseISO(task.startDate) : addDays(dueDate, -7);
    
    return {
      ...task,
      startDate: startDate.toISOString(),
      endDate: dueDate.toISOString()
    };
  };

  // 将任务转换为甘特图数据格式
  const convertTasksToGanttData = (tasks: Task[]): GanttDataItem[] => {
    // 首先确保所有任务都有日期
    const tasksWithDates = tasks.map(ensureTaskDates);
    
    // 获取所有任务的最早开始时间和最晚结束时间
    const allStartDates = tasksWithDates.map(t => parseISO(t.startDate!));
    const allEndDates = tasksWithDates.map(t => parseISO(t.endDate!));
    
    const minStartDate = Math.min(...allStartDates.map(d => d.getTime()));
    const maxEndDate = Math.max(...allEndDates.map(d => d.getTime()));
    
    // 计算时间范围（毫秒）
    const timeRange = maxEndDate - minStartDate;
    
    // 如果时间范围为0，设置默认范围
    const adjustedTimeRange = timeRange || 7 * 24 * 60 * 60 * 1000;
    
    return tasksWithDates.map(task => {
      const start = parseISO(task.startDate!).getTime();
      const end = parseISO(task.endDate!).getTime();
      const duration = end - start;
      
      // 计算相对位置（0-100）
      const relativeStart = ((start - minStartDate) / adjustedTimeRange) * 100;
      const relativeDuration = (duration / adjustedTimeRange) * 100;
      
      return {
        id: task.id,
        title: task.title,
        start: relativeStart,
        end: relativeStart + relativeDuration,
        duration: relativeDuration,
        progress: task.progress || 0,
        status: task.status,
        level: task.level || 0,
        task,
        // 占位条宽度，用于设置任务条的起始位置
        placeholder: relativeStart
      };
    });
  };

  // 任务颜色映射 - 用于总任务甘特图中区分不同任务
  const taskColorMap = React.useMemo(() => {
    // 定义一组颜色
    const colors = [
      '#3b82f6', // 蓝色
      '#10b981', // 绿色
      '#f59e0b', // 黄色
      '#ef4444', // 红色
      '#8b5cf6', // 紫色
      '#ec4899', // 粉色
      '#06b6d4', // 青色
      '#f97316', // 橙色
      '#6b7280', // 灰色
      '#14b8a6'  // 蓝绿色
    ];
    
    // 为每个任务分配一个颜色，基于任务ID的哈希值
    const map: Record<string, string> = {};
    tasks.forEach((task, index) => {
      // 只给顶级任务分配颜色，子任务使用基于状态的颜色
      if (!task.parentId) {
        map[task.id] = colors[index % colors.length];
      }
    });
    
    return map;
  }, [tasks]);

  // 获取任务的颜色
  const getTaskColor = (task: Task): string => {
    // 对于子任务（有parentId），使用基于状态的颜色
    if (task.parentId) {
      switch (task.status) {
        case 'completed':
          return '#10b981'; // 绿色
        case 'in_progress':
          return '#3b82f6'; // 蓝色
        case 'pending':
          return '#f59e0b'; // 黄色
        case 'cancelled':
          return '#ef4444'; // 红色
        default:
          return '#6b7280'; // 灰色
      }
    }
    
    // 对于顶级任务，使用基于任务ID的颜色（总任务甘特图）或基于状态的颜色（单个任务甘特图）
    if (tasks.length === 1) {
      // 单个任务甘特图，使用基于状态的颜色
      switch (task.status) {
        case 'completed':
          return '#10b981'; // 绿色
        case 'in_progress':
          return '#3b82f6'; // 蓝色
        case 'pending':
          return '#f59e0b'; // 黄色
        case 'cancelled':
          return '#ef4444'; // 红色
        default:
          return '#6b7280'; // 灰色
      }
    }
    
    // 总任务甘特图，使用基于任务ID的颜色
    return taskColorMap[task.id] || '#6b7280';
  };

  // 自定义工具提示
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const task = data.task;
      
      return (
        <div className="bg-white p-4 border border-gray-200 rounded-lg shadow-lg">
          <h4 className="font-semibold text-gray-800">{task.title}</h4>
          <div className="text-sm text-gray-600 mt-1">
            <div>状态: {task.status}</div>
            <div>优先级: {task.priority}</div>
            <div>进度: {task.progress}%</div>
            <div>
              时间: {task.startDate ? format(parseISO(task.startDate), 'yyyy-MM-dd') : '无'} - 
              {task.endDate ? format(parseISO(task.endDate), 'yyyy-MM-dd') : '无'}
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  // 转换数据
  const ganttData = convertTasksToGanttData(tasks);

  // 如果没有数据，显示提示
  if (ganttData.length === 0) {
    return (
      <div className="p-8 bg-gray-50 rounded-lg border border-gray-200">
        <p className="text-gray-500 text-center">没有足够的任务数据生成甘特图</p>
      </div>
    );
  }

  return (
    <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">任务甘特图</h3>
      <div className="h-[400px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            layout="vertical"
            data={ganttData}
            margin={{ top: 20, right: 30, left: 100, bottom: 20 }}
            stackOffset="sign"
          >
            <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
            <XAxis 
              type="number" 
              domain={[0, 100]} 
              tickFormatter={(value) => {
                // 获取所有任务的最早开始时间
                const tasksWithDates = tasks.map(ensureTaskDates);
                const allStartDates = tasksWithDates.map(t => parseISO(t.startDate!));
                const minStartDate = Math.min(...allStartDates.map(d => d.getTime()));
                const allEndDates = tasksWithDates.map(t => parseISO(t.endDate!));
                const maxEndDate = Math.max(...allEndDates.map(d => d.getTime()));
                const timeRange = maxEndDate - minStartDate;
                const adjustedTimeRange = timeRange || 7 * 24 * 60 * 60 * 1000;
                
                const date = new Date(minStartDate + (value / 100) * adjustedTimeRange);
                return format(date, 'MM-dd');
              }}
            />
            <YAxis 
              type="category" 
              dataKey="title" 
              width={100}
              tick={{ fontSize: 12 }}
              tickFormatter={(value, index) => {
                const task = ganttData[index];
                return ' '.repeat(task.level * 4) + value;
              }}
            />
            <Tooltip content={<CustomTooltip />} />
            
            {/* 甘特图实现：使用堆叠条形图 */}
            {/* 1. 透明占位条 - 用于设置任务条的起始位置 */}
            <Bar 
              dataKey="placeholder" 
              stackId="gantt"
              fill="transparent" 
              barSize={20}
              xAxisId={0}
              yAxisId={0}
            />
            
            {/* 2. 任务状态条 - 显示实际任务持续时间，基于起止日期 */}
            <Bar 
              dataKey="duration" 
              stackId="gantt"
              radius={[0, 4, 4, 0]}
              barSize={20}
              xAxisId={0}
              yAxisId={0}
            >
              {ganttData.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={getTaskColor(entry.task)}
                  stroke={entry.level > 0 ? '#e5e7eb' : 'transparent'}
                  strokeWidth={entry.level > 0 ? 2 : 0}
                  onClick={() => {
                    if (onTaskClick) {
                      onTaskClick(entry.task);
                    }
                  }}
                />
              ))}
            </Bar>
            
            {/* 3. 进度条 - 显示已完成部分，使用stackId叠加在任务条上 */}
            {/* 进度条的宽度 = 任务持续时间 * (1 - 完成进度) */}
            <Bar 
              dataKey={(data) => (data.duration * (100 - data.progress)) / 100} 
              stackId="gantt"
              fill="#ffffff" 
              radius={[0, 4, 4, 0]}
              barSize={20}
              xAxisId={0}
              yAxisId={0}
              opacity={0.6}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default GanttChart;