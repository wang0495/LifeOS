import React, { useState, useEffect } from 'react';
import { Recipe, MealLog, WorkoutLog, WeightRecord, FitnessProfile } from '../types';
import { getData } from '../services/storageService';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { dataManager } from '../core/data/DataManager';
import { FileFormat } from '../components/import-export/ImportExportButton';
import './HealthManagementPage.css';

const HealthManagementPage: React.FC = () => {
  // 状态管理
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [mealLogs, setMealLogs] = useState<MealLog[]>([]);
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>([]);
  const [weightRecords, setWeightRecords] = useState<WeightRecord[]>([]);
  const [profile, setProfile] = useState<FitnessProfile | null>(null);
  const [activeTab, setActiveTab] = useState<string>('overview');
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>(['Recipes', 'MealLogs', 'WorkoutLogs', 'WeightRecords', 'FitnessProfile']);
  const [dataStats, setDataStats] = useState<Record<string, number>>({});
  
  // 更新数据统计
  useEffect(() => {
    setDataStats({
      Recipes: recipes.length,
      MealLogs: mealLogs.length,
      WorkoutLogs: workoutLogs.length,
      WeightRecords: weightRecords.length,
      FitnessProfile: profile ? 1 : 0
    });
  }, [recipes, mealLogs, workoutLogs, weightRecords, profile]);

  // 初始化数据
  useEffect(() => {
    const loadData = async () => {
      // 加载食谱数据
      const savedRecipes = await getData<Recipe[]>('recipes', []);
      setRecipes(savedRecipes);

      // 加载健身数据
      const savedProfile = await getData<FitnessProfile>('fitnessProfile', null);
      setProfile(savedProfile);

      const savedMealLogs = await getData<MealLog[]>('mealLogs', []);
      setMealLogs(savedMealLogs);

      const savedWorkoutLogs = await getData<WorkoutLog[]>('workoutLogs', []);
      setWorkoutLogs(savedWorkoutLogs);

      const savedWeightRecords = await getData<WeightRecord[]>('weightRecords', []);
      setWeightRecords(savedWeightRecords);
    };

    loadData();
  }, []);

  // 计算健康概览数据
  const calculateHealthStats = () => {
    // 计算本周训练次数
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const weeklyWorkouts = workoutLogs.filter(log => log.date >= weekAgo).length;

    // 计算本周饮食记录次数
    const weeklyMeals = mealLogs.filter(meal => meal.date >= weekAgo).length;

    // 计算当前体重趋势
    const sortedWeights = [...weightRecords].sort((a, b) => b.date - a.date);
    const currentWeight = sortedWeights[0]?.weight || profile?.weight || 0;
    const previousWeight = sortedWeights[1]?.weight || currentWeight;
    const weightChange = currentWeight - previousWeight;

    // 计算营养摄入统计
    const recentMeals = mealLogs.slice(-7);
    const avgCalories = recentMeals.reduce((sum, meal) => sum + (meal.calories || 0), 0) / recentMeals.length;

    return {
      weeklyWorkouts,
      weeklyMeals,
      currentWeight,
      weightChange,
      avgCalories
    };
  };

  const stats = calculateHealthStats();
  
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
    console.log('健康数据导入完成:', result);
    // 重新加载页面数据
    const loadData = async () => {
      // 加载食谱数据
      const savedRecipes = await getData<Recipe[]>('recipes', []);
      setRecipes(savedRecipes);

      // 加载健身数据
      const savedProfile = await getData<FitnessProfile>('fitnessProfile', null);
      setProfile(savedProfile);

      const savedMealLogs = await getData<MealLog[]>('mealLogs', []);
      setMealLogs(savedMealLogs);

      const savedWorkoutLogs = await getData<WorkoutLog[]>('workoutLogs', []);
      setWorkoutLogs(savedWorkoutLogs);

      const savedWeightRecords = await getData<WeightRecord[]>('weightRecords', []);
      setWeightRecords(savedWeightRecords);
    };
    
    await loadData();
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

  return (
    <div className="health-management-page">
      <header className="page-header">
        <div className="flex justify-between items-center">
          <div>
            <h1>健康管理中心</h1>
            <p>统一管理您的饮食和健身数据，实现健康生活方式</p>
          </div>
          <div>
            <ImportExportButton
              operations={['import', 'export']}
              formats={['json', 'csv', 'excel']}
              onImport={handleImportClick}
              onExport={handleExportClick}
              buttonText="健康数据管理"
              className=""
            />
          </div>
        </div>
      </header>

      <div className="page-content">
        {/* 标签页导航 */}
        <div className="tab-navigation">
          <button 
            className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            概览
          </button>
          <button 
            className={`tab-btn ${activeTab === 'recipes' ? 'active' : ''}`}
            onClick={() => setActiveTab('recipes')}
          >
            食谱管理
          </button>
          <button 
            className={`tab-btn ${activeTab === 'fitness' ? 'active' : ''}`}
            onClick={() => setActiveTab('fitness')}
          >
            健身中心
          </button>
          <button 
            className={`tab-btn ${activeTab === 'analytics' ? 'active' : ''}`}
            onClick={() => setActiveTab('analytics')}
          >
            数据分析
          </button>
        </div>

        {/* 标签页内容 */}
        <div className="tab-content">
          {/* 概览标签页 */}
          {activeTab === 'overview' && (
            <div className="overview-tab">
              {/* 健康概览卡片 */}
              <div className="stats-grid">
                <div className="stat-card">
                  <h3>本周训练</h3>
                  <p className="stat-value">{stats.weeklyWorkouts}</p>
                  <p className="stat-desc">次</p>
                </div>
                <div className="stat-card">
                  <h3>本周饮食记录</h3>
                  <p className="stat-value">{stats.weeklyMeals}</p>
                  <p className="stat-desc">次</p>
                </div>
                <div className="stat-card">
                  <h3>当前体重</h3>
                  <p className="stat-value">{stats.currentWeight.toFixed(1)}</p>
                  <p className="stat-desc">kg</p>
                  <div className={`weight-trend ${stats.weightChange < 0 ? 'decrease' : stats.weightChange > 0 ? 'increase' : 'stable'}`}>
                    {stats.weightChange < 0 ? '↓' : stats.weightChange > 0 ? '↑' : '→'} 
                    {Math.abs(stats.weightChange).toFixed(1)} kg
                  </div>
                </div>
                <div className="stat-card">
                  <h3>平均卡路里摄入</h3>
                  <p className="stat-value">{Math.round(stats.avgCalories)}</p>
                  <p className="stat-desc">kcal/天</p>
                </div>
              </div>

              {/* 快速操作 */}
              <div className="quick-actions">
                <h3>快速操作</h3>
                <div className="action-buttons">
                  <button className="action-btn recipe-btn">
                    <span className="action-icon">🍳</span>
                    <span>添加食谱</span>
                  </button>
                  <button className="action-btn meal-btn">
                    <span className="action-icon">🥗</span>
                    <span>记录饮食</span>
                  </button>
                  <button className="action-btn workout-btn">
                    <span className="action-icon">🏋️</span>
                    <span>记录训练</span>
                  </button>
                  <button className="action-btn weight-btn">
                    <span className="action-icon">⚖️</span>
                    <span>记录体重</span>
                  </button>
                </div>
              </div>

              {/* 最近活动 */}
              <div className="recent-activities">
                <h3>最近活动</h3>
                <div className="activities-list">
                  {/* 合并显示最近的食谱、训练和饮食记录 */}
                  {[
                    ...mealLogs.map(meal => ({
                      id: meal.id,
                      type: 'meal' as const,
                      date: meal.date,
                      title: meal.type === 'breakfast' ? '早餐' : 
                             meal.type === 'lunch' ? '午餐' : 
                             meal.type === 'dinner' ? '晚餐' : '加餐',
                      description: meal.content,
                      icon: '🥗'
                    })),
                    ...workoutLogs.map(log => ({
                      id: log.id,
                      type: 'workout' as const,
                      date: log.date,
                      title: '训练记录',
                      description: `训练时长 ${log.duration} 分钟`,
                      icon: '🏋️'
                    })),
                    ...recipes.slice(-5).map(recipe => ({
                      id: recipe.id,
                      type: 'recipe' as const,
                      date: recipe.createdAt,
                      title: '新食谱',
                      description: recipe.name,
                      icon: '🍳'
                    }))
                  ]
                  .sort((a, b) => b.date - a.date)
                  .slice(0, 5)
                  .map(activity => (
                    <div key={activity.id} className="activity-item">
                      <div className="activity-icon">{activity.icon}</div>
                      <div className="activity-content">
                        <div className="activity-title">{activity.title}</div>
                        <div className="activity-description">{activity.description}</div>
                        <div className="activity-date">
                          {new Date(activity.date).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 食谱管理标签页 */}
          {activeTab === 'recipes' && (
            <div className="recipes-tab">
              <div className="section-header">
                <h2>食谱管理</h2>
                <button className="primary-button">
                  前往食谱管理器
                </button>
              </div>
              <div className="recipes-overview">
                <div className="recipes-stats">
                  <div className="stat-item">
                    <span className="stat-label">食谱总数</span>
                    <span className="stat-number">{recipes.length}</span>
                  </div>
                </div>
                <div className="recent-recipes">
                  <h3>最近添加的食谱</h3>
                  <div className="recipes-list">
                    {recipes.slice(-3).map(recipe => (
                      <div key={recipe.id} className="recipe-item">
                        <h4>{recipe.name}</h4>
                        <p className="recipe-meta">
                          {recipe.category} • {recipe.difficulty} • {recipe.cookingTime} 分钟
                        </p>
                        <div className="recipe-nutrition">
                          <span>卡路里: {recipe.nutrition.calories} kcal</span>
                          <span>蛋白质: {recipe.nutrition.protein} g</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 健身中心标签页 */}
          {activeTab === 'fitness' && (
            <div className="fitness-tab">
              <div className="section-header">
                <h2>健身中心</h2>
                <button className="primary-button">
                  前往健身中心
                </button>
              </div>
              <div className="fitness-overview">
                <div className="fitness-stats">
                  <div className="stat-item">
                    <span className="stat-label">训练记录</span>
                    <span className="stat-number">{workoutLogs.length}</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">饮食记录</span>
                    <span className="stat-number">{mealLogs.length}</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">体重记录</span>
                    <span className="stat-number">{weightRecords.length}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 数据分析标签页 */}
          {activeTab === 'analytics' && (
            <div className="analytics-tab">
              <div className="section-header">
                <h2>健康数据分析</h2>
                <button className="primary-button">
                  查看详细分析
                </button>
              </div>
              <div className="analytics-overview">
                <p>健康数据分析功能正在开发中...</p>
                <p>即将提供饮食与健身数据的关联分析、趋势预测等功能。</p>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* 导入模态框 */}
      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        format={selectedImportFormat}
        onImportComplete={handleImportComplete}
        onImport={handleImport}
        dataType="health"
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
          Recipes: '食谱数据',
          MealLogs: '饮食记录',
          WorkoutLogs: '训练记录',
          WeightRecords: '体重记录',
          FitnessProfile: '健身档案'
        }}
      />
    </div>
  );
};

export default HealthManagementPage;
