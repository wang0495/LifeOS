import React, { useState, useEffect } from 'react';
import { Account, Transaction } from '../types/index';
import { getData, saveData } from '../services/storageService';
import './FinancialManagementPage.css';

const FinancialManagementPage: React.FC = () => {
  // 状态管理
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  
  // 表单状态
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  
  // 显示状态
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [showTransactionForm, setShowTransactionForm] = useState(false);
  
  // 标签页状态
  const [activeTab, setActiveTab] = useState<string>('accounts');
  
  // 初始化数据
  useEffect(() => {
    const initializeData = async () => {
      // 初始化账户数据
      const savedAccounts = await getData<Account[]>('financialAccounts', []);
      setAccounts(savedAccounts);
      
      // 初始化交易数据
      const savedTransactions = await getData<Transaction[]>('financialTransactions', []);
      setTransactions(savedTransactions);
    };
    
    initializeData();
  }, []);
  
  // 保存账户
  const saveAccount = async (account: Account) => {
    const updatedAccounts = selectedAccount 
      ? accounts.map(a => a.id === account.id ? account : a)
      : [...accounts, account];
    
    await saveData('financialAccounts', updatedAccounts);
    setAccounts(updatedAccounts);
    setSelectedAccount(null);
    setShowAccountForm(false);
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
    }
  };
  
  // 保存交易
  const saveTransaction = async (transaction: Transaction) => {
    const updatedTransactions = selectedTransaction 
      ? transactions.map(t => t.id === transaction.id ? transaction : t)
      : [...transactions, transaction];
    
    await saveData('financialTransactions', updatedTransactions);
    setTransactions(updatedTransactions);
    setSelectedTransaction(null);
    setShowTransactionForm(false);
    
    // 更新账户余额
    updateAccountBalance(transaction.accountId);
  };
  
  // 删除交易
  const deleteTransaction = async (id: string, accountId: string) => {
    if (window.confirm('确定要删除这个交易记录吗？')) {
      const updatedTransactions = transactions.filter(t => t.id !== id);
      await saveData('financialTransactions', updatedTransactions);
      setTransactions(updatedTransactions);
      
      // 更新账户余额
      updateAccountBalance(accountId);
    }
  };
  
  // 更新账户余额
  const updateAccountBalance = async (accountId: string) => {
    const account = accounts.find(a => a.id === accountId);
    if (account) {
      const accountTransactions = transactions.filter(t => t.accountId === accountId);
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
      
      const updatedAccounts = accounts.map(a => a.id === accountId ? updatedAccount : a);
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
  const updateAccountField = (field: keyof Account, value: any) => {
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
  const updateTransactionField = (field: keyof Transaction, value: any) => {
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
  
  // 计算总余额
  const totalBalance = accounts.reduce((sum, account) => sum + account.balance, 0);
  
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
  
  return (
    <div className="financial-management-page">
      <div className="page-header">
        <h1>财务管理系统</h1>
        <p>管理个人财务，追踪账户余额和交易记录</p>
      </div>
      
      <div className="page-content">
        {/* 财务概览卡片 */}
        <div className="overview-cards">
          <div className="overview-card total-balance">
            <div className="card-header">
              <h3>总余额</h3>
              <span className="card-icon">💰</span>
            </div>
            <div className="card-value">¥{totalBalance.toFixed(2)}</div>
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
            className={`tab-btn ${activeTab === 'accounts' ? 'active' : ''}`}
            onClick={() => setActiveTab('accounts')}
          >
            账户管理
          </button>
          <button 
            className={`tab-btn ${activeTab === 'transactions' ? 'active' : ''}`}
            onClick={() => setActiveTab('transactions')}
          >
            交易记录
          </button>
        </div>
        
        {/* 标签页内容 */}
        <div className="tab-content">
          {/* 账户管理标签页 */}
          {activeTab === 'accounts' && (
            <div className="accounts-tab">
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
          )}
          
          {/* 交易记录标签页 */}
          {activeTab === 'transactions' && (
            <div className="transactions-tab">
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
                                    {transaction.nature === 'income' ? '+' : '-'}
                                    ¥{transaction.amount.toFixed(2)}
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
          )}
        </div>
      </div>
      
      {/* 账户表单 */}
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
      
      {/* 交易表单 */}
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
    </div>
  );
};

export default FinancialManagementPage;