import React, { useState, useEffect } from 'react';
import {
  Habit,
  HabitDefinition,
  DailyHabit,
  HabitGoal,
  KeyResult
} from '../types/index';
import habitService from '../services/habitService';
import { saveData } from '../services/storageService';
import ResetButton from '../components/common/ResetButton';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { dataManager } from '../core/data/DataManager';
import { FileFormat } from '../components/import-export/ImportExportButton';

import './HabitManagementPage.css';

const HabitManagementPage: React.FC = () => {
  // 状态管理
  const [activeTab, setActiveTab] = useState<'habits' | 'goals' | 'daily' | 'analytics'>('habits');
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>(['Habits', 'HabitDefinitions', 'DailyHabits', 'HabitGoals']);
  const [dataStats, setDataStats] = useState<Record<string, number>>({});
  
  // 习惯相关状态
  const [habitsWithDefinitions, setHabitsWithDefinitions] = useState<Array<{
    habit: Habit;
    definition?: HabitDefinition;
  }>>([]);
  const [showHabitForm, setShowHabitForm] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [habitFormData, setHabitFormData] = useState<{
    name: string;
    category: string;
    standard: string;
    type: 'behavior' | 'physical';
    backupPlan: string;
    minimumDays: number;
  }>({
    name: '',
    category: '',
    standard: '',
    type: 'behavior',
    backupPlan: '',
    minimumDays: 21
  });
  
  // 每日习惯状态
  const [dailyHabits, setDailyHabits] = useState<DailyHabit[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  
  // 习惯目标状态
  const [habitGoals, setHabitGoals] = useState<HabitGoal[]>([]);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [editingGoal, setEditingGoal] = useState<HabitGoal | null>(null);
  const [goalFormData, setGoalFormData] = useState<{
    title: string;
    motivation: string;
    period: number;
    status: 'not-started' | 'in-progress' | 'completed';
    reward: string;
    keyResults: Array<{
      id: string;
      title: string;
      status: 'not-started' | 'in-progress' | 'completed';
      targetValue: number;
      actualValue: number;
    }>;
  }>({
    title: '',
    motivation: '',
    period: 30,
    status: 'not-started',
    reward: '',
    keyResults: [{
      id: `kr-${Date.now()}-1`,
      title: '',
      status: 'not-started',
      targetValue: 0,
      actualValue: 0
    }]
  });
  
  // 初始化数据
  useEffect(() => {
    const initializeData = async () => {
      await loadHabitsWithDefinitions();
      await loadDailyHabits();
      await loadHabitGoals();
      
      // 更新数据统计
      updateDataStats();
    };
    initializeData();
  }, []);
  
  // 更新数据统计
  const updateDataStats = () => {
    setDataStats({
      Habits: habitsWithDefinitions.length,
      HabitDefinitions: habitsWithDefinitions.filter(item => item.definition).length,
      DailyHabits: dailyHabits.length,
      HabitGoals: habitGoals.length
    });
  };
  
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
    console.log('习惯数据导入完成:', result);
    // 刷新页面数据
    await loadHabitsWithDefinitions();
    await loadDailyHabits();
    await loadHabitGoals();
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
  
  // 加载习惯及其定义
  const loadHabitsWithDefinitions = async () => {
    const habitsData = await habitService.getAllHabitsWithDefinitions();
    setHabitsWithDefinitions(habitsData);
  };
  
  // 加载每日习惯
  const loadDailyHabits = async () => {
    const dailyHabitsData = await habitService.getDailyHabits();
    setDailyHabits(dailyHabitsData);
  };
  
  // 加载习惯目标
  const loadHabitGoals = async () => {
    const goalsData = await habitService.getHabitGoals();
    setHabitGoals(goalsData);
  };
  
  // 保存习惯及其定义
  const saveHabit = async () => {
    if (!habitFormData.name.trim()) return;
    
    try {
      // 生成唯一ID
      const habitId = editingHabit?.id || `habit-${Date.now()}`;
      const definitionId = editingHabit?.definitionId || `definition-${Date.now()}`;
      
      // 创建或更新习惯
      const habit: Habit = {
        id: habitId,
        name: habitFormData.name,
        category: habitFormData.category,
        definitionId,
        createdAt: editingHabit?.createdAt || Date.now()
      };
      await habitService.saveHabit(habit);
      
      // 创建或更新习惯定义
      const definition: HabitDefinition = {
        id: definitionId,
        title: habitFormData.name,
        standard: habitFormData.standard,
        type: habitFormData.type,
        status: 'active',
        backupPlan: habitFormData.backupPlan,
        minimumDays: habitFormData.minimumDays,
        habitId,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      await habitService.saveHabitDefinition(definition);
      
      // 更新状态
      await loadHabitsWithDefinitions();
      setShowHabitForm(false);
      resetHabitForm();
    } catch (error) {
      console.error('保存习惯失败:', error);
    }
  };
  
  // 重置习惯表单
  const resetHabitForm = () => {
    setHabitFormData({
      name: '',
      category: '',
      standard: '',
      type: 'behavior',
      backupPlan: '',
      minimumDays: 21
    });
    setEditingHabit(null);
  };
  
  // 编辑习惯
  const editHabit = (habitWithDef: { habit: Habit; definition?: HabitDefinition }) => {
    setEditingHabit(habitWithDef.habit);
    setHabitFormData({
      name: habitWithDef.habit.name,
      category: habitWithDef.habit.category,
      standard: habitWithDef.definition?.standard || '',
      type: habitWithDef.definition?.type || 'behavior',
      backupPlan: habitWithDef.definition?.backupPlan || '',
      minimumDays: habitWithDef.definition?.minimumDays || 21
    });
    setShowHabitForm(true);
  };
  
  // 删除习惯
  const deleteHabit = async (habitId: string) => {
    if (window.confirm('确定要删除这个习惯吗？')) {
      await habitService.deleteHabit(habitId);
      await loadHabitsWithDefinitions();
      await loadDailyHabits();
    }
  };
  
  // 重置目标表单
  const resetGoalForm = () => {
    setGoalFormData({
      title: '',
      motivation: '',
      period: 30,
      status: 'not-started',
      reward: '',
      keyResults: [{
        id: `kr-${Date.now()}-1`,
        title: '',
        status: 'not-started',
        targetValue: 0,
        actualValue: 0
      }]
    });
    setEditingGoal(null);
  };
  
  // 编辑目标
  const editGoal = (goal: HabitGoal) => {
    setEditingGoal(goal);
    setGoalFormData({
      title: goal.title,
      motivation: goal.motivation,
      period: goal.period,
      status: goal.status,
      reward: goal.reward,
      keyResults: goal.keyResults.map(kr => ({
        id: kr.id,
        title: kr.title,
        status: kr.status,
        targetValue: kr.targetValue,
        actualValue: kr.actualValue
      }))
    });
    setShowGoalForm(true);
  };
  
  // 删除目标
  const deleteGoal = async (id: string) => {
    if (window.confirm('确定要删除这个习惯目标吗？')) {
      await habitService.deleteHabitGoal(id);
      await loadHabitGoals();
    }
  };
  
  // 保存目标
  const saveGoal = async () => {
    if (!goalFormData.title.trim()) return;
    
    try {
      // 生成唯一ID
      const goalId = editingGoal?.id || `goal-${Date.now()}`;
      
      // 创建目标
      const goal: HabitGoal = {
        id: goalId,
        title: goalFormData.title,
        habits: [], // 暂时为空，后续可以添加习惯关联
        totalTasks: goalFormData.keyResults.length,
        keyResults: goalFormData.keyResults.map(kr => ({
          id: kr.id,
          title: kr.title,
          status: kr.status,
          targetValue: kr.targetValue,
          actualValue: kr.actualValue,
          startDate: Date.now(),
          endDate: Date.now() + (goalFormData.period * 24 * 60 * 60 * 1000)
        })),
        motivation: goalFormData.motivation,
        period: goalFormData.period,
        reward: goalFormData.reward,
        status: goalFormData.status,
        createdAt: editingGoal?.createdAt || Date.now(),
        updatedAt: Date.now()
      };
      await habitService.saveHabitGoal(goal);
      
      // 更新状态
      await loadHabitGoals();
      setShowGoalForm(false);
      resetGoalForm();
    } catch (error) {
      console.error('保存目标失败:', error);
    }
  };

  // 重置所有数据
  const resetAllData = async () => {
    try {
      // 清空本地存储
      await saveData('habits', []);
      await saveData('habitDefinitions', []);
      await saveData('dailyHabits', []);
      await saveData('habitGoals', []);
      
      // 重置状态
      setHabitsWithDefinitions([]);
      setDailyHabits([]);
      setHabitGoals([]);
      setShowHabitForm(false);
      setShowGoalForm(false);
      setEditingHabit(null);
      setEditingGoal(null);
      resetHabitForm();
      resetGoalForm();
    } catch (error) {
      console.error('重置习惯数据失败:', error);
      throw error;
    }
  };
  
  // 更新习惯完成状态
  const updateHabitCompletion = async (habitId: string, completed: boolean) => {
    await habitService.updateHabitCompletion(selectedDate, habitId, completed);
    await loadDailyHabits();
  };
  
  // 获取指定日期的每日习惯
  const getDateHabits = () => {
    return dailyHabits.find(dh => dh.date === selectedDate) || {
      id: `daily-${selectedDate}`,
      date: selectedDate,
      habits: habitsWithDefinitions.map(({ habit }) => ({ habitId: habit.id, completed: false })),
      percentage: 0,
      dayOfWeek: new Date(selectedDate).toLocaleDateString('zh-CN', { weekday: 'long' }),
      weeklyOverviewId: `weekly-${getWeekNumber(new Date(selectedDate))}`,
      monthlyOverviewId: `monthly-${new Date(selectedDate).getFullYear()}-${new Date(selectedDate).getMonth() + 1}`
    };
  };
  
  // 获取周数
  const getWeekNumber = (date: Date) => {
    const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
    const pastDaysOfYear = (date.getTime() - firstDayOfYear.getTime()) / 86400000;
    return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
  };
  
  // 渲染习惯列表
  const renderHabitsTab = () => {
    return (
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
          {habitsWithDefinitions.map(({ habit, definition }) => (
            <div key={habit.id} className="habit-card">
              <div className="habit-info">
                <h3>{habit.name}</h3>
                <span className="habit-category">{habit.category}</span>
                <span className="habit-date">创建于: {new Date(habit.createdAt).toLocaleDateString()}</span>
                
                {definition && (
                  <div className="habit-definition">
                    <p><strong>标准:</strong> {definition.standard}</p>
                    <p><strong>类型:</strong> {definition.type === 'behavior' ? '行为习惯' : '身体习惯'}</p>
                    <p><strong>养成天数:</strong> {definition.minimumDays}天</p>
                    <p><strong>状态:</strong> <span className={`status-badge ${definition.status}`}>
                      {definition.status === 'active' ? '激活' : '停用'}
                    </span></p>
                  </div>
                )}
              </div>
              
              <div className="habit-actions">
                <button className="secondary-button" onClick={() => editHabit({ habit, definition })}>
                  编辑
                </button>
                <button className="danger-button" onClick={() => deleteHabit(habit.id)}>
                  删除
                </button>
              </div>
            </div>
          ))}
        </div>
        
        {habitsWithDefinitions.length === 0 && (
          <div className="empty-state">
            <h3>还没有添加任何习惯</h3>
            <p>点击"添加习惯"按钮开始创建你的第一个习惯</p>
          </div>
        )}
      </div>
    );
  };
  
  // 渲染习惯目标
  const renderGoalsTab = () => {
    return (
      <div className="goals-section">
        <div className="section-header">
            <h2>习惯目标</h2>
            <button className="primary-button" onClick={() => {
              setEditingGoal(null);
              setGoalFormData({
                title: '',
                motivation: '',
                period: 30,
                status: 'not-started',
                reward: '',
                keyResults: [{
                  id: `kr-${Date.now()}-1`,
                  title: '',
                  status: 'not-started',
                  targetValue: 0,
                  actualValue: 0
                }]
              });
              setShowGoalForm(true);
            }}>
              添加目标
            </button>
          </div>
        
        <div className="goals-list">
          {habitGoals.length > 0 ? (
            habitGoals.map(goal => (
              <div key={goal.id} className="goal-card">
                <h3>{goal.title}</h3>
                <p className="goal-meta">
                  <span>状态: <span className={`status-badge ${goal.status}`}>
                    {goal.status === 'not-started' ? '未开始' : 
                     goal.status === 'in-progress' ? '进行中' : '已完成'}
                  </span></span>
                  <span>周期: {goal.period}天</span>
                </p>
                <div className="key-results">
                  <h4>关键成果:</h4>
                  <ul>
                    {goal.keyResults.map((kr: KeyResult) => (
                      <li key={kr.id}>
                        {kr.title} - 
                        <span className={`status-badge ${kr.status}`}>
                          {kr.status === 'not-started' ? '未开始' : 
                           kr.status === 'in-progress' ? '进行中' : '已完成'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="goal-actions">
                  <button className="secondary-button" onClick={() => editGoal(goal)}>
                    编辑
                  </button>
                  <button className="danger-button" onClick={() => deleteGoal(goal.id)}>
                    删除
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="empty-state">
              <h3>还没有设置任何习惯目标</h3>
              <p>点击"添加目标"按钮开始创建你的第一个习惯目标</p>
            </div>
          )}
        </div>
      </div>
    );
  };
  
  // 渲染每日习惯
  const renderDailyTab = () => {
    const todayHabits = getDateHabits();
    
    return (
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
                style={{ width: `${todayHabits.percentage}%` }}
              ></div>
            </div>
            <div className="completion-text">
              完成率: {todayHabits.percentage}%
            </div>
          </div>
          
          <div className="daily-habits-list">
            {habitsWithDefinitions.map(({ habit }) => {
              const habitCompletion = todayHabits.habits.find(hc => hc.habitId === habit.id);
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
          
          {habitsWithDefinitions.length === 0 && (
            <div className="empty-state">
              <h3>还没有添加任何习惯</h3>
              <p>请先在"习惯列表"中添加习惯</p>
            </div>
          )}
        </div>
      </div>
    );
  };
  
  // 渲染统计分析
  const renderAnalyticsTab = () => {
    return (
      <div className="analytics-section">
        <div className="section-header">
          <h2>习惯统计分析</h2>
        </div>
        
        <div className="analytics-grid">
          <div className="analytics-card">
            <h3>习惯总数</h3>
            <div className="analytics-value">{habitsWithDefinitions.length}</div>
          </div>
          
          <div className="analytics-card">
            <h3>今日完成率</h3>
            <div className="analytics-value">
              {(() => {
                const today = getDateHabits();
                return `${today.percentage}%`;
              })()}
            </div>
          </div>
          
          <div className="analytics-card">
            <h3>活跃习惯</h3>
            <div className="analytics-value">
              {habitsWithDefinitions.filter(({ definition }) => definition?.status === 'active').length}
            </div>
          </div>
          
          <div className="analytics-card">
            <h3>目标数量</h3>
            <div className="analytics-value">{habitGoals.length}</div>
          </div>
        </div>
        
        <div className="habits-progress">
          <h3>习惯养成进度</h3>
          <div className="progress-list">
            {habitsWithDefinitions.map(({ habit, definition }) => {
              if (!definition) return null;
              
              return (
                <div key={habit.id} className="progress-item">
                  <div className="progress-header">
                    <h4>{habit.name}</h4>
                    <span>{definition.minimumDays}天养成计划</span>
                  </div>
                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{ width: '30%' }} // 这里应该是实际计算的进度，暂时用模拟数据
                    ></div>
                  </div>
                  <div className="progress-text">
                    <span>已坚持: 6天</span>
                    <span>剩余: {definition.minimumDays - 6}天</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };
  
  return (
    <div className="habit-management-page">
      <header className="page-header">
        <div className="header-content">
          <h1>SCAI 习惯管理系统</h1>
          <p>追踪和养成良好的习惯，提升自我管理能力</p>
          <div className="header-actions">
            <ResetButton
              onReset={resetAllData}
              confirmMessage="确定要重置所有习惯数据吗？此操作不可撤销。"
              successMessage="习惯数据重置成功"
              errorMessage="习惯数据重置失败"
            />
            <ImportExportButton
              operations={['import', 'export']}
              formats={['json', 'csv', 'excel']}
              onImport={handleImportClick}
              onExport={handleExportClick}
              buttonText="习惯数据管理"
              className=""
            />
          </div>
        </div>
      </header>
      
      <div className="tabs-container">
        <div className="tabs">
          <button
            className={`tab-button ${activeTab === 'habits' ? 'active' : ''}`}
            onClick={() => setActiveTab('habits')}
          >
            习惯列表
          </button>
          <button
            className={`tab-button ${activeTab === 'goals' ? 'active' : ''}`}
            onClick={() => setActiveTab('goals')}
          >
            目标管理
          </button>
          <button
            className={`tab-button ${activeTab === 'daily' ? 'active' : ''}`}
            onClick={() => setActiveTab('daily')}
          >
            每日追踪
          </button>
          <button
            className={`tab-button ${activeTab === 'analytics' ? 'active' : ''}`}
            onClick={() => setActiveTab('analytics')}
          >
            统计分析
          </button>
        </div>
      </div>
      

      
      <div className="tab-content">
        {activeTab === 'habits' && renderHabitsTab()}
        {activeTab === 'goals' && renderGoalsTab()}
        {activeTab === 'daily' && renderDailyTab()}
        {activeTab === 'analytics' && renderAnalyticsTab()}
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
                <div className="form-section">
                  <h3>基本信息</h3>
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
                </div>
                
                <div className="form-section">
                  <h3>养成定义</h3>
                  <div className="form-group">
                    <label htmlFor="habit-standard">执行标准</label>
                    <textarea
                      id="habit-standard"
                      value={habitFormData.standard}
                      onChange={(e) => setHabitFormData({ ...habitFormData, standard: e.target.value })}
                      required
                      placeholder="例如：每天7点前起床"
                      rows={3}
                    />
                  </div>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="habit-type">习惯类型</label>
                      <select
                        id="habit-type"
                        value={habitFormData.type}
                        onChange={(e) => setHabitFormData({ ...habitFormData, type: e.target.value as 'behavior' | 'physical' })}
                      >
                        <option value="behavior">行为习惯</option>
                        <option value="physical">身体习惯</option>
                      </select>
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="habit-minimum-days">养成天数</label>
                      <input
                        type="number"
                        id="habit-minimum-days"
                        value={habitFormData.minimumDays}
                        onChange={(e) => setHabitFormData({ ...habitFormData, minimumDays: parseInt(e.target.value) || 21 })}
                        min="7"
                        max="100"
                      />
                    </div>
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="habit-backup-plan">备用计划</label>
                    <textarea
                      id="habit-backup-plan"
                      value={habitFormData.backupPlan}
                      onChange={(e) => setHabitFormData({ ...habitFormData, backupPlan: e.target.value })}
                      placeholder="例如：如果起晚了，至少保证8点前起床"
                      rows={3}
                    />
                  </div>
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
      
      {/* 目标表单模态框 */}
      {showGoalForm && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>{editingGoal ? '编辑目标' : '添加目标'}</h2>
              <button className="close-button" onClick={() => setShowGoalForm(false)}>
                ×
              </button>
            </div>
            
            <div className="modal-body">
              <form onSubmit={(e) => { e.preventDefault(); saveGoal(); }} className="goal-form">
                <div className="form-section">
                  <h3>目标基本信息</h3>
                  <div className="form-group">
                    <label htmlFor="goal-title">目标名称</label>
                    <input
                      type="text"
                      id="goal-title"
                      value={goalFormData.title}
                      onChange={(e) => setGoalFormData({ ...goalFormData, title: e.target.value })}
                      required
                      placeholder="例如：坚持运动30天"
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="goal-motivation">动机</label>
                    <textarea
                      id="goal-motivation"
                      value={goalFormData.motivation}
                      onChange={(e) => setGoalFormData({ ...goalFormData, motivation: e.target.value })}
                      required
                      placeholder="例如：提高身体素质，增强免疫力"
                      rows={3}
                    />
                  </div>
                </div>
                
                <div className="form-section">
                  <h3>目标设置</h3>
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="goal-period">周期 (天)</label>
                      <input
                        type="number"
                        id="goal-period"
                        value={goalFormData.period}
                        onChange={(e) => setGoalFormData({ ...goalFormData, period: parseInt(e.target.value) || 30 })}
                        min="1"
                        max="365"
                      />
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="goal-status">状态</label>
                      <select
                        id="goal-status"
                        value={goalFormData.status}
                        onChange={(e) => setGoalFormData({ ...goalFormData, status: e.target.value as 'not-started' | 'in-progress' | 'completed' })}
                      >
                        <option value="not-started">未开始</option>
                        <option value="in-progress">进行中</option>
                        <option value="completed">已完成</option>
                      </select>
                    </div>
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="goal-reward">奖励</label>
                    <input
                      type="text"
                      id="goal-reward"
                      value={goalFormData.reward}
                      onChange={(e) => setGoalFormData({ ...goalFormData, reward: e.target.value })}
                      required
                      placeholder="例如：买一件新衣服"
                    />
                  </div>
                </div>
                
                <div className="form-section">
                  <h3>关键成果</h3>
                  {goalFormData.keyResults.map((kr, index) => (
                    <div key={kr.id} className="key-result-item">
                      <div className="form-group">
                        <label htmlFor={`kr-title-${index}`}>关键成果 {index + 1}</label>
                        <input
                          type="text"
                          id={`kr-title-${index}`}
                          value={kr.title}
                          onChange={(e) => {
                            const updatedKeyResults = [...goalFormData.keyResults];
                            updatedKeyResults[index].title = e.target.value;
                            setGoalFormData({ ...goalFormData, keyResults: updatedKeyResults });
                          }}
                          placeholder="例如：完成运动次数"
                        />
                      </div>
                      
                      <div className="form-row">
                        <div className="form-group">
                          <label htmlFor={`kr-status-${index}`}>状态</label>
                          <select
                            id={`kr-status-${index}`}
                            value={kr.status}
                            onChange={(e) => {
                              const updatedKeyResults = [...goalFormData.keyResults];
                              updatedKeyResults[index].status = e.target.value as 'not-started' | 'in-progress' | 'completed';
                              setGoalFormData({ ...goalFormData, keyResults: updatedKeyResults });
                            }}
                          >
                            <option value="not-started">未开始</option>
                            <option value="in-progress">进行中</option>
                            <option value="completed">已完成</option>
                          </select>
                        </div>
                        
                        <div className="form-group">
                          <label htmlFor={`kr-target-${index}`}>目标值</label>
                          <input
                            type="number"
                            id={`kr-target-${index}`}
                            value={kr.targetValue}
                            onChange={(e) => {
                              const updatedKeyResults = [...goalFormData.keyResults];
                              updatedKeyResults[index].targetValue = parseInt(e.target.value) || 0;
                              setGoalFormData({ ...goalFormData, keyResults: updatedKeyResults });
                            }}
                          />
                        </div>
                        
                        <div className="form-group">
                          <label htmlFor={`kr-actual-${index}`}>实际值</label>
                          <input
                            type="number"
                            id={`kr-actual-${index}`}
                            value={kr.actualValue}
                            onChange={(e) => {
                              const updatedKeyResults = [...goalFormData.keyResults];
                              updatedKeyResults[index].actualValue = parseInt(e.target.value) || 0;
                              setGoalFormData({ ...goalFormData, keyResults: updatedKeyResults });
                            }}
                          />
                        </div>
                        
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => {
                            if (goalFormData.keyResults.length > 1) {
                              const updatedKeyResults = goalFormData.keyResults.filter((_, i) => i !== index);
                              setGoalFormData({ ...goalFormData, keyResults: updatedKeyResults });
                            }
                          }}
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  ))}
                  
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      const updatedKeyResults = [...goalFormData.keyResults];
                      updatedKeyResults.push({
                        id: `kr-${Date.now()}-${updatedKeyResults.length + 1}`,
                        title: '',
                        status: 'not-started',
                        targetValue: 0,
                        actualValue: 0
                      });
                      setGoalFormData({ ...goalFormData, keyResults: updatedKeyResults });
                    }}
                  >
                    添加关键成果
                  </button>
                </div>
                
                <div className="modal-footer">
                  <button type="button" className="secondary-button" onClick={() => setShowGoalForm(false)}>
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
      
      {/* 导入模态框 */}
      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        format={selectedImportFormat}
        onImportComplete={handleImportComplete}
        onImport={handleImport}
        dataType="habits"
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
          Habits: '习惯数据',
          HabitDefinitions: '习惯定义',
          DailyHabits: '每日习惯',
          HabitGoals: '习惯目标'
        }}
      />
    </div>
  );
};

export default HabitManagementPage;
