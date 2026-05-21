import React from 'react';
import { Recipe, MealLog, WorkoutLog, WeightRecord, FitnessProfile } from '../types';
import { TrendLineChart, AreaChartComponent, BarChartComponent, PieChartComponent, TimeSeriesData, CategoryData } from './charts/ChartTypes';
import './HealthDashboard.css';

interface HealthDashboardProps {
  recipes: Recipe[];
  mealLogs: MealLog[];
  workoutLogs: WorkoutLog[];
  weightRecords: WeightRecord[];
  profile: FitnessProfile | null;
}

const HealthDashboard: React.FC<HealthDashboardProps> = ({
  recipes,
  mealLogs,
  workoutLogs,
  weightRecords,
  profile
}) => {
  // 准备体重变化趋势数据
  const prepareWeightTrendData = (): TimeSeriesData[] => {
    return weightRecords
      .sort((a, b) => a.date - b.date)
      .map(record => ({
        date: new Date(record.date).toISOString().split('T')[0],
        value: record.weight
      }));
  };

  // 准备每日卡路里摄入数据
  const prepareCaloriesTrendData = (): TimeSeriesData[] => {
    // 按日期分组的饮食记录
    const dailyCalories = mealLogs.reduce((acc, meal) => {
      const date = new Date(meal.date).toISOString().split('T')[0];
      if (!acc[date]) {
        acc[date] = 0;
      }
      acc[date] += meal.calories || 0;
      return acc;
    }, {} as Record<string, number>);

    return Object.entries(dailyCalories)
      .map(([date, calories]) => ({
        date,
        value: calories
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  };

  // 准备训练时长趋势数据
  const prepareWorkoutDurationData = (): TimeSeriesData[] => {
    // 按日期分组的训练记录
    const dailyDuration = workoutLogs.reduce((acc, log) => {
      const date = new Date(log.date).toISOString().split('T')[0];
      if (!acc[date]) {
        acc[date] = 0;
      }
      acc[date] += log.duration;
      return acc;
    }, {} as Record<string, number>);

    return Object.entries(dailyDuration)
      .map(([date, duration]) => ({
        date,
        value: duration
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  };

  // 准备饮食类型分布数据
  const prepareMealTypeDistribution = (): CategoryData[] => {
    const mealTypeCount = mealLogs.reduce((acc, meal) => {
      const type = meal.type === 'breakfast' ? '早餐' :
                  meal.type === 'lunch' ? '午餐' :
                  meal.type === 'dinner' ? '晚餐' : '加餐';
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return Object.entries(mealTypeCount)
      .map(([name, value]) => ({ name, value }));
  };

  // 准备训练类型分布数据
  const prepareWorkoutTypeDistribution = (): CategoryData[] => {
    // 这里简化处理，实际应该根据训练计划的类型来统计
    return [
      { name: '力量训练', value: workoutLogs.length * 0.7 },
      { name: '有氧运动', value: workoutLogs.length * 0.3 }
    ];
  };

  // 计算健康概览数据
  const calculateHealthStats = () => {
    // 计算本周训练次数
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const weeklyWorkouts = workoutLogs.filter(log => log.date >= weekAgo).length;

    // 计算本周饮食记录次数
    const weeklyMeals = mealLogs.filter(meal => meal.date >= weekAgo).length;

    // 计算平均每日卡路里摄入
    const dailyCalories = mealLogs.reduce((acc, meal) => {
      const date = new Date(meal.date).toISOString().split('T')[0];
      if (!acc[date]) {
        acc[date] = 0;
      }
      acc[date] += meal.calories || 0;
      return acc;
    }, {} as Record<string, number>);
    const avgDailyCalories = Object.values(dailyCalories).length > 0 
      ? Math.round(Object.values(dailyCalories).reduce((sum, val) => sum + val, 0) / Object.values(dailyCalories).length)
      : 0;

    // 计算平均每次训练时长
    const avgWorkoutDuration = workoutLogs.length > 0 
      ? Math.round(workoutLogs.reduce((sum, log) => sum + log.duration, 0) / workoutLogs.length)
      : 0;

    // 计算当前体重
    const currentWeight = weightRecords.length > 0 
      ? Math.max(...weightRecords.map(r => r.weight))
      : profile?.weight || 0;

    // 计算目标体重（示例：比当前体重低5%）
    const targetWeight = currentWeight * 0.95;

    return {
      weeklyWorkouts,
      weeklyMeals,
      avgDailyCalories,
      avgWorkoutDuration,
      currentWeight,
      targetWeight
    };
  };

  const weightTrendData = prepareWeightTrendData();
  const caloriesTrendData = prepareCaloriesTrendData();
  const workoutDurationData = prepareWorkoutDurationData();
  const mealTypeDistribution = prepareMealTypeDistribution();
  const workoutTypeDistribution = prepareWorkoutTypeDistribution();
  const healthStats = calculateHealthStats();

  return (
    <div className="health-dashboard">
      {/* 健康概览卡片 */}
      <div className="dashboard-overview">
        <div className="stat-card">
          <h3>本周训练</h3>
          <p className="stat-value">{healthStats.weeklyWorkouts}</p>
          <p className="stat-desc">次</p>
        </div>
        <div className="stat-card">
          <h3>本周饮食记录</h3>
          <p className="stat-value">{healthStats.weeklyMeals}</p>
          <p className="stat-desc">次</p>
        </div>
        <div className="stat-card">
          <h3>平均每日卡路里</h3>
          <p className="stat-value">{healthStats.avgDailyCalories}</p>
          <p className="stat-desc">kcal</p>
        </div>
        <div className="stat-card">
          <h3>平均训练时长</h3>
          <p className="stat-value">{healthStats.avgWorkoutDuration}</p>
          <p className="stat-desc">分钟</p>
        </div>
        <div className="stat-card">
          <h3>当前体重</h3>
          <p className="stat-value">{healthStats.currentWeight.toFixed(1)}</p>
          <p className="stat-desc">kg</p>
        </div>
        <div className="stat-card">
          <h3>目标体重</h3>
          <p className="stat-value">{healthStats.targetWeight.toFixed(1)}</p>
          <p className="stat-desc">kg</p>
        </div>
      </div>

      {/* 体重变化趋势 */}
      <div className="dashboard-section">
        <h2>体重变化趋势</h2>
        <div className="chart-container">
          {weightTrendData.length > 0 ? (
            <AreaChartComponent 
              data={weightTrendData} 
              title="体重变化趋势" 
              color="#667eea"
            />
          ) : (
            <div className="empty-chart">
              <p>暂无体重记录数据</p>
            </div>
          )}
        </div>
      </div>

      {/* 卡路里摄入与训练时长趋势 */}
      <div className="dashboard-section">
        <h2>卡路里摄入与训练时长</h2>
        <div className="chart-grid">
          <div className="chart-item">
            <h3>每日卡路里摄入</h3>
            {caloriesTrendData.length > 0 ? (
              <TrendLineChart 
                data={caloriesTrendData} 
                title="每日卡路里摄入"
              />
            ) : (
              <div className="empty-chart">
                <p>暂无饮食记录数据</p>
              </div>
            )}
          </div>
          <div className="chart-item">
            <h3>每日训练时长</h3>
            {workoutDurationData.length > 0 ? (
              <TrendLineChart 
                data={workoutDurationData} 
                title="每日训练时长"
                color="#f59e0b"
              />
            ) : (
              <div className="empty-chart">
                <p>暂无训练记录数据</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 饮食与训练分布 */}
      <div className="dashboard-section">
        <h2>饮食与训练分布</h2>
        <div className="chart-grid">
          <div className="chart-item">
            <h3>饮食类型分布</h3>
            {mealTypeDistribution.length > 0 ? (
              <PieChartComponent 
                data={mealTypeDistribution} 
                title="饮食类型分布"
                height={300}
              />
            ) : (
              <div className="empty-chart">
                <p>暂无饮食记录数据</p>
              </div>
            )}
          </div>
          <div className="chart-item">
            <h3>训练类型分布</h3>
            {workoutTypeDistribution.length > 0 ? (
              <PieChartComponent 
                data={workoutTypeDistribution} 
                title="训练类型分布"
                height={300}
              />
            ) : (
              <div className="empty-chart">
                <p>暂无训练记录数据</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 营养摄入与训练消耗平衡 */}
      <div className="dashboard-section">
        <h2>营养摄入与训练消耗平衡</h2>
        <div className="balance-analysis">
          <div className="balance-card">
            <h3>营养摄入</h3>
            <div className="balance-details">
              <div className="balance-item">
                <span className="balance-label">平均每日卡路里:</span>
                <span className="balance-value">{healthStats.avgDailyCalories} kcal</span>
              </div>
              <div className="balance-item">
                <span className="balance-label">蛋白质摄入:</span>
                <span className="balance-value">-- g</span>
              </div>
              <div className="balance-item">
                <span className="balance-label">碳水摄入:</span>
                <span className="balance-value">-- g</span>
              </div>
              <div className="balance-item">
                <span className="balance-label">脂肪摄入:</span>
                <span className="balance-value">-- g</span>
              </div>
            </div>
          </div>
          <div className="balance-card">
            <h3>训练消耗</h3>
            <div className="balance-details">
              <div className="balance-item">
                <span className="balance-label">平均每日训练时长:</span>
                <span className="balance-value">{healthStats.avgWorkoutDuration} 分钟</span>
              </div>
              <div className="balance-item">
                <span className="balance-label">估计消耗卡路里:</span>
                <span className="balance-value">-- kcal</span>
              </div>
              <div className="balance-item">
                <span className="balance-label">训练频率:</span>
                <span className="balance-value">{healthStats.weeklyWorkouts} 次/周</span>
              </div>
              <div className="balance-item">
                <span className="balance-label">训练强度:</span>
                <span className="balance-value">--</span>
              </div>
            </div>
          </div>
          <div className="balance-card">
            <h3>平衡建议</h3>
            <div className="balance-advice">
              {healthStats.weeklyWorkouts < 3 ? (
                <p>建议每周至少进行3次训练，以维持健康的身体状态。</p>
              ) : healthStats.weeklyWorkouts < 5 ? (
                <p>训练频率适中，建议增加力量训练比例，以提高基础代谢率。</p>
              ) : (
                <p>训练频率充足，注意合理安排休息，避免过度训练。</p>
              )}
              {healthStats.avgDailyCalories > 2500 ? (
                <p>卡路里摄入偏高，建议适当控制饮食，增加有氧运动比例。</p>
              ) : healthStats.avgDailyCalories < 1500 ? (
                <p>卡路里摄入偏低，建议适当增加营养摄入，确保身体有足够能量进行训练。</p>
              ) : (
                <p>卡路里摄入适中，建议保持均衡饮食，确保营养全面。</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HealthDashboard;
