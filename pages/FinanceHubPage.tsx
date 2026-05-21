import React, { useState, useEffect } from 'react';
import { Account, Transaction, Asset } from '../types';
import { getData, saveData, removeLocalStorageItem } from '../services/storageService';
import {
  generateFinancialAnalysis,
  TimeRange,
  FinancialAnalysisData,
  analyzeWithAI
} from '../services/financialAnalysisService';
import {
  TrendLineChart,
  AreaChartComponent,
  BarChartComponent,
  PieChartComponent
} from '../components/charts/ChartTypes';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { dataManager } from '../core/data/DataManager';
import { FileFormat } from '../components/import-export/ImportExportButton';
import ResetButton from '../components/common/ResetButton';
import './FinanceHubPage.css';

const FinanceHubPage: React.FC = () => {
  // 状态管理
  // 财务数据
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  
  // 资产数据
  const [assets, setAssets] = useState<Asset[]>([]);
  

  
  // 财务分析数据
  const [financialAnalysisData, setFinancialAnalysisData] = useState<FinancialAnalysisData | null>(null);
  const [loading, setLoading] = useState(false);
  const [timeRange, setTimeRange] = useState<TimeRange>('month');
  // AI分析数据
  interface AIAnalysisData {
    aiInsights: Array<{
      id: string;
      title: string;
      description: string;
      confidence: number;
    }>;
    aiRecommendations: Array<{
      id: string;
      title: string;
      description: string;
      potentialSavings?: number;
      potentialBenefit?: number;
      implementationDifficulty: 'easy' | 'medium' | 'hard';
    }>;
  }
  const [aiAnalysisData, setAIAnalysisData] = useState<AIAnalysisData | null>(null);
  const [aiLoading, setAILoading] = useState(false);
  
  // 标签页状态
  const [activeTab, setActiveTab] = useState<string>('financial');
  
  // 表单状态（财务管理）
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [showTransactionForm, setShowTransactionForm] = useState(false);
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>(['financialAccounts', 'financialTransactions', 'assets']);
  const [dataStats, setDataStats] = useState<Record<string, number>>({});
  
  // 表单状态（资产管理）
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);
  const [assetFormData, setAssetFormData] = useState({
    name: '',
    type: 'cash' as Asset['type'],
    amount: 0,
    yieldRate: 0,
    purchaseDate: Date.now(),
    tags: '',
    notes: ''
  });
  
  // 初始化数据
  useEffect(() => {
    const initializeData = async () => {
      // 初始化财务账户数据
      const savedAccounts = await getData<Account[]>('financialAccounts', []);
      setAccounts(savedAccounts);
      
      // 初始化交易数据
      const savedTransactions = await getData<Transaction[]>('financialTransactions', []);
      setTransactions(savedTransactions);
      
      // 初始化资产数据
      const savedAssets = await getData<Asset[]>('assets', []);
      setAssets(savedAssets);
      
      // 更新数据统计
      updateDataStats(savedAccounts, savedTransactions, savedAssets);
    };
    
    initializeData();
  }, []);
  
  // 更新数据统计
  const updateDataStats = (accounts: Account[], transactions: Transaction[], assets: Asset[]) => {
    setDataStats({
      financialAccounts: accounts.length,
      financialTransactions: transactions.length,
      assets: assets.length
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
    console.log('财务数据导入完成:', result);
    // 刷新页面数据
    const savedAccounts = await getData<Account[]>('financialAccounts', []);
    setAccounts(savedAccounts);
    
    const savedTransactions = await getData<Transaction[]>('financialTransactions', []);
    setTransactions(savedTransactions);
    
    const savedAssets = await getData<Asset[]>('assets', []);
    setAssets(savedAssets);
    
    // 更新数据统计
    updateDataStats(savedAccounts, savedTransactions, savedAssets);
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

  // 生成财务分析数据
  useEffect(() => {
    const generateAnalysis = async () => {
      if (activeTab === 'analytics') {
        setLoading(true);
        try {
          const analysisData = await generateFinancialAnalysis(timeRange);
          setFinancialAnalysisData(analysisData);
          setAIAnalysisData(null);
        } catch (error) {
          console.error('生成财务分析数据失败:', error);
        } finally {
          setLoading(false);
        }
      }
    };
    
    generateAnalysis();
  }, [activeTab, timeRange]);

  // 生成AI分析数据
  useEffect(() => {
    const generateAIAnalysis = async () => {
      if (financialAnalysisData) {
        setAILoading(true);
        try {
          const aiData = await analyzeWithAI(financialAnalysisData);
          // 确保implementationDifficulty是正确的类型
          const processedAIData = {
            ...aiData,
            aiRecommendations: aiData.aiRecommendations.map(rec => ({
              ...rec,
              implementationDifficulty: rec.implementationDifficulty as 'easy' | 'medium' | 'hard'
            }))
          };
          setAIAnalysisData(processedAIData);
        } catch (error) {
          console.error('生成AI分析数据失败:', error);
        } finally {
          setAILoading(false);
        }
      }
    };
    
    generateAIAnalysis();
  }, [financialAnalysisData]);
  
  // 计算财务概览数据
  const calculateFinancialOverview = () => {
    // 计算财务账户总余额
    const financialBalance = accounts.reduce((sum, account) => sum + account.balance, 0);
    
    // 计算资产总金额
    const assetTotal = assets.reduce((sum, asset) => sum + asset.amount, 0);
    
    // 计算总资产（财务账户 + 资产）
    const totalAssets = financialBalance + assetTotal;
    
    // 计算本月收入
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    const monthlyIncome = transactions
      .filter(t => {
        const tDate = new Date(t.date);
        return tDate.getMonth() === currentMonth && tDate.getFullYear() === currentYear && t.nature === 'income';
      })
      .reduce((sum, t) => sum + t.amount, 0);
    
    // 计算本月支出
    const monthlyExpense = transactions
      .filter(t => {
        const tDate = new Date(t.date);
        return tDate.getMonth() === currentMonth && tDate.getFullYear() === currentYear && t.nature === 'expense';
      })
      .reduce((sum, t) => sum + t.amount, 0);
    
    // 计算本月结余
    const monthlyBalance = monthlyIncome - monthlyExpense;
    
    // 计算总收益
    const totalYield = assets.reduce((sum, asset) => sum + (asset.amount * asset.yieldRate / 100), 0);
    
    return {
      totalAssets,
      financialBalance,
      assetTotal,
      monthlyIncome,
      monthlyExpense,
      monthlyBalance,
      totalYield
    };
  };
  
  const { totalAssets, financialBalance, assetTotal, monthlyIncome, monthlyExpense, monthlyBalance, totalYield } = calculateFinancialOverview();
  
  // ========== 财务管理功能 ==========
  
  // 保存账户
  const saveAccount = async (account: Account) => {
    // 先获取最新数据，避免状态竞争
    const latestAccounts = await getData<Account[]>('financialAccounts', []);
    const updatedAccounts = latestAccounts.some(a => a.id === account.id) 
      ? latestAccounts.map(a => a.id === account.id ? account : a)
      : [...latestAccounts, account];
    
    // 保存到localStorage
    await saveData('financialAccounts', updatedAccounts);
    
    // 更新状态，确保使用最新数据
    setAccounts(updatedAccounts);
    setSelectedAccount(null);
    setShowAccountForm(false);
    updateDataStats(updatedAccounts, transactions, assets);
  };
  
  // 删除账户
  const deleteAccount = async (id: string) => {
    if (window.confirm('确定要删除这个账户吗？')) {
      const updatedAccounts = accounts.filter(a => a.id !== id);
      await saveData('financialAccounts', updatedAccounts);
      setAccounts(updatedAccounts);
      
      // 同时删除该账户的交易记录
      const updatedTransactions = transactions.filter(t => t.accountId !== id);
      await saveData('financialTransactions', updatedTransactions);
      setTransactions(updatedTransactions);
      updateDataStats(updatedAccounts, updatedTransactions, assets);
    }
  };
  
  // 保存交易
  const saveTransaction = async (transaction: Transaction) => {
    // 先获取最新数据，避免状态竞争
    const latestTransactions = await getData<Transaction[]>('financialTransactions', []);
    const updatedTransactions = latestTransactions.some(t => t.id === transaction.id) 
      ? latestTransactions.map(t => t.id === transaction.id ? transaction : t)
      : [...latestTransactions, transaction];
    
    // 保存到localStorage
    await saveData('financialTransactions', updatedTransactions);
    
    // 更新状态，确保使用最新数据
    setTransactions(updatedTransactions);
    setSelectedTransaction(null);
    setShowTransactionForm(false);
    
    // 更新账户余额
    updateAccountBalance(transaction.accountId);
    updateDataStats(accounts, updatedTransactions, assets);
  };
  
  // 删除交易
  const deleteTransaction = async (id: string, accountId: string) => {
    if (window.confirm('确定要删除这个交易记录吗？')) {
      const updatedTransactions = transactions.filter(t => t.id !== id);
      await saveData('financialTransactions', updatedTransactions);
      setTransactions(updatedTransactions);
      
      // 更新账户余额
      updateAccountBalance(accountId);
      updateDataStats(accounts, updatedTransactions, assets);
    }
  };
  
  // 更新账户余额
  const updateAccountBalance = async (accountId: string) => {
    // 先获取最新数据，避免状态竞争
    const latestAccounts = await getData<Account[]>('financialAccounts', []);
    const latestTransactions = await getData<Transaction[]>('financialTransactions', []);
    
    const account = latestAccounts.find(a => a.id === accountId);
    if (account) {
      const accountTransactions = latestTransactions.filter(t => t.accountId === accountId);
      const balance = accountTransactions.reduce((sum, t) => {
        if (t.nature === 'income') {
          return sum + t.amount;
        } else {
          return sum - t.amount;
        }
      }, 0);
      
      const updatedAccount = {
        ...account,
        balance,
        lastUpdated: Date.now()
      };
      
      const updatedAccounts = latestAccounts.map(a => a.id === accountId ? updatedAccount : a);
      await saveData('financialAccounts', updatedAccounts);
      setAccounts(updatedAccounts);
    }
  };
  
  // 创建新账户
  const createNewAccount = (): Account => ({
    id: `account-${Date.now()}`,
    name: '',
    type: 'cash',
    balance: 0,
    lastUpdated: Date.now(),
    createdAt: Date.now()
  });
  
  // 创建新交易
  const createNewTransaction = (): Transaction => ({
    id: `transaction-${Date.now()}`,
    date: Date.now(),
    name: '',
    amount: 0,
    category: '',
    nature: 'expense',
    accountId: accounts[0]?.id || '',
    notes: '',
    tags: [],
    createdAt: Date.now()
  });
  
  // 更新账户字段
  const updateAccountField = (field: keyof Account, value: Account[keyof Account]) => {
    if (selectedAccount) {
      setSelectedAccount(prev => {
        if (!prev) return null;
        return {
          ...prev,
          [field]: value
        };
      });
    }
  };
  
  // 更新交易字段
  const updateTransactionField = (field: keyof Transaction, value: Transaction[keyof Transaction]) => {
    if (selectedTransaction) {
      setSelectedTransaction(prev => {
        if (!prev) return null;
        return {
          ...prev,
          [field]: value
        };
      });
    }
  };
  
  // ========== 资产管理功能 ==========
  
  // 保存资产
  const handleSaveAsset = async () => {
    const newAsset: Asset = {
      id: editingAsset?.id || crypto.randomUUID(),
      ...assetFormData,
      tags: assetFormData.tags.split(',').map(tag => tag.trim()).filter(tag => tag),
      lastUpdate: Date.now()
    };

    let updatedAssets;
    if (editingAsset) {
      updatedAssets = assets.map(asset => 
        asset.id === editingAsset.id ? newAsset : asset
      );
    } else {
      updatedAssets = [...assets, newAsset];
    }

    await saveData('assets', updatedAssets);
    setAssets(updatedAssets);
    setIsAssetModalOpen(false);
    resetAssetForm();
    updateDataStats(accounts, transactions, updatedAssets);
  };

  // 删除资产
  const handleDeleteAsset = async (id: string) => {
    const updatedAssets = assets.filter(asset => asset.id !== id);
    await saveData('assets', updatedAssets);
    setAssets(updatedAssets);
    updateDataStats(accounts, transactions, updatedAssets);
  };

  // 编辑资产
  const handleEditAsset = (asset: Asset) => {
    setEditingAsset(asset);
    setAssetFormData({
      name: asset.name,
      type: asset.type,
      amount: asset.amount,
      yieldRate: asset.yieldRate,
      purchaseDate: asset.purchaseDate,
      tags: asset.tags.join(', '),
      notes: asset.notes
    });
    setIsAssetModalOpen(true);
  };

  // 添加资产
  const handleAddAsset = () => {
    setEditingAsset(null);
    resetAssetForm();
    setIsAssetModalOpen(true);
  };

  // 重置资产表单
  const resetAssetForm = () => {
    setAssetFormData({
      name: '',
      type: 'cash',
      amount: 0,
      yieldRate: 0,
      purchaseDate: Date.now(),
      tags: '',
      notes: ''
    });
  };

  // 重置所有数据的函数
  const resetAllData = async () => {
    try {
      // 重置所有状态
      setAccounts([]);
      setTransactions([]);
      setAssets([]);
      setFinancialAnalysisData(null);
      setTimeRange('month');
      setAIAnalysisData(null);
      setActiveTab('financial');
      setSelectedAccount(null);
      setSelectedTransaction(null);
      setShowAccountForm(false);
      setShowTransactionForm(false);
      setEditingAsset(null);
      setIsAssetModalOpen(false);
      resetAssetForm();
      
      // 清除本地存储
      await saveData('financialAccounts', []);
      await saveData('financialTransactions', []);
      await saveData('assets', []);
      // 清除统一数据存储（包含日历数据），使用用户隔离的存储方式
      removeLocalStorageItem('sop-unified-data');
    } catch (error) {
      console.error('重置财务数据失败:', error);
      throw error;
    }
  };
  
  return (
    <div className="finance-hub-page">
      <div className="page-header">
        <h1>财务中心</h1>
        <p>统一管理您的财务和资产</p>
        <div className="mt-4 flex gap-2">
          <ImportExportButton
            operations={['import', 'export']}
            formats={['json', 'csv', 'excel']}
            onImport={handleImportClick}
            onExport={handleExportClick}
            buttonText="财务数据管理"
            className=""
          />
          <ResetButton
            onReset={resetAllData}
            confirmMessage="确定要重置所有财务数据吗？此操作不可撤销。"
            successMessage="财务数据重置成功"
            errorMessage="财务数据重置失败"
          />
        </div>
      </div>
      
      <div className="page-content">
        {/* 统一概览卡片 */}
        <div className="overview-cards">
          <div className="overview-card total-assets">
            <div className="card-header">
              <h3>总资产</h3>
              <span className="card-icon">💰</span>
            </div>
            <div className="card-value">¥{totalAssets.toFixed(2)}</div>
            <div className="card-subtext">
              财务账户: ¥{financialBalance.toFixed(2)} | 资产: ¥{assetTotal.toFixed(2)}
            </div>
          </div>
          
          <div className="overview-card monthly-income">
            <div className="card-header">
              <h3>本月收入</h3>
              <span className="card-icon">📈</span>
            </div>
            <div className="card-value">¥{monthlyIncome.toFixed(2)}</div>
          </div>
          
          <div className="overview-card monthly-expense">
            <div className="card-header">
              <h3>本月支出</h3>
              <span className="card-icon">📉</span>
            </div>
            <div className="card-value">¥{monthlyExpense.toFixed(2)}</div>
          </div>
          
          <div className="overview-card total-yield">
            <div className="card-header">
              <h3>总收益</h3>
              <span className="card-icon">💹</span>
            </div>
            <div className="card-value">¥{totalYield.toFixed(2)}</div>
          </div>
          
          <div className="overview-card monthly-balance">
            <div className="card-header">
              <h3>本月结余</h3>
              <span className="card-icon">💸</span>
            </div>
            <div className={`card-value ${monthlyBalance >= 0 ? 'positive' : 'negative'}`}>
              ¥{monthlyBalance.toFixed(2)}
            </div>
          </div>
        </div>
        
        {/* 标签页导航 */}
        <div className="tab-navigation">
          <button 
            className={`tab-btn ${activeTab === 'financial' ? 'active' : ''}`}
            onClick={() => setActiveTab('financial')}
          >
            财务管理
          </button>
          <button 
            className={`tab-btn ${activeTab === 'asset' ? 'active' : ''}`}
            onClick={() => setActiveTab('asset')}
          >
            资产管理
          </button>
          <button 
            className={`tab-btn ${activeTab === 'bills' ? 'active' : ''}`}
            onClick={() => setActiveTab('bills')}
          >
            账单记录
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
          {/* 财务管理标签页 */}
          {activeTab === 'financial' && (
            <div className="financial-tab">
              {/* 账户管理 */}
              <div className="financial-section">
                <div className="section-header">
                  <h2>账户管理</h2>
                  <button 
                    className="btn btn-primary"
                    onClick={() => {
                      setSelectedAccount(createNewAccount());
                      setShowAccountForm(true);
                    }}
                  >
                    新建账户
                  </button>
                </div>
                
                <div className="accounts-list">
                  {accounts.length === 0 ? (
                    <div className="empty-state">
                      <h3>暂无账户</h3>
                      <p>点击右上角按钮开始创建第一个账户</p>
                    </div>
                  ) : (
                    accounts.map(account => (
                      <div key={account.id} className="account-card">
                        <div className="account-header">
                          <div className="account-info">
                            <h3>{account.name}</h3>
                            <div className="account-type">
                              {account.type === 'yunshanfu' && '云闪付'}
                              {account.type === 'alipay' && '支付宝'}
                              {account.type === 'wechat' && '微信'}
                              {account.type === 'bank' && '银行卡'}
                              {account.type === 'cash' && '现金'}
                              {account.type === 'other' && '其他'}
                            </div>
                          </div>
                          <div className="account-balance">
                            ¥{account.balance.toFixed(2)}
                          </div>
                        </div>
                        
                        <div className="account-meta">
                          <span className="last-updated">
                            最后更新: {new Date(account.lastUpdated).toLocaleString()}
                          </span>
                        </div>
                        
                        <div className="account-actions">
                          <button 
                            className="btn btn-secondary" 
                            onClick={() => {
                              setSelectedAccount(account);
                              setShowAccountForm(true);
                            }}
                          >
                            编辑
                          </button>
                          <button 
                            className="btn btn-danger" 
                            onClick={() => deleteAccount(account.id)}
                          >
                            删除
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
              
              {/* 交易记录 */}
              <div className="financial-section">
                <div className="section-header">
                  <h2>交易记录</h2>
                  <button 
                    className="btn btn-primary"
                    onClick={() => {
                      setSelectedTransaction(createNewTransaction());
                      setShowTransactionForm(true);
                    }}
                  >
                    新建交易
                  </button>
                </div>
                
                <div className="transactions-list">
                  {transactions.length === 0 ? (
                    <div className="empty-state">
                      <h3>暂无交易记录</h3>
                      <p>点击右上角按钮开始添加第一条交易记录</p>
                    </div>
                  ) : (
                    <div className="transactions-table-container">
                      <table className="transactions-table">
                        <thead>
                          <tr>
                            <th>日期</th>
                            <th>账户</th>
                            <th>名称</th>
                            <th>类别</th>
                            <th className="amount-column">金额</th>
                            <th>备注</th>
                            <th>操作</th>
                          </tr>
                        </thead>
                        <tbody>
                          {transactions
                            .sort((a, b) => b.date - a.date)
                            .map(transaction => {
                              const account = accounts.find(a => a.id === transaction.accountId);
                              return (
                                <tr key={transaction.id} className={`transaction-row ${transaction.nature}`}>
                                  <td>{new Date(transaction.date).toLocaleDateString()}</td>
                                  <td>{account?.name || '未知账户'}</td>
                                  <td>{transaction.name}</td>
                                  <td>{transaction.category}</td>
                                  <td className="amount-column">
                                    <span className={transaction.nature === 'income' ? 'income' : 'expense'}>
                                      {transaction.nature === 'income' ? '+' : '-'}¥{transaction.amount.toFixed(2)}
                                    </span>
                                  </td>
                                  <td>{transaction.notes}</td>
                                  <td className="actions-column">
                                    <button 
                                      className="btn btn-sm btn-secondary" 
                                      onClick={() => {
                                        setSelectedTransaction(transaction);
                                        setShowTransactionForm(true);
                                      }}
                                    >
                                      编辑
                                    </button>
                                    <button 
                                      className="btn btn-sm btn-danger" 
                                      onClick={() => deleteTransaction(transaction.id, transaction.accountId)}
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
            </div>
          )}
          
          {/* 资产管理标签页 */}
          {activeTab === 'asset' && (
            <div className="asset-tab">
              <div className="action-bar">
                <button className="primary-button" onClick={handleAddAsset}>
                  添加资产
                </button>
              </div>

              <div className="assets-grid">
                {assets.map(asset => (
                  <div key={asset.id} className="asset-card">
                    <div className="asset-header">
                      <h3>{asset.name}</h3>
                      <div className="asset-type-badge" data-type={asset.type}>
                        {asset.type}
                      </div>
                    </div>
                    
                    <div className="asset-details">
                      <div className="detail-item">
                        <span className="detail-label">金额:</span>
                        <span className="detail-value">¥{asset.amount.toLocaleString()}</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">收益率:</span>
                        <span className="detail-value">{asset.yieldRate}%</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">购买日期:</span>
                        <span className="detail-value">{new Date(asset.purchaseDate).toLocaleDateString()}</span>
                      </div>
                      {asset.tags.length > 0 && (
                        <div className="detail-item">
                          <span className="detail-label">标签:</span>
                          <div className="tags-container">
                            {asset.tags.map((tag, index) => (
                              <span key={index} className="tag">{tag}</span>
                            ))}
                          </div>
                        </div>
                      )}
                      {asset.notes && (
                        <div className="detail-item">
                          <span className="detail-label">备注:</span>
                          <span className="detail-value">{asset.notes}</span>
                        </div>
                      )}
                    </div>
                    
                    <div className="asset-actions">
                      <button 
                        className="secondary-button" 
                        onClick={() => handleEditAsset(asset)}
                      >
                        编辑
                      </button>
                      <button 
                        className="danger-button" 
                        onClick={() => handleDeleteAsset(asset.id)}
                      >
                        删除
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          
          {/* 账单记录标签页 */}
          {activeTab === 'bills' && (
            <div className="bills-tab">
              <div className="financial-section">
                <div className="section-header">
                  <h2>账单记录</h2>
                  <button 
                    className="btn btn-primary"
                    onClick={() => {
                      setSelectedTransaction(createNewTransaction());
                      setShowTransactionForm(true);
                    }}
                  >
                    新建账单
                  </button>
                </div>
                
                <div className="transactions-list">
                  {transactions.length === 0 ? (
                    <div className="empty-state">
                      <h3>暂无账单记录</h3>
                      <p>点击右上角按钮开始添加第一条账单记录</p>
                    </div>
                  ) : (
                    <div className="transactions-table-container">
                      <table className="transactions-table">
                        <thead>
                          <tr>
                            <th>日期</th>
                            <th>账户</th>
                            <th>名称</th>
                            <th>类别</th>
                            <th className="amount-column">金额</th>
                            <th>类型</th>
                            <th>备注</th>
                            <th>操作</th>
                          </tr>
                        </thead>
                        <tbody>
                          {transactions
                            .sort((a, b) => b.date - a.date)
                            .map(transaction => {
                              const account = accounts.find(a => a.id === transaction.accountId);
                              return (
                                <tr key={transaction.id} className={`transaction-row ${transaction.nature}`}>
                                  <td>{new Date(transaction.date).toLocaleDateString()}</td>
                                  <td>{account?.name || '未知账户'}</td>
                                  <td>{transaction.name}</td>
                                  <td>{transaction.category}</td>
                                  <td className="amount-column">
                                    <span className={transaction.nature === 'income' ? 'income' : 'expense'}>
                                      {transaction.nature === 'income' ? '+' : '-'}¥{transaction.amount.toFixed(2)}
                                    </span>
                                  </td>
                                  <td>{transaction.nature === 'income' ? '收入' : '支出'}</td>
                                  <td>{transaction.notes}</td>
                                  <td className="actions-column">
                                    <button 
                                      className="btn btn-sm btn-secondary" 
                                      onClick={() => {
                                        setSelectedTransaction(transaction);
                                        setShowTransactionForm(true);
                                      }}
                                    >
                                      编辑
                                    </button>
                                    <button 
                                      className="btn btn-sm btn-danger" 
                                      onClick={() => deleteTransaction(transaction.id, transaction.accountId)}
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
            </div>
          )}
          
          {/* 数据分析标签页 */}
          {activeTab === 'analytics' && (
            <div className="analytics-tab">
              <div className="analytics-header">
                <h2>财务数据分析</h2>
                <div className="time-range-selector">
                  <label>时间范围：</label>
                  <select 
                    value={timeRange}
                    onChange={(e) => setTimeRange(e.target.value as TimeRange)}
                  >
                    <option value="week">本周</option>
                    <option value="month">本月</option>
                    <option value="quarter">本季度</option>
                    <option value="year">本年</option>
                  </select>
                </div>
              </div>
              
              {loading ? (
                <div className="loading-state">
                  <p>正在生成分析数据...</p>
                </div>
              ) : financialAnalysisData ? (
                <>
                  {/* 财务概览卡片 */}
                  <div className="overview-cards">
                    <div className="overview-card total-income">
                      <div className="card-header">
                        <h3>总收入</h3>
                        <span className="card-icon">💰</span>
                      </div>
                      <div className="card-value">¥{financialAnalysisData.totalIncome.toFixed(2)}</div>
                    </div>
                    <div className="overview-card total-expense">
                      <div className="card-header">
                        <h3>总支出</h3>
                        <span className="card-icon">💸</span>
                      </div>
                      <div className="card-value">¥{financialAnalysisData.totalExpense.toFixed(2)}</div>
                    </div>
                    <div className={`overview-card net-income ${financialAnalysisData.netIncome >= 0 ? 'positive' : 'negative'}`}>
                      <div className="card-header">
                        <h3>净收入</h3>
                        <span className="card-icon">📊</span>
                      </div>
                      <div className="card-value">¥{financialAnalysisData.netIncome.toFixed(2)}</div>
                    </div>
                    <div className="overview-card savings-rate">
                      <div className="card-header">
                        <h3>储蓄率</h3>
                        <span className="card-icon">📈</span>
                      </div>
                      <div className="card-value">{financialAnalysisData.savingsRate.toFixed(2)}%</div>
                    </div>
                    <div className="overview-card health-score">
                      <div className="card-header">
                        <h3>财务健康分数</h3>
                        <span className="card-icon">🏥</span>
                      </div>
                      <div className="card-value">{financialAnalysisData.financialHealthScore}/100</div>
                    </div>
                  </div>
                  
                  {/* 趋势图表部分 */}
                  <div className="charts-section">
                    <h3>趋势分析</h3>
                    <div className="charts-grid">
                      <div className="chart-item">
                        <TrendLineChart 
                          data={financialAnalysisData.incomeTrend.map(item => ({ date: item.date, value: item.value }))}
                          title="收入趋势"
                          color="#10B981"
                        />
                      </div>
                      <div className="chart-item">
                        <TrendLineChart 
                          data={financialAnalysisData.expenseTrend.map(item => ({ date: item.date, value: item.value }))}
                          title="支出趋势"
                          color="#EF4444"
                        />
                      </div>
                      <div className="chart-item full-width">
                        <AreaChartComponent 
                          data={financialAnalysisData.balanceTrend.map(item => ({ date: item.date, value: item.value }))}
                          title="余额趋势"
                          color="#3B82F6"
                        />
                      </div>
                    </div>
                  </div>
                  
                  {/* 统计图表部分 */}
                  <div className="charts-section">
                    <h3>统计分析</h3>
                    <div className="charts-grid">
                      <div className="chart-item">
                        <PieChartComponent 
                          data={financialAnalysisData.expenseByCategory.map(item => ({ name: item.name, value: item.value }))}
                          title="支出分类统计"
                        />
                      </div>
                      <div className="chart-item">
                        <PieChartComponent 
                          data={financialAnalysisData.incomeByCategory.map(item => ({ name: item.name, value: item.value }))}
                          title="收入分类统计"
                        />
                      </div>
                      <div className="chart-item">
                        <PieChartComponent 
                          data={financialAnalysisData.assetsByType.map(item => ({ name: item.name, value: item.value }))}
                          title="资产类型分布"
                        />
                      </div>
                      <div className="chart-item full-width">
                        <BarChartComponent 
                          data={financialAnalysisData.expenseByCategory.map(item => ({ name: item.name, value: item.value }))}
                          title="支出分类对比"
                        />
                      </div>
                    </div>
                  </div>
                  
                  {/* 预测图表部分 */}
                  {financialAnalysisData.incomePrediction.length > 0 && (
                    <div className="charts-section">
                      <h3>预测分析</h3>
                      <div className="charts-grid">
                        <div className="chart-item">
                          <TrendLineChart 
                            data={financialAnalysisData.incomePrediction
                              .filter(item => item.actual !== undefined)
                              .map(item => ({ date: item.date, value: item.actual! }))}
                            title="收入预测"
                            color="#10B981"
                            showPrediction
                            predictionData={financialAnalysisData.incomePrediction
                              .filter(item => item.actual === undefined)
                              .map(item => ({ date: item.date, value: item.predicted }))}
                          />
                        </div>
                        <div className="chart-item">
                          <TrendLineChart 
                            data={financialAnalysisData.expensePrediction
                              .filter(item => item.actual !== undefined)
                              .map(item => ({ date: item.date, value: item.actual! }))}
                            title="支出预测"
                            color="#EF4444"
                            showPrediction
                            predictionData={financialAnalysisData.expensePrediction
                              .filter(item => item.actual === undefined)
                              .map(item => ({ date: item.date, value: item.predicted }))}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                  
                  {/* 财务健康指标 */}
                  <div className="charts-section">
                    <h3>财务健康指标</h3>
                    <div className="health-indicators-grid">
                      {financialAnalysisData.healthIndicators.map((indicator, index) => (
                        <div key={index} className={`health-indicator ${indicator.status}`}>
                          <div className="indicator-header">
                            <h4>{indicator.name}</h4>
                            <div className="indicator-status">
                              {indicator.status === 'excellent' && '优秀'}
                              {indicator.status === 'good' && '良好'}
                              {indicator.status === 'average' && '一般'}
                              {indicator.status === 'poor' && '较差'}
                            </div>
                          </div>
                          <div className="indicator-value">
                            <span className="current-value">{indicator.value.toFixed(2)}</span>
                            <span className="target-value">/ {indicator.target}</span>
                          </div>
                          <div className="indicator-description">
                            {indicator.description}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  {/* 财务建议 */}
                  <div className="charts-section">
                    <h3>财务建议</h3>
                    <div className="recommendations-list">
                      {financialAnalysisData.financialRecommendations.map(recommendation => (
                        <div key={recommendation.id} className={`recommendation-item ${recommendation.priority}`}>
                          <div className="recommendation-header">
                            <h4>{recommendation.title}</h4>
                            <div className="recommendation-meta">
                              <span className={`priority-badge ${recommendation.priority}`}>
                                {recommendation.priority === 'high' && '高优先级'}
                                {recommendation.priority === 'medium' && '中优先级'}
                                {recommendation.priority === 'low' && '低优先级'}
                              </span>
                              <span className={`impact-badge ${recommendation.impact}`}>
                                {recommendation.impact === 'high' && '高影响'}
                                {recommendation.impact === 'medium' && '中影响'}
                                {recommendation.impact === 'low' && '低影响'}
                              </span>
                            </div>
                          </div>
                          <div className="recommendation-description">
                            {recommendation.description}
                          </div>
                          <div className="recommendation-steps">
                            <h5>行动步骤：</h5>
                            <ul>
                              {recommendation.actionableSteps.map((step, index) => (
                                <li key={index}>{step}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  {/* AI分析结果 */}
                  <div className="charts-section">
                    <h3>AI财务分析</h3>
                    {aiLoading ? (
                      <div className="loading-state">
                        <p>正在生成AI分析...</p>
                      </div>
                    ) : aiAnalysisData ? (
                      <>
                        {/* AI洞察 */}
                        <div className="ai-insights">
                          <h4>AI洞察</h4>
                          <div className="insights-list">
                            {aiAnalysisData.aiInsights.map((insight) => (
                              <div key={insight.id} className="insight-item">
                                <div className="insight-header">
                                  <h5>{insight.title}</h5>
                                  <div className="insight-confidence">
                                    置信度: {Math.round(insight.confidence * 100)}%
                                  </div>
                                </div>
                                <div className="insight-description">
                                  {insight.description}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                        
                        {/* AI建议 */}
                        <div className="ai-recommendations">
                          <h4>AI建议</h4>
                          <div className="recommendations-list">
                            {aiAnalysisData.aiRecommendations.map((recommendation) => (
                              <div key={recommendation.id} className="recommendation-item medium">
                                <div className="recommendation-header">
                                  <h5>{recommendation.title}</h5>
                                  <div className="recommendation-meta">
                                    <span className="difficulty-badge">
                                      难度: {recommendation.implementationDifficulty === 'easy' && '简单'}
                                      {recommendation.implementationDifficulty === 'medium' && '中等'}
                                      {recommendation.implementationDifficulty === 'hard' && '困难'}
                                    </span>
                                  </div>
                                </div>
                                <div className="recommendation-description">
                                  {recommendation.description}
                                </div>
                                {recommendation.potentialSavings !== undefined && (
                                  <div className="recommendation-benefit">
                                    预计节省: ¥{recommendation.potentialSavings}
                                  </div>
                                )}
                                {recommendation.potentialBenefit !== undefined && (
                                  <div className="recommendation-benefit">
                                    预计收益: {recommendation.potentialBenefit * 100}%
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="empty-state">
                        <p>暂无AI分析数据</p>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="empty-state">
                  <h3>暂无分析数据</h3>
                  <p>请先添加一些交易记录，然后再查看分析数据</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      
      {/* 账户表单模态框 */}
      {showAccountForm && selectedAccount && (
        <div className="form-modal">
          <div className="modal-content">
            <div className="form-header">
              <h2>{selectedAccount.id.startsWith('account-') ? '新建账户' : '编辑账户'}</h2>
              <button 
                className="close-btn" 
                onClick={() => setShowAccountForm(false)}
              >
                ×
              </button>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              saveAccount(selectedAccount);
            }}>
              <div className="form-content">
                <div className="form-group">
                  <label htmlFor="account-name">账户名称</label>
                  <input 
                    type="text" 
                    id="account-name" 
                    value={selectedAccount.name}
                    onChange={(e) => updateAccountField('name', e.target.value)}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="account-type">账户类型</label>
                  <select 
                    id="account-type" 
                    value={selectedAccount.type}
                    onChange={(e) => updateAccountField('type', e.target.value as Account['type'])}
                  >
                    <option value="yunshanfu">云闪付</option>
                    <option value="alipay">支付宝</option>
                    <option value="wechat">微信</option>
                    <option value="bank">银行卡</option>
                    <option value="cash">现金</option>
                    <option value="other">其他</option>
                  </select>
                </div>
                
                <div className="form-group">
                  <label htmlFor="account-balance">初始余额</label>
                  <input 
                    type="number" 
                    id="account-balance" 
                    value={selectedAccount.balance}
                    onChange={(e) => updateAccountField('balance', parseFloat(e.target.value))}
                    step="0.01"
                    min="0"
                    required
                  />
                </div>
              </div>
              
              <div className="form-actions">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setShowAccountForm(false)}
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
      
      {/* 交易表单模态框 */}
      {showTransactionForm && selectedTransaction && (
        <div className="form-modal">
          <div className="modal-content">
            <div className="form-header">
              <h2>{selectedTransaction.id.startsWith('transaction-') ? '新建交易' : '编辑交易'}</h2>
              <button 
                className="close-btn" 
                onClick={() => setShowTransactionForm(false)}
              >
                ×
              </button>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              saveTransaction(selectedTransaction);
            }}>
              <div className="form-content">
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="transaction-date">日期</label>
                    <input 
                      type="date" 
                      id="transaction-date" 
                      value={new Date(selectedTransaction.date).toISOString().split('T')[0]}
                      onChange={(e) => {
                        const date = new Date(e.target.value).getTime();
                        updateTransactionField('date', date);
                      }}
                      required
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="transaction-nature">类型</label>
                    <select 
                      id="transaction-nature" 
                      value={selectedTransaction.nature}
                      onChange={(e) => updateTransactionField('nature', e.target.value as Transaction['nature'])}
                    >
                      <option value="income">收入</option>
                      <option value="expense">支出</option>
                    </select>
                  </div>
                </div>
                
                <div className="form-group">
                  <label htmlFor="transaction-account">账户</label>
                  <select 
                    id="transaction-account" 
                    value={selectedTransaction.accountId}
                    onChange={(e) => updateTransactionField('accountId', e.target.value)}
                    required
                  >
                    {accounts.map(account => (
                      <option key={account.id} value={account.id}>
                        {account.name}
                      </option>
                    ))}
                  </select>
                </div>
                
                <div className="form-group">
                  <label htmlFor="transaction-name">名称</label>
                  <input 
                    type="text" 
                    id="transaction-name" 
                    value={selectedTransaction.name}
                    onChange={(e) => updateTransactionField('name', e.target.value)}
                    required
                  />
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="transaction-category">类别</label>
                    <input 
                      type="text" 
                      id="transaction-category" 
                      value={selectedTransaction.category}
                      onChange={(e) => updateTransactionField('category', e.target.value)}
                      required
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="transaction-amount">金额</label>
                    <input 
                      type="number" 
                      id="transaction-amount" 
                      value={selectedTransaction.amount}
                      onChange={(e) => updateTransactionField('amount', parseFloat(e.target.value))}
                      step="0.01"
                      min="0.01"
                      required
                    />
                  </div>
                </div>
                
                <div className="form-group">
                  <label htmlFor="transaction-notes">备注</label>
                  <textarea 
                    id="transaction-notes" 
                    value={selectedTransaction.notes}
                    onChange={(e) => updateTransactionField('notes', e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
              
              <div className="form-actions">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setShowTransactionForm(false)}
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
      
      {/* 资产表单模态框 */}
      {isAssetModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>{editingAsset ? '编辑资产' : '添加资产'}</h2>
              <button 
                className="close-button" 
                onClick={() => setIsAssetModalOpen(false)}
              >
                ×
              </button>
            </div>
            
            <div className="modal-body">
              <form className="asset-form">
                <div className="form-group">
                  <label htmlFor="asset-name">资产名称</label>
                  <input
                    type="text"
                    id="asset-name"
                    value={assetFormData.name}
                    onChange={(e) => setAssetFormData({...assetFormData, name: e.target.value})}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="asset-type">资产类型</label>
                  <select
                    id="asset-type"
                    value={assetFormData.type}
                    onChange={(e) => setAssetFormData({...assetFormData, type: e.target.value as Asset['type']})}
                    required
                  >
                    <option value="cash">现金</option>
                    <option value="bank">银行存款</option>
                    <option value="stock">股票</option>
                    <option value="fund">基金</option>
                    <option value="real-estate">房地产</option>
                    <option value="other">其他</option>
                  </select>
                </div>
                
                <div className="form-group">
                  <label htmlFor="asset-amount">金额</label>
                  <input
                    type="number"
                    id="asset-amount"
                    value={assetFormData.amount}
                    onChange={(e) => setAssetFormData({...assetFormData, amount: parseFloat(e.target.value) || 0})}
                    min="0"
                    step="0.01"
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="asset-yield-rate">收益率 (%)</label>
                  <input
                    type="number"
                    id="asset-yield-rate"
                    value={assetFormData.yieldRate}
                    onChange={(e) => setAssetFormData({...assetFormData, yieldRate: parseFloat(e.target.value) || 0})}
                    step="0.01"
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="asset-purchase-date">购买日期</label>
                  <input
                    type="date"
                    id="asset-purchase-date"
                    value={new Date(assetFormData.purchaseDate).toISOString().split('T')[0]}
                    onChange={(e) => setAssetFormData({...assetFormData, purchaseDate: new Date(e.target.value).getTime()})}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="asset-tags">标签 (逗号分隔)</label>
                  <input
                    type="text"
                    id="asset-tags"
                    value={assetFormData.tags}
                    onChange={(e) => setAssetFormData({...assetFormData, tags: e.target.value})}
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="asset-notes">备注</label>
                  <textarea
                    id="asset-notes"
                    value={assetFormData.notes}
                    onChange={(e) => setAssetFormData({...assetFormData, notes: e.target.value})}
                    rows={3}
                  />
                </div>
              </form>
            </div>
            
            <div className="modal-footer">
              <button 
                className="secondary-button" 
                onClick={() => setIsAssetModalOpen(false)}
              >
                取消
              </button>
              <button 
                className="primary-button" 
                onClick={handleSaveAsset}
              >
                保存
              </button>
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
        dataType="financial"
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
          financialAccounts: '财务账户',
          financialTransactions: '交易记录',
          assets: '资产数据'
        }}
      />
    </div>
  );
};

export default FinanceHubPage;