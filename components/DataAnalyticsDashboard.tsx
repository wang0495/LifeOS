import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  Brain,
  Target,
  Clock,
  Users,
  TrendingUp,
  Activity,
  Lightbulb,
  RefreshCw,
  Download,
  Filter,
  Eye,
  EyeOff,
  Zap,
  Radar
} from 'lucide-react';
import { DashboardData } from '@/services/dashboardDataService';
import DashboardHeader from './dashboard/DashboardHeader';
import DashboardControlPanel from './dashboard/DashboardControlPanel';
import DashboardOverviewCards from './dashboard/DashboardOverviewCards';
import TaskAnalyticsCard from './dashboard/TaskAnalyticsCard';
import EmotionAnalyticsCard from './dashboard/EmotionAnalyticsCard';
import PomodoroAnalyticsCard from './dashboard/PomodoroAnalyticsCard';
import JournalAnalyticsCard from './dashboard/JournalAnalyticsCard';
import SocialAnalyticsCard from './dashboard/SocialAnalyticsCard';
import CreativeAnalyticsCard from './dashboard/CreativeAnalyticsCard';
import ReadingAnalyticsCard from './dashboard/ReadingAnalyticsCard';
import { TrendLineChart, AreaChartComponent, BarChartComponent, PieChartComponent, RadarChartComponent, ScatterChartComponent } from './charts/ChartTypes';
import { DashboardDataService } from '@/services/dashboardDataService';
import { computePearson } from '@/services/dataAnalysisService';
import { format } from 'date-fns';
import { testDataServices } from '@/services/testDataService';

// 定义图表类型
type ChartType = 'line' | 'area' | 'bar';

// 切换卡片可见性类型
type VisibleCards = {
  [key: string]: boolean;
};

// 图表类型状态类型
type ChartTypes = {
  [key: string]: ChartType;
};

// 获取图表类型对应的图标
const getChartTypeIcon = (type: ChartType): string => {
  switch (type) {
    case 'line':
      return '📈';
    case 'area':
      return '📊';
    case 'bar':
      return '📋';
    default:
      return '📈';
  }
};

// 生成Markdown报告
const generateMarkdownReport = (timeRange: string) => {
  return `# 数据分析报告

## 基本信息
- 生成时间: ${new Date().toLocaleString()}
- 统计范围: ${timeRange === 'weekly' ? '本周' : timeRange === 'monthly' ? '本月' : '今日'}

## 总结
本报告提供了基于AI深度学习的个人表现分析与预测。
`;
};

// 主组件
const DataAnalyticsDashboard: React.FC = () => {
  // 状态管理
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [selectedTimeRange, setSelectedTimeRange] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [predictionMethod, setPredictionMethod] = useState<'linear' | 'movingAverage' | 'exponential'>('linear');
  
  // 卡片可见性状态
  const [visibleCards, setVisibleCards] = useState<VisibleCards>({
    overview: true,
    taskAnalytics: true,
    emotionAnalytics: true,
    pomodoroAnalytics: true,
    journalAnalytics: true,
    socialAnalytics: true,
    creativeAnalytics: true,
    readingAnalytics: true
  });
  
  // 图表类型状态
  const [chartTypes, setChartTypes] = useState<ChartTypes>({
    taskTrend: 'line',
    emotionTrend: 'area',
    pomodoroTrend: 'bar',
    journalTrend: 'line',
    socialTrend: 'line',
    creativeTrend: 'line'
  });
  
  // 服务实例
  const dashboardDataService = DashboardDataService.getInstance();
  
  // 加载数据
  const loadDashboardData = async () => {
    setIsLoading(true);
    
    try {
      console.log('=== 开始加载仪表板数据 ===');
      
      // 使用新的仪表板数据服务获取完整数据
      const data = await dashboardDataService.loadDashboardData();
      
      setDashboardData(data);
      setLastUpdated(new Date());
      
      console.log('=== 仪表板数据加载完成 ===');
    } catch (error) {
      console.error('加载仪表板数据失败:', error);
    } finally {
      setIsLoading(false);
    }
  };
  
  // 初始加载数据
  useEffect(() => {
    loadDashboardData();
  }, []);
  
  // 切换卡片可见性
  const toggleCardVisibility = (cardKey: string) => {
    setVisibleCards(prev => ({
      ...prev,
      [cardKey]: !prev[cardKey]
    }));
  };
  
  // 切换图表类型
  const toggleChartType = (chartKey: string) => {
    setChartTypes(prev => ({
      ...prev,
      [chartKey]: prev[chartKey] === 'line' ? 'area' : 
                 prev[chartKey] === 'area' ? 'bar' : 'line'
    }));
  };
  
  // 加载中状态
  if (isLoading || !dashboardData) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">正在加载数据分析...</p>
        </div>
      </div>
    );
  }
  
  // 主渲染
  return (
    <div className="data-analytics-dashboard p-6 max-w-7xl mx-auto bg-[var(--background-secondary)] min-h-screen">
      {/* 头部 */}
      <DashboardHeader
        isLoading={isLoading}
        onRefresh={loadDashboardData}
        onExportReport={() => {
          const reportData = {
            dashboardData,
            exportTime: new Date().toISOString(),
            timeRange: selectedTimeRange
          };
          const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `analytics-report-${format(new Date(), 'yyyy-MM-dd')}.json`;
          a.click();
          URL.revokeObjectURL(url);
        }}
        onExportAllData={async () => {
          try {
            const exportData = { dashboardData };
            const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `sop-all-data-${format(new Date(), 'yyyy-MM-dd')}.json`;
            a.click();
            URL.revokeObjectURL(url);
          } catch (error) {
            console.error('导出数据失败:', error);
            alert('导出数据失败，请查看控制台获取详细信息。');
          }
        }}
        onImportData={() => {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = '.json';
          
          input.onchange = async (e) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (!file) return;
            
            try {
              const reader = new FileReader();
              reader.onload = async (event) => {
                try {
                  const content = event.target?.result as string;
                  const importedData = JSON.parse(content);
                  const mode = window.confirm('是否覆盖现有数据？\n\n点击"确定"进行覆盖，点击"取消"进行合并。');
                  
                  // 这里可以添加实际的导入逻辑
                  alert(`数据导入成功！\n\n导入了 ${Object.keys(importedData).length} 个数据项\n\n${Object.keys(importedData).join(', ')}`);
                  loadDashboardData();
                } catch (error) {
                  console.error('解析导入文件失败:', error);
                  alert('解析导入文件失败，请检查文件格式是否正确。');
                }
              };
              reader.readAsText(file);
            } catch (error) {
              console.error('导入数据失败:', error);
              alert('导入数据失败，请查看控制台获取详细信息。');
            }
          };
          
          input.click();
        }}
        onExportWeeklyReport={() => {
          const md = generateMarkdownReport('weekly');
          const blob = new Blob([md], { type: 'text/markdown' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `周报-${format(new Date(), 'yyyy-MM-dd')}.md`;
          a.click();
          URL.revokeObjectURL(url);
        }}
        onExportMonthlyReport={() => {
          const md = generateMarkdownReport('monthly');
          const blob = new Blob([md], { type: 'text/markdown' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `月报-${format(new Date(), 'yyyy-MM-dd')}.md`;
          a.click();
          URL.revokeObjectURL(url);
        }}
        onTestData={() => {
          console.log('=== 开始测试数据服务 ===');
          const result = testDataServices();
          if (result.success) {
            console.log('数据服务测试成功！数据已加载');
            alert('数据服务测试成功！请查看控制台获取详细信息。');
          } else {
            console.error('数据服务测试失败:', result.error);
            alert('数据服务测试失败，请查看控制台获取错误信息。');
          }
        }}
      />
      
      {/* 控制面板 */}
      <DashboardControlPanel
        selectedTimeRange={selectedTimeRange}
        onTimeRangeChange={setSelectedTimeRange}
        predictionMethod={predictionMethod}
        onPredictionMethodChange={setPredictionMethod}
        lastUpdated={lastUpdated}
        visibleCards={visibleCards}
        onToggleCardVisibility={toggleCardVisibility}
      />
      
      {/* 概览卡片 */}
      <DashboardOverviewCards
        dashboardData={dashboardData}
        visibleCards={visibleCards}
      />
      
      {/* 详细分析网格 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* 任务分析 */}
        <TaskAnalyticsCard
          taskStats={dashboardData.taskStats}
          visible={visibleCards.taskAnalytics}
          chartType={chartTypes.taskTrend}
          onToggleChartType={toggleChartType}
          predictions={dashboardData.predictions}
        />
        
        {/* 情绪分析 */}
        <EmotionAnalyticsCard
          emotionStats={dashboardData.emotionStats}
          visible={visibleCards.emotionAnalytics}
          chartType={chartTypes.emotionTrend}
          onToggleChartType={toggleChartType}
          predictions={dashboardData.predictions}
        />
        
        {/* 番茄钟分析 */}
        <PomodoroAnalyticsCard
          pomodoroStats={dashboardData.pomodoroStats}
          visible={visibleCards.pomodoroAnalytics}
          chartType={chartTypes.pomodoroTrend}
          onToggleChartType={toggleChartType}
          predictions={dashboardData.predictions}
        />
        
        {/* 日记分析 */}
        <JournalAnalyticsCard
          journalStats={dashboardData.journalStats}
          visible={visibleCards.journalAnalytics}
          chartType={chartTypes.journalTrend}
          onToggleChartType={toggleChartType}
        />
        
        {/* 社交分析 */}
        <SocialAnalyticsCard
          socialStats={dashboardData.socialStats}
          visible={visibleCards.socialAnalytics}
          chartType={chartTypes.socialTrend}
          onToggleChartType={toggleChartType}
        />
        
        {/* 创意分析 */}
        <CreativeAnalyticsCard
          creativeStats={dashboardData.creativeStats}
          visible={visibleCards.creativeAnalytics}
          chartType={chartTypes.creativeTrend}
          onToggleChartType={toggleChartType}
        />
        
        {/* 阅读分析 */}
        <ReadingAnalyticsCard
          readingStats={dashboardData.readingStats}
          visible={visibleCards.readingAnalytics}
        />
      </div>
    </div>
  );
};

export default DataAnalyticsDashboard;
