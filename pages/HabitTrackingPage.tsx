import React, { useState, useEffect } from 'react';
import { Habit, DailyHabit, HabitCompletion, WeeklyHabitOverview, MonthlyHabitDashboard } from '../types/index';
import { getData, saveData } from '../services/storageService';
import './HabitTrackingPage.css';

const HabitTrackingPage: React.FC = () => {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [dailyHabits, setDailyHabits] = useState<DailyHabit[]>([]);
  const [weeklyOverviews, setWeeklyOverviews] = useState<WeeklyHabitOverview[]>([]);
  const [monthlyDashboards, setMonthlyDashboards] = useState<MonthlyHabitDashboard[]>([]);
  
  const [activeTab, setActiveTab] = useState<'habits' | 'daily' | 'weekly' | 'monthly'>('daily');
  const [showHabitForm, setShowHabitForm] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [habitFormData, setHabitFormData] = useState<{ name: string; category: string }>({ name: '', category: '' });
  
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  
  // 初始化数据
  useEffect(() => {
    const initializeData = async () => {
      // 加载习惯定义
      let savedHabits = await getData<Habit[]>('habits', []);
      if (savedHabits.length === 0) {
        savedHabits = generateDefaultHabits();
        await saveData('habits', savedHabits);
      }
      setHabits(savedHabits);
      
      // 加载每日习惯记录
      const savedDailyHabits = await getData<DailyHabit[]>('dailyHabits', []);
      setDailyHabits(savedDailyHabits);
      
      // 加载周概览
      const savedWeeklyOverviews = await getData<WeeklyHabitOverview[]>('weeklyHabitOverviews', []);
      setWeeklyOverviews(savedWeeklyOverviews);
      
      // 加载月仪表盘
      const savedMonthlyDashboards = await getData<MonthlyHabitDashboard[]>('monthlyHabitDashboards', []);
      setMonthlyDashboards(savedMonthlyDashboards);
      
      // 创建或更新今天的习惯记录
      await ensureTodayHabitRecord(savedHabits, savedDailyHabits);
    };
    
    initializeData();
  }, []);
  
  // 生成默认习惯
  const generateDefaultHabits = (): Habit[] => {
    return [
      { id: 'habit-1', name: '早起', category: '健康', createdAt: Date.now() },
      { id: 'habit-2', name: '阅读', category: '学习', createdAt: Date.now() },
      { id: 'habit-3', name: '运动', category: '健康', createdAt: Date.now() },
      { id: 'habit-4', name: '冥想', category: '心理', createdAt: Date.now() },
      { id: 'habit-5', name: '写作', category: '创作', createdAt: Date.now() }
    ];
  };
  
  // 确保今天的习惯记录存在
  const ensureTodayHabitRecord = async (savedHabits: Habit[], savedDailyHabits: DailyHabit[]) => {
    const today = new Date().toISOString().split('T')[0];
    const todayRecord = savedDailyHabits.find(habit => habit.date === today);
    
    if (!todayRecord) {
      const newDailyHabit: DailyHabit = {
        id: `daily-${today}`,
        date: today,
        habits: savedHabits.map(habit => ({
          habitId: habit.id,
          completed: false
        })),
        percentage: 0,
        dayOfWeek: new Date().toLocaleDateString('zh-CN', { weekday: 'long' }),
        weeklyOverviewId: `weekly-${getWeekNumber(new Date())}`,
        monthlyOverviewId: `monthly-${new Date().getFullYear()}-${new Date().getMonth() + 1}`
      };
      
      const updatedDailyHabits = [...savedDailyHabits, newDailyHabit];
      await saveData('dailyHabits', updatedDailyHabits);
      setDailyHabits(updatedDailyHabits);
    }
  };
  
  // 获取周数
  const getWeekNumber = (date: Date) => {
    const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
    const pastDaysOfYear = (date.getTime() - firstDayOfYear.getTime()) / 86400000;
    return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
  };
  
  // 保存习惯
  const saveHabit = async () => {
    if (!habitFormData.name.trim()) return;
    
    if (editingHabit) {
      // 更新现有习惯
      const updatedHabits = habits.map(habit => {
        if (habit.id === editingHabit.id) {
          return {
            ...habit,
            name: habitFormData.name,
            category: habitFormData.category
          };
        }
        return habit;
      });
      await saveData('habits', updatedHabits);
      setHabits(updatedHabits);
    } else {
      // 添加新习惯
      const newHabit: Habit = {
        id: `habit-${Date.now()}`,
        name: habitFormData.name,
        category: habitFormData.category,
        createdAt: Date.now()
      };
      const updatedHabits = [...habits, newHabit];
      await saveData('habits', updatedHabits);
      setHabits(updatedHabits);
      
      // 更新所有每日习惯记录，添加新习惯
      const updatedDailyHabits = dailyHabits.map(daily => ({
        ...daily,
        habits: [...daily.habits, { habitId: newHabit.id, completed: false }],
        percentage: calculateCompletionPercentage([...daily.habits, { habitId: newHabit.id, completed: false }])
      }));
      await saveData('dailyHabits', updatedDailyHabits);
      setDailyHabits(updatedDailyHabits);
    }
    
    setShowHabitForm(false);
    resetHabitForm();
  };
  
  // 计算完成百分比
  const calculateCompletionPercentage = (habits: HabitCompletion[]) => {
    if (habits.length === 0) return 0;
    const completedHabits = habits.filter(habit => habit.completed).length;
    return Math.round((completedHabits / habits.length) * 100);
  };
  
  // 重置习惯表单
  const resetHabitForm = () => {
    setHabitFormData({ name: '', category: '' });
    setEditingHabit(null);
  };
  
  // 编辑习惯
  const editHabit = (habit: Habit) => {
    setEditingHabit(habit);
    setHabitFormData({ name: habit.name, category: habit.category });
    setShowHabitForm(true);
  };
  
  // 删除习惯
  const deleteHabit = async (habitId: string) => {
    const updatedHabits = habits.filter(habit => habit.id !== habitId);
    await saveData('habits', updatedHabits);
    setHabits(updatedHabits);
    
    // 更新所有每日习惯记录，删除该习惯
    const updatedDailyHabits = dailyHabits.map(daily => {
      const updatedHabits = daily.habits.filter(habit => habit.habitId !== habitId);
      return {
        ...daily,
        habits: updatedHabits,
        percentage: calculateCompletionPercentage(updatedHabits)
      };
    });
    await saveData('dailyHabits', updatedDailyHabits);
    setDailyHabits(updatedDailyHabits);
  };
  
  // 更新习惯完成状态
  const updateHabitCompletion = async (habitId: string, completed: boolean) => {
    const today = new Date().toISOString().split('T')[0];
    const updatedDailyHabits = dailyHabits.map(daily => {
      if (daily.date === today) {
        const updatedHabits = daily.habits.map(habit => {
          if (habit.habitId === habitId) {
            return { ...habit, completed };
          }
          return habit;
        });
        return {
          ...daily,
          habits: updatedHabits,
          percentage: calculateCompletionPercentage(updatedHabits)
        };
      }
      return daily;
    });
    
    await saveData('dailyHabits', updatedDailyHabits);
    setDailyHabits(updatedDailyHabits);
  };
  
  // 获取今天的习惯记录
  const getTodayHabits = () => {
    const today = new Date().toISOString().split('T')[0];
    return dailyHabits.find(habit => habit.date === today) || {
      id: `daily-${today}`,
      date: today,
      habits: habits.map(habit => ({ habitId: habit.id, completed: false })),
      percentage: 0,
      dayOfWeek: new Date().toLocaleDateString('zh-CN', { weekday: 'long' }),
      weeklyOverviewId: `weekly-${getWeekNumber(new Date())}`,
      monthlyOverviewId: `monthly-${new Date().getFullYear()}-${new Date().getMonth() + 1}`
    };
  };
  
  // 获取指定日期的习惯记录
  const getDateHabits = (date: string) => {
    return dailyHabits.find(habit => habit.date === date) || {
      id: `daily-${date}`,
      date,
      habits: habits.map(habit => ({ habitId: habit.id, completed: false })),
      percentage: 0,
      dayOfWeek: new Date(date).toLocaleDateString('zh-CN', { weekday: 'long' }),
      weeklyOverviewId: `weekly-${getWeekNumber(new Date(date))}`,
      monthlyOverviewId: `monthly-${new Date(date).getFullYear()}-${new Date(date).getMonth() + 1}`
    };
  };
  
  return (
    <div className="habit-tracking-page">
      <header className="page-header">
        <h1>SCAI 习惯追踪系统</h1>
        <p>追踪和养成良好的习惯，提升自我管理能力</p>
      </header>
      
      <div className="tabs-container">
        <div className="tabs">
          <button
            className={`tab-button ${activeTab === 'habits' ? 'active' : ''}`}
            onClick={() => setActiveTab('habits')}
          >
            习惯管理
          </button>
          <button
            className={`tab-button ${activeTab === 'daily' ? 'active' : ''}`}
            onClick={() => setActiveTab('daily')}
          >
            每日习惯
          </button>
          <button
            className={`tab-button ${activeTab === 'weekly' ? 'active' : ''}`}
            onClick={() => setActiveTab('weekly')}
          >
            周概览
          </button>
          <button
            className={`tab-button ${activeTab === 'monthly' ? 'active' : ''}`}
            onClick={() => setActiveTab('monthly')}
          >
            月仪表盘
          </button>
        </div>
      </div>
      
      <div className="tab-content">
        {/* 习惯管理 */}
        {activeTab === 'habits' && (
          <div className="habits-section">
            <div className="section-header">
              <h2>习惯列表</h2>
              <button className="primary-button" onClick={() => {
                setEditingHabit(null);
                setShowHabitForm(true);
              }}>
                添加习惯
              </button>
            </div>
            
            <div className="habits-grid">
              {habits.map(habit => (
                <div key={habit.id} className="habit-card">
                  <div className="habit-info">
                    <h3>{habit.name}</h3>
                    <span className="habit-category">{habit.category}</span>
                    <span className="habit-date">创建于: {new Date(habit.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div className="habit-actions">
                    <button className="secondary-button" onClick={() => editHabit(habit)}>
                      编辑
                    </button>
                    <button className="danger-button" onClick={() => deleteHabit(habit.id)}>
                      删除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {/* 每日习惯 */}
        {activeTab === 'daily' && (
          <div className="daily-section">
            <div className="section-header">
              <div className="date-selector">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  max={new Date().toISOString().split('T')[0]}
                />
                <button className="primary-button" onClick={() => setSelectedDate(new Date().toISOString().split('T')[0])}>
                  今天
                </button>
              </div>
            </div>
            
            <div className="daily-habits-container">
              <div className="completion-summary">
                <h3>{new Date(selectedDate).toLocaleDateString('zh-CN', { weekday: 'long' })} - 习惯完成情况</h3>
                <div className="completion-bar">
                  <div
                    className="completion-fill"
                    style={{ width: `${getDateHabits(selectedDate).percentage}%` }}
                  ></div>
                </div>
                <div className="completion-text">
                  完成率: {getDateHabits(selectedDate).percentage}%
                </div>
              </div>
              
              <div className="daily-habits-list">
                {habits.map(habit => {
                  const habitCompletion = getDateHabits(selectedDate).habits.find(h => h.habitId === habit.id);
                  return (
                    <div key={habit.id} className="daily-habit-item">
                      <div className="habit-check">
                        <input
                          type="checkbox"
                          checked={habitCompletion?.completed || false}
                          onChange={(e) => updateHabitCompletion(habit.id, e.target.checked)}
                          disabled={selectedDate !== new Date().toISOString().split('T')[0]}
                        />
                      </div>
                      <div className="habit-details">
                        <h4>{habit.name}</h4>
                        <span className="habit-category">{habit.category}</span>
                      </div>
                      <div className="habit-status">
                        {habitCompletion?.completed && (
                          <span className="status-badge completed">已完成</span>
                        )}
                        {!habitCompletion?.completed && (
                          <span className="status-badge pending">待完成</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              
              {habits.length === 0 && (
                <div className="empty-state">
                  <h3>还没有添加任何习惯</h3>
                  <p>点击"习惯管理"标签页添加你的第一个习惯</p>
                </div>
              )}
            </div>
          </div>
        )}
        
        {/* 周概览 */}
        {activeTab === 'weekly' && (
          <div className="weekly-section">
            <div className="section-header">
              <h2>周概览</h2>
            </div>
            
            <div className="weekly-content">
              <h3>本周习惯完成情况</h3>
              <p>这里将显示本周的习惯完成情况统计和分析</p>
              {/* 周概览内容将在后续实现 */}
            </div>
          </div>
        )}
        
        {/* 月仪表盘 */}
        {activeTab === 'monthly' && (
          <div className="monthly-section">
            <div className="section-header">
              <h2>月仪表盘</h2>
            </div>
            
            <div className="monthly-content">
              <h3>本月习惯完成情况</h3>
              <p>这里将显示本月的习惯完成情况统计和趋势分析</p>
              {/* 月仪表盘内容将在后续实现 */}
            </div>
          </div>
        )}
      </div>
      
      {/* 习惯表单模态框 */}
      {showHabitForm && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>{editingHabit ? '编辑习惯' : '添加习惯'}</h2>
              <button className="close-button" onClick={() => setShowHabitForm(false)}>
                ×
              </button>
            </div>
            
            <div className="modal-body">
              <form onSubmit={(e) => { e.preventDefault(); saveHabit(); }} className="habit-form">
                <div className="form-group">
                  <label htmlFor="habit-name">习惯名称</label>
                  <input
                    type="text"
                    id="habit-name"
                    value={habitFormData.name}
                    onChange={(e) => setHabitFormData({ ...habitFormData, name: e.target.value })}
                    required
                    placeholder="例如：早起、阅读、运动"
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="habit-category">分类</label>
                  <input
                    type="text"
                    id="habit-category"
                    value={habitFormData.category}
                    onChange={(e) => setHabitFormData({ ...habitFormData, category: e.target.value })}
                    required
                    placeholder="例如：健康、学习、工作、生活"
                  />
                </div>
                
                <div className="modal-footer">
                  <button type="button" className="secondary-button" onClick={() => setShowHabitForm(false)}>
                    取消
                  </button>
                  <button type="submit" className="primary-button">
                    保存
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HabitTrackingPage;