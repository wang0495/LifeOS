import React, { useState, useEffect } from 'react';
import { FitnessProfile, WeightRecord, WorkoutPlan, WorkoutLog, MealLog, Recipe } from '../types/index';
import { getData, saveData } from '../services/storageService';
import ResetButton from '../components/common/ResetButton';
import { dataManager } from '../core/data/DataManager';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { FileFormat } from '../components/import-export/ImportExportButton';

import './FitnessCenterPage.css';

const FitnessCenterPage: React.FC = () => {
  // 状态管理
  const [profile, setProfile] = useState<FitnessProfile | null>(null);
  const [weightRecords, setWeightRecords] = useState<WeightRecord[]>([]);
  const [workoutPlans, setWorkoutPlans] = useState<WorkoutPlan[]>([]);
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>([]);
  const [mealLogs, setMealLogs] = useState<MealLog[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]); // 新增：食谱数据
  
  // 表单状态
  const [selectedPlan, setSelectedPlan] = useState<WorkoutPlan | null>(null);
  const [selectedLog, setSelectedLog] = useState<WorkoutLog | null>(null);
  const [selectedMeal, setSelectedMeal] = useState<MealLog | null>(null);
  const [selectedWeight, setSelectedWeight] = useState<WeightRecord | null>(null);
  
  // 显示状态
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [showLogForm, setShowLogForm] = useState(false);
  const [showMealForm, setShowMealForm] = useState(false);
  const [showWeightForm, setShowWeightForm] = useState(false);
  
  // 标签页状态
  const [activeTab, setActiveTab] = useState<string>('profile');
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>([
    'fitnessProfile', 
    'weightRecords', 
    'workoutPlans', 
    'workoutLogs', 
    'mealLogs', 
    'recipes'
  ]);
  const [dataStats, setDataStats] = useState<any>({});
  
  // 初始化数据
  useEffect(() => {
    const initializeData = async () => {
      // 初始化健身档案
      const savedProfile = await getData<FitnessProfile>('fitnessProfile', null);
      setProfile(savedProfile);
      
      // 初始化体重记录
      const savedWeightRecords = await getData<WeightRecord[]>('weightRecords', []);
      setWeightRecords(savedWeightRecords);
      
      // 初始化训练计划
      const savedWorkoutPlans = await getData<WorkoutPlan[]>('workoutPlans', []);
      setWorkoutPlans(savedWorkoutPlans);
      
      // 初始化训练日志
      const savedWorkoutLogs = await getData<WorkoutLog[]>('workoutLogs', []);
      setWorkoutLogs(savedWorkoutLogs);
      
      // 初始化饮食日志
      const savedMealLogs = await getData<MealLog[]>('mealLogs', []);
      setMealLogs(savedMealLogs);
      
      // 初始化食谱数据（新增）
      const savedRecipes = await getData<Recipe[]>('recipes', []);
      setRecipes(savedRecipes);
      
      // 更新数据统计
      updateDataStats(savedProfile, savedWeightRecords, savedWorkoutPlans, savedWorkoutLogs, savedMealLogs, savedRecipes);
    };
    
    initializeData();
  }, []);
  
  // 更新数据统计
  const updateDataStats = (profile: FitnessProfile | null, weightRecords: WeightRecord[], workoutPlans: WorkoutPlan[], workoutLogs: WorkoutLog[], mealLogs: MealLog[], recipes: Recipe[]) => {
    setDataStats({
      fitnessProfile: profile ? 1 : 0,
      weightRecords: weightRecords.length,
      workoutPlans: workoutPlans.length,
      workoutLogs: workoutLogs.length,
      mealLogs: mealLogs.length,
      recipes: recipes.length
    });
  };
  
  // 计算BMI
  const calculateBMI = () => {
    if (!profile) return null;
    const heightInMeters = profile.height / 100;
    return (profile.weight / (heightInMeters * heightInMeters)).toFixed(1);
  };
  
  // 保存健身档案
  const saveProfile = async (newProfile: FitnessProfile) => {
    await saveData('fitnessProfile', newProfile);
    setProfile(newProfile);
    setShowProfileForm(false);
  };
  
  // 保存体重记录
  const saveWeightRecord = async (record: WeightRecord) => {
    const isExistingRecord = weightRecords.some(r => r.id === record.id);
    const updatedRecords = isExistingRecord 
      ? weightRecords.map(r => r.id === record.id ? record : r)
      : [...weightRecords, record];
    
    await saveData('weightRecords', updatedRecords);
    setWeightRecords(updatedRecords);
    setSelectedWeight(null);
    setShowWeightForm(false);
  };
  
  // 保存训练计划
  const saveWorkoutPlan = async (plan: WorkoutPlan) => {
    const isExistingRecord = workoutPlans.some(p => p.id === plan.id);
    const updatedPlans = isExistingRecord 
      ? workoutPlans.map(p => p.id === plan.id ? plan : p)
      : [...workoutPlans, plan];
    
    await saveData('workoutPlans', updatedPlans);
    setWorkoutPlans(updatedPlans);
    setSelectedPlan(null);
    setShowPlanForm(false);
  };
  
  // 保存训练日志
  const saveWorkoutLog = async (log: WorkoutLog) => {
    const isExistingRecord = workoutLogs.some(l => l.id === log.id);
    const updatedLogs = isExistingRecord 
      ? workoutLogs.map(l => l.id === log.id ? log : l)
      : [...workoutLogs, log];
    
    await saveData('workoutLogs', updatedLogs);
    setWorkoutLogs(updatedLogs);
    setSelectedLog(null);
    setShowLogForm(false);
  };
  
  // 保存饮食日志
  const saveMealLog = async (meal: MealLog) => {
    const isExistingRecord = mealLogs.some(m => m.id === meal.id);
    const updatedMeals = isExistingRecord 
      ? mealLogs.map(m => m.id === meal.id ? meal : m)
      : [...mealLogs, meal];
    
    await saveData('mealLogs', updatedMeals);
    setMealLogs(updatedMeals);
    setSelectedMeal(null);
    setShowMealForm(false);
  };
  
  // 删除记录
  const deleteRecord = async (type: string, id: string) => {
    if (window.confirm('确定要删除这条记录吗？')) {
      let updatedData;
      let storageKey;
      
      switch (type) {
        case 'weight':
          updatedData = weightRecords.filter(r => r.id !== id);
          storageKey = 'weightRecords';
          setWeightRecords(updatedData);
          break;
        case 'plan':
          updatedData = workoutPlans.filter(p => p.id !== id);
          storageKey = 'workoutPlans';
          setWorkoutPlans(updatedData);
          break;
        case 'log':
          updatedData = workoutLogs.filter(l => l.id !== id);
          storageKey = 'workoutLogs';
          setWorkoutLogs(updatedData);
          break;
        case 'meal':
          updatedData = mealLogs.filter(m => m.id !== id);
          storageKey = 'mealLogs';
          setMealLogs(updatedData);
          break;
        default:
          return;
      }
      
      await saveData(storageKey, updatedData);
    }
  };
  
  // 创建新的健身档案
  const createNewProfile = (): FitnessProfile => ({
    id: `profile-${Date.now()}`,
    gender: 'male',
    age: 0,
    height: 0,
    weight: 0,
    bmr: 0,
    createdAt: Date.now(),
    updatedAt: Date.now()
  });
  
  // 创建新的体重记录
  const createNewWeightRecord = (): WeightRecord => ({
    id: `weight-${Date.now()}`,
    date: Date.now(),
    weight: profile?.weight || 0,
    notes: '',
  });
  
  // 创建新的训练计划
  const createNewWorkoutPlan = (): WorkoutPlan => ({
    id: `plan-${Date.now()}`,
    name: '',
    type: 'chest',
    exercises: [],
    frequency: 1,
    createdAt: Date.now(),
    updatedAt: Date.now()
  });
  
  // 创建新的训练日志
  const createNewWorkoutLog = (): WorkoutLog => ({
    id: `log-${Date.now()}`,
    date: Date.now(),
    planId: '',
    exercises: [],
    duration: 0,
    notes: '',
    feeling: 'average',
  });
  
  // 创建新的饮食日志
  const createNewMealLog = (): MealLog => ({
    id: `meal-${Date.now()}`,
    date: Date.now(),
    type: 'breakfast',
    content: '',
    calories: undefined,
    notes: '',
    recipeId: undefined,
  });
  
  // 更新表单字段
  const updateFormField = <T,>(setter: React.Dispatch<React.SetStateAction<T | null>>, field: keyof T, value: any) => {
    setter(prev => {
      if (!prev) return null;
      return {
        ...prev,
        [field]: value
      };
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
    console.log('导入完成:', result);
    // 导入完成后刷新数据
    const savedProfile = await getData<FitnessProfile>('fitnessProfile', null);
    const savedWeightRecords = await getData<WeightRecord[]>('weightRecords', []);
    const savedWorkoutPlans = await getData<WorkoutPlan[]>('workoutPlans', []);
    const savedWorkoutLogs = await getData<WorkoutLog[]>('workoutLogs', []);
    const savedMealLogs = await getData<MealLog[]>('mealLogs', []);
    const savedRecipes = await getData<Recipe[]>('recipes', []);
    
    setProfile(savedProfile);
    setWeightRecords(savedWeightRecords);
    setWorkoutPlans(savedWorkoutPlans);
    setWorkoutLogs(savedWorkoutLogs);
    setMealLogs(savedMealLogs);
    setRecipes(savedRecipes);
    
    // 更新数据统计
    updateDataStats(savedProfile, savedWeightRecords, savedWorkoutPlans, savedWorkoutLogs, savedMealLogs, savedRecipes);
    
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

  // 重置所有数据
  const resetAllData = async () => {
    try {
      // 重置本地存储
      await saveData('fitnessProfile', null);
      await saveData('weightRecords', []);
      await saveData('workoutPlans', []);
      await saveData('workoutLogs', []);
      await saveData('mealLogs', []);
      await saveData('recipes', []);
      
      // 重置状态
      setProfile(null);
      setWeightRecords([]);
      setWorkoutPlans([]);
      setWorkoutLogs([]);
      setMealLogs([]);
      setRecipes([]);
      setSelectedPlan(null);
      setSelectedLog(null);
      setSelectedMeal(null);
      setSelectedWeight(null);
      setShowProfileForm(false);
      setShowPlanForm(false);
      setShowLogForm(false);
      setShowMealForm(false);
      setShowWeightForm(false);
      
      // 更新数据统计
      updateDataStats(null, [], [], [], [], []);
    } catch (error) {
      console.error('重置健身数据失败:', error);
      throw error;
    }
  };
  
  return (
    <div className="fitness-center-page">
      <div className="page-header">
        <div className="flex justify-between items-center">
          <div>
            <h1>家庭健身馆</h1>
            <p>记录和管理健身活动，包括训练计划、训练日志、体重记录和饮食日志</p>
          </div>
          <div className="header-actions">
            <ImportExportButton
              operations={['import', 'export']}
              formats={['json', 'csv', 'excel']}
              onImport={handleImportClick}
              onExport={handleExportClick}
              buttonText="健身数据管理"
              className="mr-2"
            />
            <ResetButton
              onReset={resetAllData}
              confirmMessage="确定要重置所有健身数据吗？此操作不可撤销。"
              successMessage="健身数据重置成功"
              errorMessage="健身数据重置失败"
            />
          </div>
        </div>
      </div>
      

      
      <div className="page-content">
        {/* 标签页导航 */}
        <div className="tab-navigation">
          <button 
            className={`tab-btn ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => setActiveTab('profile')}
          >
            健身档案
          </button>
          <button 
            className={`tab-btn ${activeTab === 'weight' ? 'active' : ''}`}
            onClick={() => setActiveTab('weight')}
          >
            体重记录
          </button>
          <button 
            className={`tab-btn ${activeTab === 'plans' ? 'active' : ''}`}
            onClick={() => setActiveTab('plans')}
          >
            训练计划
          </button>
          <button 
            className={`tab-btn ${activeTab === 'logs' ? 'active' : ''}`}
            onClick={() => setActiveTab('logs')}
          >
            训练日志
          </button>
          <button 
            className={`tab-btn ${activeTab === 'meals' ? 'active' : ''}`}
            onClick={() => setActiveTab('meals')}
          >
            饮食日志
          </button>
        </div>
        
        {/* 标签页内容 */}
        <div className="tab-content">
          {/* 健身档案标签页 */}
          {activeTab === 'profile' && (
            <div className="profile-tab">
              <div className="section-header">
                <h2>健身档案</h2>
                <button 
                  className="btn btn-primary"
                  onClick={() => {
                    setProfile(profile || createNewProfile());
                    setShowProfileForm(true);
                  }}
                >
                  {profile ? '编辑档案' : '创建档案'}
                </button>
              </div>
              
              {profile ? (
                <div className="profile-card">
                  <div className="profile-info">
                    <div className="profile-section">
                      <h3>基本信息</h3>
                      <div className="info-row">
                        <span className="label">性别:</span>
                        <span className="value">
                          {profile.gender === 'male' ? '男' : profile.gender === 'female' ? '女' : '其他'}
                        </span>
                      </div>
                      <div className="info-row">
                        <span className="label">年龄:</span>
                        <span className="value">{profile.age} 岁</span>
                      </div>
                      <div className="info-row">
                        <span className="label">身高:</span>
                        <span className="value">{profile.height} cm</span>
                      </div>
                      <div className="info-row">
                        <span className="label">体重:</span>
                        <span className="value">{profile.weight} kg</span>
                      </div>
                      <div className="info-row">
                        <span className="label">BMI:</span>
                        <span className="value">{calculateBMI()}</span>
                      </div>
                      <div className="info-row">
                        <span className="label">基础代谢率:</span>
                        <span className="value">{profile.bmr} kcal</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="empty-state">
                  <h3>暂无健身档案</h3>
                  <p>点击右上角按钮开始创建您的健身档案</p>
                </div>
              )}
            </div>
          )}
          
          {/* 体重记录标签页 */}
          {activeTab === 'weight' && (
            <div className="weight-tab">
              <div className="section-header">
                <h2>体重记录</h2>
                <button 
                  className="btn btn-primary"
                  onClick={() => {
                    setSelectedWeight(createNewWeightRecord());
                    setShowWeightForm(true);
                  }}
                >
                  添加体重记录
                </button>
              </div>
              
              <div className="weight-list">
                {weightRecords.length === 0 ? (
                  <div className="empty-state">
                    <h3>暂无体重记录</h3>
                    <p>点击右上角按钮开始添加体重记录</p>
                  </div>
                ) : (
                  <div className="weight-table-container">
                    <table className="weight-table">
                      <thead>
                        <tr>
                          <th>日期</th>
                          <th>体重 (kg)</th>
                          <th>备注</th>
                          <th>操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {weightRecords
                          .sort((a, b) => b.date - a.date)
                          .map(record => (
                            <tr key={record.id}>
                              <td>{new Date(record.date).toLocaleDateString()}</td>
                              <td>{record.weight.toFixed(1)}</td>
                              <td>{record.notes}</td>
                              <td>
                                <button 
                                  className="btn btn-sm btn-secondary" 
                                  onClick={() => {
                                    setSelectedWeight(record);
                                    setShowWeightForm(true);
                                  }}
                                >
                                  编辑
                                </button>
                                <button 
                                  className="btn btn-sm btn-danger" 
                                  onClick={() => deleteRecord('weight', record.id)}
                                >
                                  删除
                                </button>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
          
          {/* 训练计划标签页 */}
          {activeTab === 'plans' && (
            <div className="plans-tab">
              <div className="section-header">
                <h2>训练计划</h2>
                <button 
                  className="btn btn-primary"
                  onClick={() => {
                    setSelectedPlan(createNewWorkoutPlan());
                    setShowPlanForm(true);
                  }}
                >
                  新建训练计划
                </button>
              </div>
              
              <div className="plans-list">
                {workoutPlans.length === 0 ? (
                  <div className="empty-state">
                    <h3>暂无训练计划</h3>
                    <p>点击右上角按钮开始创建训练计划</p>
                  </div>
                ) : (
                  workoutPlans.map(plan => (
                    <div key={plan.id} className="plan-card">
                      <div className="plan-header">
                        <h3>{plan.name}</h3>
                        <div className="plan-meta">
                          <span className="plan-type">
                            {plan.type === 'chest' && '胸部'}
                            {plan.type === 'back' && '背部'}
                            {plan.type === 'shoulders' && '肩部'}
                            {plan.type === 'legs' && '腿部'}
                            {plan.type === 'arms' && '手臂'}
                            {plan.type === 'abs' && '腹肌'}
                          </span>
                          <span className="plan-frequency">每周 {plan.frequency} 次</span>
                        </div>
                      </div>
                      <div className="plan-actions">
                        <button 
                          className="btn btn-secondary" 
                          onClick={() => {
                            setSelectedPlan(plan);
                            setShowPlanForm(true);
                          }}
                        >
                          编辑
                        </button>
                        <button 
                          className="btn btn-danger" 
                          onClick={() => deleteRecord('plan', plan.id)}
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
          
          {/* 训练日志标签页 */}
          {activeTab === 'logs' && (
            <div className="logs-tab">
              <div className="section-header">
                <h2>训练日志</h2>
                <button 
                  className="btn btn-primary"
                  onClick={() => {
                    setSelectedLog(createNewWorkoutLog());
                    setShowLogForm(true);
                  }}
                >
                  记录训练
                </button>
              </div>
              
              <div className="logs-list">
                {workoutLogs.length === 0 ? (
                  <div className="empty-state">
                    <h3>暂无训练日志</h3>
                    <p>点击右上角按钮开始记录训练</p>
                  </div>
                ) : (
                  <div className="logs-table-container">
                    <table className="logs-table">
                      <thead>
                        <tr>
                          <th>日期</th>
                          <th>计划</th>
                          <th>时长 (分钟)</th>
                          <th>状态</th>
                          <th>操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {workoutLogs
                          .sort((a, b) => b.date - a.date)
                          .map(log => {
                            const plan = workoutPlans.find(p => p.id === log.planId);
                            return (
                              <tr key={log.id}>
                                <td>{new Date(log.date).toLocaleDateString()}</td>
                                <td>{plan?.name || '未知计划'}</td>
                                <td>{log.duration}</td>
                                <td>
                                  <span className={`feeling-badge ${log.feeling}`}>
                                    {log.feeling === 'great' && '很棒'}
                                    {log.feeling === 'good' && '不错'}
                                    {log.feeling === 'average' && '一般'}
                                    {log.feeling === 'tired' && '疲惫'}
                                  </span>
                                </td>
                                <td>
                                  <button 
                                    className="btn btn-sm btn-secondary" 
                                    onClick={() => {
                                      setSelectedLog(log);
                                      setShowLogForm(true);
                                    }}
                                  >
                                    编辑
                                  </button>
                                  <button 
                                    className="btn btn-sm btn-danger" 
                                    onClick={() => deleteRecord('log', log.id)}
                                  >
                                    删除
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
          
          {/* 饮食日志标签页 */}
          {activeTab === 'meals' && (
            <div className="meals-tab">
              <div className="section-header">
                <h2>饮食日志</h2>
                <button 
                  className="btn btn-primary"
                  onClick={() => {
                    setSelectedMeal(createNewMealLog());
                    setShowMealForm(true);
                  }}
                >
                  记录饮食
                </button>
              </div>
              
              <div className="meals-list">
                {mealLogs.length === 0 ? (
                  <div className="empty-state">
                    <h3>暂无饮食日志</h3>
                    <p>点击右上角按钮开始记录饮食</p>
                  </div>
                ) : (
                  <div className="meals-table-container">
                    <table className="meals-table">
                      <thead>
                        <tr>
                          <th>日期</th>
                          <th>类型</th>
                          <th>内容</th>
                          <th>关联食谱</th>
                          <th>卡路里</th>
                          <th>操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {mealLogs
                          .sort((a, b) => b.date - a.date)
                          .map(meal => {
                            // 查找关联的食谱
                            const associatedRecipe = meal.recipeId 
                              ? recipes.find(r => r.id === meal.recipeId) 
                              : null;
                            return (
                              <tr key={meal.id}>
                                <td>{new Date(meal.date).toLocaleString()}</td>
                                <td>
                                  <span className="meal-type-badge">
                                    {meal.type === 'breakfast' && '早餐'}
                                    {meal.type === 'lunch' && '午餐'}
                                    {meal.type === 'dinner' && '晚餐'}
                                    {meal.type === 'snack' && '加餐'}
                                  </span>
                                </td>
                                <td>{meal.content}</td>
                                <td>
                                  {associatedRecipe ? (
                                    <span className="recipe-link">
                                      {associatedRecipe.name}
                                    </span>
                                  ) : '-'}
                                </td>
                                <td>{meal.calories || '-'}</td>
                                <td>
                                  <button 
                                    className="btn btn-sm btn-secondary" 
                                    onClick={() => {
                                      setSelectedMeal(meal);
                                      setShowMealForm(true);
                                    }}
                                  >
                                    编辑
                                  </button>
                                  <button 
                                    className="btn btn-sm btn-danger" 
                                    onClick={() => deleteRecord('meal', meal.id)}
                                  >
                                    删除
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* 健身档案表单 */}
      {showProfileForm && profile && (
        <div className="form-modal">
          <div className="modal-content">
            <div className="form-header">
              <h2>编辑健身档案</h2>
              <button 
                className="close-btn" 
                onClick={() => setShowProfileForm(false)}
              >
                ×
              </button>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              saveProfile(profile);
            }}>
              <div className="form-content">
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="profile-gender">性别</label>
                    <select 
                      id="profile-gender" 
                      value={profile.gender}
                      onChange={(e) => updateFormField(setProfile, 'gender', e.target.value as FitnessProfile['gender'])}
                    >
                      <option value="male">男</option>
                      <option value="female">女</option>
                      <option value="other">其他</option>
                    </select>
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="profile-age">年龄</label>
                    <input 
                      type="number" 
                      id="profile-age" 
                      value={profile.age}
                      onChange={(e) => updateFormField(setProfile, 'age', parseInt(e.target.value))}
                      min="0"
                      required
                    />
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="profile-height">身高 (cm)</label>
                    <input 
                      type="number" 
                      id="profile-height" 
                      value={profile.height}
                      onChange={(e) => updateFormField(setProfile, 'height', parseInt(e.target.value))}
                      min="0"
                      required
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="profile-weight">体重 (kg)</label>
                    <input 
                      type="number" 
                      id="profile-weight" 
                      value={profile.weight}
                      onChange={(e) => updateFormField(setProfile, 'weight', parseFloat(e.target.value))}
                      min="0"
                      step="0.1"
                      required
                    />
                  </div>
                </div>
                
                <div className="form-group">
                  <label htmlFor="profile-bmr">基础代谢率 (kcal)</label>
                  <input 
                    type="number" 
                    id="profile-bmr" 
                    value={profile.bmr}
                    onChange={(e) => updateFormField(setProfile, 'bmr', parseInt(e.target.value))}
                    min="0"
                    required
                  />
                </div>
              </div>
              
              <div className="form-actions">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setShowProfileForm(false)}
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
      
      {/* 体重记录表单 */}
      {showWeightForm && selectedWeight && (
        <div className="form-modal">
          <div className="modal-content">
            <div className="form-header">
              <h2>{selectedWeight.id.startsWith('weight-') ? '添加体重记录' : '编辑体重记录'}</h2>
              <button 
                className="close-btn" 
                onClick={() => setShowWeightForm(false)}
              >
                ×
              </button>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              saveWeightRecord(selectedWeight);
            }}>
              <div className="form-content">
                <div className="form-group">
                  <label htmlFor="weight-date">日期</label>
                  <input 
                    type="date" 
                    id="weight-date" 
                    value={new Date(selectedWeight.date).toISOString().split('T')[0]}
                    onChange={(e) => {
                      const date = new Date(e.target.value).getTime();
                      updateFormField(setSelectedWeight, 'date', date);
                    }}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="weight-value">体重 (kg)</label>
                  <input 
                    type="number" 
                    id="weight-value" 
                    value={selectedWeight.weight}
                    onChange={(e) => updateFormField(setSelectedWeight, 'weight', parseFloat(e.target.value))}
                    min="0"
                    step="0.1"
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="weight-notes">备注</label>
                  <textarea 
                    id="weight-notes" 
                    value={selectedWeight.notes}
                    onChange={(e) => updateFormField(setSelectedWeight, 'notes', e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
              
              <div className="form-actions">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setShowWeightForm(false)}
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
      
      {/* 训练计划表单 */}
      {showPlanForm && selectedPlan && (
        <div className="form-modal">
          <div className="modal-content">
            <div className="form-header">
              <h2>{selectedPlan.id.startsWith('plan-') ? '新建训练计划' : '编辑训练计划'}</h2>
              <button 
                className="close-btn" 
                onClick={() => setShowPlanForm(false)}
              >
                ×
              </button>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              saveWorkoutPlan(selectedPlan);
            }}>
              <div className="form-content">
                <div className="form-group">
                  <label htmlFor="plan-name">计划名称</label>
                  <input 
                    type="text" 
                    id="plan-name" 
                    value={selectedPlan.name}
                    onChange={(e) => updateFormField(setSelectedPlan, 'name', e.target.value)}
                    required
                  />
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="plan-type">训练部位</label>
                    <select 
                      id="plan-type" 
                      value={selectedPlan.type}
                      onChange={(e) => updateFormField(setSelectedPlan, 'type', e.target.value as WorkoutPlan['type'])}
                    >
                      <option value="chest">胸部</option>
                      <option value="back">背部</option>
                      <option value="shoulders">肩部</option>
                      <option value="legs">腿部</option>
                      <option value="arms">手臂</option>
                      <option value="abs">腹肌</option>
                    </select>
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="plan-frequency">每周次数</label>
                    <input 
                      type="number" 
                      id="plan-frequency" 
                      value={selectedPlan.frequency}
                      onChange={(e) => updateFormField(setSelectedPlan, 'frequency', parseInt(e.target.value))}
                      min="1"
                      required
                    />
                  </div>
                </div>
              </div>
              
              <div className="form-actions">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setShowPlanForm(false)}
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
      
      {/* 训练日志表单 */}
      {showLogForm && selectedLog && (
        <div className="form-modal">
          <div className="modal-content">
            <div className="form-header">
              <h2>{selectedLog.id.startsWith('log-') ? '记录训练' : '编辑训练日志'}</h2>
              <button 
                className="close-btn" 
                onClick={() => setShowLogForm(false)}
              >
                ×
              </button>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              saveWorkoutLog(selectedLog);
            }}>
              <div className="form-content">
                <div className="form-group">
                  <label htmlFor="log-date">日期</label>
                  <input 
                    type="date" 
                    id="log-date" 
                    value={new Date(selectedLog.date).toISOString().split('T')[0]}
                    onChange={(e) => {
                      const date = new Date(e.target.value).getTime();
                      updateFormField(setSelectedLog, 'date', date);
                    }}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="log-plan">训练计划</label>
                  <select 
                    id="log-plan" 
                    value={selectedLog.planId}
                    onChange={(e) => updateFormField(setSelectedLog, 'planId', e.target.value)}
                    required
                  >
                    {workoutPlans.length === 0 ? (
                      <option value="">请先创建训练计划</option>
                    ) : (
                      <>
                        <option value="">选择训练计划</option>
                        {workoutPlans.map(plan => (
                          <option key={plan.id} value={plan.id}>
                            {plan.name}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                  {workoutPlans.length === 0 && (
                    <p className="text-sm text-muted mt-1">
                      暂无训练计划，请先<a href="#" onClick={() => setActiveTab('plans')} className="text-primary">创建训练计划</a>
                    </p>
                  )}
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="log-duration">时长 (分钟)</label>
                    <input 
                      type="number" 
                      id="log-duration" 
                      value={selectedLog.duration}
                      onChange={(e) => updateFormField(setSelectedLog, 'duration', parseInt(e.target.value))}
                      min="1"
                      required
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="log-feeling">训练感受</label>
                    <select 
                      id="log-feeling" 
                      value={selectedLog.feeling}
                      onChange={(e) => updateFormField(setSelectedLog, 'feeling', e.target.value as WorkoutLog['feeling'])}
                    >
                      <option value="great">很棒</option>
                      <option value="good">不错</option>
                      <option value="average">一般</option>
                      <option value="tired">疲惫</option>
                    </select>
                  </div>
                </div>
                
                <div className="form-group">
                  <label htmlFor="log-notes">备注</label>
                  <textarea 
                    id="log-notes" 
                    value={selectedLog.notes}
                    onChange={(e) => updateFormField(setSelectedLog, 'notes', e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
              
              <div className="form-actions">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setShowLogForm(false)}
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
      
      {/* 饮食日志表单 */}
      {showMealForm && selectedMeal && (
        <div className="form-modal">
          <div className="modal-content">
            <div className="form-header">
              <h2>{selectedMeal.id.startsWith('meal-') ? '记录饮食' : '编辑饮食日志'}</h2>
              <button 
                className="close-btn" 
                onClick={() => setShowMealForm(false)}
              >
                ×
              </button>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              saveMealLog(selectedMeal);
            }}>
              <div className="form-content">
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="meal-date">日期</label>
                    <input 
                      type="date" 
                      id="meal-date" 
                      value={new Date(selectedMeal.date).toISOString().split('T')[0]}
                      onChange={(e) => {
                        const date = new Date(e.target.value).getTime();
                        updateFormField(setSelectedMeal, 'date', date);
                      }}
                      required
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="meal-type">餐型</label>
                    <select 
                      id="meal-type" 
                      value={selectedMeal.type}
                      onChange={(e) => updateFormField(setSelectedMeal, 'type', e.target.value as MealLog['type'])}
                    >
                      <option value="breakfast">早餐</option>
                      <option value="lunch">午餐</option>
                      <option value="dinner">晚餐</option>
                      <option value="snack">加餐</option>
                    </select>
                  </div>
                </div>
                
                <div className="form-group">
                  <label htmlFor="meal-content">内容</label>
                  <textarea 
                    id="meal-content" 
                    value={selectedMeal.content}
                    onChange={(e) => updateFormField(setSelectedMeal, 'content', e.target.value)}
                    rows={3}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="meal-recipe">关联食谱 (可选)</label>
                  <select 
                    id="meal-recipe" 
                    value={selectedMeal.recipeId || ''}
                    onChange={(e) => {
                      const recipeId = e.target.value || undefined;
                      updateFormField(setSelectedMeal, 'recipeId', recipeId);
                       
                      // 如果选择了食谱，自动填充卡路里和内容
                      if (recipeId) {
                        const recipe = recipes.find(r => r.id === recipeId);
                        if (recipe) {
                          updateFormField(setSelectedMeal, 'calories', recipe.nutrition.calories);
                          updateFormField(setSelectedMeal, 'content', recipe.name);
                        }
                      }
                    }}
                  >
                    <option value="">选择食谱</option>
                    {recipes.map(recipe => (
                      <option key={recipe.id} value={recipe.id}>
                        {recipe.name} - {recipe.nutrition.calories} kcal
                      </option>
                    ))}
                  </select>
                </div>
                
                <div className="form-group">
                  <label htmlFor="meal-calories">卡路里 (可选)</label>
                  <input 
                    type="number" 
                    id="meal-calories" 
                    value={selectedMeal.calories || ''}
                    onChange={(e) => {
                      const value = e.target.value ? parseInt(e.target.value) : undefined;
                      updateFormField(setSelectedMeal, 'calories', value);
                    }}
                    min="0"
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="meal-notes">备注</label>
                  <textarea 
                    id="meal-notes" 
                    value={selectedMeal.notes}
                    onChange={(e) => updateFormField(setSelectedMeal, 'notes', e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
              
              <div className="form-actions">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setShowMealForm(false)}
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
      
      {/* 导入模态框 */}
      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        format={selectedImportFormat}
        onImportComplete={handleImportComplete}
        onImport={handleImport}
        dataType="fitness"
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
          fitnessProfile: '健身档案',
          weightRecords: '体重记录',
          workoutPlans: '训练计划',
          workoutLogs: '训练日志',
          mealLogs: '饮食日志',
          recipes: '食谱'
        }}
      />
    </div>
  );
};

export default FitnessCenterPage;