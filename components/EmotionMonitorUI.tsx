import React, { useState, useEffect } from 'react';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import { getData, saveData } from '../features/social/utils/DataStoreAccess';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import ResetButton from './common/ResetButton';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface EmotionRecord {
  id: string;
  emotion: string;
  intensity: number;
  trigger: string;
  note: string;
  timestamp: number;
  physicalSymptoms: string[];
  behavioralChanges: string[];
  copingStrategies: string[];
  tags: string[];
  location: string;
  weather: string;
  socialContext: string;
  physicalState: string;
}

interface EmotionStats {
  totalRecords: number;
  averageIntensity: number;
  mostFrequentEmotion: string;
  emotionDistribution: Record<string, number>;
  weeklyTrend: number[];
  monthlyTrend: number[];
  triggers: Record<string, number>;
  patterns: {
    time: Record<string, number>;
    location: Record<string, number>;
    weather: Record<string, number>;
    social: Record<string, number>;
  };
}

interface EmotionFormData {
  emotion: string;
  intensity: number;
  trigger: string;
  note: string;
  physicalSymptoms: string[];
  behavioralChanges: string[];
  copingStrategies: string[];
  tags: string | string[];
  location: string;
  weather: string;
  socialContext: string;
  physicalState: string;
}

const emotionTypes = [
  { name: '快乐', icon: '😊', color: '#FFD700', description: '愉悦、满足、幸福' },
  { name: '悲伤', icon: '😢', color: '#4169E1', description: '失落、沮丧、难过' },
  { name: '愤怒', icon: '😠', color: '#DC143C', description: '生气、恼怒、愤慨' },
  { name: '焦虑', icon: '😰', color: '#FF8C00', description: '紧张、担忧、不安' },
  { name: '恐惧', icon: '😨', color: '#8B0000', description: '害怕、惊恐、畏惧' },
  { name: '惊讶', icon: '😲', color: '#9370DB', description: '意外、震惊、诧异' },
  { name: '厌恶', icon: '🤢', color: '#556B2F', description: '反感、恶心、厌恶' },
  { name: '期待', icon: '🤗', color: '#FF69B4', description: '期待、希望、向往' },
  { name: '信任', icon: '🤝', color: '#32CD32', description: '信任、信赖、依靠' },
  { name: '平静', icon: '😌', color: '#87CEEB', description: '平静、安宁、放松' },
  { name: '兴奋', icon: '🤩', color: '#FF4500', description: '兴奋、激动、热情' },
  { name: '困惑', icon: '🤔', color: '#DDA0DD', description: '困惑、迷茫、不解' }
];

const physicalSymptomsOptions = [
  '头痛', '肌肉紧张', '疲劳', '失眠', '食欲变化', '心跳加速', 
  '出汗', '胃部不适', '呼吸急促', '手抖', '其他', '无'
];

const behavioralChangesOptions = [
  '说话方式改变', '活动减少', '社交回避', '饮食习惯改变', '睡眠模式改变',
  '工作效率变化', '冲动行为', '回避行为', '寻求支持', '独处增多', '其他', '无'
];

const copingStrategiesOptions = [
  '深呼吸', '运动', '冥想', '写日记', '与朋友交谈', '听音乐',
  '看电影', '散步', '购物', '美食', '睡眠', '专业咨询', '其他', '无'
];

const EmotionMonitorUI: React.FC = () => {
  const [records, setRecords] = useState<EmotionRecord[]>([]);
  const [stats, setStats] = useState<EmotionStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingRecord, setEditingRecord] = useState<EmotionRecord | null>(null);
  
  // 快速表单数据状态
  const [quickFormData, setQuickFormData] = useState<EmotionFormData>({
    emotion: '',
    intensity: 5,
    trigger: '',
    note: '',
    location: '家里',
    weather: '晴朗',
    socialContext: '独处',
    physicalState: '正常',
    physicalSymptoms: [],
    behavioralChanges: [],
    copingStrategies: [],
    tags: []
  });
  const [filter, setFilter] = useState({
    emotion: '',
    dateRange: 'week',
    intensity: 0,
    location: '',
    weather: ''
  });

  useEffect(() => {
    loadEmotionData();
  }, []);

  useEffect(() => {
    if (records.length > 0) {
      calculateStats();
    }
  }, [records]);

  // 监听来自 PageAIAssistant 的自定义事件
  useEffect(() => {
    // 处理打开情绪记录器
    const handleOpenEmotionRecorder = () => {
      setShowForm(true);
      setEditingRecord(null);
      setQuickFormData({
        emotion: '',
        intensity: 5,
        trigger: '',
        note: '',
        location: '家里',
        weather: '晴朗',
        socialContext: '独处',
        physicalState: '正常',
        physicalSymptoms: [],
        behavioralChanges: [],
        copingStrategies: [],
        tags: []
      });
    };

    // 处理查看情绪趋势
    const handleViewEmotionTrends = () => {
      // 这里可以滚动到趋势图表部分或显示趋势面板
      console.log('显示情绪趋势');
    };

    // 处理查看情绪分析
    const handleViewEmotionAnalysis = () => {
      // 这里可以显示情绪分析面板
      console.log('显示情绪分析:', stats);
    };

    // 处理记录当前情绪
    const handleRecordCurrentEmotion = () => {
      setShowForm(true);
      setEditingRecord(null);
      // 可以预设当前时间和情绪
      const now = new Date();
      setQuickFormData({
        emotion: '',
        intensity: 5,
        trigger: '',
        note: '',
        location: '家里',
        weather: '晴朗',
        socialContext: '独处',
        physicalState: '正常',
        physicalSymptoms: [],
        behavioralChanges: [],
        copingStrategies: [],
        tags: []
      });
    };

    // 添加事件监听器
    window.addEventListener('openEmotionRecorder', handleOpenEmotionRecorder);
    window.addEventListener('viewEmotionTrends', handleViewEmotionTrends);
    window.addEventListener('viewEmotionAnalysis', handleViewEmotionAnalysis);
    window.addEventListener('recordCurrentEmotion', handleRecordCurrentEmotion);

    // 清理函数
    return () => {
      window.removeEventListener('openEmotionRecorder', handleOpenEmotionRecorder);
      window.removeEventListener('viewEmotionTrends', handleViewEmotionTrends);
      window.removeEventListener('viewEmotionAnalysis', handleViewEmotionAnalysis);
      window.removeEventListener('recordCurrentEmotion', handleRecordCurrentEmotion);
    };
  }, [setShowForm, setEditingRecord, setQuickFormData, stats]);

  const loadEmotionData = async () => {
    try {
      setLoading(true);
      console.log('🔄 开始加载情绪数据...');
      
      // 使用DataStoreCenter加载数据
      console.log('📥 从DataStoreCenter加载数据...');
      const storedData = await getData('EmotionMonitor', 'records', []);
      
      console.log('📊 原始存储数据:', storedData);
      
      // 确保数据格式正确
      const validRecords = Array.isArray(storedData) ? storedData.filter(record => 
        record && record.id && record.emotion && record.timestamp
      ) : [];
      
      setRecords(validRecords);
      console.log(`✅ 从DataStoreCenter成功加载了 ${validRecords.length} 条情绪记录`);
      
      setLoading(false);
      console.log('🎉 情绪数据加载完成');
    } catch (error) {
      console.error('❌ 加载情绪数据失败:', error);
      
      // 如果DataStoreCenter不可用，使用空数据
      setRecords([]);
      setLoading(false);
      console.log('🔄 DataStoreCenter不可用，使用空数据');
    }
  };

  const calculateStats = () => {
    if (records.length === 0) {
      const emptyStats: EmotionStats = {
        totalRecords: 0,
        averageIntensity: 0,
        mostFrequentEmotion: '无',
        emotionDistribution: {},
        weeklyTrend: [0, 0, 0, 0, 0, 0, 0],
        monthlyTrend: [0, 0, 0, 0, 0, 0],
        triggers: {},
        patterns: {
          time: {},
          location: {},
          weather: {},
          social: {}
        }
      };
      setStats(emptyStats);
      return;
    }

    const totalRecords = records.length;
    const averageIntensity = records.reduce((sum, record) => sum + record.intensity, 0) / totalRecords;
    
    // 情绪分布
    const emotionDistribution: Record<string, number> = {};
    records.forEach(record => {
      emotionDistribution[record.emotion] = (emotionDistribution[record.emotion] || 0) + 1;
    });
    
    const mostFrequentEmotion = Object.entries(emotionDistribution)
      .sort(([,a], [,b]) => b - a)[0]?.[0] || '无';
    
    // 触发因素统计
    const triggers: Record<string, number> = {};
    records.forEach(record => {
      if (record.trigger) {
        triggers[record.trigger] = (triggers[record.trigger] || 0) + 1;
      }
    });

    // 时间模式
    const timePatterns: Record<string, number> = {};
    records.forEach(record => {
      const hour = new Date(record.timestamp).getHours();
      const timeSlot = hour < 6 ? '凌晨' : hour < 12 ? '上午' : hour < 18 ? '下午' : '晚上';
      timePatterns[timeSlot] = (timePatterns[timeSlot] || 0) + 1;
    });

    // 计算周趋势 - 从实际记录中计算
    const weeklyTrend = [0, 0, 0, 0, 0, 0, 0]; // 周一到周日
    records.forEach(record => {
      const dayOfWeek = new Date(record.timestamp).getDay();
      const adjustedDay = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // 调整为周一开始
      weeklyTrend[adjustedDay]++;
    });

    // 计算月趋势 - 从实际记录中计算最近6个月
    const monthlyTrend = [0, 0, 0, 0, 0, 0]; // 最近6个月
    const now = new Date();
    records.forEach(record => {
      const recordDate = new Date(record.timestamp);
      const monthsDiff = (now.getFullYear() - recordDate.getFullYear()) * 12 + 
                         (now.getMonth() - recordDate.getMonth());
      if (monthsDiff >= 0 && monthsDiff < 6) {
        monthlyTrend[5 - monthsDiff]++;
      }
    });

    // 计算位置分布
    const locationPatterns: Record<string, number> = {};
    records.forEach(record => {
      if (record.location) {
        locationPatterns[record.location] = (locationPatterns[record.location] || 0) + 1;
      }
    });

    // 计算天气分布
    const weatherPatterns: Record<string, number> = {};
    records.forEach(record => {
      if (record.weather) {
        weatherPatterns[record.weather] = (weatherPatterns[record.weather] || 0) + 1;
      }
    });

    // 计算社交情境分布
    const socialPatterns: Record<string, number> = {};
    records.forEach(record => {
      if (record.socialContext) {
        socialPatterns[record.socialContext] = (socialPatterns[record.socialContext] || 0) + 1;
      }
    });

    const newStats: EmotionStats = {
      totalRecords,
      averageIntensity: Math.round(averageIntensity * 10) / 10,
      mostFrequentEmotion,
      emotionDistribution,
      weeklyTrend,
      monthlyTrend,
      triggers,
      patterns: {
        time: timePatterns,
        location: locationPatterns,
        weather: weatherPatterns,
        social: socialPatterns
      }
    };

    setStats(newStats);
  };

  // 保存数据到DataStoreCenter
  const saveRecordsToStorage = async (newRecords: EmotionRecord[]) => {
    try {
      await saveData('EmotionMonitor', 'records', newRecords);
      console.log('情绪记录已保存到DataStoreCenter');
    } catch (error) {
      console.error('保存情绪记录失败:', error);
    }
  };

  const handleAddRecord = async (record: EmotionRecord) => {
    const newRecords = [record, ...records];
    setRecords(newRecords);
    setShowForm(false);
    
    // 异步保存到DataStoreCenter
    await saveRecordsToStorage(newRecords);
  };

  const handleEditRecord = async (record: EmotionRecord) => {
    const newRecords = records.map(r => r.id === record.id ? record : r);
    setRecords(newRecords);
    setEditingRecord(null);
    
    // 异步保存到DataStoreCenter
    await saveRecordsToStorage(newRecords);
  };

  const handleDeleteRecord = async (id: string) => {
    const newRecords = records.filter(r => r.id !== id);
    setRecords(newRecords);
    
    // 异步保存到DataStoreCenter
    await saveRecordsToStorage(newRecords);
  };

  // 快速表单提交处理
  const handleQuickSubmit = async () => {
    if (!quickFormData.emotion) {
      alert('请选择情绪类型');
      return;
    }

    const newRecord: EmotionRecord = {
      id: Date.now().toString(),
      ...quickFormData,
      timestamp: Date.now(),
      physicalSymptoms: quickFormData.physicalSymptoms,
      behavioralChanges: quickFormData.behavioralChanges,
      copingStrategies: quickFormData.copingStrategies,
      tags: Array.isArray(quickFormData.tags) ? quickFormData.tags : quickFormData.tags.split(',').map(t => t.trim()).filter(Boolean)
    };

    const newRecords = [newRecord, ...records];
    setRecords(newRecords);
    resetQuickForm();
    
    // 异步保存到DataStoreCenter
    await saveRecordsToStorage(newRecords);
  };

  // 重置快速表单
  const resetQuickForm = () => {
    setQuickFormData({
      emotion: '',
      intensity: 5,
      trigger: '',
      note: '',
      location: '家里',
      weather: '晴朗',
      socialContext: '独处',
      physicalState: '正常',
      physicalSymptoms: [],
      behavioralChanges: [],
      copingStrategies: [],
      tags: []
    });
  };

  // 重置所有数据
  const resetAllData = async () => {
    try {
      // 重置状态
      setRecords([]);
      setStats(null);
      resetQuickForm();
      setFilter({
        emotion: '',
        dateRange: 'week',
        intensity: 0,
        location: '',
        weather: ''
      });
      
      // 清除本地存储
      await saveData('EmotionMonitor', 'records', []);
      console.log('所有情绪数据已重置');
    } catch (error) {
      console.error('重置情绪数据失败:', error);
      throw error;
    }
  };

  const filteredRecords = records.filter(record => {
    if (filter.emotion && record.emotion !== filter.emotion) return false;
    if (filter.intensity && record.intensity < filter.intensity) return false;
    if (filter.location && record.location !== filter.location) return false;
    if (filter.weather && record.weather !== filter.weather) return false;
    
    const now = Date.now();
    const recordDate = record.timestamp;
    const timeDiff = now - recordDate;
    
    switch (filter.dateRange) {
      case 'day':
        return timeDiff < 86400000;
      case 'week':
        return timeDiff < 604800000;
      case 'month':
        return timeDiff < 2592000000;
      default:
        return true;
    }
  });

  // 计算最近一周的情绪记录数
  const getRecentWeekData = () => {
    const now = new Date();
    const weekData = [];
    const labels = [];
    
    // 获取最近7天的日期
    for (let i = 6; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      
      // 计算这一天的记录数 - 使用筛选后的数据
      const dayRecords = filteredRecords.filter(record => {
        const recordDate = new Date(record.timestamp);
        return recordDate >= date && recordDate < nextDate;
      });
      
      // 格式化日期为 MM/DD
      const formattedDate = `${date.getMonth() + 1}/${date.getDate()}`;
      labels.push(formattedDate);
      weekData.push(dayRecords.length);
    }
    
    return { labels, data: weekData };
  };
  
  // 计算最近一周的情绪强度趋势
  const getRecentWeekIntensityData = () => {
    const now = new Date();
    const intensityData = [];
    const labels = [];
    
    // 获取最近7天的日期
    for (let i = 6; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      
      // 计算这一天的平均强度 - 使用筛选后的数据
      const dayRecords = filteredRecords.filter(record => {
        const recordDate = new Date(record.timestamp);
        return recordDate >= date && recordDate < nextDate;
      });
      
      // 格式化日期为 MM/DD
      const formattedDate = `${date.getMonth() + 1}/${date.getDate()}`;
      labels.push(formattedDate);
      
      // 计算平均强度，如果没有记录则为0
      if (dayRecords.length > 0) {
        const avgIntensity = dayRecords.reduce((sum, record) => sum + record.intensity, 0) / dayRecords.length;
        intensityData.push(Math.round(avgIntensity * 10) / 10);
      } else {
        intensityData.push(0);
      }
    }
    
    return { labels, data: intensityData };
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
      },
    },
  };

  // 确保stats始终有值
  const safeStats = stats || {
    totalRecords: 0,
    averageIntensity: 0,
    mostFrequentEmotion: '无',
    emotionDistribution: {},
    weeklyTrend: [0, 0, 0, 0, 0, 0, 0],
    monthlyTrend: [0, 0, 0, 0, 0, 0],
    triggers: {},
    patterns: {
      time: {},
      location: {},
      weather: {},
      social: {}
    }
  };

  const emotionDistributionData = {
    labels: Object.keys(safeStats.emotionDistribution),
    datasets: [{
      data: Object.values(safeStats.emotionDistribution),
      backgroundColor: Object.keys(safeStats.emotionDistribution).map(emotion => 
        emotionTypes.find(e => e.name === emotion)?.color || '#ccc'
      ),
    }],
  };

  // 计算基于筛选数据的情绪分布
  const getFilteredEmotionDistribution = () => {
    const emotionDistribution: Record<string, number> = {};
    // 限制处理的数据量，防止性能问题
    const maxRecords = 1000;
    const recordsToProcess = filteredRecords.slice(0, maxRecords);
    
    recordsToProcess.forEach(record => {
      emotionDistribution[record.emotion] = (emotionDistribution[record.emotion] || 0) + 1;
    });
    return emotionDistribution;
  };

  const filteredEmotionDistributionData = {
    labels: Object.keys(getFilteredEmotionDistribution()),
    datasets: [{
      data: Object.values(getFilteredEmotionDistribution()),
      backgroundColor: Object.keys(getFilteredEmotionDistribution()).map(emotion => 
        emotionTypes.find(e => e.name === emotion)?.color || '#ccc'
      ),
    }],
  };

  // 修改为最近一周的情绪记录数
  const recentWeekData = getRecentWeekData();
  const weeklyTrendData = {
    labels: recentWeekData.labels,
    datasets: [{
      label: '情绪记录数',
      data: recentWeekData.data,
      borderColor: '#3b82f6',
      backgroundColor: 'rgba(59, 130, 246, 0.1)',
      fill: true,
    }],
  };

  // 修改为最近一周的情绪强度趋势（折线图）
  const recentWeekIntensityData = getRecentWeekIntensityData();
  const intensityTrendData = {
    labels: recentWeekIntensityData.labels,
    datasets: [{
      label: '平均情绪强度',
      data: recentWeekIntensityData.data,
      borderColor: '#ef4444',
      backgroundColor: 'rgba(239, 68, 68, 0.1)',
      fill: false,
      tension: 0.3, // 添加曲线平滑度
    }],
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner">🧠</div>
        <p>正在加载情绪数据...</p>
      </div>
    );
  }

  return (
    <div className="emotion-monitor-container">
      <style>{`
        .emotion-monitor-container {
          padding: 1.5rem;
          max-width: 1200px;
          margin: 0 auto;
        }
        
        .emotion-monitor-header {
          text-align: center;
          margin-bottom: 2rem;
        }
        
        .emotion-monitor-header h2 {
          font-size: 2rem;
          font-weight: 700;
          color: #1F2937;
          margin-bottom: 0.5rem;
        }
        
        .emotion-monitor-header p {
          font-size: 1rem;
          color: #6B7280;
        }
        
        .stats-overview {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1rem;
          margin-bottom: 2rem;
        }
        
        .stat-card {
          background: #FFFFFF;
          border: 1px solid #E5E7EB;
          border-radius: 0.75rem;
          padding: 1.5rem;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
          display: flex;
          align-items: center;
          gap: 1rem;
        }
        
        .stat-icon {
          font-size: 2rem;
        }
        
        .stat-content h3 {
          font-size: 0.875rem;
          color: #6B7280;
          margin-bottom: 0.25rem;
        }
        
        .stat-value {
          font-size: 1.5rem;
          font-weight: 700;
          color: #1F2937;
        }
        
        .control-panel {
          background: #F9FAFB;
          border: 1px solid #E5E7EB;
          border-radius: 0.75rem;
          padding: 1.5rem;
          margin-bottom: 2rem;
        }
        
        .control-group {
          margin-bottom: 1rem;
        }
        
        .add-record-btn {
          background: #3B82F6;
          color: white;
          border: none;
          padding: 0.75rem 1.5rem;
          border-radius: 0.5rem;
          font-size: 0.875rem;
          font-weight: 500;
          cursor: pointer;
          transition: background-color 0.2s;
        }
        
        .add-record-btn:hover {
          background: #2563EB;
        }
        
        .filter-group {
          display: flex;
          align-items: center;
          gap: 1rem;
          flex-wrap: wrap;
        }
        
        .filter-select {
          padding: 0.5rem;
          border: 1px solid #D1D5DB;
          border-radius: 0.375rem;
          background: white;
          font-size: 0.875rem;
          color: black;
        }
        
        .intensity-slider {
          flex: 1;
          min-width: 150px;
        }
        
        .intensity-label {
          font-size: 0.875rem;
          color: #6B7280;
          min-width: 80px;
        }
        
        .records-container {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }
        
        .emotion-record-card {
          background: #FFFFFF;
          border: 1px solid #E5E7EB;
          border-radius: 0.75rem;
          padding: 1.5rem;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
          transition: box-shadow 0.2s;
          margin-bottom: 1rem;
        }
        
        .emotion-record-card:hover {
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        }
        
        .record-time-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1rem;
          padding-bottom: 0.75rem;
          border-bottom: 1px solid #F3F4F6;
        }
        
        .record-date {
          font-size: 0.875rem;
          font-weight: 600;
          color: #374151;
        }
        
        .record-time {
          font-size: 0.75rem;
          color: #6B7280;
          background: #F3F4F6;
          padding: 0.25rem 0.5rem;
          border-radius: 0.25rem;
        }
        
        .record-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 1rem;
        }
        
        .emotion-info {
          display: flex;
          align-items: center;
          gap: 1rem;
        }
        
        .emotion-icon {
          font-size: 2rem;
          width: 3rem;
          height: 3rem;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          background: #F3F4F6;
        }
        
        .emotion-details h4 {
          font-size: 1.125rem;
          font-weight: 600;
          color: #1F2937;
          margin-bottom: 0.25rem;
        }
        
        .emotion-intensity {
          font-size: 0.875rem;
          color: #6B7280;
        }
        
        .record-actions {
          display: flex;
          gap: 0.5rem;
        }
        
        .edit-btn, .delete-btn {
          background: none;
          border: 1px solid #D1D5DB;
          border-radius: 0.375rem;
          padding: 0.5rem;
          cursor: pointer;
          font-size: 0.875rem;
          transition: all 0.2s;
        }
        
        .edit-btn:hover {
          background: #3B82F6;
          color: white;
          border-color: #3B82F6;
        }
        
        .delete-btn:hover {
          background: #EF4444;
          color: white;
          border-color: #EF4444;
        }
        
        .record-content {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        
        .intensity-bar {
          display: flex;
          align-items: center;
          gap: 1rem;
        }
        
        .intensity-label {
          font-size: 0.875rem;
          font-weight: 500;
          color: #374151;
          min-width: 40px;
        }
        
        .intensity-progress {
          flex: 1;
          height: 8px;
          background: #F3F4F6;
          border-radius: 4px;
          overflow: hidden;
        }
        
        .intensity-fill {
          height: 100%;
          background: linear-gradient(90deg, #10B981, #059669);
          transition: width 0.3s ease;
        }
        
        .intensity-value {
          font-size: 0.875rem;
          font-weight: 600;
          color: #374151;
          min-width: 40px;
        }
        
        .record-field {
          font-size: 0.875rem;
          line-height: 1.5;
        }
        
        .record-field strong {
          color: #374151;
          margin-right: 0.5rem;
        }
        
        .record-context {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: 0.75rem;
          margin-top: 0.5rem;
        }
        
        .context-item {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.875rem;
          color: #6B7280;
        }
        
        .context-label {
          font-size: 1rem;
        }
        
        .record-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          margin-top: 0.5rem;
        }
        
        .tag {
          background: #E5E7EB;
          color: #374151;
          padding: 0.25rem 0.5rem;
          border-radius: 0.25rem;
          font-size: 0.75rem;
          font-weight: 500;
        }

        /* 快速情绪记录表单样式 */
        .quick-emotion-form {
          background: #F9FAFB;
          border: 1px solid #E5E7EB;
          border-radius: 0.75rem;
          padding: 1.5rem;
          margin-bottom: 1.5rem;
        }

        .quick-emotion-form .form-group {
          margin-bottom: 1.5rem;
        }

        .quick-emotion-form .form-label {
          display: block;
          font-weight: 600;
          color: #374151;
          margin-bottom: 0.5rem;
        }

        .quick-emotion-form .emotion-selector {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
          gap: 0.75rem;
        }

        .quick-emotion-form .emotion-option {
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 1rem;
          border: 2px solid #E5E7EB;
          border-radius: 0.5rem;
          background: white;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .quick-emotion-form .emotion-option:hover {
          border-color: #3B82F6;
          background: #F0F9FF;
        }

        .quick-emotion-form .emotion-option.selected {
          border-color: #3B82F6;
          background: #3B82F6;
          color: white;
        }

        .quick-emotion-form .emotion-icon {
          font-size: 1.5rem;
          margin-bottom: 0.25rem;
        }

        .quick-emotion-form .emotion-name {
          font-size: 0.875rem;
          font-weight: 500;
        }

        .quick-emotion-form .form-row {
          display: grid;
          grid-template-columns: 1fr 2fr;
          gap: 1.5rem;
        }

        .quick-emotion-form .form-input,
        .quick-emotion-form .form-textarea,
        .quick-emotion-form .form-select {
          width: 100%;
          padding: 0.75rem;
          border: 1px solid #D1D5DB;
          border-radius: 0.375rem;
          font-size: 0.875rem;
          transition: border-color 0.2s ease;
        }

        .quick-emotion-form .form-input:focus,
        .quick-emotion-form .form-textarea:focus,
        .quick-emotion-form .form-select:focus {
          outline: none;
          border-color: #3B82F6;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
        }

        .quick-emotion-form .intensity-range {
          width: 100%;
          margin-top: 0.5rem;
        }

        .quick-emotion-form .form-actions {
          display: flex;
          gap: 1rem;
          margin-top: 1.5rem;
        }

        .quick-emotion-form .action-button {
          padding: 0.75rem 1.5rem;
          border-radius: 0.375rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s ease;
          border: none;
        }

        .quick-emotion-form .action-button.primary {
          background: #3B82F6;
          color: white;
        }

        .quick-emotion-form .action-button.primary:hover {
          background: #2563EB;
        }

        .quick-emotion-form .action-button.primary:disabled {
          background: #9CA3AF;
          cursor: not-allowed;
        }

        .quick-emotion-form .action-button.secondary {
          background: #6B7280;
          color: white;
        }

        .quick-emotion-form .action-button.secondary:hover {
          background: #4B5563;
        }
        
        .loading-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 3rem;
          color: #6B7280;
        }
        
        .loading-spinner {
          font-size: 3rem;
          margin-bottom: 1rem;
          animation: spin 1s linear infinite;
        }
        
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
      
      <div className="emotion-monitor-header">
        <h2>情绪监测中心</h2>
        <p>记录和分析您的情绪变化，获得个性化的情绪管理建议</p>
      </div>

      {/* 统计概览 */}
      {stats && (
        <div className="stats-overview">
          <div className="stat-card">
            <div className="stat-icon">📊</div>
            <div className="stat-content">
              <h3>总记录数</h3>
              <p className="stat-value">{stats.totalRecords}</p>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">💝</div>
            <div className="stat-content">
              <h3>平均强度</h3>
              <p className="stat-value">{stats.averageIntensity}/10</p>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">🎯</div>
            <div className="stat-content">
              <h3>最常见情绪</h3>
              <p className="stat-value">{stats.mostFrequentEmotion}</p>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">⚡</div>
            <div className="stat-content">
              <h3>本周记录</h3>
              <p className="stat-value">{stats.weeklyTrend.reduce((a, b) => a + b, 0)}</p>
            </div>
          </div>
        </div>
      )}

      {/* 控制面板 */}
      <div className="control-panel">
        <div className="control-group" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ marginBottom: '1rem', color: '#1F2937' }}>📝 快速记录情绪</h3>
          <ResetButton
            onReset={resetAllData}
            confirmMessage="确定要重置所有情绪数据吗？此操作不可撤销。"
            successMessage="情绪数据重置成功"
            errorMessage="情绪数据重置失败"
            className="ml-auto"
          />
        </div>
        
        {/* 快速情绪记录表单 */}
        <div className="quick-emotion-form">
          <div className="form-group">
            <label className="form-label">情绪类型 *</label>
            <div className="emotion-selector">
              {emotionTypes.map(emotion => (
                <button
                  key={emotion.name}
                  type="button"
                  onClick={() => setQuickFormData(prev => ({ ...prev, emotion: emotion.name }))}
                  className={`emotion-option ${quickFormData.emotion === emotion.name ? 'selected' : ''}`}
                >
                  <span className="emotion-icon">{emotion.icon}</span>
                  <span className="emotion-name">{emotion.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">强度: {quickFormData.intensity}/10</label>
              <input
                type="range"
                min="1"
                max="10"
                value={quickFormData.intensity}
                onChange={(e) => setQuickFormData(prev => ({ ...prev, intensity: parseInt(e.target.value) }))}
                className="intensity-range"
              />
            </div>
            
            <div className="form-group">
              <label className="form-label">触发因素</label>
              <input
                type="text"
                value={quickFormData.trigger}
                onChange={(e) => setQuickFormData(prev => ({ ...prev, trigger: e.target.value }))}
                placeholder="是什么引发了这种情绪？"
                className="form-input"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">详细描述</label>
            <textarea
              value={quickFormData.note}
              onChange={(e) => setQuickFormData(prev => ({ ...prev, note: e.target.value }))}
              placeholder="详细描述您的感受和想法..."
              className="form-textarea"
              rows={3}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">位置</label>
              <select
                value={quickFormData.location}
                onChange={(e) => setQuickFormData(prev => ({ ...prev, location: e.target.value }))}
                className="form-select"
              >
                <option value="办公室">办公室</option>
                <option value="家里">家里</option>
                <option value="户外">户外</option>
                <option value="通勤路上">通勤路上</option>
                <option value="其他">其他</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">天气</label>
              <select
                value={quickFormData.weather}
                onChange={(e) => setQuickFormData(prev => ({ ...prev, weather: e.target.value }))}
                className="form-select"
              >
                <option value="晴朗">晴朗</option>
                <option value="阴天">阴天</option>
                <option value="雨天">雨天</option>
                <option value="雪天">雪天</option>
                <option value="雾天">雾天</option>
              </select>
            </div>
          </div>

          <div className="form-actions">
            <button 
              type="button" 
              onClick={handleQuickSubmit}
              className="action-button primary"
              style={{ marginRight: '1rem' }}
              disabled={!quickFormData.emotion}
            >
              💾 保存记录
            </button>
            <button 
              type="button" 
              onClick={resetQuickForm}
              className="action-button secondary"
            >
              🔄 重置
            </button>
          </div>
        </div>
      </div>

      {/* 筛选记录卡片 */}
      <div className="control-panel" style={{ marginTop: '1.5rem' }}>
        <div className="control-group">
          <h4 style={{ marginBottom: '1rem', color: '#374151' }}>🔍 筛选记录</h4>
        </div>
        
        <div className="filter-group">
          <select 
            value={filter.emotion} 
            onChange={(e) => setFilter(prev => ({ ...prev, emotion: e.target.value }))}
            className="filter-select"
          >
            <option value="">所有情绪</option>
            {emotionTypes.map(emotion => (
              <option key={emotion.name} value={emotion.name}>{emotion.icon} {emotion.name}</option>
            ))}
          </select>
          
          <select 
            value={filter.dateRange} 
            onChange={(e) => setFilter(prev => ({ ...prev, dateRange: e.target.value }))}
            className="filter-select"
          >
            <option value="day">今天</option>
            <option value="week">本周</option>
            <option value="month">本月</option>
            <option value="all">全部</option>
          </select>
          
          <input
            type="range"
            min="0"
            max="10"
            value={filter.intensity}
            onChange={(e) => setFilter(prev => ({ ...prev, intensity: parseInt(e.target.value) }))}
            className="intensity-slider"
          />
          <span className="intensity-label">强度 ≥ {filter.intensity}</span>
        </div>
      </div>

      {/* 图表分析 */}
      <div className="charts-section">
        <div className="chart-container">
          <h3>情绪分布</h3>
          <div className="chart-wrapper">
            <Doughnut data={filteredEmotionDistributionData} options={chartOptions} />
          </div>
        </div>
        
        <div className="chart-container">
          <h3>强度趋势</h3>
          <div className="chart-wrapper">
            <Line data={intensityTrendData} options={chartOptions} />
          </div>
        </div>
        
        <div className="chart-container">
          <h3>周趋势</h3>
          <div className="chart-wrapper">
            <Line data={weeklyTrendData} options={chartOptions} />
          </div>
        </div>
      </div>

      {/* 情绪记录列表 */}
      <div className="records-section">
        <h3>情绪记录</h3>
        <div className="records-list">
          {filteredRecords
            .sort((a, b) => b.timestamp - a.timestamp) // 按时间倒序排列
            .map(record => {
              const recordDate = new Date(record.timestamp);
              const dateString = recordDate.toLocaleDateString('zh-CN', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              });
              const timeString = recordDate.toLocaleTimeString('zh-CN', {
                hour: '2-digit',
                minute: '2-digit'
              });
              
              return (
                <div key={record.id} className="emotion-record-card">
                  {/* 日期时间标题 */}
                  <div className="record-time-header">
                    <span className="record-date">{dateString}</span>
                    <span className="record-time">{timeString}</span>
                  </div>
                  
                  <div className="record-header">
                    <div className="emotion-info">
                      <span className="emotion-icon">
                        {emotionTypes.find(e => e.name === record.emotion)?.icon || '😐'}
                      </span>
                      <div className="emotion-details">
                        <h4>{record.emotion}</h4>
                        <p className="emotion-intensity">
                          强度: {record.intensity}/10
                        </p>
                      </div>
                    </div>
                    <div className="record-actions">
                      <button 
                        className="edit-btn"
                        onClick={() => setEditingRecord(record)}
                      >
                        ✏️
                      </button>
                      <button 
                        className="delete-btn"
                        onClick={() => handleDeleteRecord(record.id)}
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                  
                  <div className="record-content">
                    <div className="intensity-bar">
                      <span className="intensity-label">强度</span>
                      <div className="intensity-progress">
                        <div 
                          className="intensity-fill"
                          style={{ width: `${record.intensity * 10}%` }}
                        />
                      </div>
                      <span className="intensity-value">{record.intensity}/10</span>
                    </div>
                    
                    {record.trigger && (
                      <div className="record-field">
                        <strong>触发因素:</strong> {record.trigger}
                      </div>
                    )}
                    
                    {record.note && (
                      <div className="record-field">
                        <strong>详细描述:</strong> {record.note}
                      </div>
                    )}
                    
                    <div className="record-context">
                      <div className="context-item">
                        <span className="context-label">📍</span>
                        <span>{record.location}</span>
                      </div>
                      <div className="context-item">
                        <span className="context-label">🌤️</span>
                        <span>{record.weather}</span>
                      </div>
                      <div className="context-item">
                        <span className="context-label">👥</span>
                        <span>{record.socialContext}</span>
                      </div>
                      <div className="context-item">
                        <span className="context-label">💪</span>
                        <span>{record.physicalState}</span>
                      </div>
                    </div>
                    
                    {record.tags.length > 0 && (
                      <div className="record-tags">
                        {record.tags.map(tag => (
                          <span key={tag} className="tag">{tag}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {/* 情绪记录表单 */}
      {(showForm || editingRecord) && (
        <div className="form-overlay">
          <div className="form-modal">
            <EmotionForm
              initialData={editingRecord}
              onSubmit={editingRecord ? handleEditRecord : handleAddRecord}
              onCancel={() => {
                setShowForm(false);
                setEditingRecord(null);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

interface EmotionFormProps {
  initialData?: EmotionRecord | null;
  onSubmit: (data: EmotionRecord) => void;
  onCancel: () => void;
}

const EmotionForm: React.FC<EmotionFormProps> = ({ initialData, onSubmit, onCancel }) => {
  const [formData, setFormData] = useState<EmotionFormData>({
    emotion: initialData?.emotion || '',
    intensity: initialData?.intensity || 5,
    trigger: initialData?.trigger || '',
    note: initialData?.note || '',
    physicalSymptoms: initialData?.physicalSymptoms || [],
    behavioralChanges: initialData?.behavioralChanges || [],
    copingStrategies: initialData?.copingStrategies || [],
    tags: initialData?.tags || [],
    location: initialData?.location || '办公室',
    weather: initialData?.weather || '晴朗',
    socialContext: initialData?.socialContext || '独自一人',
    physicalState: initialData?.physicalState || '良好'
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const submissionData: EmotionRecord = {
      id: initialData?.id || Date.now().toString(),
      emotion: formData.emotion,
      intensity: formData.intensity,
      trigger: formData.trigger,
      note: formData.note,
      physicalSymptoms: formData.physicalSymptoms,
      behavioralChanges: formData.behavioralChanges,
      copingStrategies: formData.copingStrategies,
    tags: Array.isArray(formData.tags) ? formData.tags : formData.tags.split(',').map(t => t.trim()).filter(Boolean),
    location: formData.location,
      weather: formData.weather,
      socialContext: formData.socialContext,
      physicalState: formData.physicalState,
      timestamp: initialData?.timestamp || Date.now()
    };
    
    onSubmit(submissionData);
  };

  const handleArrayToggle = (field: keyof EmotionFormData, value: string) => {
    const currentArray = formData[field] as string[];
    const newArray = currentArray.includes(value)
      ? currentArray.filter(item => item !== value)
      : [...currentArray, value];
    
    setFormData(prev => ({ ...prev, [field]: newArray }));
  };

  return (
    <div className="emotion-form">
      <form onSubmit={handleSubmit}>
        <div className="form-content">
          <div className="form-group">
            <label className="form-label">情绪类型 *</label>
            <div className="emotion-selector">
              {emotionTypes.map(emotion => (
                <button
                  key={emotion.name}
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, emotion: emotion.name }))}
                  className={`emotion-option ${formData.emotion === emotion.name ? 'selected' : ''}`}
                >
                  <span className="emotion-icon">{emotion.icon}</span>
                  <span className="emotion-name">{emotion.name}</span>
                  <small className="emotion-desc">{emotion.description}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">强度: {formData.intensity}/10</label>
            <input
              type="range"
              min="1"
              max="10"
              value={formData.intensity}
              onChange={(e) => setFormData(prev => ({ ...prev, intensity: parseInt(e.target.value) }))}
              className="intensity-range"
            />
            <div className="intensity-labels">
              <span>轻微</span>
              <span>中等</span>
              <span>强烈</span>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">触发因素</label>
            <input
              type="text"
              value={formData.trigger}
              onChange={(e) => setFormData(prev => ({ ...prev, trigger: e.target.value }))}
              placeholder="是什么引发了这种情绪？"
              className="form-input"
            />
          </div>

          <div className="form-group">
            <label className="form-label">详细描述</label>
            <textarea
              value={formData.note}
              onChange={(e) => setFormData(prev => ({ ...prev, note: e.target.value }))}
              placeholder="详细描述您的感受和想法..."
              className="form-textarea"
              rows={4}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">位置</label>
              <select
                value={formData.location}
                onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
                className="form-select"
              >
                <option value="办公室">办公室</option>
                <option value="家里">家里</option>
                <option value="户外">户外</option>
                <option value="通勤路上">通勤路上</option>
                <option value="其他">其他</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">天气</label>
              <select
                value={formData.weather}
                onChange={(e) => setFormData(prev => ({ ...prev, weather: e.target.value }))}
                className="form-select"
              >
                <option value="晴朗">晴朗</option>
                <option value="阴天">阴天</option>
                <option value="雨天">雨天</option>
                <option value="雪天">雪天</option>
                <option value="雾天">雾天</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">社交环境</label>
              <select
                value={formData.socialContext}
                onChange={(e) => setFormData(prev => ({ ...prev, socialContext: e.target.value }))}
                className="form-select"
              >
                <option value="独自一人">独自一人</option>
                <option value="与家人">与家人</option>
                <option value="与朋友">与朋友</option>
                <option value="与同事">与同事</option>
                <option value="与陌生人">与陌生人</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">身体状态</label>
              <select
                value={formData.physicalState}
                onChange={(e) => setFormData(prev => ({ ...prev, physicalState: e.target.value }))}
                className="form-select"
              >
                <option value="良好">良好</option>
                <option value="疲劳">疲劳</option>
                <option value="精力充沛">精力充沛</option>
                <option value="不适">不适</option>
                <option value="生病">生病</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">身体症状</label>
            <div className="checkbox-group">
              {physicalSymptomsOptions.map(symptom => (
                <label key={symptom} className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={formData.physicalSymptoms.includes(symptom)}
                    onChange={() => handleArrayToggle('physicalSymptoms', symptom)}
                  />
                  <span>{symptom}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">行为变化</label>
            <div className="checkbox-group">
              {behavioralChangesOptions.map(change => (
                <label key={change} className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={formData.behavioralChanges.includes(change)}
                    onChange={() => handleArrayToggle('behavioralChanges', change)}
                  />
                  <span>{change}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">应对策略</label>
            <div className="checkbox-group">
              {copingStrategiesOptions.map(strategy => (
                <label key={strategy} className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={formData.copingStrategies.includes(strategy)}
                    onChange={() => handleArrayToggle('copingStrategies', strategy)}
                  />
                  <span>{strategy}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-group">
          <label className="form-label">标签</label>
          <input
            type="text"
            value={Array.isArray(formData.tags) ? formData.tags.join(',') : formData.tags}
            onChange={(e) => setFormData(prev => ({ ...prev, tags: e.target.value }))}
            placeholder="用逗号分隔多个标签，如：工作，家庭，健康"
            className="form-input"
          />
        </div>
        </div>

        <div className="form-actions">
          <button type="button" onClick={onCancel} className="action-button secondary">
            取消
          </button>
          <button type="submit" className="action-button primary">
            {initialData ? '更新记录' : '保存记录'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default EmotionMonitorUI;