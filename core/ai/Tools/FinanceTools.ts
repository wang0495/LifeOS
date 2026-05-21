/**
 * FinanceTools.ts - 财务模块工具
 * 
 * 定义财务管理的 6 个核心 AI 工具：
 * - addTransaction: 添加交易记录（收入/支出/转账）
 * - getTransactions: 查询交易列表（支持日期范围、类别、金额过滤）
 * - getBudget: 获取预算信息（月度预算、当前进度）
 * - setBudget: 设置预算
 * - getSpendingAnalysis: 获取支出分析（按类别、趋势）
 * - getAccounts: 获取账户列表
 * 
 * 所有工具通过调用 storageService 和 financialAnalysisService 来实现功能。
 */

import { z } from 'zod';
import { Tool, ToolCategory, ToolContext, ToolResult } from '../Tool';
import { getData, saveData } from '../../../services/storageService';
import { Account, Transaction, Budget } from '../../../types';
import { generateFinancialAnalysis, TimeRange } from '../../../services/financialAnalysisService';

/**
 * 添加交易的输入参数 Schema
 */
const AddTransactionInputSchema = z.object({
  /** 交易类型：收入/支出/转账 */
  type: z.enum(['income', 'expense', 'transfer']),
  /** 交易金额 */
  amount: z.number().positive('金额必须大于 0'),
  /** 交易类别（如：餐饮、交通、工资等） */
  category: z.string().min(1, '类别不能为空'),
  /** 交易描述（可选） */
  description: z.string().max(500).optional().default(''),
  /** 关联账户 ID */
  accountId: z.string().optional(),
  /** 交易日期（时间戳，默认为当前时间） */
  date: z.number().optional(),
  /** 标签列表 */
  tags: z.array(z.string()).optional().default([])
});

/**
 * 添加交易记录工具
 * 在系统中添加一条新的交易记录（收入/支出/转账）
 */
export const addTransactionTool: Tool<typeof AddTransactionInputSchema, Transaction> = {
  name: 'addTransaction',
  description: '添加一条新的交易记录。支持收入、支出、转账三种类型。需要提供交易类型、金额、类别，可选提供描述、账户、日期和标签。',
  inputSchema: AddTransactionInputSchema,
  category: ToolCategory.Finance,
  security: {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<Transaction>> => {
    try {
      const transactions = await getData<Transaction[]>('financialTransactions', []);
      
      const newTransaction: Transaction = {
        id: generateId(),
        date: input.date || Date.now(),
        nature: input.type === 'transfer' ? 'expense' : input.type,
        amount: input.amount,
        category: input.category,
        name: input.description || `${input.type} - ${input.category}`,
        accountId: input.accountId || '',
        notes: '',
        tags: input.tags,
        createdAt: Date.now()
      };

      transactions.push(newTransaction);
      await saveData('financialTransactions', transactions);

      return {
        success: true,
        data: newTransaction,
        newMessages: [`交易记录已添加：${input.type === 'income' ? '收入' : '支出'} ¥${input.amount.toFixed(2)} - ${input.category}`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['交易记录添加失败，请稍后重试']
      };
    }
  }
};

/**
 * 查询交易的输入参数 Schema
 */
const GetTransactionsInputSchema = z.object({
  /** 开始日期（时间戳） */
  startDate: z.number().optional(),
  /** 结束日期（时间戳） */
  endDate: z.number().optional(),
  /** 按交易类型过滤 */
  type: z.enum(['income', 'expense', 'transfer']).optional(),
  /** 按类别过滤 */
  category: z.string().optional(),
  /** 最小金额 */
  minAmount: z.number().optional(),
  /** 最大金额 */
  maxAmount: z.number().optional(),
  /** 按标签过滤 */
  tag: z.string().optional(),
  /** 结果数量限制 */
  limit: z.number().min(1).max(200).optional().default(50),
  /** 是否按日期倒序排列 */
  sortByDateDesc: z.boolean().optional().default(true)
});

/**
 * 查询交易列表工具
 * 根据条件过滤并返回交易列表
 */
export const getTransactionsTool: Tool<typeof GetTransactionsInputSchema, Transaction[]> = {
  name: 'getTransactions',
  description: '查询交易列表。支持按日期范围、交易类型、类别、金额范围、标签等条件过滤。可选设置结果数量限制和排序方式。',
  inputSchema: GetTransactionsInputSchema,
  category: ToolCategory.Finance,
  security: {
    isReadOnly: true,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<Transaction[]>> => {
    try {
      let transactions = await getData<Transaction[]>('financialTransactions', []);

      // 按日期范围过滤
      if (input.startDate) {
        transactions = transactions.filter(t => t.date >= input.startDate!);
      }
      if (input.endDate) {
        transactions = transactions.filter(t => t.date <= input.endDate!);
      }

      // 按交易类型过滤
      if (input.type) {
        transactions = transactions.filter(t => t.nature === input.type);
      }

      // 按类别过滤
      if (input.category) {
        transactions = transactions.filter(t => t.category === input.category);
      }

      // 按金额范围过滤
      if (input.minAmount !== undefined) {
        transactions = transactions.filter(t => t.amount >= input.minAmount!);
      }
      if (input.maxAmount !== undefined) {
        transactions = transactions.filter(t => t.amount <= input.maxAmount!);
      }

      // 按标签过滤
      if (input.tag) {
        transactions = transactions.filter(t => t.tags?.includes(input.tag));
      }

      // 排序
      if (input.sortByDateDesc) {
        transactions.sort((a, b) => b.date - a.date);
      } else {
        transactions.sort((a, b) => a.date - b.date);
      }

      // 限制结果数量
      const result = transactions.slice(0, input.limit);

      return {
        success: true,
        data: result,
        newMessages: [`共找到 ${transactions.length} 条交易记录，返回 ${result.length} 条`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['交易查询失败，请稍后重试']
      };
    }
  }
};

/**
 * 获取预算的输入参数 Schema
 */
const GetBudgetInputSchema = z.object({
  /** 预算类别（可选，不指定则返回所有预算） */
  category: z.string().optional(),
  /** 预算周期 */
  period: z.enum(['monthly', 'yearly']).optional().default('monthly')
});

/**
 * 获取预算信息工具
 * 返回当前月度/年度预算信息及执行进度
 */
export const getBudgetTool: Tool<typeof GetBudgetInputSchema, Budget[]> = {
  name: 'getBudget',
  description: '获取预算信息。可以查询所有预算或按类别查询。返回预算金额、已使用金额和剩余金额等信息。',
  inputSchema: GetBudgetInputSchema,
  category: ToolCategory.Finance,
  security: {
    isReadOnly: true,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<Budget[]>> => {
    try {
      let budgets = await getData<Budget[]>('budgets', []);

      // 按类别过滤
      if (input.category) {
        budgets = budgets.filter(b => b.category === input.category);
      }

      // 按周期过滤
      budgets = budgets.filter(b => b.period === input.period);

      // 计算每个预算的当前执行情况
      const now = Date.now();
      const enhancedBudgets = budgets.map(budget => {
        const isActive = now >= budget.startDate && now <= budget.endDate;
        const remaining = budget.amount - budget.actualAmount;
        const usageRate = budget.amount > 0 ? (budget.actualAmount / budget.amount) * 100 : 0;
        
        return {
          ...budget,
          isActive,
          remaining,
          usageRate: Math.round(usageRate * 100) / 100
        };
      });

      return {
        success: true,
        data: enhancedBudgets,
        newMessages: [`共找到 ${enhancedBudgets.length} 个${input.period === 'monthly' ? '月度' : '年度'}预算`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['预算查询失败，请稍后重试']
      };
    }
  }
};

/**
 * 设置预算的输入参数 Schema
 */
const SetBudgetInputSchema = z.object({
  /** 预算类别 */
  category: z.string().min(1, '类别不能为空'),
  /** 预算金额 */
  amount: z.number().positive('预算金额必须大于 0'),
  /** 预算周期 */
  period: z.enum(['monthly', 'yearly']).default('monthly'),
  /** 预算开始日期（时间戳，默认为本月/本年第一天） */
  startDate: z.number().optional(),
  /** 预算结束日期（时间戳，默认为本月/本年最后一天） */
  endDate: z.number().optional()
});

/**
 * 设置预算工具
 * 创建或更新指定类别的预算
 */
export const setBudgetTool: Tool<typeof SetBudgetInputSchema, Budget> = {
  name: 'setBudget',
  description: '设置或更新预算。需要提供预算类别、金额和周期。如果该类别已存在相同周期的预算，则更新；否则创建新预算。',
  inputSchema: SetBudgetInputSchema,
  category: ToolCategory.Finance,
  security: {
    isReadOnly: false,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<Budget>> => {
    try {
      const budgets = await getData<Budget[]>('budgets', []);
      const now = Date.now();

      // 计算默认开始/结束日期
      const defaultStart = input.period === 'monthly'
        ? new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime()
        : new Date(new Date().getFullYear(), 0, 1).getTime();
      
      const defaultEnd = input.period === 'monthly'
        ? new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0, 23, 59, 59).getTime()
        : new Date(new Date().getFullYear(), 11, 31, 23, 59, 59).getTime();

      const startDate = input.startDate || defaultStart;
      const endDate = input.endDate || defaultEnd;

      // 查找是否已有相同类别和周期的预算
      const existingIndex = budgets.findIndex(
        b => b.category === input.category && b.period === input.period
      );

      const budgetData: Budget = {
        id: existingIndex >= 0 ? budgets[existingIndex].id : generateId(),
        category: input.category,
        amount: input.amount,
        period: input.period,
        startDate,
        endDate,
        actualAmount: existingIndex >= 0 ? budgets[existingIndex].actualAmount : 0
      };

      if (existingIndex >= 0) {
        // 更新现有预算
        budgets[existingIndex] = budgetData;
      } else {
        // 添加新预算
        budgets.push(budgetData);
      }

      await saveData('budgets', budgets);

      return {
        success: true,
        data: budgetData,
        newMessages: [`${input.category} 的${input.period === 'monthly' ? '月度' : '年度'}预算已设置为 ¥${input.amount.toFixed(2)}`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['预算设置失败，请稍后重试']
      };
    }
  }
};

/**
 * 获取支出分析的输入参数 Schema
 */
const GetSpendingAnalysisInputSchema = z.object({
  /** 分析时间范围 */
  timeRange: z.enum(['week', 'month', 'quarter', 'year']).optional().default('month'),
  /** 是否包含 AI 分析 */
  includeAI: z.boolean().optional().default(false)
});

/**
 * 获取支出分析工具
 * 返回按类别、趋势等维度的支出分析数据
 */
export const getSpendingAnalysisTool: Tool<typeof GetSpendingAnalysisInputSchema, any> = {
  name: 'getSpendingAnalysis',
  description: '获取支出分析报告。按时间范围分析支出趋势、类别占比、收入来源等财务数据。可选包含 AI 分析建议。',
  inputSchema: GetSpendingAnalysisInputSchema,
  category: ToolCategory.Finance,
  security: {
    isReadOnly: true,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<any>> => {
    try {
      const analysisData = await generateFinancialAnalysis(input.timeRange as TimeRange);

      let result = {
        timeRange: input.timeRange,
        totalIncome: analysisData.totalIncome,
        totalExpense: analysisData.totalExpense,
        netIncome: analysisData.netIncome,
        savingsRate: analysisData.savingsRate,
        expenseByCategory: analysisData.expenseByCategory,
        incomeByCategory: analysisData.incomeByCategory,
        expenseTrend: analysisData.expenseTrend,
        incomeTrend: analysisData.incomeTrend,
        balanceTrend: analysisData.balanceTrend,
        financialHealthScore: analysisData.financialHealthScore,
        recommendations: analysisData.financialRecommendations
      };

      // 可选：包含 AI 分析
      if (input.includeAI) {
        try {
          const { analyzeWithAI } = await import('../../../services/financialAnalysisService');
          const aiAnalysis = await analyzeWithAI(analysisData);
          result = { ...result, aiAnalysis };
        } catch (aiError) {
          console.warn('AI 分析失败，返回基础分析数据:', aiError);
        }
      }

      return {
        success: true,
        data: result,
        newMessages: [`${input.timeRange === 'week' ? '周' : input.timeRange === 'month' ? '月' : input.timeRange === 'quarter' ? '季度' : '年'}度支出分析已生成`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['支出分析生成失败，请稍后重试']
      };
    }
  }
};

/**
 * 获取账户列表的输入参数 Schema
 */
const GetAccountsInputSchema = z.object({
  /** 按账户类型过滤 */
  type: z.enum(['cash', 'bank', 'stock', 'fund', 'real-estate', 'other']).optional(),
  /** 是否包含余额计算 */
  includeBalance: z.boolean().optional().default(true)
});

/**
 * 获取账户列表工具
 * 返回用户的财务账户列表及余额信息
 */
export const getAccountsTool: Tool<typeof GetAccountsInputSchema, Account[]> = {
  name: 'getAccounts',
  description: '获取账户列表。返回所有财务账户或按类型过滤。可选包含基于交易记录计算的余额信息。',
  inputSchema: GetAccountsInputSchema,
  category: ToolCategory.Finance,
  security: {
    isReadOnly: true,
    isDestructive: false,
    isConcurrencySafe: true
  },
  execute: async (input, context): Promise<ToolResult<Account[]>> => {
    try {
      let accounts = await getData<Account[]>('financialAccounts', []);

      // 按类型过滤
      if (input.type) {
        accounts = accounts.filter(a => a.type === input.type);
      }

      // 可选：计算每个账户的余额
      if (input.includeBalance) {
        const transactions = await getData<Transaction[]>('financialTransactions', []);
        
        accounts = accounts.map(account => {
          const accountTransactions = transactions.filter(t => t.accountId === account.id);
          const income = accountTransactions
            .filter(t => t.nature === 'income')
            .reduce((sum, t) => sum + t.amount, 0);
          const expense = accountTransactions
            .filter(t => t.nature === 'expense')
            .reduce((sum, t) => sum + t.amount, 0);
          
          return {
            ...account,
            balance: account.amount + income - expense
          };
        });
      }

      return {
        success: true,
        data: accounts,
        newMessages: [`共找到 ${accounts.length} 个账户`]
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        newMessages: ['账户列表获取失败，请稍后重试']
      };
    }
  }
};

/**
 * 生成唯一 ID 的辅助函数
 */
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

/**
 * 财务模块工具数组
 * 用于批量注册到工具注册中心
 */
export const financeTools: Tool[] = [
  addTransactionTool,
  getTransactionsTool,
  getBudgetTool,
  setBudgetTool,
  getSpendingAnalysisTool,
  getAccountsTool
];
