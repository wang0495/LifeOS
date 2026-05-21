// 财务数据分析服务
import { Account, Transaction, Asset } from '../types';
import { getData } from './storageService';

// 财务分析数据类型
export interface FinancialAnalysisData {
  // 分析指标
  totalIncome: number;
  totalExpense: number;
  netIncome: number;
  expenseRatio: number;
  savingsRate: number;
  
  // 趋势数据
  incomeTrend: TrendData[];
  expenseTrend: TrendData[];
  balanceTrend: TrendData[];
  
  // 统计数据
  expenseByCategory: CategoryData[];
  incomeByCategory: CategoryData[];
  assetsByType: CategoryData[];
  
  // 预测数据
  incomePrediction: PredictionData[];
  expensePrediction: PredictionData[];
  
  // 建议数据
  financialRecommendations: RecommendationData[];
  
  // 健康指标
  financialHealthScore: number;
  healthIndicators: HealthIndicator[];
}

// 趋势数据类型
export interface TrendData {
  date: string;
  value: number;
}

// 分类数据类型
export interface CategoryData {
  name: string;
  value: number;
  percentage: number;
  color?: string;
}

// 预测数据类型
export interface PredictionData {
  date: string;
  actual?: number;
  predicted: number;
  confidence: number;
}

// 建议数据类型
export interface RecommendationData {
  id: string;
  title: string;
  description: string;
  type: 'income' | 'expense' | 'savings' | 'investment';
  priority: 'high' | 'medium' | 'low';
  impact: 'high' | 'medium' | 'low';
  actionableSteps: string[];
}

// 健康指标类型
export interface HealthIndicator {
  name: string;
  value: number;
  target: number;
  status: 'excellent' | 'good' | 'average' | 'poor';
  description: string;
}

// 时间范围类型
export type TimeRange = 'week' | 'month' | 'quarter' | 'year';

// 获取财务数据
export const getFinancialData = async () => {
  const accounts = await getData<Account[]>('financialAccounts', []);
  const transactions = await getData<Transaction[]>('financialTransactions', []);
  const assets = await getData<Asset[]>('assets', []);
  
  return { accounts, transactions, assets };
};

// 生成财务分析数据
export const generateFinancialAnalysis = async (timeRange: TimeRange = 'month'): Promise<FinancialAnalysisData> => {
  const { transactions, assets } = await getFinancialData();
  
  // 过滤指定时间范围内的交易
  const filteredTransactions = filterTransactionsByTimeRange(transactions, timeRange);
  
  // 计算总收入、总支出和净收入
  const totalIncome = calculateTotalIncome(filteredTransactions);
  const totalExpense = calculateTotalExpense(filteredTransactions);
  const netIncome = totalIncome - totalExpense;
  
  // 计算支出比率和储蓄率
  const expenseRatio = totalIncome > 0 ? totalExpense / totalIncome : 0;
  const savingsRate = totalIncome > 0 ? (totalIncome - totalExpense) / totalIncome : 0;
  
  // 生成趋势数据
  const incomeTrend = generateIncomeTrend(filteredTransactions, timeRange);
  const expenseTrend = generateExpenseTrend(filteredTransactions, timeRange);
  const balanceTrend = generateBalanceTrend(filteredTransactions, timeRange);
  
  // 生成分类统计数据
  const expenseByCategory = generateExpenseByCategory(filteredTransactions);
  const incomeByCategory = generateIncomeByCategory(filteredTransactions);
  const assetsByType = generateAssetsByType(assets);
  
  // 生成预测数据
  const incomePrediction = generateIncomePrediction(incomeTrend);
  const expensePrediction = generateExpensePrediction(expenseTrend);
  
  // 生成建议
  const financialRecommendations = generateRecommendations(totalIncome, totalExpense, expenseByCategory);
  
  // 计算财务健康分数和指标
  const financialHealthScore = calculateFinancialHealthScore(
    savingsRate, 
    expenseRatio, 
    assets.length > 0, 
    netIncome
  );
  
  const healthIndicators = generateHealthIndicators(
    savingsRate, 
    expenseRatio, 
    netIncome, 
    assets.length
  );
  
  return {
    totalIncome,
    totalExpense,
    netIncome,
    expenseRatio,
    savingsRate,
    incomeTrend,
    expenseTrend,
    balanceTrend,
    expenseByCategory,
    incomeByCategory,
    assetsByType,
    incomePrediction,
    expensePrediction,
    financialRecommendations,
    financialHealthScore,
    healthIndicators
  };
};

// 根据时间范围过滤交易
const filterTransactionsByTimeRange = (transactions: Transaction[], timeRange: TimeRange): Transaction[] => {
  const now = new Date();
  const startDate = new Date();
  
  switch (timeRange) {
    case 'week':
      startDate.setDate(now.getDate() - 7);
      break;
    case 'month':
      startDate.setMonth(now.getMonth() - 1);
      break;
    case 'quarter':
      startDate.setMonth(now.getMonth() - 3);
      break;
    case 'year':
      startDate.setFullYear(now.getFullYear() - 1);
      break;
  }
  
  return transactions.filter(transaction => {
    const transactionDate = new Date(transaction.date);
    return transactionDate >= startDate && transactionDate <= now;
  });
};

// 计算总收入
const calculateTotalIncome = (transactions: Transaction[]): number => {
  return transactions
    .filter(t => t.nature === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
};

// 计算总支出
const calculateTotalExpense = (transactions: Transaction[]): number => {
  return transactions
    .filter(t => t.nature === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
};

// 生成收入趋势
const generateIncomeTrend = (transactions: Transaction[], timeRange: TimeRange): TrendData[] => {
  return generateTrendData(transactions, 'income', timeRange);
};

// 生成支出趋势
const generateExpenseTrend = (transactions: Transaction[], timeRange: TimeRange): TrendData[] => {
  return generateTrendData(transactions, 'expense', timeRange);
};

// 生成余额趋势
const generateBalanceTrend = (transactions: Transaction[], timeRange: TimeRange): TrendData[] => {
  // 按日期排序交易
  const sortedTransactions = [...transactions].sort((a, b) => a.date - b.date);
  
  // 生成时间点
  const timePoints = generateTimePoints(timeRange);
  
  // 计算每个时间点的余额
  const balanceTrend: TrendData[] = [];
  let currentBalance = 0;
  
  timePoints.forEach(timePoint => {
    // 计算到当前时间点为止的余额
    const timePointDate = new Date(timePoint);
    const relevantTransactions = sortedTransactions.filter(t => new Date(t.date) <= timePointDate);
    
    currentBalance = relevantTransactions.reduce((sum, t) => {
      if (t.nature === 'income') {
        return sum + t.amount;
      } else {
        return sum - t.amount;
      }
    }, 0);
    
    balanceTrend.push({
      date: formatDate(timePointDate, timeRange),
      value: currentBalance
    });
  });
  
  return balanceTrend;
};

// 生成趋势数据的通用函数
const generateTrendData = (transactions: Transaction[], type: 'income' | 'expense', timeRange: TimeRange): TrendData[] => {
  // 过滤指定类型的交易
  const filteredTransactions = transactions.filter(t => t.nature === type);
  
  // 生成时间点
  const timePoints = generateTimePoints(timeRange);
  
  // 按时间点分组并计算总和
  const trendData: TrendData[] = timePoints.map(timePoint => {
    const timePointDate = new Date(timePoint);
    const nextTimePoint = new Date(timePoint);
    
    // 设置下一个时间点
    switch (timeRange) {
      case 'week':
        nextTimePoint.setDate(timePointDate.getDate() + 1);
        break;
      case 'month':
        nextTimePoint.setDate(timePointDate.getDate() + 7);
        break;
      case 'quarter':
        nextTimePoint.setMonth(timePointDate.getMonth() + 1);
        break;
      case 'year':
        nextTimePoint.setMonth(timePointDate.getMonth() + 3);
        break;
    }
    
    // 计算当前时间点的总和
    const sum = filteredTransactions
      .filter(t => {
        const transactionDate = new Date(t.date);
        return transactionDate >= timePointDate && transactionDate < nextTimePoint;
      })
      .reduce((sum, t) => sum + t.amount, 0);
    
    return {
      date: formatDate(timePointDate, timeRange),
      value: sum
    };
  });
  
  return trendData;
};

// 生成时间点
const generateTimePoints = (timeRange: TimeRange): Date[] => {
  const now = new Date();
  const timePoints: Date[] = [];
  
  switch (timeRange) {
    case 'week':
      // 生成过去7天的时间点
      for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(now.getDate() - i);
        date.setHours(0, 0, 0, 0);
        timePoints.push(date);
      }
      break;
    case 'month':
      // 生成过去4周的时间点
      for (let i = 3; i >= 0; i--) {
        const date = new Date();
        date.setDate(now.getDate() - i * 7);
        date.setHours(0, 0, 0, 0);
        timePoints.push(date);
      }
      break;
    case 'quarter':
      // 生成过去3个月的时间点
      for (let i = 2; i >= 0; i--) {
        const date = new Date();
        date.setMonth(now.getMonth() - i);
        date.setDate(1);
        date.setHours(0, 0, 0, 0);
        timePoints.push(date);
      }
      timePoints.push(now);
      break;
    case 'year':
      // 生成过去12个月的时间点
      for (let i = 11; i >= 0; i--) {
        const date = new Date();
        date.setMonth(now.getMonth() - i);
        date.setDate(1);
        date.setHours(0, 0, 0, 0);
        timePoints.push(date);
      }
      break;
  }
  
  return timePoints;
};

// 格式化日期
const formatDate = (date: Date, timeRange: TimeRange): string => {
  switch (timeRange) {
    case 'week':
      return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
    case 'month':
      return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
    case 'quarter':
      return date.toLocaleDateString('zh-CN', { year: 'numeric', month: 'short' });
    case 'year':
      return date.toLocaleDateString('zh-CN', { year: 'numeric', month: 'short' });
    default:
      return date.toLocaleDateString('zh-CN');
  }
};

// 生成支出分类统计
const generateExpenseByCategory = (transactions: Transaction[]): CategoryData[] => {
  const expenseTransactions = transactions.filter(t => t.nature === 'expense');
  const totalExpense = calculateTotalExpense(expenseTransactions);
  
  // 按分类分组
  const categoryMap = new Map<string, number>();
  expenseTransactions.forEach(transaction => {
    const category = transaction.category || '未分类';
    categoryMap.set(category, (categoryMap.get(category) || 0) + transaction.amount);
  });
  
  // 转换为分类数据
  const categoryData: CategoryData[] = [];
  categoryMap.forEach((value, name) => {
    const percentage = totalExpense > 0 ? (value / totalExpense) * 100 : 0;
    categoryData.push({
      name,
      value,
      percentage
    });
  });
  
  // 按金额降序排序
  return categoryData.sort((a, b) => b.value - a.value);
};

// 生成收入分类统计
const generateIncomeByCategory = (transactions: Transaction[]): CategoryData[] => {
  const incomeTransactions = transactions.filter(t => t.nature === 'income');
  const totalIncome = calculateTotalIncome(incomeTransactions);
  
  // 按分类分组
  const categoryMap = new Map<string, number>();
  incomeTransactions.forEach(transaction => {
    const category = transaction.category || '未分类';
    categoryMap.set(category, (categoryMap.get(category) || 0) + transaction.amount);
  });
  
  // 转换为分类数据
  const categoryData: CategoryData[] = [];
  categoryMap.forEach((value, name) => {
    const percentage = totalIncome > 0 ? (value / totalIncome) * 100 : 0;
    categoryData.push({
      name,
      value,
      percentage
    });
  });
  
  // 按金额降序排序
  return categoryData.sort((a, b) => b.value - a.value);
};

// 生成资产类型统计
const generateAssetsByType = (assets: Asset[]): CategoryData[] => {
  const totalAssets = assets.reduce((sum, asset) => sum + asset.amount, 0);
  
  // 按类型分组
  const typeMap = new Map<string, number>();
  assets.forEach(asset => {
    const type = asset.type;
    typeMap.set(type, (typeMap.get(type) || 0) + asset.amount);
  });
  
  // 转换为分类数据
  const categoryData: CategoryData[] = [];
  typeMap.forEach((value, name) => {
    const percentage = totalAssets > 0 ? (value / totalAssets) * 100 : 0;
    categoryData.push({
      name,
      value,
      percentage
    });
  });
  
  // 按金额降序排序
  return categoryData.sort((a, b) => b.value - a.value);
};

// 生成收入预测
const generateIncomePrediction = (incomeTrend: TrendData[]): PredictionData[] => {
  // 使用简单的线性回归进行预测
  return generatePrediction(incomeTrend);
};

// 生成支出预测
const generateExpensePrediction = (expenseTrend: TrendData[]): PredictionData[] => {
  // 使用简单的线性回归进行预测
  return generatePrediction(expenseTrend);
};

// 生成预测的通用函数
const generatePrediction = (trendData: TrendData[]): PredictionData[] => {
  if (trendData.length < 2) {
    return [];
  }
  
  // 简单的线性回归
  const n = trendData.length;
  const sumX = trendData.reduce((sum, item, index) => sum + index, 0);
  const sumY = trendData.reduce((sum, item) => sum + item.value, 0);
  const sumXY = trendData.reduce((sum, item, index) => sum + (index * item.value), 0);
  const sumX2 = trendData.reduce((sum, item, index) => sum + (index * index), 0);
  
  // 计算斜率和截距
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;
  
  // 生成预测数据
  const predictionData: PredictionData[] = [];
  
  // 添加实际数据
  trendData.forEach((item) => {
    predictionData.push({
      date: item.date,
      actual: item.value,
      predicted: 0, // 实际数据的预测值将在后面计算
      confidence: 0
    });
  });
  
  // 生成未来3个时间点的预测
  for (let i = n; i < n + 3; i++) {
    const predictedValue = slope * i + intercept;
    // 使用简单的置信度计算
    const confidence = Math.max(0.7, 1 - Math.abs(predictedValue - trendData[n-1].value) / (trendData[n-1].value || 1));
    
    predictionData.push({
      date: `未来${i - n + 1}`,
      predicted: predictedValue,
      confidence
    });
  }
  
  // 计算实际数据的预测值
  predictionData.forEach((item, index) => {
    if (item.actual !== undefined) {
      item.predicted = slope * index + intercept;
      item.confidence = Math.max(0.8, 1 - Math.abs(item.actual - item.predicted) / (item.actual || 1));
    }
  });
  
  return predictionData;
};

// 生成财务建议
const generateRecommendations = (totalIncome: number, totalExpense: number, expenseByCategory: CategoryData[]): RecommendationData[] => {
  const recommendations: RecommendationData[] = [];
  const netIncome = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? (netIncome / totalIncome) * 100 : 0;
  
  // 高优先级建议
  if (savingsRate < 10) {
    recommendations.push({
      id: 'save-more',
      title: '增加储蓄率',
      description: '您的储蓄率低于10%，建议增加储蓄以提高财务安全性',
      type: 'savings',
      priority: 'high',
      impact: 'high',
      actionableSteps: [
        '设定每月储蓄目标',
        '减少非必要支出',
        '考虑增加收入来源'
      ]
    });
  }
  
  // 检查高支出类别
  const highExpenseCategories = expenseByCategory.filter(cat => cat.percentage > 30);
  if (highExpenseCategories.length > 0) {
    highExpenseCategories.forEach(category => {
      recommendations.push({
        id: `reduce-${category.name.toLowerCase().replace(/\s+/g, '-')}`,
        title: `减少${category.name}支出`,
        description: `${category.name}支出占总支出的${category.percentage.toFixed(1)}%，建议优化`,
        type: 'expense',
        priority: 'high',
        impact: 'medium',
        actionableSteps: [
          `分析${category.name}支出的具体项目`,
          `设定${category.name}支出预算`,
          `寻找更经济的替代方案`
        ]
      });
    });
  }
  
  // 中优先级建议
  if (totalIncome < totalExpense) {
    recommendations.push({
      id: 'balance-budget',
      title: '平衡收支',
      description: '您的支出超过收入，建议调整预算以避免负债',
      type: 'expense',
      priority: 'medium',
      impact: 'high',
      actionableSteps: [
        '制定详细的月度预算',
        '减少非必要支出',
        '考虑增加收入'
      ]
    });
  }
  
  // 低优先级建议
  recommendations.push({
    id: 'diversify-income',
    title: '多元化收入来源',
    description: '建议考虑多元化收入来源，提高财务稳定性',
    type: 'income',
    priority: 'low',
    impact: 'medium',
    actionableSteps: [
      '探索副业或兼职机会',
      '考虑投资收益',
      '提升技能以增加主业收入'
    ]
  });
  
  return recommendations;
};

// 计算财务健康分数
const calculateFinancialHealthScore = (savingsRate: number, expenseRatio: number, hasAssets: boolean, netIncome: number): number => {
  let score = 0;
  
  // 储蓄率（30分）
  if (savingsRate >= 20) score += 30;
  else if (savingsRate >= 10) score += 20;
  else if (savingsRate >= 5) score += 10;
  
  // 支出比率（30分）
  if (expenseRatio <= 50) score += 30;
  else if (expenseRatio <= 70) score += 20;
  else if (expenseRatio <= 90) score += 10;
  
  // 资产状况（20分）
  if (hasAssets) score += 20;
  
  // 净收入（20分）
  if (netIncome > 0) score += 20;
  else if (netIncome === 0) score += 10;
  
  return score;
};

// 生成健康指标
const generateHealthIndicators = (savingsRate: number, expenseRatio: number, netIncome: number, assetCount: number): HealthIndicator[] => {
  return [
    {
      name: '储蓄率',
      value: savingsRate * 100,
      target: 20,
      status: savingsRate >= 0.2 ? 'excellent' : savingsRate >= 0.1 ? 'good' : savingsRate >= 0.05 ? 'average' : 'poor',
      description: '建议储蓄率至少为20%'
    },
    {
      name: '支出比率',
      value: expenseRatio * 100,
      target: 50,
      status: expenseRatio <= 0.5 ? 'excellent' : expenseRatio <= 0.7 ? 'good' : expenseRatio <= 0.9 ? 'average' : 'poor',
      description: '建议支出比率不超过50%'
    },
    {
      name: '净收入',
      value: netIncome,
      target: 0,
      status: netIncome > 0 ? 'excellent' : netIncome === 0 ? 'average' : 'poor',
      description: '建议保持正净收入'
    },
    {
      name: '资产多样性',
      value: assetCount,
      target: 3,
      status: assetCount >= 3 ? 'excellent' : assetCount >= 2 ? 'good' : assetCount >= 1 ? 'average' : 'poor',
      description: '建议拥有至少3种不同类型的资产'
    }
  ];
};

// 导入AI服务
export const analyzeWithAI = async (analysisData: FinancialAnalysisData) => {
  // 导入AI服务（延迟导入，避免循环依赖）
  const { callQwenModel } = await import('./AIService');
  
  // 构建财务数据摘要
  const { 
    totalIncome, 
    totalExpense, 
    savingsRate, 
    expenseByCategory, 
    incomeByCategory,
    incomeTrend,
    expenseTrend
  } = analysisData;
  
  // 准备AI提示词
  const prompt = `
你是一名专业的财务数据分析员，擅长根据用户的财务数据生成洞察和建议。

请基于以下财务分析数据，生成:
1. 3-5条AI洞察，每条包含标题、详细描述和置信度(0-1之间)
2. 2-4条AI建议，每条包含标题、详细描述、潜在收益/节省金额和实施难度(简单/中等/困难)

财务数据:
- 总收入: ¥${totalIncome.toFixed(2)}
- 总支出: ¥${totalExpense.toFixed(2)}
- 储蓄率: ${(savingsRate * 100).toFixed(1)}%
- 主要收入来源: ${incomeByCategory.slice(0, 3).map(item => `${item.name}: ${item.percentage.toFixed(1)}%`).join(', ')}
- 主要支出类别: ${expenseByCategory.slice(0, 3).map(item => `${item.name}: ${item.percentage.toFixed(1)}%`).join(', ')}

收入趋势: ${JSON.stringify(incomeTrend.slice(-3))}
支出趋势: ${JSON.stringify(expenseTrend.slice(-3))}

请以JSON格式返回结果，结构如下:
{
  "aiInsights": [
    {
      "id": "唯一标识符",
      "title": "洞察标题",
      "description": "详细描述",
      "confidence": 0.9
    }
  ],
  "aiRecommendations": [
    {
      "id": "唯一标识符",
      "title": "建议标题",
      "description": "详细描述",
      "potentialSavings": 金额(可选),
      "potentialBenefit": 收益比例(可选),
      "implementationDifficulty": "easy" | "medium" | "hard"
    }
  ]
}
  `;
  
  try {
    // 调用真实AI模型（使用数据分析员助手）
    const aiResponse = await callQwenModel(prompt, 'data-analyst', { 
      financialAnalysis: analysisData 
    });
    
    // 解析AI响应
    let result;
    try {
      result = JSON.parse(aiResponse);
    } catch (parseError) {
      console.error('解析AI响应失败，使用默认格式:', parseError);
      // 如果AI返回的不是JSON格式，使用默认格式
      result = {
        aiInsights: [
          {
            id: 'ai-insight-1',
            title: 'AI财务分析',
            description: '基于您的财务数据，AI建议您优化支出结构，提高储蓄率。',
            confidence: 0.85
          }
        ],
        aiRecommendations: [
          {
            id: 'ai-rec-1',
            title: '优化支出',
            description: '建议减少非必要支出，增加储蓄。',
            implementationDifficulty: 'medium'
          }
        ]
      };
    }
    
    return result;
  } catch (error) {
    console.error('调用AI服务失败:', error);
    
    // 失败时回退到基于算法的分析
    const aiInsights = [];
    const aiRecommendations = [];
    
    // 生成收入相关洞察
    if (totalIncome > 0) {
      aiInsights.push({
        id: 'ai-insight-income',
        title: '收入分析',
        description: `您的总收入为¥${totalIncome.toFixed(2)}，主要来自${incomeByCategory[0]?.name || '未分类'}类别。`,
        confidence: 0.9
      });
    }
    
    // 生成支出相关洞察
    if (totalExpense > 0) {
      const topExpense = expenseByCategory[0];
      if (topExpense && topExpense.percentage > 30) {
        aiInsights.push({
          id: 'ai-insight-expense',
          title: '支出分析',
          description: `${topExpense.name}支出占总支出的${topExpense.percentage.toFixed(1)}%，建议适当控制。`,
          confidence: 0.85
        });
        
        // 生成对应的建议
        aiRecommendations.push({
          id: `ai-rec-expense-${topExpense.name}`,
          title: `优化${topExpense.name}支出`,
          description: `建议将${topExpense.name}支出控制在总支出的30%以内，预计每月可节省¥${(totalExpense * 0.1).toFixed(0)}。`,
          potentialSavings: Math.round(totalExpense * 0.1),
          implementationDifficulty: 'medium'
        });
      }
    }
    
    // 生成储蓄率相关洞察
    if (savingsRate < 0.1) {
      aiInsights.push({
        id: 'ai-insight-savings',
        title: '储蓄率分析',
        description: `您的储蓄率为${(savingsRate * 100).toFixed(1)}%，低于建议的10%，建议增加储蓄。`,
        confidence: 0.88
      });
      
      // 生成对应的建议
      aiRecommendations.push({
        id: 'ai-rec-savings',
        title: '提高储蓄率',
        description: `建议将每月收入的10%存入储蓄账户，逐步提高储蓄率。`,
        potentialBenefit: 0.02,
        implementationDifficulty: 'easy'
      });
    } else if (savingsRate > 0.3) {
      aiInsights.push({
        id: 'ai-insight-high-savings',
        title: '高储蓄率分析',
        description: `您的储蓄率为${(savingsRate * 100).toFixed(1)}%，高于平均水平，建议考虑适当投资。`,
        confidence: 0.85
      });
    }
    
    // 生成额外的通用建议
    if (aiRecommendations.length < 2) {
      // 添加通用的理财建议
      aiRecommendations.push({
        id: 'ai-rec-budget',
        title: '制定预算计划',
        description: '建议为每个支出类别制定详细的预算计划，并定期跟踪执行情况。',
        implementationDifficulty: 'easy'
      });
      
      aiRecommendations.push({
        id: 'ai-rec-review',
        title: '定期财务回顾',
        description: '建议每月进行一次财务回顾，分析支出模式并调整理财策略。',
        implementationDifficulty: 'easy'
      });
    }
    
    // 如果没有生成任何洞察，添加默认洞察
    if (aiInsights.length === 0) {
      aiInsights.push({
        id: 'ai-insight-default',
        title: '财务健康分析',
        description: '您的财务状况总体良好，建议继续保持良好的理财习惯。',
        confidence: 0.9
      });
    }
    
    return {
      aiInsights,
      aiRecommendations
    };
  }
};

// 生成完整的财务分析报告
export const generateFinancialAnalysisReport = async (timeRange: TimeRange = 'month') => {
  const analysisData = await generateFinancialAnalysis(timeRange);
  const aiAnalysis = await analyzeWithAI(analysisData);
  
  return {
    ...analysisData,
    aiAnalysis
  };
};
