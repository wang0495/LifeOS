import React, { useState, useEffect } from 'react';
import { HabitGoal, KeyResult, HabitDefinition, ExcuseSolution, Reward } from '../types/index';
import { getData, saveData } from '../services/storageService';
import './HabitGoalPage.css';

const HabitGoalPage: React.FC = () => {
  // 状态管理
  const [habitGoals, setHabitGoals] = useState<HabitGoal[]>([]);
  const [habitDefinitions, setHabitDefinitions] = useState<HabitDefinition[]>([]);
  const [excuseSolutions, setExcuseSolutions] = useState<ExcuseSolution[]>([]);
  const [rewards, setRewards] = useState<Reward[]>([]);
  
  // 表单状态
  const [selectedGoal, setSelectedGoal] = useState<HabitGoal | null>(null);
  const [selectedDefinition, setSelectedDefinition] = useState<HabitDefinition | null>(null);
  const [selectedExcuse, setSelectedExcuse] = useState<ExcuseSolution | null>(null);
  const [selectedReward, setSelectedReward] = useState<Reward | null>(null);
  
  // 显示状态
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [showDefinitionForm, setShowDefinitionForm] = useState(false);
  const [showExcuseForm, setShowExcuseForm] = useState(false);
  const [showRewardForm, setShowRewardForm] = useState(false);
  
  // 标签页状态
  const [activeTab, setActiveTab] = useState<string>('goals');
  
  // 初始化数据
  useEffect(() => {
    const initializeData = async () => {
      // 初始化习惯目标
      const savedGoals = await getData<HabitGoal[]>('habitGoals', []);
      setHabitGoals(savedGoals);
      
      // 初始化习惯定义
      const savedDefinitions = await getData<HabitDefinition[]>('habitDefinitions', []);
      setHabitDefinitions(savedDefinitions);
      
      // 初始化借口解决方案
      const savedExcuses = await getData<ExcuseSolution[]>('excuseSolutions', []);
      setExcuseSolutions(savedExcuses);
      
      // 初始化奖励
      const savedRewards = await getData<Reward[]>('rewards', []);
      setRewards(savedRewards);
    };
    
    initializeData();
  }, []);
  
  // 保存习惯目标
  const saveHabitGoal = async (goal: HabitGoal) => {
    const updatedGoals = selectedGoal 
      ? habitGoals.map(g => g.id === goal.id ? goal : g)
      : [...habitGoals, goal];
    
    await saveData('habitGoals', updatedGoals);
    setHabitGoals(updatedGoals);
    setSelectedGoal(null);
    setShowGoalForm(false);
  };
  
  // 删除习惯目标
  const deleteHabitGoal = async (id: string) => {
    if (window.confirm('确定要删除这个习惯目标吗？')) {
      const updatedGoals = habitGoals.filter(g => g.id !== id);
      await saveData('habitGoals', updatedGoals);
      setHabitGoals(updatedGoals);
    }
  };
  
  // 保存习惯定义
  const saveHabitDefinition = async (definition: HabitDefinition) => {
    const updatedDefinitions = selectedDefinition 
      ? habitDefinitions.map(d => d.id === definition.id ? definition : d)
      : [...habitDefinitions, definition];
    
    await saveData('habitDefinitions', updatedDefinitions);
    setHabitDefinitions(updatedDefinitions);
    setSelectedDefinition(null);
    setShowDefinitionForm(false);
  };
  
  // 删除习惯定义
  const deleteHabitDefinition = async (id: string) => {
    if (window.confirm('确定要删除这个习惯定义吗？')) {
      const updatedDefinitions = habitDefinitions.filter(d => d.id !== id);
      await saveData('habitDefinitions', updatedDefinitions);
      setHabitDefinitions(updatedDefinitions);
    }
  };
  
  // 保存借口解决方案
  const saveExcuseSolution = async (excuse: ExcuseSolution) => {
    const updatedExcuses = selectedExcuse 
      ? excuseSolutions.map(e => e.id === excuse.id ? excuse : e)
      : [...excuseSolutions, excuse];
    
    await saveData('excuseSolutions', updatedExcuses);
    setExcuseSolutions(updatedExcuses);
    setSelectedExcuse(null);
    setShowExcuseForm(false);
  };
  
  // 删除借口解决方案
  const deleteExcuseSolution = async (id: string) => {
    if (window.confirm('确定要删除这个借口解决方案吗？')) {
      const updatedExcuses = excuseSolutions.filter(e => e.id !== id);
      await saveData('excuseSolutions', updatedExcuses);
      setExcuseSolutions(updatedExcuses);
    }
  };
  
  // 保存奖励
  const saveReward = async (reward: Reward) => {
    const updatedRewards = selectedReward 
      ? rewards.map(r => r.id === reward.id ? reward : r)
      : [...rewards, reward];
    
    await saveData('rewards', updatedRewards);
    setRewards(updatedRewards);
    setSelectedReward(null);
    setShowRewardForm(false);
  };
  
  // 删除奖励
  const deleteReward = async (id: string) => {
    if (window.confirm('确定要删除这个奖励吗？')) {
      const updatedRewards = rewards.filter(r => r.id !== id);
      await saveData('rewards', updatedRewards);
      setRewards(updatedRewards);
    }
  };
  
  // 创建新目标
  const createNewGoal = (): HabitGoal => ({
    id: `goal-${Date.now()}`,
    title: '',
    habits: [],
    totalTasks: 0,
    keyResults: [],
    motivation: '',
    period: 30,
    reward: '',
    status: 'not-started',
    createdAt: Date.now(),
    updatedAt: Date.now()
  });
  
  // 创建新习惯定义
  const createNewDefinition = (): HabitDefinition => ({
    id: `definition-${Date.now()}`,
    title: '',
    standard: '',
    type: 'behavior',
    status: 'active',
    backupPlan: '',
    minimumDays: 21,
    createdAt: Date.now(),
    updatedAt: Date.now()
  });
  
  // 创建新借口解决方案
  const createNewExcuse = (): ExcuseSolution => ({
    id: `excuse-${Date.now()}`,
    excuse: '',
    solution: '',
    createdAt: Date.now(),
    updatedAt: Date.now()
  });
  
  // 创建新奖励
  const createNewReward = (): Reward => ({
    id: `reward-${Date.now()}`,
    title: '',
    points: 10,
    description: '',
    available: true,
    createdAt: Date.now(),
    updatedAt: Date.now()
  });
  
  // 更新目标字段
  const updateGoalField = (field: keyof HabitGoal, value: any) => {
    if (selectedGoal) {
      setSelectedGoal(prev => {
        if (!prev) return null;
        return {
          ...prev,
          [field]: value,
          updatedAt: Date.now()
        };
      });
    }
  };
  
  // 更新习惯定义字段
  const updateDefinitionField = (field: keyof HabitDefinition, value: any) => {
    if (selectedDefinition) {
      setSelectedDefinition(prev => {
        if (!prev) return null;
        return {
          ...prev,
          [field]: value,
          updatedAt: Date.now()
        };
      });
    }
  };
  
  // 更新借口解决方案字段
  const updateExcuseField = (field: keyof ExcuseSolution, value: any) => {
    if (selectedExcuse) {
      setSelectedExcuse(prev => {
        if (!prev) return null;
        return {
          ...prev,
          [field]: value,
          updatedAt: Date.now()
        };
      });
    }
  };
  
  // 更新奖励字段
  const updateRewardField = (field: keyof Reward, value: any) => {
    if (selectedReward) {
      setSelectedReward(prev => {
        if (!prev) return null;
        return {
          ...prev,
          [field]: value,
          updatedAt: Date.now()
        };
      });
    }
  };
  
  // 更新关键结果
  const updateKeyResult = (index: number, field: keyof KeyResult, value: any) => {
    if (selectedGoal) {
      const updatedKeyResults = [...selectedGoal.keyResults];
      updatedKeyResults[index] = {
        ...updatedKeyResults[index],
        [field]: value
      };
      updateGoalField('keyResults', updatedKeyResults);
    }
  };
  
  // 添加关键结果
  const addKeyResult = () => {
    if (selectedGoal) {
      const newKeyResult: KeyResult = {
        id: `kr-${Date.now()}`,
        title: '',
        status: 'not-started',
        startDate: Date.now(),
        endDate: Date.now() + 30 * 24 * 60 * 60 * 1000,
        targetValue: 0,
        actualValue: 0
      };
      updateGoalField('keyResults', [...selectedGoal.keyResults, newKeyResult]);
    }
  };
  
  // 删除关键结果
  const removeKeyResult = (index: number) => {
    if (selectedGoal) {
      const updatedKeyResults = selectedGoal.keyResults.filter((_, i) => i !== index);
      updateGoalField('keyResults', updatedKeyResults);
    }
  };
  
  return (
    <div className="habit-goal-page">
      <div className="page-header">
        <h1>习惯养成系统</h1>
        <p>建立和维护良好习惯，通过系统化方法实现长期目标</p>
      </div>
      
      <div className="page-content">
        {/* 标签页导航 */}
        <div className="tab-navigation">
          <button 
            className={`tab-btn ${activeTab === 'goals' ? 'active' : ''}`}
            onClick={() => setActiveTab('goals')}
          >
            习惯目标
          </button>
          <button 
            className={`tab-btn ${activeTab === 'definitions' ? 'active' : ''}`}
            onClick={() => setActiveTab('definitions')}
          >
            习惯定义
          </button>
          <button 
            className={`tab-btn ${activeTab === 'excuses' ? 'active' : ''}`}
            onClick={() => setActiveTab('excuses')}
          >
            借口解决方案
          </button>
          <button 
            className={`tab-btn ${activeTab === 'rewards' ? 'active' : ''}`}
            onClick={() => setActiveTab('rewards')}
          >
            奖励系统
          </button>
        </div>
        
        {/* 标签页内容 */}
        <div className="tab-content">
          {/* 习惯目标标签页 */}
          {activeTab === 'goals' && (
            <div className="goals-tab">
              <div className="section-header">
                <h2>习惯目标</h2>
                <button 
                  className="btn btn-primary"
                  onClick={() => {
                    setSelectedGoal(createNewGoal());
                    setShowGoalForm(true);
                  }}
                >
                  新建习惯目标
                </button>
              </div>
              
              <div className="goals-list">
                {habitGoals.length === 0 ? (
                  <div className="empty-state">
                    <h3>暂无习惯目标</h3>
                    <p>点击右上角按钮开始创建第一个习惯目标</p>
                  </div>
                ) : (
                  habitGoals.map(goal => (
                    <div key={goal.id} className={`goal-card ${goal.status}`}>
                      <div className="goal-header">
                        <h3>{goal.title}</h3>
                        <div className="goal-meta">
                          <span className={`status-badge ${goal.status}`}>
                            {goal.status === 'not-started' && '未开始'}
                            {goal.status === 'in-progress' && '进行中'}
                            {goal.status === 'completed' && '已完成'}
                          </span>
                          <span className="period-badge">{goal.period}天</span>
                        </div>
                      </div>
                      
                      <div className="goal-content">
                        <p className="motivation">
                          <strong>动机:</strong> {goal.motivation}
                        </p>
                        <div className="key-results">
                          <strong>关键结果:</strong>
                          <ul>
                            {goal.keyResults.map((kr, index) => (
                              <li key={index}>
                                {kr.title} - {kr.actualValue}/{kr.targetValue}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <p className="reward">
                          <strong>奖励:</strong> {goal.reward}
                        </p>
                      </div>
                      
                      <div className="goal-actions">
                        <button 
                          className="btn btn-secondary" 
                          onClick={() => {
                            setSelectedGoal(goal);
                            setShowGoalForm(true);
                          }}
                        >
                          编辑
                        </button>
                        <button 
                          className="btn btn-danger" 
                          onClick={() => deleteHabitGoal(goal.id)}
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
          
          {/* 习惯定义标签页 */}
          {activeTab === 'definitions' && (
            <div className="definitions-tab">
              <div className="section-header">
                <h2>习惯定义</h2>
                <button 
                  className="btn btn-primary"
                  onClick={() => {
                    setSelectedDefinition(createNewDefinition());
                    setShowDefinitionForm(true);
                  }}
                >
                  新建习惯定义
                </button>
              </div>
              
              <div className="definitions-list">
                {habitDefinitions.length === 0 ? (
                  <div className="empty-state">
                    <h3>暂无习惯定义</h3>
                    <p>点击右上角按钮开始创建第一个习惯定义</p>
                  </div>
                ) : (
                  habitDefinitions.map(definition => (
                    <div key={definition.id} className={`definition-card ${definition.status}`}>
                      <div className="definition-header">
                        <h3>{definition.title}</h3>
                        <div className="definition-meta">
                          <span className={`status-badge ${definition.status}`}>
                            {definition.status === 'active' && '激活'}
                            {definition.status === 'inactive' && '停用'}
                          </span>
                          <span className="type-badge">
                            {definition.type === 'behavior' && '行为习惯'}
                            {definition.type === 'physical' && '身体习惯'}
                          </span>
                        </div>
                      </div>
                      
                      <div className="definition-content">
                        <p className="standard">
                          <strong>标准:</strong> {definition.standard}
                        </p>
                        <p className="backup-plan">
                          <strong>备用计划:</strong> {definition.backupPlan}
                        </p>
                        <p className="minimum-days">
                          <strong>养成天数:</strong> {definition.minimumDays}天
                        </p>
                      </div>
                      
                      <div className="definition-actions">
                        <button 
                          className="btn btn-secondary" 
                          onClick={() => {
                            setSelectedDefinition(definition);
                            setShowDefinitionForm(true);
                          }}
                        >
                          编辑
                        </button>
                        <button 
                          className="btn btn-danger" 
                          onClick={() => deleteHabitDefinition(definition.id)}
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
          
          {/* 借口解决方案标签页 */}
          {activeTab === 'excuses' && (
            <div className="excuses-tab">
              <div className="section-header">
                <h2>借口解决方案</h2>
                <button 
                  className="btn btn-primary"
                  onClick={() => {
                    setSelectedExcuse(createNewExcuse());
                    setShowExcuseForm(true);
                  }}
                >
                  新建解决方案
                </button>
              </div>
              
              <div className="excuses-list">
                {excuseSolutions.length === 0 ? (
                  <div className="empty-state">
                    <h3>暂无借口解决方案</h3>
                    <p>点击右上角按钮开始创建第一个借口解决方案</p>
                  </div>
                ) : (
                  excuseSolutions.map(excuse => (
                    <div key={excuse.id} className="excuse-card">
                      <div className="excuse-header">
                        <h3>借口: {excuse.excuse}</h3>
                      </div>
                      
                      <div className="excuse-content">
                        <p className="solution">
                          <strong>解决方案:</strong> {excuse.solution}
                        </p>
                      </div>
                      
                      <div className="excuse-actions">
                        <button 
                          className="btn btn-secondary" 
                          onClick={() => {
                            setSelectedExcuse(excuse);
                            setShowExcuseForm(true);
                          }}
                        >
                          编辑
                        </button>
                        <button 
                          className="btn btn-danger" 
                          onClick={() => deleteExcuseSolution(excuse.id)}
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
          
          {/* 奖励系统标签页 */}
          {activeTab === 'rewards' && (
            <div className="rewards-tab">
              <div className="section-header">
                <h2>奖励系统</h2>
                <button 
                  className="btn btn-primary"
                  onClick={() => {
                    setSelectedReward(createNewReward());
                    setShowRewardForm(true);
                  }}
                >
                  新建奖励
                </button>
              </div>
              
              <div className="rewards-list">
                {rewards.length === 0 ? (
                  <div className="empty-state">
                    <h3>暂无奖励</h3>
                    <p>点击右上角按钮开始创建第一个奖励</p>
                  </div>
                ) : (
                  rewards.map(reward => (
                    <div key={reward.id} className={`reward-card ${reward.available ? 'available' : 'unavailable'}`}>
                      <div className="reward-header">
                        <h3>{reward.title}</h3>
                        <div className="reward-meta">
                          <span className="points-badge">{reward.points} 积分</span>
                          <span className={`availability-badge ${reward.available ? 'available' : 'unavailable'}`}>
                            {reward.available && '可用'}
                            {!reward.available && '不可用'}
                          </span>
                        </div>
                      </div>
                      
                      <div className="reward-content">
                        <p className="description">{reward.description}</p>
                      </div>
                      
                      <div className="reward-actions">
                        <button 
                          className="btn btn-secondary" 
                          onClick={() => {
                            setSelectedReward(reward);
                            setShowRewardForm(true);
                          }}
                        >
                          编辑
                        </button>
                        <button 
                          className="btn btn-danger" 
                          onClick={() => deleteReward(reward.id)}
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* 习惯目标表单 */}
      {showGoalForm && selectedGoal && (
        <div className="form-modal">
          <div className="modal-content">
            <div className="form-header">
              <h2>{selectedGoal.id.startsWith('goal-') ? '新建习惯目标' : '编辑习惯目标'}</h2>
              <button 
                className="close-btn" 
                onClick={() => setShowGoalForm(false)}
              >
                ×
              </button>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              saveHabitGoal(selectedGoal);
            }}>
              <div className="form-content">
                <div className="form-group">
                  <label htmlFor="goal-title">目标名称</label>
                  <input 
                    type="text" 
                    id="goal-title" 
                    value={selectedGoal.title}
                    onChange={(e) => updateGoalField('title', e.target.value)}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="goal-motivation">动机</label>
                  <textarea 
                    id="goal-motivation" 
                    value={selectedGoal.motivation}
                    onChange={(e) => updateGoalField('motivation', e.target.value)}
                    rows={3}
                    required
                  />
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="goal-period">周期 (天)</label>
                    <input 
                      type="number" 
                      id="goal-period" 
                      value={selectedGoal.period}
                      onChange={(e) => updateGoalField('period', parseInt(e.target.value))}
                      min="1"
                      required
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="goal-status">状态</label>
                    <select 
                      id="goal-status" 
                      value={selectedGoal.status}
                      onChange={(e) => updateGoalField('status', e.target.value as HabitGoal['status'])}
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
                    value={selectedGoal.reward}
                    onChange={(e) => updateGoalField('reward', e.target.value)}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>关键结果</label>
                  <div className="key-results-section">
                    {selectedGoal.keyResults.map((kr, index) => (
                      <div key={index} className="key-result-item">
                        <input 
                          type="text" 
                          placeholder="关键结果" 
                          value={kr.title}
                          onChange={(e) => updateKeyResult(index, 'title', e.target.value)}
                        />
                        <div className="key-result-values">
                          <input 
                            type="number" 
                            placeholder="实际值" 
                            value={kr.actualValue}
                            onChange={(e) => updateKeyResult(index, 'actualValue', parseInt(e.target.value))}
                          />
                          <span>/</span>
                          <input 
                            type="number" 
                            placeholder="目标值" 
                            value={kr.targetValue}
                            onChange={(e) => updateKeyResult(index, 'targetValue', parseInt(e.target.value))}
                          />
                        </div>
                        <button 
                          type="button" 
                          className="btn btn-danger btn-sm" 
                          onClick={() => removeKeyResult(index)}
                        >
                          删除
                        </button>
                      </div>
                    ))}
                    <button 
                      type="button" 
                      className="btn btn-secondary btn-sm add-key-result"
                      onClick={addKeyResult}
                    >
                      添加关键结果
                    </button>
                  </div>
                </div>
              </div>
              
              <div className="form-actions">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setShowGoalForm(false)}
                >
                  取消
                </button>
                <button type="submit" className="btn btn-primary">
                  保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      {/* 习惯定义表单 */}
      {showDefinitionForm && selectedDefinition && (
        <div className="form-modal">
          <div className="modal-content">
            <div className="form-header">
              <h2>{selectedDefinition.id.startsWith('definition-') ? '新建习惯定义' : '编辑习惯定义'}</h2>
              <button 
                className="close-btn" 
                onClick={() => setShowDefinitionForm(false)}
              >
                ×
              </button>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              saveHabitDefinition(selectedDefinition);
            }}>
              <div className="form-content">
                <div className="form-group">
                  <label htmlFor="definition-title">习惯名称</label>
                  <input 
                    type="text" 
                    id="definition-title" 
                    value={selectedDefinition.title}
                    onChange={(e) => updateDefinitionField('title', e.target.value)}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="definition-standard">标准</label>
                  <textarea 
                    id="definition-standard" 
                    value={selectedDefinition.standard}
                    onChange={(e) => updateDefinitionField('standard', e.target.value)}
                    rows={3}
                    required
                  />
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="definition-type">类型</label>
                    <select 
                      id="definition-type" 
                      value={selectedDefinition.type}
                      onChange={(e) => updateDefinitionField('type', e.target.value as HabitDefinition['type'])}
                    >
                      <option value="behavior">行为习惯</option>
                      <option value="physical">身体习惯</option>
                    </select>
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="definition-status">状态</label>
                    <select 
                      id="definition-status" 
                      value={selectedDefinition.status}
                      onChange={(e) => updateDefinitionField('status', e.target.value as HabitDefinition['status'])}
                    >
                      <option value="active">激活</option>
                      <option value="inactive">停用</option>
                    </select>
                  </div>
                </div>
                
                <div className="form-group">
                  <label htmlFor="definition-minimum-days">养成天数</label>
                  <input 
                    type="number" 
                    id="definition-minimum-days" 
                    value={selectedDefinition.minimumDays}
                    onChange={(e) => updateDefinitionField('minimumDays', parseInt(e.target.value))}
                    min="1"
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="definition-backup-plan">备用计划</label>
                  <textarea 
                    id="definition-backup-plan" 
                    value={selectedDefinition.backupPlan}
                    onChange={(e) => updateDefinitionField('backupPlan', e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
              
              <div className="form-actions">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setShowDefinitionForm(false)}
                >
                  取消
                </button>
                <button type="submit" className="btn btn-primary">
                  保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      {/* 借口解决方案表单 */}
      {showExcuseForm && selectedExcuse && (
        <div className="form-modal">
          <div className="modal-content">
            <div className="form-header">
              <h2>{selectedExcuse.id.startsWith('excuse-') ? '新建借口解决方案' : '编辑借口解决方案'}</h2>
              <button 
                className="close-btn" 
                onClick={() => setShowExcuseForm(false)}
              >
                ×
              </button>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              saveExcuseSolution(selectedExcuse);
            }}>
              <div className="form-content">
                <div className="form-group">
                  <label htmlFor="excuse-text">借口</label>
                  <input 
                    type="text" 
                    id="excuse-text" 
                    value={selectedExcuse.excuse}
                    onChange={(e) => updateExcuseField('excuse', e.target.value)}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="excuse-solution">解决方案</label>
                  <textarea 
                    id="excuse-solution" 
                    value={selectedExcuse.solution}
                    onChange={(e) => updateExcuseField('solution', e.target.value)}
                    rows={4}
                    required
                  />
                </div>
              </div>
              
              <div className="form-actions">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setShowExcuseForm(false)}
                >
                  取消
                </button>
                <button type="submit" className="btn btn-primary">
                  保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      {/* 奖励表单 */}
      {showRewardForm && selectedReward && (
        <div className="form-modal">
          <div className="modal-content">
            <div className="form-header">
              <h2>{selectedReward.id.startsWith('reward-') ? '新建奖励' : '编辑奖励'}</h2>
              <button 
                className="close-btn" 
                onClick={() => setShowRewardForm(false)}
              >
                ×
              </button>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              saveReward(selectedReward);
            }}>
              <div className="form-content">
                <div className="form-group">
                  <label htmlFor="reward-title">奖励名称</label>
                  <input 
                    type="text" 
                    id="reward-title" 
                    value={selectedReward.title}
                    onChange={(e) => updateRewardField('title', e.target.value)}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="reward-description">描述</label>
                  <textarea 
                    id="reward-description" 
                    value={selectedReward.description}
                    onChange={(e) => updateRewardField('description', e.target.value)}
                    rows={3}
                  />
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="reward-points">积分</label>
                    <input 
                      type="number" 
                      id="reward-points" 
                      value={selectedReward.points}
                      onChange={(e) => updateRewardField('points', parseInt(e.target.value))}
                      min="1"
                      required
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="reward-available">可用状态</label>
                    <select 
                      id="reward-available" 
                      value={selectedReward.available ? 'true' : 'false'}
                      onChange={(e) => updateRewardField('available', e.target.value === 'true')}
                    >
                      <option value="true">可用</option>
                      <option value="false">不可用</option>
                    </select>
                  </div>
                </div>
              </div>
              
              <div className="form-actions">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setShowRewardForm(false)}
                >
                  取消
                </button>
                <button type="submit" className="btn btn-primary">
                  保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default HabitGoalPage;