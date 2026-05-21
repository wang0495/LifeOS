import React, { useState, useEffect } from 'react';
import { DiaryEntry } from '../types/index';
import { getData, saveData } from '../services/storageService';
import { dataManager } from '../core/data/DataManager';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { FileFormat } from '../components/import-export/ImportExportButton';
import './MultiYearDiaryPage.css';

const MultiYearDiaryPage: React.FC = () => {
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>([]);
  const [selectedEntry, setSelectedEntry] = useState<DiaryEntry | null>(null);
  const [showEntryForm, setShowEntryForm] = useState(false);
  const [currentYear, setCurrentYear] = useState<number>(new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(new Date().getMonth());
  const [activeFilter, setActiveFilter] = useState<string>('all');
  
  // 搜索相关状态
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<DiaryEntry[]>([]);
  const [showSearchResults, setShowSearchResults] = useState<boolean>(false);
  const [searchFilters, setSearchFilters] = useState({
    emotionType: '',
    hasDiary: false,
    dateRange: {
      start: '',
      end: ''
    }
  });

  // 初始化日记条目
  useEffect(() => {
    const initializeDiary = async () => {
      let savedEntries = await getData<DiaryEntry[]>('diaryEntries', []);
      
      // 只保留当前年份的数据
      savedEntries = savedEntries.filter(entry => {
        const year = entry.fullDate.split('年')[0];
        return parseInt(year) === currentYear;
      });
      
      // 生成当前年份的空数据（如果不存在）
      if (savedEntries.length < 365) {
        const currentYearEntries = generateYearDiaryEntries(currentYear);
        
        // 合并现有数据和新生成数据，保留现有数据
        const mergedEntries = mergeDiaryEntries(savedEntries, currentYearEntries);
        await saveData('diaryEntries', mergedEntries);
        setDiaryEntries(mergedEntries);
      } else {
        setDiaryEntries(savedEntries);
      }
    };
    
    initializeDiary();
  }, [currentYear]);

  // 合并日记条目，保留现有数据
  const mergeDiaryEntries = (existingEntries: DiaryEntry[], newEntries: DiaryEntry[]): DiaryEntry[] => {
    const entryMap = new Map<string, DiaryEntry>();
    
    // 先添加现有数据
    existingEntries.forEach(entry => {
      entryMap.set(entry.id, entry);
    });
    
    // 再添加新数据（不覆盖现有数据）
    newEntries.forEach(entry => {
      if (!entryMap.has(entry.id)) {
        entryMap.set(entry.id, entry);
      }
    });
    
    return Array.from(entryMap.values());
  };

  // 生成指定年份的日记条目
  const generateYearDiaryEntries = (year: number): DiaryEntry[] => {
    const entries: DiaryEntry[] = [];
    const startDate = new Date(year, 0, 1); // 当年1月1日
    const endDate = new Date(year, 11, 31); // 当年12月31日
    
    const currentDate = new Date(startDate);
    
    while (currentDate <= endDate) {
      const month = currentDate.getMonth() + 1;
      const day = currentDate.getDate();
      const dateStr = `${month.toString().padStart(2, '0')}/${day.toString().padStart(2, '0')}`;
      const fullDateStr = `${year}年${month}月${day}日`;
      
      entries.push({
        id: `diary-${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`,
        date: dateStr,
        isToday: false, // 不再存储isToday状态，改为在前端计算
        hasDiary: false,
        diaryList: '',
        timeDesign: '',
        fullDate: fullDateStr,
        content: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      currentDate.setDate(currentDate.getDate() + 1);
    }
    
    return entries;
  };

  // 保存日记条目
  const saveDiaryEntry = async (entry: DiaryEntry) => {
    const updatedEntries = diaryEntries.map(e => {
      if (e.id === entry.id) {
        return {
          ...entry,
          hasDiary: !!entry.content,
          updatedAt: Date.now()
        };
      }
      return e;
    });
    
    await saveData('diaryEntries', updatedEntries);
    setDiaryEntries(updatedEntries);
    setSelectedEntry(null);
    setShowEntryForm(false);
  };

  // 更新日记内容
  const updateDiaryContent = (content: string) => {
    if (selectedEntry) {
      setSelectedEntry(prev => {
        if (!prev) return null;
        return {
          ...prev,
          content
        };
      });
    }
  };

  // 更新日记清单
  const updateDiaryList = (diaryList: string) => {
    if (selectedEntry) {
      setSelectedEntry(prev => {
        if (!prev) return null;
        return {
          ...prev,
          diaryList
        };
      });
    }
  };

  // 更新时间设计
  const updateTimeDesign = (timeDesign: string) => {
    if (selectedEntry) {
      setSelectedEntry(prev => {
        if (!prev) return null;
        return {
          ...prev,
          timeDesign
        };
      });
    }
  };

  // 更新情绪类型
  const updateEmotionType = (emotionType: DiaryEntry['emotionType']) => {
    if (selectedEntry) {
      setSelectedEntry(prev => {
        if (!prev) return null;
        return {
          ...prev,
          emotionType
        };
      });
    }
  };

  // 更新情绪强度
  const updateEmotionIntensity = (emotionIntensity: DiaryEntry['emotionIntensity']) => {
    if (selectedEntry) {
      setSelectedEntry(prev => {
        if (!prev) return null;
        return {
          ...prev,
          emotionIntensity
        };
      });
    }
  };

  // 更新情绪触发因素
  const updateEmotionTriggers = (emotionTriggers: string[]) => {
    if (selectedEntry) {
      setSelectedEntry(prev => {
        if (!prev) return null;
        return {
          ...prev,
          emotionTriggers
        };
      });
    }
  };

  // 更新情绪备注
  const updateEmotionNotes = (emotionNotes: string) => {
    if (selectedEntry) {
      setSelectedEntry(prev => {
        if (!prev) return null;
        return {
          ...prev,
          emotionNotes
        };
      });
    }
  };
  
  // 更新日记标签
  const updateDiaryTags = (tags: string[]) => {
    if (selectedEntry) {
      setSelectedEntry(prev => {
        if (!prev) return null;
        return {
          ...prev,
          tags
        };
      });
    }
  };

  // 情绪类型选项
  const emotionTypeOptions = [
    { value: 'happy', label: '开心', color: '#FFD700' },
    { value: 'calm', label: '平静', color: '#4682B4' },
    { value: 'confident', label: '自信', color: '#9370DB' },
    { value: 'grateful', label: '感恩', color: '#32CD32' },
    { value: 'neutral', label: '中立', color: '#A9A9A9' },
    { value: 'focused', label: '专注', color: '#FF8C00' },
    { value: 'tired', label: '疲惫', color: '#D3D3D3' },
    { value: 'anxious', label: '焦虑', color: '#FF6347' },
    { value: 'frustrated', label: '沮丧', color: '#8B0000' },
    { value: 'angry', label: '愤怒', color: '#FF0000' },
    { value: 'sad', label: '悲伤', color: '#1E90FF' }
  ] as const;

  // 切换日记条目
  const toggleDiaryEntry = (entry: DiaryEntry) => {
    setSelectedEntry(entry);
    setShowEntryForm(true);
  };

  // 计算当前日期
  const today = new Date();
  
  // 过滤日记条目
  const filteredEntries = diaryEntries.filter(entry => {
    // 解析日期字符串 MM/DD 格式
    const [monthStr, dayStr] = entry.date.split('/');
    const month = parseInt(monthStr, 10) - 1; // 转换为 0-11 的月份
    const day = parseInt(dayStr, 10);
    
    // 按年月过滤
    if (month !== currentMonth) {
      return false;
    }
    
    // 计算是否为今天
    const isToday = new Date(`${currentYear}-${month + 1}-${day}`).toDateString() === today.toDateString();
    
    // 按状态过滤
    if (activeFilter === 'today') {
      return isToday;
    } else if (activeFilter === 'has-diary') {
      return entry.hasDiary;
    }
    
    return true;
  });
  
  // 获取同一日期不同年份的日记
  const getSameDayEntries = (date: string) => {
    return diaryEntries
      .filter(entry => entry.date === date)
      .sort((a, b) => {
        // 提取年份并排序
        const yearA = parseInt(a.fullDate.split('年')[0], 10);
        const yearB = parseInt(b.fullDate.split('年')[0], 10);
        return yearA - yearB;
      });
  };

  // 生成月份选项
  const generateMonthOptions = () => {
    const months = ['一月', '二月', '三月', '四月', '五月', '六月', 
                   '七月', '八月', '九月', '十月', '十一月', '十二月'];
    return months.map((month, index) => (
      <option key={index} value={index}>
        {month}
      </option>
    ));
  };

  // 生成年份选项
  const generateYearOptions = () => {
    const years = [];
    const startYear = 2025;
    const endYear = new Date().getFullYear() + 5;
    
    for (let year = startYear; year <= endYear; year++) {
      years.push(year);
    }
    
    return years.map(year => (
      <option key={year} value={year}>
        {year}年
      </option>
    ));
  };

  // 渲染月份日历视图
  const renderMonthCalendar = () => {
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
    
    const calendarDays = [];
    
    // 填充空白日期
    for (let i = 0; i < firstDayOfMonth; i++) {
      calendarDays.push(<div key={`empty-${i}`} className="calendar-day empty"></div>);
    }
    
    // 填充当月日期
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${(currentMonth + 1).toString().padStart(2, '0')}/${day.toString().padStart(2, '0')}`;
      const entry = filteredEntries.find(e => e.date === dateStr);
      
      // 实时计算是否为今天
      const currentDate = new Date(currentYear, currentMonth, day);
      const isToday = currentDate.toDateString() === today.toDateString();
      const hasDiary = entry?.hasDiary || false;
      
      // 创建默认日记条目，用于没有日记的日期
      const defaultEntry: DiaryEntry = {
        id: `diary-${currentYear}-${(currentMonth + 1).toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`,
        date: dateStr,
        hasDiary: false,
        diaryList: '',
        timeDesign: '',
        fullDate: `${currentYear}年${currentMonth + 1}月${day}日`,
        content: '',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isToday: isToday
      };
      
      calendarDays.push(
        <div 
          key={`day-${day}`} 
          className={`calendar-day ${isToday ? 'today' : ''} ${hasDiary ? 'has-diary' : ''}`}
          onClick={() => toggleDiaryEntry(entry || defaultEntry)}
        >
          <div className="day-number">{day}</div>
          {hasDiary && <div className="diary-indicator">✓</div>}
          {entry?.emotionType && (
            <div 
              className="emotion-indicator"
              style={{
                backgroundColor: emotionTypeOptions.find(opt => opt.value === entry.emotionType)?.color || '#A9A9A9',
                color: '#fff',
                borderRadius: '50%',
                width: '12px',
                height: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '8px',
                marginTop: '4px'
              }}
            >
              {emotionTypeOptions.find(opt => opt.value === entry.emotionType)?.label.charAt(0)}
            </div>
          )}
        </div>
      );
    }
    
    return calendarDays;
  };
  
  // 搜索功能
  const performSearch = () => {
    if (!searchQuery.trim() && !searchFilters.emotionType && !searchFilters.hasDiary) {
      setShowSearchResults(false);
      return;
    }
    
    let results = [...diaryEntries];
    
    // 全文搜索
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      results = results.filter(entry => 
        entry.content?.toLowerCase().includes(query) ||
        entry.diaryList?.toLowerCase().includes(query) ||
        entry.timeDesign?.toLowerCase().includes(query) ||
        entry.emotionNotes?.toLowerCase().includes(query) ||
        entry.fullDate.includes(query) ||
        entry.tags?.some(tag => tag.toLowerCase().includes(query))
      );
    }
    
    // 情绪类型筛选
    if (searchFilters.emotionType) {
      results = results.filter(entry => entry.emotionType === searchFilters.emotionType);
    }
    
    // 是否有日记筛选
    if (searchFilters.hasDiary) {
      results = results.filter(entry => entry.hasDiary);
    }
    
    // 日期范围筛选
    if (searchFilters.dateRange.start && searchFilters.dateRange.end) {
      const startDate = new Date(searchFilters.dateRange.start);
      const endDate = new Date(searchFilters.dateRange.end);
      
      results = results.filter(entry => {
        const [year] = entry.fullDate.split('年');
        const [month, day] = entry.date.split('/');
        const entryDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
        
        return entryDate >= startDate && entryDate <= endDate;
      });
    }
    
    setSearchResults(results);
    setShowSearchResults(true);
  };
  
  // 清除搜索
  const clearSearch = () => {
    setSearchQuery('');
    setSearchFilters({
      emotionType: '',
      hasDiary: false,
      dateRange: {
        start: '',
        end: ''
      }
    });
    setSearchResults([]);
    setShowSearchResults(false);
  };
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>(['diaryEntries']);
  const [dataStats, setDataStats] = useState<any>({});

  // 处理导入按钮点击
  const handleImportClick = (format: FileFormat) => {
    setSelectedImportFormat(format);
    setImportModalOpen(true);
  };

  // 处理导出按钮点击
  const handleExportClick = (format: FileFormat) => {
    setSelectedExportFormat(format);
    setExportModalOpen(true);
  };

  // 处理导入完成
  const handleImportComplete = async (result: any) => {
    console.log('导入完成:', result);
    // 导入完成后刷新数据
    const savedEntries = await getData<DiaryEntry[]>('diaryEntries', []);
    
    // 只保留当前年份的数据
    const filteredEntries = savedEntries.filter(entry => {
      const year = entry.fullDate.split('年')[0];
      return parseInt(year) === currentYear;
    });
    
    setDiaryEntries(filteredEntries);
    
    // 更新数据统计
    setDataStats({
      diaryEntries: savedEntries.length
    });
    
    setImportModalOpen(false);
  };

  // 处理导入
  const handleImport = async (fileContent: string | ArrayBuffer, format: FileFormat, options: any) => {
    return await dataManager.importData(fileContent, format, {
      mode: options.mode,
      validate: options.validate,
      skipExisting: options.skipExisting,
      progressCallback: options.progressCallback
    });
  };

  // 处理导出
  const handleExport = async (options: any) => {
    return await dataManager.exportData({
      types: options.types,
      format: options.format,
      scope: options.scope,
      progressCallback: options.progressCallback
    });
  };
  
  // 统计情绪数据
  const getEmotionStats = () => {
    // 获取所有有情绪记录的日记条目
    const emotionEntries = diaryEntries.filter(entry => entry.emotionType && entry.emotionIntensity);
    
    // 情绪类型分布
    const emotionDistribution: Record<string, number> = {};
    emotionEntries.forEach(entry => {
      if (entry.emotionType) {
        emotionDistribution[entry.emotionType] = (emotionDistribution[entry.emotionType] || 0) + 1;
      }
    });
    
    // 平均情绪强度
    const averageIntensity = emotionEntries.length > 0 
      ? emotionEntries.reduce((sum, entry) => sum + (entry.emotionIntensity || 0), 0) / emotionEntries.length
      : 0;
    
    // 按月份统计情绪
    const monthlyEmotionStats: Record<string, number> = {};
    emotionEntries.forEach(entry => {
      const year = entry.fullDate.split('年')[0];
      const month = entry.fullDate.split('年')[1].split('月')[0];
      const monthKey = `${year}-${month.padStart(2, '0')}`;
      monthlyEmotionStats[monthKey] = (monthlyEmotionStats[monthKey] || 0) + 1;
    });
    
    // 情绪趋势（最近12个月）
    const emotionTrend = Object.entries(monthlyEmotionStats)
      .sort()
      .slice(-12)
      .map(([month, count]) => ({
        month,
        count
      }));
    
    // 日记完成率统计
    const totalEntries = diaryEntries.length;
    const completedEntries = diaryEntries.filter(entry => entry.hasDiary).length;
    const completionRate = totalEntries > 0 ? Math.round((completedEntries / totalEntries) * 100) : 0;
    
    // 月度完成率
    const monthlyCompletionStats: Record<string, { total: number; completed: number; rate: number }> = {};
    diaryEntries.forEach(entry => {
      const year = entry.fullDate.split('年')[0];
      const month = entry.fullDate.split('年')[1].split('月')[0];
      const monthKey = `${year}-${month.padStart(2, '0')}`;
      
      if (!monthlyCompletionStats[monthKey]) {
        monthlyCompletionStats[monthKey] = { total: 0, completed: 0, rate: 0 };
      }
      
      monthlyCompletionStats[monthKey].total++;
      if (entry.hasDiary) {
        monthlyCompletionStats[monthKey].completed++;
      }
      
      monthlyCompletionStats[monthKey].rate = Math.round(
        (monthlyCompletionStats[monthKey].completed / monthlyCompletionStats[monthKey].total) * 100
      );
    });
    
    // 标签统计
    const tagStats: Record<string, number> = {};
    diaryEntries.forEach(entry => {
      entry.tags?.forEach(tag => {
        tagStats[tag] = (tagStats[tag] || 0) + 1;
      });
    });
    
    // 按情绪类型的平均强度
    const averageIntensityByType: Record<string, number> = {};
    const emotionTypeCounts: Record<string, number> = {};
    
    emotionEntries.forEach(entry => {
      if (entry.emotionType && entry.emotionIntensity) {
        averageIntensityByType[entry.emotionType] = 
          (averageIntensityByType[entry.emotionType] || 0) + entry.emotionIntensity;
        emotionTypeCounts[entry.emotionType] = (emotionTypeCounts[entry.emotionType] || 0) + 1;
      }
    });
    
    Object.keys(averageIntensityByType).forEach(emotionType => {
      averageIntensityByType[emotionType] = 
        Math.round((averageIntensityByType[emotionType] / emotionTypeCounts[emotionType]) * 10) / 10;
    });
    
    return {
      totalEmotionEntries: emotionEntries.length,
      emotionDistribution,
      averageIntensity: Math.round(averageIntensity * 10) / 10,
      averageIntensityByType,
      monthlyEmotionStats,
      emotionTrend,
      completionRate,
      totalEntries,
      completedEntries,
      monthlyCompletionStats,
      tagStats
    };
  };
  
  // 获取情绪统计数据
  const emotionStats = getEmotionStats();
  
  // 渲染情绪统计卡片
  const renderEmotionStats = () => {
    return (
      <div className="emotion-stats">
        <div className="stat-card">
          <div className="stat-number">{emotionStats.totalEmotionEntries}</div>
          <div className="stat-label">情绪记录数</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{emotionStats.averageIntensity}</div>
          <div className="stat-label">平均情绪强度</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{emotionStats.completionRate}%</div>
          <div className="stat-label">日记完成率</div>
        </div>
        {Object.entries(emotionStats.emotionDistribution).length > 0 && (
          <div className="stat-card">
            <div className="stat-number">
              {emotionTypeOptions.find(opt => opt.value === Object.entries(emotionStats.emotionDistribution)
                .sort(([,a], [,b]) => b - a)[0]?.[0])?.label || '暂无'}
            </div>
            <div className="stat-label">最常见情绪</div>
          </div>
        )}
      </div>
    );
  };
  
  // 渲染情绪趋势图
  const renderEmotionTrend = () => {
    if (emotionStats.emotionTrend.length === 0) {
      return null;
    }
    
    return (
      <div className="emotion-trend-section">
        <h4>情绪记录趋势（最近12个月）</h4>
        <div className="emotion-trend-chart">
          {emotionStats.emotionTrend.map((trend, index) => (
            <div key={index} className="trend-bar-container">
              <div className="trend-bar">
                <div 
                  className="trend-bar-fill"
                  style={{
                    height: `${Math.min(trend.count * 10, 100)}%`
                  }}
                ></div>
                <div className="trend-bar-count">{trend.count}</div>
              </div>
              <div className="trend-bar-label">{trend.month.split('-')[1]}</div>
            </div>
          ))}
        </div>
      </div>
    );
  };
  
  // 渲染月度完成率
  const renderMonthlyCompletion = () => {
    const monthlyStats = Object.entries(emotionStats.monthlyCompletionStats)
      .sort()
      .slice(-6); // 最近6个月
    
    if (monthlyStats.length === 0) {
      return null;
    }
    
    return (
      <div className="monthly-completion-section">
        <h4>月度完成率（最近6个月）</h4>
        <div className="completion-chart">
          {monthlyStats.map(([month, stats], index) => (
            <div key={index} className="completion-item">
              <div className="completion-bar">
                <div 
                  className="completion-bar-fill"
                  style={{
                    width: `${stats.rate}%`
                  }}
                ></div>
                <div className="completion-bar-rate">{stats.rate}%</div>
              </div>
              <div className="completion-label">{month}</div>
              <div className="completion-details">
                {stats.completed}/{stats.total}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };
  
  // 渲染标签云
  const renderTagCloud = () => {
    const tagStats = Object.entries(emotionStats.tagStats)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 20); // 最多显示20个标签
    
    if (tagStats.length === 0) {
      return null;
    }
    
    return (
      <div className="tag-cloud-section">
        <h4>标签统计</h4>
        <div className="tag-cloud">
          {tagStats.map(([tag, count], index) => (
            <span 
              key={index} 
              className="tag-cloud-item"
              style={{
                fontSize: `${Math.min(12 + count * 2, 24)}px`,
                opacity: Math.min(0.5 + count * 0.05, 1)
              }}
            >
              {tag} ({count})
            </span>
          ))}
        </div>
      </div>
    );
  };
  
  // 渲染情绪强度分析
  const renderEmotionIntensityAnalysis = () => {
    const intensityStats = Object.entries(emotionStats.averageIntensityByType);
    
    if (intensityStats.length === 0) {
      return null;
    }
    
    return (
      <div className="emotion-intensity-section">
        <h4>情绪强度分析</h4>
        <div className="intensity-chart">
          {intensityStats.map(([emotionType, intensity], index) => {
            const emotionOption = emotionTypeOptions.find(opt => opt.value === emotionType);
            return (
              <div key={index} className="intensity-item">
                <div className="intensity-label">
                  <span 
                    className="emotion-color-indicator"
                    style={{ backgroundColor: emotionOption?.color || '#ccc' }}
                  ></span>
                  {emotionOption?.label || emotionType}
                </div>
                <div className="intensity-bar">
                  <div 
                    className="intensity-bar-fill"
                    style={{
                      width: `${intensity * 20}%`,
                      backgroundColor: emotionOption?.color || '#ccc'
                    }}
                  ></div>
                  <div className="intensity-value">{intensity}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="multi-year-diary-page">
      <div className="page-header">
        <h1>多年日记系统</h1>
        <p>建立并维护连续的日记习惯，追踪多年日记记录情况</p>
        
        {/* 搜索区域 */}
        <div className="search-section">
          <div className="search-bar">
            <input
              type="text"
              placeholder="搜索日记内容、日期、情绪..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && performSearch()}
            />
            <button 
              className="btn btn-primary search-btn"
              onClick={performSearch}
            >
              搜索
            </button>
            {searchQuery || searchFilters.emotionType || searchFilters.hasDiary ? (
              <button 
                className="btn btn-secondary clear-btn"
                onClick={clearSearch}
              >
                清除
              </button>
            ) : null}
          </div>
          
          {/* 搜索筛选条件 */}
          <div className="search-filters">
            <div className="filter-group">
              <label>情绪类型:</label>
              <select
                value={searchFilters.emotionType}
                onChange={(e) => setSearchFilters(prev => ({ ...prev, emotionType: e.target.value }))}
              >
                <option value="">全部</option>
                {emotionTypeOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            
            <div className="filter-group">
              <label>
                <input
                  type="checkbox"
                  checked={searchFilters.hasDiary}
                  onChange={(e) => setSearchFilters(prev => ({ ...prev, hasDiary: e.target.checked }))}
                />
                仅显示已写日记
              </label>
            </div>
            
            {/* 导出功能 */}
        <div className="export-controls">
          <ImportExportButton
            operations={['import', 'export']}
            formats={['json', 'csv', 'excel']}
            onImport={handleImportClick}
            onExport={handleExportClick}
            buttonText="日记管理"
            className=""
          />
        </div>
          </div>
        </div>
        
        <div className="header-controls">
          <div className="date-selector">
            {/* 优化的年份选择器 */}
            <div className="year-selector-container">
              <div className="quick-year-buttons">
                <button 
                  className="btn btn-sm"
                  onClick={() => setCurrentYear(prev => prev - 1)}
                >
                  去年
                </button>
                <button 
                  className="btn btn-sm btn-primary"
                  onClick={() => setCurrentYear(new Date().getFullYear())}
                >
                  今年
                </button>
                <button 
                  className="btn btn-sm"
                  onClick={() => setCurrentYear(prev => prev + 1)}
                >
                  明年
                </button>
              </div>
              <div className="year-input-container">
                <input
                  type="number"
                  value={currentYear}
                  onChange={(e) => {
                    const year = parseInt(e.target.value);
                    if (!isNaN(year) && year >= 2000 && year <= 2100) {
                      setCurrentYear(year);
                    }
                  }}
                  min="2000"
                  max="2100"
                  placeholder="输入年份"
                />
                <select 
                  value={currentYear} 
                  onChange={(e) => setCurrentYear(parseInt(e.target.value))}
                  className="year-dropdown"
                >
                  {generateYearOptions()}
                </select>
              </div>
            </div>
            <select 
              value={currentMonth} 
              onChange={(e) => setCurrentMonth(parseInt(e.target.value))}
              className="month-select"
            >
              {generateMonthOptions()}
            </select>
          </div>
          
          <div className="filter-controls">
            <button 
              className={`filter-btn ${activeFilter === 'all' ? 'active' : ''}`}
              onClick={() => setActiveFilter('all')}
            >
              全部
            </button>
            <button 
              className={`filter-btn ${activeFilter === 'today' ? 'active' : ''}`}
              onClick={() => setActiveFilter('today')}
            >
              今日
            </button>
            <button 
              className={`filter-btn ${activeFilter === 'has-diary' ? 'active' : ''}`}
              onClick={() => setActiveFilter('has-diary')}
            >
              已写日记
            </button>
          </div>
        </div>
      </div>

      <div className="page-content">
        <div className="diary-layout">
          {/* 搜索结果展示 */}
          {showSearchResults && (
            <div className="search-results-section">
              <div className="search-results-header">
                <h2>搜索结果 ({searchResults.length})</h2>
                <button 
                  className="btn btn-secondary"
                  onClick={() => setShowSearchResults(false)}
                >
                  关闭
                </button>
              </div>
              
              <div className="search-results-list">
                {searchResults.length > 0 ? (
                  searchResults.map(entry => (
                    <div 
                      key={entry.id} 
                      className="search-result-item"
                      onClick={() => toggleDiaryEntry(entry)}
                    >
                      <div className="result-date">{entry.fullDate}</div>
                      {entry.hasDiary && (
                        <div className="result-content">
                          <p>{entry.content?.substring(0, 100)}{entry.content?.length > 100 ? '...' : ''}</p>
                          <div className="result-meta">
                            {entry.emotionType && (
                              <div 
                                className="result-emotion"
                                style={{
                                  backgroundColor: emotionTypeOptions.find(opt => opt.value === entry.emotionType)?.color || '#A9A9A9',
                                  color: '#fff',
                                  padding: '2px 8px',
                                  borderRadius: '12px',
                                  fontSize: '12px',
                                  display: 'inline-block',
                                  marginRight: '8px'
                                }}
                              >
                                {emotionTypeOptions.find(opt => opt.value === entry.emotionType)?.label}
                              </div>
                            )}
                            {entry.tags && entry.tags.length > 0 && (
                              <div className="result-tags">
                                {entry.tags.map((tag, index) => (
                                  <span key={index} className="result-tag">
                                    #{tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="no-results">
                    <p>没有找到匹配的日记</p>
                  </div>
                )}
              </div>
            </div>
          )}
          
          {/* 日历视图 */}
          <div className="calendar-section">
            <div className="calendar-header">
              <div className="calendar-navigation">
                <button 
                  className="nav-btn nav-btn-prev-year"
                  onClick={() => setCurrentYear(prev => prev - 1)}
                >
                  &lt;&lt; 上一年
                </button>
                <button 
                  className="nav-btn nav-btn-prev"
                  onClick={() => {
                    if (currentMonth === 0) {
                      setCurrentYear(prev => prev - 1);
                      setCurrentMonth(11);
                    } else {
                      setCurrentMonth(prev => prev - 1);
                    }
                  }}
                >
                  &lt; 上月
                </button>
                
                <h2>{currentYear}年{currentMonth + 1}月</h2>
                
                <button 
                  className="nav-btn nav-btn-today"
                  onClick={() => {
                    const today = new Date();
                    setCurrentYear(today.getFullYear());
                    setCurrentMonth(today.getMonth());
                  }}
                >
                  今天
                </button>
                
                <button 
                  className="nav-btn nav-btn-next"
                  onClick={() => {
                    if (currentMonth === 11) {
                      setCurrentYear(prev => prev + 1);
                      setCurrentMonth(0);
                    } else {
                      setCurrentMonth(prev => prev + 1);
                    }
                  }}
                >
                  下月 &gt;
                </button>
                <button 
                  className="nav-btn nav-btn-next-year"
                  onClick={() => setCurrentYear(prev => prev + 1)}
                >
                  下一年 &gt;&gt;
                </button>
              </div>
            </div>
            
            <div className="calendar-weekdays">
              {['日', '一', '二', '三', '四', '五', '六'].map(day => (
                <div key={day} className="weekday">
                  {day}
                </div>
              ))}
            </div>
            
            <div className="calendar-grid">
              {renderMonthCalendar()}
            </div>
          </div>

          {/* 日记内容区域 */}
          <div className={`diary-content-section ${showEntryForm && selectedEntry ? 'has-form' : ''}`}>
            {showEntryForm && selectedEntry ? (
              <div className="diary-entry-form">
                <div className="form-header">
                  <h2>{selectedEntry.fullDate}</h2>
                  <div className="form-actions">
                    <button 
                      className="btn btn-secondary" 
                      onClick={() => {
                        setShowEntryForm(false);
                        setSelectedEntry(null);
                      }}
                    >
                      取消
                    </button>
                    <button 
                      className="btn btn-primary" 
                      onClick={() => selectedEntry && saveDiaryEntry(selectedEntry)}
                    >
                      保存
                    </button>
                  </div>
                </div>
                
                <div className="form-content">
                  {/* 查看不同年份同一天的日记 */}
                  <div className="form-section">
                    <h3>历年今日</h3>
                    <div className="same-day-entries">
                      {getSameDayEntries(selectedEntry.date).map((entry, index) => {
                        const year = entry.fullDate.split('年')[0];
                        return (
                          <div key={index} className="same-day-entry">
                            <div className="same-day-header">
                              <h4>{year}年</h4>
                              {entry.hasDiary && (
                                <button 
                                  className="btn btn-sm btn-primary"
                                  onClick={() => {
                                    setSelectedEntry(entry);
                                  }}
                                >
                                  查看详情
                                </button>
                              )}
                            </div>
                            {entry.hasDiary && (
                              <div className="same-day-preview">
                                <p>{entry.content.substring(0, 100)}{entry.content.length > 100 ? '...' : ''}</p>
                                {entry.emotionType && (
                                  <div className="same-day-emotion" style={{ 
                                    backgroundColor: emotionTypeOptions.find(opt => opt.value === entry.emotionType)?.color || '#A9A9A9',
                                    color: '#fff',
                                    padding: '2px 8px',
                                    borderRadius: '12px',
                                    fontSize: '12px',
                                    marginTop: '4px',
                                    display: 'inline-block'
                                  }}>
                                    {emotionTypeOptions.find(opt => opt.value === entry.emotionType)?.label} ({entry.emotionIntensity})
                                  </div>
                                )}
                              </div>
                            )}
                            {!entry.hasDiary && (
                              <div className="same-day-empty">
                                <p>这一年的今天没有写日记</p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  
                  {/* 情绪记录部分 */}
                  <div className="form-section">
                    <h3>今日情绪</h3>
                    
                    {/* 情绪类型选择 */}
                    <div className="emotion-section">
                      <label>情绪类型</label>
                      <div className="emotion-type-selector">
                        {emotionTypeOptions.map((option) => (
                          <button
                            key={option.value}
                            className={`emotion-type-btn ${selectedEntry.emotionType === option.value ? 'selected' : ''}`}
                            style={{
                              backgroundColor: selectedEntry.emotionType === option.value ? option.color : '#f0f0f0',
                              color: selectedEntry.emotionType === option.value ? '#fff' : '#333',
                              border: `2px solid ${option.color}`
                            }}
                            onClick={() => updateEmotionType(option.value)}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    
                    {/* 情绪强度 */}
                    <div className="emotion-section">
                      <label>情绪强度 ({selectedEntry.emotionIntensity || 0})</label>
                      <input
                        type="range"
                        min="1"
                        max="5"
                        value={selectedEntry.emotionIntensity || 1}
                        onChange={(e) => updateEmotionIntensity(parseInt(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                        className="emotion-intensity-slider"
                      />
                      <div className="emotion-intensity-labels">
                        <span>弱</span>
                        <span>中</span>
                        <span>强</span>
                      </div>
                    </div>
                    
                    {/* 情绪触发因素 */}
                    <div className="emotion-section">
                      <label>情绪触发因素</label>
                      <textarea
                        placeholder="是什么引发了这种情绪？（用逗号分隔多个因素）"
                        value={selectedEntry.emotionTriggers?.join(', ') || ''}
                        onChange={(e) => updateEmotionTriggers(e.target.value.split(',').map(trigger => trigger.trim()).filter(Boolean))}
                        rows={2}
                      />
                    </div>
                    
                    {/* 情绪备注 */}
                    <div className="emotion-section">
                      <label>情绪备注</label>
                      <textarea
                        placeholder="关于这种情绪的更多说明..."
                        value={selectedEntry.emotionNotes || ''}
                        onChange={(e) => updateEmotionNotes(e.target.value)}
                        rows={3}
                      />
                    </div>
                  </div>
                  
                  <div className="form-section">
                    <h3>每日日记</h3>
                    <textarea
                      value={selectedEntry.content || ''}
                      onChange={(e) => updateDiaryContent(e.target.value)}
                      placeholder="写下今天的心情、经历和想法..."
                      rows={10}
                    />
                  </div>
                  
                  <div className="form-section">
                    <h3>日记清单</h3>
                    <textarea
                      value={selectedEntry.diaryList}
                      onChange={(e) => updateDiaryList(e.target.value)}
                      placeholder="今日待办事项..."
                      rows={5}
                    />
                  </div>
                  
                  <div className="form-section">
                    <h3>时间设计</h3>
                    <textarea
                      value={selectedEntry.timeDesign}
                      onChange={(e) => updateTimeDesign(e.target.value)}
                      placeholder="今日时间安排..."
                      rows={5}
                    />
                  </div>
                  
                  <div className="form-section">
                    <h3>标签</h3>
                    <div className="tags-input-container">
                      <input
                        type="text"
                        placeholder="输入标签，按回车添加"
                        onKeyPress={(e) => {
                          if (e.key === 'Enter' && e.currentTarget.value.trim()) {
                            e.preventDefault();
                            const newTag = e.currentTarget.value.trim();
                            if (selectedEntry && (!selectedEntry.tags || !selectedEntry.tags.includes(newTag))) {
                              updateDiaryTags([...(selectedEntry.tags || []), newTag]);
                              e.currentTarget.value = '';
                            }
                          }
                        }}
                      />
                      <div className="tags-list">
                        {selectedEntry.tags?.map((tag, index) => (
                          <div key={index} className="tag-item">
                            {tag}
                            <button
                              className="tag-remove-btn"
                              onClick={() => {
                                if (selectedEntry) {
                                  updateDiaryTags(selectedEntry.tags.filter(t => t !== tag));
                                }
                              }}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="empty-content">
                <h3>选择日期</h3>
                <p>点击日历中的日期开始写日记</p>
              </div>
            )}
          </div>
        </div>

        {/* 日记统计 */}
        <div className="diary-stats">
          <div className="stat-card">
            <div className="stat-number">{diaryEntries.filter(e => e.hasDiary).length}</div>
            <div className="stat-label">总日记数</div>
          </div>
          <div className="stat-card">
            <div className="stat-number">{filteredEntries.filter(e => e.hasDiary).length}</div>
            <div className="stat-label">本月日记数</div>
          </div>
          <div className="stat-card">
            <div className="stat-number">{emotionStats.completionRate}%</div>
            <div className="stat-label">日记完成率</div>
          </div>
          <div className="stat-card">
            <div className="stat-number">{emotionStats.totalEmotionEntries}</div>
            <div className="stat-label">情绪记录</div>
          </div>
        </div>
        
        {/* 统计分析面板 */}
        <div className="analytics-panel">
          {/* 情绪统计 */}
          {emotionStats.totalEmotionEntries > 0 && (
            <div className="analytics-section emotion-stats-section">
              <h3>情绪统计</h3>
              <div className="emotion-stats">
                {renderEmotionStats()}
              </div>
              
              {/* 情绪分布 */}
              <div className="emotion-distribution">
                <h4>情绪分布</h4>
                <div className="emotion-bars">
                  {Object.entries(emotionStats.emotionDistribution)
                    .sort(([,a], [,b]) => b - a)
                    .map(([emotionType, count]) => {
                      const emotionOption = emotionTypeOptions.find(opt => opt.value === emotionType);
                      return (
                        <div key={emotionType} className="emotion-bar">
                          <div className="emotion-bar-label">
                            <span 
                              className="emotion-color-indicator"
                              style={{ backgroundColor: emotionOption?.color || '#ccc' }}
                            ></span>
                            {emotionOption?.label || emotionType}
                          </div>
                          <div className="emotion-bar-chart">
                            <div 
                              className="emotion-bar-fill"
                              style={{
                                width: `${(count / emotionStats.totalEmotionEntries) * 100}%`,
                                backgroundColor: emotionOption?.color || '#ccc'
                              }}
                            ></div>
                          </div>
                          <div className="emotion-bar-count">{count}</div>
                        </div>
                      );
                    })}
                </div>
              </div>
              
              {/* 情绪趋势图 */}
              {renderEmotionTrend()}
              
              {/* 情绪强度分析 */}
              {renderEmotionIntensityAnalysis()}
            </div>
          )}
          
          {/* 月度完成率 */}
          {renderMonthlyCompletion()}
          
          {/* 标签统计 */}
          {renderTagCloud()}
        </div>
      </div>
      
      {/* 导入模态框 */}
      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        format={selectedImportFormat}
        onImportComplete={handleImportComplete}
        onImport={handleImport}
        dataType="diaryEntries"
      />
      
      {/* 导出模态框 */}
      <ExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        defaultFormat={selectedExportFormat}
        dataTypes={dataTypes}
        onExport={handleExport}
        dataStats={dataStats}
        dataTypeLabels={{
          diaryEntries: '日记条目'
        }}
      />
    </div>
  );
};

export default MultiYearDiaryPage;