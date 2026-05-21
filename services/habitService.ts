import { getData, saveData } from './storageService';
import {
  Habit,
  HabitDefinition,
  DailyHabit,
  HabitCompletion,
  HabitGoal,
  KeyResult,
  ExcuseSolution,
  Reward
} from '../types/index';

// 统一的习惯数据管理服务
export const habitService = {
  // 习惯相关操作
  async getHabits(): Promise<Habit[]> {
    return await getData<Habit[]>('habits', []);
  },

  async saveHabit(habit: Habit): Promise<void> {
    const habits = await this.getHabits();
    const existingIndex = habits.findIndex(h => h.id === habit.id);
    
    if (existingIndex >= 0) {
      habits[existingIndex] = habit;
    } else {
      habits.push(habit);
    }
    
    await saveData('habits', habits);
  },

  async deleteHabit(habitId: string): Promise<void> {
    // 删除习惯
    let habits = await this.getHabits();
    habits = habits.filter(h => h.id !== habitId);
    await saveData('habits', habits);
    
    // 删除关联的习惯定义
    let definitions = await this.getHabitDefinitions();
    definitions = definitions.filter(d => d.habitId !== habitId);
    await saveData('habitDefinitions', definitions);
    
    // 删除关联的每日习惯记录
    let dailyHabits = await this.getDailyHabits();
    dailyHabits = dailyHabits.map(dh => ({
      ...dh,
      habits: dh.habits.filter(hc => hc.habitId !== habitId)
    })).filter(dh => dh.habits.length > 0);
    await saveData('dailyHabits', dailyHabits);
  },

  // 习惯定义相关操作
  async getHabitDefinitions(): Promise<HabitDefinition[]> {
    return await getData<HabitDefinition[]>('habitDefinitions', []);
  },

  async saveHabitDefinition(definition: HabitDefinition): Promise<void> {
    const definitions = await this.getHabitDefinitions();
    const existingIndex = definitions.findIndex(d => d.id === definition.id);
    
    if (existingIndex >= 0) {
      definitions[existingIndex] = definition;
    } else {
      definitions.push(definition);
    }
    
    await saveData('habitDefinitions', definitions);
    
    // 如果有habitId关联，更新habit的definitionId
    if (definition.habitId) {
      const habits = await this.getHabits();
      const updatedHabits = habits.map(habit => {
        if (habit.id === definition.habitId) {
          return { ...habit, definitionId: definition.id };
        }
        return habit;
      });
      await saveData('habits', updatedHabits);
    }
  },

  async deleteHabitDefinition(definitionId: string): Promise<void> {
    // 删除习惯定义
    let definitions = await this.getHabitDefinitions();
    definitions = definitions.filter(d => d.id !== definitionId);
    await saveData('habitDefinitions', definitions);
    
    // 更新关联的habit，移除definitionId
    const habits = await this.getHabits();
    const updatedHabits = habits.map(habit => ({
      ...habit,
      definitionId: habit.definitionId === definitionId ? undefined : habit.definitionId
    }));
    await saveData('habits', updatedHabits);
  },

  // 每日习惯相关操作
  async getDailyHabits(): Promise<DailyHabit[]> {
    return await getData<DailyHabit[]>('dailyHabits', []);
  },

  async getDailyHabitByDate(date: string): Promise<DailyHabit | null> {
    const dailyHabits = await this.getDailyHabits();
    return dailyHabits.find(dh => dh.date === date) || null;
  },

  async saveDailyHabit(dailyHabit: DailyHabit): Promise<void> {
    const dailyHabits = await this.getDailyHabits();
    const existingIndex = dailyHabits.findIndex(dh => dh.id === dailyHabit.id);
    
    if (existingIndex >= 0) {
      dailyHabits[existingIndex] = dailyHabit;
    } else {
      dailyHabits.push(dailyHabit);
    }
    
    await saveData('dailyHabits', dailyHabits);
  },

  async updateHabitCompletion(date: string, habitId: string, completed: boolean): Promise<void> {
    const dailyHabits = await this.getDailyHabits();
    const dailyHabitIndex = dailyHabits.findIndex(dh => dh.date === date);
    
    if (dailyHabitIndex >= 0) {
      const dailyHabit = dailyHabits[dailyHabitIndex];
      const completionIndex = dailyHabit.habits.findIndex(hc => hc.habitId === habitId);
      
      if (completionIndex >= 0) {
        dailyHabit.habits[completionIndex].completed = completed;
      } else {
        dailyHabit.habits.push({ habitId, completed });
      }
      
      // 重新计算完成百分比
      dailyHabit.percentage = this.calculateCompletionPercentage(dailyHabit.habits);
      dailyHabits[dailyHabitIndex] = dailyHabit;
      await saveData('dailyHabits', dailyHabits);
    }
  },

  calculateCompletionPercentage(habits: HabitCompletion[]): number {
    if (habits.length === 0) return 0;
    const completedCount = habits.filter(h => h.completed).length;
    return Math.round((completedCount / habits.length) * 100);
  },

  // 习惯目标相关操作
  async getHabitGoals(): Promise<HabitGoal[]> {
    return await getData<HabitGoal[]>('habitGoals', []);
  },

  async saveHabitGoal(goal: HabitGoal): Promise<void> {
    const goals = await this.getHabitGoals();
    const existingIndex = goals.findIndex(g => g.id === goal.id);
    
    if (existingIndex >= 0) {
      goals[existingIndex] = goal;
    } else {
      goals.push(goal);
    }
    
    await saveData('habitGoals', goals);
  },

  async deleteHabitGoal(goalId: string): Promise<void> {
    const goals = await this.getHabitGoals();
    const updatedGoals = goals.filter(g => g.id !== goalId);
    await saveData('habitGoals', updatedGoals);
  },

  // 习惯定义相关操作
  async getHabitDefinitionsByHabitId(habitId: string): Promise<HabitDefinition[]> {
    const definitions = await this.getHabitDefinitions();
    return definitions.filter(d => d.habitId === habitId);
  },

  async getHabitDefinitionById(definitionId: string): Promise<HabitDefinition | null> {
    const definitions = await this.getHabitDefinitions();
    return definitions.find(d => d.id === definitionId) || null;
  },

  // 综合查询
  async getHabitWithDefinition(habitId: string): Promise<{
    habit: Habit;
    definition?: HabitDefinition;
  } | null> {
    const habits = await this.getHabits();
    const habit = habits.find(h => h.id === habitId);
    
    if (!habit) return null;
    
    let definition;
    if (habit.definitionId) {
      definition = await this.getHabitDefinitionById(habit.definitionId);
    }
    
    return { habit, definition: definition || undefined };
  },

  async getAllHabitsWithDefinitions(): Promise<Array<{
    habit: Habit;
    definition?: HabitDefinition;
  }>> {
    const habits = await this.getHabits();
    const definitions = await this.getHabitDefinitions();
    
    return habits.map(habit => {
      const definition = definitions.find(d => d.id === habit.definitionId || d.habitId === habit.id);
      return { habit, definition };
    });
  },

  // 统计分析
  async calculateHabitCompletionRate(habitId: string, days: number = 30): Promise<number> {
    const dailyHabits = await this.getDailyHabits();
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() - days);
    
    const recentDailyHabits = dailyHabits.filter(dh => {
      const dhDate = new Date(dh.date);
      return dhDate >= targetDate;
    });
    
    if (recentDailyHabits.length === 0) return 0;
    
    const completedDays = recentDailyHabits.filter(dh => {
      const completion = dh.habits.find(hc => hc.habitId === habitId);
      return completion?.completed || false;
    }).length;
    
    return Math.round((completedDays / recentDailyHabits.length) * 100);
  },

  async calculateHabitStreak(habitId: string): Promise<number> {
    const dailyHabits = await this.getDailyHabits();
    // 按日期排序
    const sortedDailyHabits = dailyHabits.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    
    let streak = 0;
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];
    
    // 检查今天是否完成
    const todayHabit = sortedDailyHabits.find(dh => dh.date === today);
    const todayCompleted = todayHabit?.habits.find(hc => hc.habitId === habitId)?.completed || false;
    
    // 检查昨天是否完成
    const yesterdayHabit = sortedDailyHabits.find(dh => dh.date === yesterdayStr);
    const yesterdayCompleted = yesterdayHabit?.habits.find(hc => hc.habitId === habitId)?.completed || false;
    
    // 从最近的完成日期开始计算连续天数
    const currentDate = todayCompleted ? new Date(today) : yesterdayCompleted ? new Date(yesterdayStr) : null;
    
    if (currentDate) {
      streak = 1;
      
      while (true) {
        currentDate.setDate(currentDate.getDate() - 1);
        const dateStr = currentDate.toISOString().split('T')[0];
        const habitForDate = sortedDailyHabits.find(dh => dh.date === dateStr);
        const isCompleted = habitForDate?.habits.find(hc => hc.habitId === habitId)?.completed || false;
        
        if (isCompleted) {
          streak++;
        } else {
          break;
        }
      }
    }
    
    return streak;
  }
};

export default habitService;
