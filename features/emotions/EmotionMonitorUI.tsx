import React, { useState, useEffect } from 'react';
import { EmotionMonitor } from './EmotionMonitor';
import { useService } from '../../core/ServiceContext.tsx';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';
import { Plus, Download, Star, Calendar, Clock, Trash2, Edit3, Filter, TrendingUp, Target, Tag, MessageSquare, Info, Smile, FileText } from 'lucide-react';

interface Emotion {
  id: string;
  emotion: string;
  intensity: number;
  description: string;
  triggers: string[];
  context: any;
  timestamp: string;
  location: string | null;
  weather: string | null;
  socialContext: string | null;
  physicalState: any;
  notes: string;
  tags: string[];
  aiAnalysis?: any;
}

interface EmotionFormData {
  emotion: string;
  intensity: number;
  description: string;
  triggers: string;
  notes: string;
  tags: string;
}

const EMOTIONS = [
  'happy', 'sad', 'angry', 'frustrated', 'anxious', 'excited', 
  'calm', 'content', 'stressed', 'peaceful', 'tired', 'energetic'
];

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D'];

export const EmotionMonitorUI: React.FC = () => {
  const emotionMonitor = useService('emotionMonitor') as EmotionMonitor;
  
  const [emotions, setEmotions] = useState<Emotion[]>([]);
  const [filteredEmotions, setFilteredEmotions] = useState<Emotion[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [filterEmotion, setFilterEmotion] = useState<string>('all');
  const [filterIntensity, setFilterIntensity] = useState<number>(0);
  const [dateRange, setDateRange] = useState<string>('7');
  const [emotionStats, setEmotionStats] = useState<any>({});
  const [moodTrend, setMoodTrend] = useState<any[]>([]);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [editingEmotion, setEditingEmotion] = useState<Emotion | null>(null);
  
  // 分页相关状态
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  
  const [formData, setFormData] = useState<EmotionFormData>({
    emotion: 'happy',
    intensity: 5,
    description: '',
    triggers: '',
    notes: '',
    tags: ''
  });

  useEffect(() => {
    if (emotionMonitor) {
      loadEmotions();
      loadStats();
      
      emotionMonitor.on('emotionRecorded', handleEmotionRecorded);
      emotionMonitor.on('emotionUpdated', handleEmotionUpdated);
      emotionMonitor.on('emotionDeleted', handleEmotionDeleted);
      
      return () => {
        emotionMonitor.removeAllListeners('emotionRecorded');
        emotionMonitor.removeAllListeners('emotionUpdated');
        emotionMonitor.removeAllListeners('emotionDeleted');
      };
    }
  }, [emotionMonitor]);

  useEffect(() => {
    filterEmotions();
  }, [emotions, filterEmotion, filterIntensity, dateRange]);

  const loadEmotions = () => {
    const allEmotions = emotionMonitor.getEmotions();
    setEmotions(allEmotions);
    
    const trend = emotionMonitor.getMoodTrend(parseInt(dateRange));
    setMoodTrend(trend);
  };

  const loadStats = () => {
    const stats = emotionMonitor.getEmotionStats();
    setEmotionStats(stats);
    
    const recs = emotionMonitor.getRecommendations();
    setRecommendations(recs);
  };

  const filterEmotions = () => {
    let filtered = emotions;

    if (filterEmotion !== 'all') {
      filtered = filtered.filter(e => e.emotion === filterEmotion);
    }

    if (filterIntensity > 0) {
      filtered = filtered.filter(e => e.intensity >= filterIntensity);
    }

    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - parseInt(dateRange));
    filtered = filtered.filter(e => new Date(e.timestamp) >= daysAgo);

    setFilteredEmotions(filtered);
    // 重置到第一页
    setCurrentPage(1);
  };

  // 计算当前页的情绪记录
  const getCurrentPageEmotions = () => {
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    return filteredEmotions.slice(startIndex, endIndex);
  };

  // 计算总页数
  const getTotalPages = () => {
    return Math.ceil(filteredEmotions.length / pageSize);
  };

  const handleEmotionRecorded = (emotion: Emotion) => {
    showNotification('情绪记录成功', `已记录情绪: ${emotion.emotion} (${emotion.intensity}/10)`, 'success');
    loadEmotions();
    loadStats();
  };

  const handleEmotionUpdated = (emotion: Emotion) => {
    showNotification('情绪更新成功', '', 'info');
    loadEmotions();
    loadStats();
  };

  const handleEmotionDeleted = (emotionId: string) => {
    showNotification('情绪删除成功', '', 'info');
    loadEmotions();
    loadStats();
  };

  const showNotification = (title: string, message: string, type: 'success' | 'error' | 'info' | 'warning') => {
    // Simple notification system
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
      <div class="notification-title">${title}</div>
      ${message ? `<div class="notification-message">${message}</div>` : ''}
    `;
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.classList.add('notification-show');
    }, 100);
    
    setTimeout(() => {
      notification.classList.remove('notification-show');
      setTimeout(() => {
        document.body.removeChild(notification);
      }, 300);
    }, 3000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const emotionData = {
      emotion: formData.emotion,
      intensity: formData.intensity,
      description: formData.description,
      triggers: formData.triggers.split(',').map(t => t.trim()).filter(t => t),
      notes: formData.notes,
      tags: formData.tags.split(',').map(t => t.trim()).filter(t => t)
    };

    try {
      if (editingEmotion) {
        emotionMonitor.updateEmotion(editingEmotion.id, emotionData);
        setEditingEmotion(null);
      } else {
        emotionMonitor.recordEmotion(emotionData);
      }
      
      setFormData({
        emotion: 'happy',
        intensity: 5,
        description: '',
        triggers: '',
        notes: '',
        tags: ''
      });
      setIsModalOpen(false);
    } catch (error) {
      showNotification('操作失败', error instanceof Error ? error.message : '未知错误', 'error');
    }
  };

  const handleEdit = (emotion: Emotion) => {
    setEditingEmotion(emotion);
    setFormData({
      emotion: emotion.emotion,
      intensity: emotion.intensity,
      description: emotion.description,
      triggers: emotion.triggers.join(', '),
      notes: emotion.notes,
      tags: emotion.tags.join(', ')
    });
    setIsModalOpen(true);
  };

  const handleDelete = (emotionId: string) => {
    if (window.confirm('确定要删除这条情绪记录吗？')) {
      emotionMonitor.deleteEmotion(emotionId);
    }
  };

  const handleExport = () => {
    const data = emotionMonitor.exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `emotion-data-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification('导出成功', '情绪数据已导出', 'success');
  };

  const generateReport = async () => {
    try {
      const report = await emotionMonitor.generateReport();
      const blob = new Blob([report], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `emotion-report-${new Date().toISOString().split('T')[0]}.html`;
      a.click();
      URL.revokeObjectURL(url);
      showNotification('报告生成成功', '情绪分析报告已生成', 'success');
    } catch (error) {
      showNotification('报告生成失败', error instanceof Error ? error.message : '未知错误', 'error');
    }
  };

  const getEmotionColor = (emotion: string) => {
    const colors: { [key: string]: string } = {
      happy: '#10B981',
      sad: '#3B82F6',
      angry: '#EF4444',
      frustrated: '#F59E0B',
      anxious: '#8B5CF6',
      excited: '#F97316',
      calm: '#06B6D4',
      content: '#84CC16',
      stressed: '#DC2626',
      peaceful: '#0D9488',
      tired: '#6B7280',
      energetic: '#EAB308'
    };
    return colors[emotion] || '#6B7280';
  };

  const getIntensityColor = (intensity: number) => {
    if (intensity <= 3) return '#10B981';
    if (intensity <= 6) return '#F59E0B';
    return '#EF4444';
  };

  const pieChartData = Object.entries(emotionStats.byEmotion || {}).map(([emotion, count]) => ({
    name: emotion,
    value: count as number,
    color: getEmotionColor(emotion)
  }));

  return (
    <div className="emotion-monitor-ui">
      <style>{`
        .emotion-monitor-ui {
          padding: 1.5rem;
          max-width: 1200px;
          margin: 0 auto;
          background: linear-gradient(135deg, #f5f7fa 0%, #e4edf5 100%);
          min-height: 100vh;
        }
        
        .emotion-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 2rem;
          padding: 1.5rem;
          background: rgba(255, 255, 255, 0.9);
          border-radius: 1rem;
          box-shadow: 0 8px 30px rgba(0, 0, 0, 0.06);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.2);
        }
        
        .emotion-title {
          font-size: 2rem;
          font-weight: 700;
          color: #1F2937;
          margin: 0;
          background: linear-gradient(120deg, #3B82F6, #8B5CF6);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          text-shadow: 0 2px 10px rgba(59, 130, 246, 0.2);
        }
        
        .emotion-actions {
          display: flex;
          gap: 0.75rem;
        }
        
        .btn {
          padding: 0.75rem 1.25rem;
          border: none;
          border-radius: 0.75rem;
          font-size: 0.875rem;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          overflow: hidden;
        }
        
        .btn::before {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.2), transparent);
          transition: left 0.5s;
        }
        
        .btn:hover::before {
          left: 100%;
        }
        
        .btn-primary {
          background: linear-gradient(135deg, #3B82F6, #2563EB);
          color: white;
          box-shadow: 0 4px 15px rgba(59, 130, 246, 0.3);
        }
        
        .btn-primary:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 20px rgba(59, 130, 246, 0.4);
        }
        
        .btn-secondary {
          background: linear-gradient(135deg, #F3F4F6, #E5E7EB);
          color: #374151;
          box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);
        }
        
        .btn-secondary:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.1);
        }
        
        .btn-outline {
          background-color: transparent;
          border: 2px solid #E5E7EB;
          color: #374151;
          position: relative;
        }
        
        .btn-outline:hover {
          background-color: rgba(59, 130, 246, 0.05);
          border-color: #3B82F6;
          color: #3B82F6;
          transform: translateY(-2px);
        }
        
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 1.5rem;
          margin-bottom: 2rem;
        }
        
        .stat-card {
          background: rgba(255, 255, 255, 0.9);
          border: 1px solid rgba(255, 255, 255, 0.2);
          border-radius: 1rem;
          padding: 1.5rem;
          box-shadow: 0 8px 30px rgba(0, 0, 0, 0.06);
          backdrop-filter: blur(10px);
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }
        
        .stat-card-primary {
          background: linear-gradient(135deg, rgba(59, 130, 246, 0.05), rgba(59, 130, 246, 0.1));
        }
        
        .stat-card-primary::before {
          background: linear-gradient(90deg, #3B82F6, #2563EB);
        }
        
        .stat-card-secondary {
          background: linear-gradient(135deg, rgba(16, 185, 129, 0.05), rgba(16, 185, 129, 0.1));
        }
        
        .stat-card-secondary::before {
          background: linear-gradient(90deg, #10B981, #059669);
        }
        
        .stat-card-accent {
          background: linear-gradient(135deg, rgba(139, 92, 246, 0.05), rgba(139, 92, 246, 0.1));
        }
        
        .stat-card-accent::before {
          background: linear-gradient(90deg, #8B5CF6, #7C3AED);
        }
        
        .stat-card-success {
          background: linear-gradient(135deg, rgba(245, 158, 11, 0.05), rgba(245, 158, 11, 0.1));
        }
        
        .stat-card-success::before {
          background: linear-gradient(90deg, #F59E0B, #D97706);
        }
        
        .stat-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 4px;
          background: linear-gradient(90deg, #3B82F6, #8B5CF6);
        }
        
        .stat-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 12px 40px rgba(0, 0, 0, 0.1);
        }
        
        .stat-icon {
          width: 3rem;
          height: 3rem;
          border-radius: 0.75rem;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, rgba(59, 130, 246, 0.1), rgba(59, 130, 246, 0.2));
          color: #3B82F6;
          margin-bottom: 1rem;
        }
        
        .stat-card-primary .stat-icon {
          background: linear-gradient(135deg, rgba(59, 130, 246, 0.1), rgba(59, 130, 246, 0.2));
          color: #3B82F6;
        }
        
        .stat-card-secondary .stat-icon {
          background: linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(16, 185, 129, 0.2));
          color: #10B981;
        }
        
        .stat-card-accent .stat-icon {
          background: linear-gradient(135deg, rgba(139, 92, 246, 0.1), rgba(139, 92, 246, 0.2));
          color: #8B5CF6;
        }
        
        .stat-card-success .stat-icon {
          background: linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(245, 158, 11, 0.2));
          color: #F59E0B;
        }
        
        .stat-label {
          font-size: 0.875rem;
          color: #6B7280;
          margin-bottom: 0.5rem;
          font-weight: 500;
        }
        
        .stat-value {
          font-size: 2rem;
          font-weight: 700;
          color: #1F2937;
          margin-bottom: 0.25rem;
        }
        
        .stat-help {
          font-size: 0.75rem;
          color: #9CA3AF;
          margin-bottom: 0.75rem;
        }
        
        .stat-trend {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          margin-top: auto;
        }
        
        .trend-indicator {
          font-size: 0.875rem;
          font-weight: 600;
        }
        
        .trend-indicator.positive {
          color: #10B981;
        }
        
        .trend-indicator.negative {
          color: #EF4444;
        }
        
        .trend-text {
          font-size: 0.75rem;
          color: #9CA3AF;
        }
        
        .stat-progress {
          height: 0.5rem;
          background-color: rgba(229, 231, 235, 0.5);
          border-radius: 0.25rem;
          overflow: hidden;
          margin-top: auto;
        }
        
        .progress-bar {
          height: 100%;
          background: linear-gradient(90deg, #10B981, #059669);
          border-radius: 0.25rem;
          transition: width 1s ease-in-out;
        }
        
        .stat-indicator {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          margin-top: auto;
        }
        
        .indicator-dot {
          width: 0.75rem;
          height: 0.75rem;
          border-radius: 50%;
        }
        
        .indicator-text {
          font-size: 0.75rem;
          color: #6B7280;
          font-weight: 500;
        }
        
        .filters-section {
          background: rgba(255, 255, 255, 0.9);
          border: 1px solid rgba(255, 255, 255, 0.2);
          border-radius: 1rem;
          padding: 1.5rem;
          margin-bottom: 2rem;
          box-shadow: 0 8px 30px rgba(0, 0, 0, 0.06);
          backdrop-filter: blur(10px);
        }
        
        .filters-title {
          font-size: 1.25rem;
          font-weight: 600;
          color: #1F2937;
          margin-bottom: 1.5rem;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        
        .filters-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1.5rem;
        }
        
        .form-group {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          position: relative;
        }
        
        .form-label {
          font-size: 0.875rem;
          font-weight: 600;
          color: #374151;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        
        .form-control {
          padding: 0.875rem 1rem;
          border: 2px solid #E5E7EB;
          border-radius: 0.75rem;
          font-size: 0.875rem;
          background: rgba(255, 255, 255, 0.8);
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
        }
        
        .form-control:focus {
          outline: none;
          border-color: #3B82F6;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
          background: rgba(255, 255, 255, 0.95);
          transform: translateY(-2px);
        }
        
        .form-control:hover {
          border-color: #D1D5DB;
          background: rgba(255, 255, 255, 0.9);
        }
        
        input[type="range"].form-control {
          padding: 0;
          height: 8px;
          background: linear-gradient(to right, #E5E7EB 0%, #E5E7EB 100%);
          border-radius: 4px;
          cursor: pointer;
        }
        
        input[type="range"].form-control::-webkit-slider-thumb {
          appearance: none;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: linear-gradient(135deg, #3B82F6, #2563EB);
          cursor: pointer;
          box-shadow: 0 2px 8px rgba(59, 130, 246, 0.3);
          transition: all 0.2s;
        }
        
        input[type="range"].form-control::-webkit-slider-thumb:hover {
          transform: scale(1.2);
          box-shadow: 0 4px 12px rgba(59, 130, 246, 0.5);
        }
        
        input[type="range"].form-control::-moz-range-thumb {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: linear-gradient(135deg, #3B82F6, #2563EB);
          cursor: pointer;
          box-shadow: 0 2px 8px rgba(59, 130, 246, 0.3);
          transition: all 0.2s;
          border: none;
        }
        
        input[type="range"].form-control::-moz-range-thumb:hover {
          transform: scale(1.2);
          box-shadow: 0 4px 12px rgba(59, 130, 246, 0.5);
        }
        
        textarea.form-control {
          resize: vertical;
          min-height: 100px;
        }
        
        select.form-control {
          cursor: pointer;
          appearance: none;
          background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236B7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e");
          background-position: right 0.75rem center;
          background-repeat: no-repeat;
          background-size: 1.25rem 1.25rem;
          padding-right: 2.5rem;
        }
        
        .form-hint {
          font-size: 0.75rem;
          color: #6B7280;
          margin-top: 0.25rem;
          display: flex;
          align-items: center;
          gap: 0.25rem;
        }
        
        .form-error {
          font-size: 0.75rem;
          color: #EF4444;
          margin-top: 0.25rem;
          display: flex;
          align-items: center;
          gap: 0.25rem;
        }
        
        .form-success {
          font-size: 0.75rem;
          color: #10B981;
          margin-top: 0.25rem;
          display: flex;
          align-items: center;
          gap: 0.25rem;
        }
        
        .input-group {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        
        .input-group .form-control {
          flex: 1;
        }
        
        .input-group-text {
          padding: 0.875rem;
          background: rgba(243, 244, 246, 0.8);
          border: 2px solid #E5E7EB;
          border-radius: 0.75rem;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #6B7280;
        }
        
        .form-actions {
          display: flex;
          gap: 0.75rem;
          margin-top: 1.5rem;
          justify-content: flex-end;
        }
        
        .intensity-display {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-top: 0.5rem;
        }
        
        .intensity-value {
          font-weight: 600;
          color: #3B82F6;
          font-size: 1rem;
        }
        
        .intensity-labels {
          display: flex;
          justify-content: space-between;
          font-size: 0.75rem;
          color: #9CA3AF;
          margin-top: 0.25rem;
        }
        
        .tag-input-container {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          padding: 0.5rem;
          border: 2px solid #E5E7EB;
          border-radius: 0.75rem;
          background: rgba(255, 255, 255, 0.8);
          min-height: 2.5rem;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
        
        .tag-input-container:focus-within {
          border-color: #3B82F6;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
          background: rgba(255, 255, 255, 0.95);
        }
        
        .tag-input-item {
          background: linear-gradient(135deg, #EBF5FF, #DBEAFE);
          color: #1E40AF;
          padding: 0.25rem 0.75rem;
          border-radius: 1rem;
          font-size: 0.75rem;
          display: flex;
          align-items: center;
          gap: 0.25rem;
        }
        
        .tag-input-remove {
          cursor: pointer;
          color: #6B7280;
          transition: color 0.2s;
        }
        
        .tag-input-remove:hover {
          color: #EF4444;
        }
        
        .tag-input-field {
          flex: 1;
          border: none;
          background: transparent;
          outline: none;
          min-width: 120px;
          font-size: 0.875rem;
        }
        
        .btn-sm {
          padding: 0.5rem 0.75rem;
          font-size: 0.75rem;
          border-radius: 0.5rem;
        }
        
        .btn-icon {
          padding: 0.5rem;
          width: 2rem;
          height: 2rem;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
        }
        
        .modal {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background-color: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          backdrop-filter: blur(5px);
        }
        
        .modal-content {
          background: linear-gradient(135deg, #ffffff, #f9fafb);
          border-radius: 1rem;
          width: 90%;
          max-width: 500px;
          max-height: 90vh;
          overflow-y: auto;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
          animation: modalSlideIn 0.3s ease-out;
        }
        
        @keyframes modalSlideIn {
          from {
            opacity: 0;
            transform: translateY(-30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        .modal-header {
          padding: 1.5rem;
          border-bottom: 1px solid rgba(229, 231, 235, 0.5);
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        
        .modal-title {
          font-size: 1.5rem;
          font-weight: 600;
          color: #1F2937;
          margin: 0;
        }
        
        .modal-close {
          background: none;
          border: none;
          font-size: 1.5rem;
          cursor: pointer;
          color: #6B7280;
          width: 2rem;
          height: 2rem;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
        }
        
        .modal-close:hover {
          background-color: rgba(239, 68, 68, 0.1);
          color: #EF4444;
        }
        
        .modal-body {
          padding: 1.5rem;
        }
        
        .modal-footer {
          padding: 1.5rem;
          border-top: 1px solid rgba(229, 231, 235, 0.5);
          display: flex;
          justify-content: flex-end;
          gap: 0.75rem;
        }
        
        .notification {
          position: fixed;
          top: 1rem;
          right: 1rem;
          background: white;
          border-radius: 0.75rem;
          padding: 1rem 1.5rem;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
          z-index: 1001;
          opacity: 0;
          transform: translateX(100%);
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
          max-width: 350px;
          border-left: 4px solid transparent;
        }
        
        .notification-show {
          opacity: 1;
          transform: translateX(0);
        }
        
        .notification-success {
          border-left-color: #10B981;
        }
        
        .notification-error {
          border-left-color: #EF4444;
        }
        
        .notification-info {
          border-left-color: #3B82F6;
        }
        
        .notification-title {
          font-weight: 600;
          margin-bottom: 0.5rem;
          font-size: 0.95rem;
        }
        
        .notification-message {
          font-size: 0.875rem;
          color: #6B7280;
          line-height: 1.4;
        }
        
        @media (max-width: 768px) {
          .emotion-monitor-ui {
            padding: 1rem;
          }
          
          .emotion-header {
            flex-direction: column;
            gap: 1rem;
            align-items: stretch;
            padding: 1rem;
          }
          
          .emotion-title {
            font-size: 1.5rem;
            text-align: center;
          }
          
          .emotion-actions {
            justify-content: center;
          }
          
          .stats-grid {
            grid-template-columns: 1fr;
          }
          
          .charts-grid {
            grid-template-columns: 1fr;
          }
          
          .filters-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
      
      <div className="emotion-header">
        <h1 className="emotion-title">情绪监测中心</h1>
        <div className="emotion-actions">
          <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
            <Plus size={16} />
            记录情绪
          </button>
          <button className="btn btn-secondary" onClick={handleExport}>
            <Download size={16} />
            导出数据
          </button>
          <button className="btn btn-secondary" onClick={generateReport}>
            <Star size={16} />
            生成报告
          </button>
        </div>
      </div>

      {/* 统计卡片 */}
      <div className="stats-grid">
        <div className="stat-card stat-card-primary">
          <div className="stat-icon">
            <Calendar size={24} />
          </div>
          <div className="stat-label">总记录数</div>
          <div className="stat-value">{emotions.length}</div>
          <div className="stat-help">过去 {dateRange} 天</div>
          <div className="stat-trend">
            <span className="trend-indicator positive">+12%</span>
            <span className="trend-text">较上期</span>
          </div>
        </div>
        <div className="stat-card stat-card-secondary">
          <div className="stat-icon">
            <TrendingUp size={24} />
          </div>
          <div className="stat-label">平均强度</div>
          <div className="stat-value">
            {emotionStats.averageIntensity ? emotionStats.averageIntensity.toFixed(1) : '0.0'}
          </div>
          <div className="stat-help">1-10 分</div>
          <div className="stat-progress">
            <div className="progress-bar" style={{ width: `${(emotionStats.averageIntensity || 0) * 10}%` }}></div>
          </div>
        </div>
        <div className="stat-card stat-card-accent">
          <div className="stat-icon" style={{ color: getEmotionColor(emotionStats.mostCommonEmotion) }}>
            <Star size={24} />
          </div>
          <div className="stat-label">最常见情绪</div>
          <div className="stat-value" style={{ color: getEmotionColor(emotionStats.mostCommonEmotion) }}>
            {emotionStats.mostCommonEmotion || '无'}
          </div>
          <div className="stat-help">
            {emotionStats.byEmotion && emotionStats.mostCommonEmotion 
              ? `${emotionStats.byEmotion[emotionStats.mostCommonEmotion] || 0} 次`
              : '0 次'
            }
          </div>
        </div>
        <div className="stat-card stat-card-success">
          <div className="stat-icon">
            <Filter size={24} />
          </div>
          <div className="stat-label">情绪稳定性</div>
          <div className="stat-value">
            {emotionStats.stabilityScore ? `${(emotionStats.stabilityScore * 100).toFixed(0)}%` : '0%'}
          </div>
          <div className="stat-help">基于变化幅度</div>
          <div className="stat-indicator">
            <div className="indicator-dot" style={{ backgroundColor: emotionStats.stabilityScore > 0.7 ? '#10B981' : emotionStats.stabilityScore > 0.4 ? '#F59E0B' : '#EF4444' }}></div>
            <span className="indicator-text">{emotionStats.stabilityScore > 0.7 ? '稳定' : emotionStats.stabilityScore > 0.4 ? '中等' : '波动'}</span>
          </div>
        </div>
      </div>

      {/* 过滤器 */}
      <div className="filters-section">
        <h2 className="filters-title">
          <Filter size={20} />
          筛选条件
        </h2>
        <div className="filters-grid">
          <div className="form-group">
            <label className="form-label">
              <Smile size={16} />
              情绪类型
            </label>
            <select 
              className="form-control"
              value={filterEmotion}
              onChange={(e) => setFilterEmotion(e.target.value)}
            >
              <option value="all">全部</option>
              {EMOTIONS.map(emotion => (
                <option key={emotion} value={emotion}>{emotion}</option>
              ))}
            </select>
            <div className="form-hint">
              <Info size={12} />
              选择要筛选的情绪类型
            </div>
          </div>
          
          <div className="form-group">
            <label className="form-label">
              <TrendingUp size={16} />
              最低强度 ({filterIntensity}/10)
            </label>
            <input 
              type="range" 
              min="0" 
              max="10" 
              value={filterIntensity}
              onChange={(e) => setFilterIntensity(parseInt(e.target.value))}
              className="form-control"
            />
            <div className="intensity-display">
              <span className="intensity-value">{filterIntensity}</span>
              <span className="form-hint">最低强度</span>
            </div>
            <div className="intensity-labels">
              <span>不限</span>
              <span>中等</span>
              <span>强烈</span>
            </div>
          </div>
          
          <div className="form-group">
            <label className="form-label">
              <Calendar size={16} />
              时间范围
            </label>
            <select 
              className="form-control"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
            >
              <option value="7">过去7天</option>
              <option value="30">过去30天</option>
              <option value="90">过去90天</option>
              <option value="365">过去1年</option>
            </select>
            <div className="form-hint">
              <Info size={12} />
              选择要查看的时间范围
            </div>
          </div>
        </div>
      </div>

      {/* 图表区域 */}
      <div className="charts-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(500px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        {/* 情绪趋势图 */}
        <div className="chart-card" style={{ background: 'rgba(255, 255, 255, 0.9)', border: '1px solid rgba(255, 255, 255, 0.2)', borderRadius: '1rem', padding: '1.5rem', boxShadow: '0 8px 30px rgba(0, 0, 0, 0.06)', backdropFilter: 'blur(10px)' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: '600', color: '#1F2937', marginBottom: '1.5rem' }}>情绪趋势</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={moodTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" stroke="#6B7280" />
              <YAxis stroke="#6B7280" />
              <Tooltip 
                contentStyle={{ backgroundColor: 'rgba(255, 255, 255, 0.9)', border: '1px solid #E5E7EB', borderRadius: '0.5rem' }}
                labelStyle={{ color: '#1F2937', fontWeight: '600' }}
              />
              <Line 
                type="monotone" 
                dataKey="intensity" 
                stroke="#3B82F6" 
                strokeWidth={2}
                dot={{ fill: '#3B82F6', r: 4 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        
        {/* 情绪分布饼图 */}
        <div className="chart-card" style={{ background: 'rgba(255, 255, 255, 0.9)', border: '1px solid rgba(255, 255, 255, 0.2)', borderRadius: '1rem', padding: '1.5rem', boxShadow: '0 8px 30px rgba(0, 0, 0, 0.06)', backdropFilter: 'blur(10px)' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: '600', color: '#1F2937', marginBottom: '1.5rem' }}>情绪分布</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={pieChartData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {pieChartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{ backgroundColor: 'rgba(255, 255, 255, 0.9)', border: '1px solid #E5E7EB', borderRadius: '0.5rem' }}
                labelStyle={{ color: '#1F2937', fontWeight: '600' }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 智能建议 */}
      {recommendations.length > 0 && (
        <div className="recommendations-section" style={{ background: 'rgba(255, 255, 255, 0.9)', border: '1px solid rgba(255, 255, 255, 0.2)', borderRadius: '1rem', padding: '1.5rem', marginBottom: '2rem', boxShadow: '0 8px 30px rgba(0, 0, 0, 0.06)', backdropFilter: 'blur(10px)' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: '600', color: '#1F2937', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Star size={20} />
            智能建议
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
            {recommendations.map((rec, index) => (
              <div key={index} style={{ background: 'linear-gradient(135deg, #EBF5FF, #DBEAFE)', border: '1px solid #BFDBFE', borderRadius: '0.75rem', padding: '1rem' }}>
                <h4 style={{ fontSize: '1rem', fontWeight: '600', color: '#1E40AF', marginBottom: '0.5rem' }}>{rec.title}</h4>
                <p style={{ fontSize: '0.875rem', color: '#1E3A8A', lineHeight: '1.4' }}>{rec.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 情绪记录列表 */}
      <div className="emotions-list-section" style={{ background: 'rgba(255, 255, 255, 0.9)', border: '1px solid rgba(255, 255, 255, 0.2)', borderRadius: '1rem', padding: '1.5rem', boxShadow: '0 8px 30px rgba(0, 0, 0, 0.06)', backdropFilter: 'blur(10px)' }}>
        <h3 style={{ fontSize: '1.25rem', fontWeight: '600', color: '#1F2937', marginBottom: '1.5rem' }}>情绪记录</h3>
        {filteredEmotions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: '#6B7280' }}>
            <p>暂无情绪记录</p>
            <button className="btn btn-primary" onClick={() => setIsModalOpen(true)} style={{ marginTop: '1rem' }}>
              <Plus size={16} />
              记录第一条情绪
            </button>
          </div>
        ) : (
          <>
            <div style={{ display: 'grid', gap: '1rem', marginBottom: '1.5rem' }}>
              {getCurrentPageEmotions().map((emotion) => (
                <div key={emotion.id} style={{ background: 'linear-gradient(135deg, #F9FAFB, #F3F4F6)', border: '1px solid #E5E7EB', borderRadius: '0.75rem', padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ width: '3rem', height: '3rem', borderRadius: '50%', backgroundColor: getEmotionColor(emotion.emotion), display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: '600', fontSize: '1.25rem' }}>
                      {emotion.emotion.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h4 style={{ fontSize: '1rem', fontWeight: '600', color: '#1F2937', marginBottom: '0.25rem' }}>{emotion.emotion}</h4>
                      <p style={{ fontSize: '0.875rem', color: '#6B7280', marginBottom: '0.25rem' }}>{emotion.description}</p>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: '#9CA3AF' }}>
                        <Clock size={12} />
                        {new Date(emotion.timestamp).toLocaleString()}
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                          <TrendingUp size={12} />
                          强度: {emotion.intensity}/10
                        </span>
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-sm btn-outline" onClick={() => handleEdit(emotion)}>
                      <Edit3 size={14} />
                    </button>
                    <button className="btn btn-sm btn-outline" onClick={() => handleDelete(emotion.id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            
            {/* 分页控制 */}
            {getTotalPages() > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', marginTop: '1.5rem' }}>
                <button 
                  className="btn btn-sm btn-outline" 
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                >
                  上一页
                </button>
                <span style={{ fontSize: '0.875rem', color: '#6B7280' }}>
                  第 {currentPage} 页 / 共 {getTotalPages()} 页
                </span>
                <button 
                  className="btn btn-sm btn-outline" 
                  onClick={() => setCurrentPage(Math.min(getTotalPages(), currentPage + 1))}
                  disabled={currentPage === getTotalPages()}
                >
                  下一页
                </button>
                <select 
                  className="form-control" 
                  style={{ padding: '0.5rem', fontSize: '0.875rem', width: '80px' }}
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(parseInt(e.target.value));
                    setCurrentPage(1);
                  }}
                >
                  <option value={10}>10条/页</option>
                  <option value={20}>20条/页</option>
                  <option value={50}>50条/页</option>
                  <option value={100}>100条/页</option>
                </select>
              </div>
            )}
          </>
        )}
      </div>

      {/* 模态框 */}
      {isModalOpen && (
        <div className="modal">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title">{editingEmotion ? '编辑情绪记录' : '记录新情绪'}</h2>
              <button className="modal-close" onClick={() => {
                setIsModalOpen(false);
                setEditingEmotion(null);
                setFormData({
                  emotion: 'happy',
                  intensity: 5,
                  description: '',
                  triggers: '',
                  notes: '',
                  tags: ''
                });
              }}>
                ×
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">
                    <Smile size={16} />
                    情绪类型
                  </label>
                  <select 
                    className="form-control"
                    value={formData.emotion}
                    onChange={(e) => setFormData({...formData, emotion: e.target.value})}
                    required
                  >
                    {EMOTIONS.map(emotion => (
                      <option key={emotion} value={emotion}>{emotion}</option>
                    ))}
                  </select>
                  <div className="form-hint">
                    <Info size={12} />
                    选择最能代表你当前感受的情绪
                  </div>
                </div>
                
                <div className="form-group">
                  <label className="form-label">
                    <TrendingUp size={16} />
                    强度 ({formData.intensity}/10)
                  </label>
                  <input 
                    type="range" 
                    min="1" 
                    max="10" 
                    value={formData.intensity}
                    onChange={(e) => setFormData({...formData, intensity: parseInt(e.target.value)})}
                    className="form-control"
                    required
                  />
                  <div className="intensity-display">
                    <span className="intensity-value">{formData.intensity}</span>
                    <span className="form-hint">当前强度</span>
                  </div>
                  <div className="intensity-labels">
                    <span>轻微</span>
                    <span>中等</span>
                    <span>强烈</span>
                  </div>
                </div>
                
                <div className="form-group">
                  <label className="form-label">
                    <FileText size={16} />
                    描述
                  </label>
                  <textarea 
                    className="form-control"
                    rows={3}
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                    placeholder="描述你的情绪感受..."
                  />
                  <div className="form-hint">
                    <Info size={12} />
                    详细描述你的情绪状态和感受
                  </div>
                </div>
                
                <div className="form-group">
                  <label className="form-label">
                    <Target size={16} />
                    触发因素
                  </label>
                  <div className="tag-input-container">
                    {formData.triggers.split(',').filter(t => t.trim()).map((trigger, index) => (
                      <div key={index} className="tag-input-item">
                        {trigger.trim()}
                        <span 
                          className="tag-input-remove"
                          onClick={() => {
                            const newTriggers = formData.triggers.split(',').filter((_, i) => i !== index).join(',');
                            setFormData({...formData, triggers: newTriggers});
                          }}
                        >
                          ×
                        </span>
                      </div>
                    ))}
                    <input 
                      type="text"
                      className="tag-input-field"
                      value={formData.triggers.endsWith(',') ? '' : ''}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ',') {
                          e.preventDefault();
                          const value = e.currentTarget.value.trim();
                          if (value) {
                            const newTriggers = formData.triggers + (formData.triggers ? ', ' : '') + value;
                            setFormData({...formData, triggers: newTriggers});
                            e.currentTarget.value = '';
                          }
                        }
                      }}
                      placeholder="输入后按回车或逗号添加"
                    />
                  </div>
                  <div className="form-hint">
                    <Info size={12} />
                    输入触发因素后按回车或逗号添加，例如：工作, 天气, 人际关系
                  </div>
                </div>
                
                <div className="form-group">
                  <label className="form-label">
                    <Tag size={16} />
                    标签
                  </label>
                  <div className="tag-input-container">
                    {formData.tags.split(',').filter(t => t.trim()).map((tag, index) => (
                      <div key={index} className="tag-input-item">
                        {tag.trim()}
                        <span 
                          className="tag-input-remove"
                          onClick={() => {
                            const newTags = formData.tags.split(',').filter((_, i) => i !== index).join(',');
                            setFormData({...formData, tags: newTags});
                          }}
                        >
                          ×
                        </span>
                      </div>
                    ))}
                    <input 
                      type="text"
                      className="tag-input-field"
                      value={formData.tags.endsWith(',') ? '' : ''}

                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ',') {
                          e.preventDefault();
                          const value = e.currentTarget.value.trim();
                          if (value) {
                            const newTags = formData.tags + (formData.tags ? ', ' : '') + value;
                            setFormData({...formData, tags: newTags});
                            e.currentTarget.value = '';
                          }
                        }
                      }}
                      placeholder="输入后按回车或逗号添加"
                    />
                  </div>
                  <div className="form-hint">
                    <Info size={12} />
                    输入标签后按回车或逗号添加，例如：工作, 个人, 健康
                  </div>
                </div>
                
                <div className="form-group">
                  <label className="form-label">
                    <MessageSquare size={16} />
                    备注
                  </label>
                  <textarea 
                    className="form-control"
                    rows={2}
                    value={formData.notes}
                    onChange={(e) => setFormData({...formData, notes: e.target.value})}
                    placeholder="额外的备注信息..."
                  />
                  <div className="form-hint">
                    <Info size={12} />
                    任何额外的信息或想法
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button 
                  type="button" 
                  className="btn btn-outline" 
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingEmotion(null);
                    setFormData({
                      emotion: 'happy',
                      intensity: 5,
                      description: '',
                      triggers: '',
                      notes: '',
                      tags: ''
                    });
                  }}
                >
                  取消
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingEmotion ? '更新' : '保存'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};