import { Recipe, MealLog, WorkoutLog, WeightRecord, FitnessProfile } from '../types';
import { getData, saveData } from './storageService';

/**
 * 健康数据服务 - 统一管理食谱和健身数据，提供数据关联查询和分析功能
 */
export class HealthDataService {
  private static instance: HealthDataService;

  private constructor() {
    // 私有构造函数，实现单例模式
  }

  /**
   * 获取HealthDataService的单例实例
   */
  public static getInstance(): HealthDataService {
    if (!HealthDataService.instance) {
      HealthDataService.instance = new HealthDataService();
    }
    return HealthDataService.instance;
  }

  // ========== 数据加载方法 ==========

  /**
   * 加载所有健康相关数据
   */
  public async loadAllHealthData() {
    return {
      recipes: await this.loadRecipes(),
      mealLogs: await this.loadMealLogs(),
      workoutLogs: await this.loadWorkoutLogs(),
      weightRecords: await this.loadWeightRecords(),
      profile: await this.loadFitnessProfile()
    };
  }

  /**
   * 加载食谱数据
   */
  public async loadRecipes(): Promise<Recipe[]> {
    return await getData<Recipe[]>('recipes', []);
  }

  /**
   * 加载健身档案数据
   */
  public async loadFitnessProfile(): Promise<FitnessProfile | null> {
    return await getData<FitnessProfile>('fitnessProfile', null);
  }

  /**
   * 加载饮食日志数据
   */
  public async loadMealLogs(): Promise<MealLog[]> {
    return await getData<MealLog[]>('mealLogs', []);
  }

  /**
   * 加载训练日志数据
   */
  public async loadWorkoutLogs(): Promise<WorkoutLog[]> {
    return await getData<WorkoutLog[]>('workoutLogs', []);
  }

  /**
   * 加载体重记录数据
   */
  public async loadWeightRecords(): Promise<WeightRecord[]> {
    return await getData<WeightRecord[]>('weightRecords', []);
  }

  // ========== 数据关联查询方法 ==========

  /**
   * 获取与食谱关联的饮食日志
   */
  public async getMealLogsWithRecipes(): Promise<Array<MealLog & { recipe?: Recipe }>> {
    const [mealLogs, recipes] = await Promise.all([this.loadMealLogs(), this.loadRecipes()]);

    return mealLogs.map(meal => {
      const recipe = meal.recipeId ? recipes.find(r => r.id === meal.recipeId) : undefined;
      return {
        ...meal,
        recipe
      };
    });
  }

  /**
   * 获取包含营养信息的饮食日志
   */
  public async getNutritionEnrichedMealLogs(): Promise<Array<MealLog & { nutrition?: { calories: number; protein: number; carbs: number; fat: number } }>> {
    const [mealLogs, recipes] = await Promise.all([
      this.loadMealLogs(),
      this.loadRecipes()
    ]);

    return mealLogs.map(meal => {
      if (meal.recipeId) {
        const recipe = recipes.find(r => r.id === meal.recipeId);
        if (recipe) {
          return {
            ...meal,
            nutrition: recipe.nutrition
          };
        }
      }
      return meal;
    });
  }

  /**
   * 根据训练计划推荐食谱
   */
  public async getRecommendedRecipesForWorkout(workoutType?: string): Promise<Recipe[]> {
    const recipes = await this.loadRecipes();
    
    // 简单的推荐逻辑：根据训练类型推荐不同的食谱
    // 实际应用中可以根据营养需求、训练目标等进行更复杂的推荐
    if (workoutType) {
      // 力量训练推荐高蛋白食谱
      if (workoutType === 'chest' || workoutType === 'back' || workoutType === 'arms' || workoutType === 'legs') {
        return recipes
          .filter(recipe => recipe.nutrition.protein >= 20)
          .sort((a, b) => b.nutrition.protein - a.nutrition.protein);
      }
      // 有氧运动推荐低脂肪、高碳水食谱
      if (workoutType === 'cardio') {
        return recipes
          .filter(recipe => recipe.nutrition.fat < 15 && recipe.nutrition.carbs >= 30)
          .sort((a, b) => b.nutrition.carbs - a.nutrition.carbs);
      }
    }
    
    // 默认推荐高评分食谱
    return recipes.sort((a, b) => b.rating - a.rating);
  }

  // ========== 数据分析方法 ==========

  /**
   * 计算每日卡路里摄入趋势
   */
  public async calculateDailyCaloriesTrend(days: number = 7): Promise<Array<{ date: string; calories: number }>> {
    const mealLogs = await this.loadMealLogs();
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - days + 1);

    // 初始化结果数组
    const result: Array<{ date: string; calories: number }> = [];
    
    // 按日期分组的饮食记录
    const dailyCalories = mealLogs.reduce((acc, meal) => {
      const mealDate = new Date(meal.date);
      if (mealDate >= startDate && mealDate <= endDate) {
        const dateStr = mealDate.toISOString().split('T')[0];
        if (!acc[dateStr]) {
          acc[dateStr] = 0;
        }
        acc[dateStr] += meal.calories || 0;
      }
      return acc;
    }, {} as Record<string, number>);

    // 填充所有日期的数据
    for (let i = 0; i < days; i++) {
      const currentDate = new Date(startDate);
      currentDate.setDate(startDate.getDate() + i);
      const dateStr = currentDate.toISOString().split('T')[0];
      
      result.push({
        date: dateStr,
        calories: dailyCalories[dateStr] || 0
      });
    }

    return result;
  }

  /**
   * 计算体重变化趋势
   */
  public async calculateWeightTrend(days: number = 30): Promise<Array<{ date: string; weight: number }>> {
    const weightRecords = await this.loadWeightRecords();
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - days + 1);

    return weightRecords
      .filter(record => {
        const recordDate = new Date(record.date);
        return recordDate >= startDate && recordDate <= endDate;
      })
      .sort((a, b) => a.date - b.date)
      .map(record => ({
        date: new Date(record.date).toISOString().split('T')[0],
        weight: record.weight
      }));
  }

  /**
   * 计算营养摄入平衡
   */
  public async calculateNutritionBalance(): Promise<{
    averageCalories: number;
    averageProtein: number;
    averageCarbs: number;
    averageFat: number;
    balanceStatus: 'balanced' | 'high-calorie' | 'low-calorie' | 'high-protein' | 'high-carbs' | 'high-fat';
  }> {
    const mealLogs = await this.getNutritionEnrichedMealLogs();
    
    if (mealLogs.length === 0) {
      return {
        averageCalories: 0,
        averageProtein: 0,
        averageCarbs: 0,
        averageFat: 0,
        balanceStatus: 'balanced'
      };
    }

    // 计算总营养摄入
    const totalNutrition = mealLogs.reduce((acc, meal) => {
      if (meal.nutrition) {
        acc.calories += meal.nutrition.calories;
        acc.protein += meal.nutrition.protein;
        acc.carbs += meal.nutrition.carbs;
        acc.fat += meal.nutrition.fat;
      }
      return acc;
    }, { calories: 0, protein: 0, carbs: 0, fat: 0 });

    // 计算平均营养摄入
    const averageCalories = Math.round(totalNutrition.calories / mealLogs.length);
    const averageProtein = Math.round(totalNutrition.protein / mealLogs.length);
    const averageCarbs = Math.round(totalNutrition.carbs / mealLogs.length);
    const averageFat = Math.round(totalNutrition.fat / mealLogs.length);

    // 简单的平衡状态判断
    let balanceStatus: 'balanced' | 'high-calorie' | 'low-calorie' | 'high-protein' | 'high-carbs' | 'high-fat' = 'balanced';
    
    if (averageCalories > 2500) balanceStatus = 'high-calorie';
    if (averageCalories < 1500) balanceStatus = 'low-calorie';
    if (averageProtein > 80) balanceStatus = 'high-protein';
    if (averageCarbs > 150) balanceStatus = 'high-carbs';
    if (averageFat > 60) balanceStatus = 'high-fat';

    return {
      averageCalories,
      averageProtein,
      averageCarbs,
      averageFat,
      balanceStatus
    };
  }

  /**
   * 计算训练与饮食的关联分析
   */
  public async analyzeWorkoutMealCorrelation(): Promise<{
    workoutDays: number;
    avgCaloriesOnWorkoutDays: number;
    avgCaloriesOnRestDays: number;
    correlationScore: number; // 0-1之间的相关性分数
  }> {
    const [workoutLogs, mealLogs] = await Promise.all([
      this.loadWorkoutLogs(),
      this.loadMealLogs()
    ]);

    // 获取有训练的日期
    const workoutDates = new Set(
      workoutLogs.map(log => new Date(log.date).toISOString().split('T')[0])
    );

    // 按日期分组的饮食记录
    const dailyCalories = mealLogs.reduce((acc, meal) => {
      const date = new Date(meal.date).toISOString().split('T')[0];
      if (!acc[date]) {
        acc[date] = 0;
      }
      acc[date] += meal.calories || 0;
      return acc;
    }, {} as Record<string, number>);

    // 计算训练日和休息日的平均卡路里
    let workoutDayCalories = 0;
    let restDayCalories = 0;
    let workoutDayCount = 0;
    let restDayCount = 0;

    Object.entries(dailyCalories).forEach(([date, calories]) => {
      if (workoutDates.has(date)) {
        workoutDayCalories += calories;
        workoutDayCount++;
      } else {
        restDayCalories += calories;
        restDayCount++;
      }
    });

    const avgCaloriesOnWorkoutDays = workoutDayCount > 0 ? Math.round(workoutDayCalories / workoutDayCount) : 0;
    const avgCaloriesOnRestDays = restDayCount > 0 ? Math.round(restDayCalories / restDayCount) : 0;

    // 计算相关性分数（简单计算：训练日卡路里与休息日卡路里的差异程度）
    let correlationScore = 0;
    if (avgCaloriesOnWorkoutDays > 0 && avgCaloriesOnRestDays > 0) {
      const difference = Math.abs(avgCaloriesOnWorkoutDays - avgCaloriesOnRestDays);
      // 差异越大，相关性分数越高，范围0-1
      correlationScore = Math.min(1, difference / 500);
    }

    return {
      workoutDays: workoutDates.size,
      avgCaloriesOnWorkoutDays,
      avgCaloriesOnRestDays,
      correlationScore
    };
  }

  // ========== 数据保存方法 ==========

  /**
   * 保存食谱数据
   */
  public async saveRecipes(recipes: Recipe[]): Promise<void> {
    await saveData('recipes', recipes);
  }

  /**
   * 保存健身档案数据
   */
  public async saveFitnessProfile(profile: FitnessProfile): Promise<void> {
    await saveData('fitnessProfile', profile);
  }

  /**
   * 保存饮食日志数据
   */
  public async saveMealLogs(mealLogs: MealLog[]): Promise<void> {
    await saveData('mealLogs', mealLogs);
  }

  /**
   * 保存训练日志数据
   */
  public async saveWorkoutLogs(workoutLogs: WorkoutLog[]): Promise<void> {
    await saveData('workoutLogs', workoutLogs);
  }

  /**
   * 保存体重记录数据
   */
  public async saveWeightRecords(weightRecords: WeightRecord[]): Promise<void> {
    await saveData('weightRecords', weightRecords);
  }
}

// 导出单例实例
export const healthDataService = HealthDataService.getInstance();
