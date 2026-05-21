import React, { useState, useEffect } from 'react';
import { WishlistItem, Account } from '../types/index';
import { getData, saveData } from '../services/storageService';
import { syncWishlistToSetting, batchSync } from '../services/syncService';
import './WishlistPage.css';

const WishlistPage: React.FC = () => {
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<WishlistItem | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [totalBalance, setTotalBalance] = useState<number>(0);
  const [syncStatus, setSyncStatus] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // 分类选项
  const categoryOptions = [
    { value: 'tech', label: '科技', icon: '💻' },
    { value: 'fashion', label: '时尚', icon: '👗' },
    { value: 'beauty', label: '美妆', icon: '💄' },
    { value: 'home', label: '家居', icon: '🏠' },
    { value: 'other', label: '其他', icon: '📦' }
  ];

  // 优先级选项
  const priorityOptions = [
    { value: 'high', label: '高', color: '#ff4757', description: '立即想要' },
    { value: 'medium', label: '中', color: '#ffa502', description: '计划购买' },
    { value: 'low', label: '低', color: '#2ed573', description: '随意看看' }
  ];

  // 加载数据
  useEffect(() => {
    const loadItems = async () => {
      // 加载愿望清单数据
      const savedItems = await getData<WishlistItem[]>('wishlistItems', []);
      setWishlistItems(savedItems);
      
      // 加载账户数据
      const savedAccounts = await getData<Account[]>('financialAccounts', []);
      setAccounts(savedAccounts);
      
      // 计算总余额
      const balance = savedAccounts.reduce((sum, account) => sum + account.balance, 0);
      setTotalBalance(balance);
    };
    
    loadItems();
  }, []);

  // 保存愿望清单项目
  const saveWishlistItem = async (item: WishlistItem) => {
    let updatedItems;
    if (isEditing && selectedItem) {
      updatedItems = wishlistItems.map(i => 
        i.id === selectedItem.id ? { ...item, updatedAt: Date.now() } : i
      );
    } else {
      const newItem: WishlistItem = {
        ...item,
        id: Date.now().toString(),
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      updatedItems = [...wishlistItems, newItem];
    }
    
    await saveData('wishlistItems', updatedItems);
    setWishlistItems(updatedItems);
    resetForm();
  };

  // 删除愿望清单项目
  const deleteWishlistItem = async (id: string) => {
    const updatedItems = wishlistItems.filter(i => i.id !== id);
    await saveData('wishlistItems', updatedItems);
    setWishlistItems(updatedItems);
  };

  // 重置表单
  const resetForm = () => {
    setSelectedItem({
      id: '',
      name: '',
      priority: 'medium',
      category: 'other',
      price: 0,
      imageUrl: undefined,
      productUrl: '',
      notes: '',
      createdAt: 0,
      updatedAt: 0
    });
    setIsEditing(false);
    setShowForm(false);
  };

  // 编辑愿望清单项目
  const handleEditItem = (item: WishlistItem) => {
    setSelectedItem(item);
    setIsEditing(true);
    setShowForm(true);
  };

  // 过滤愿望清单项目
  const filteredItems = wishlistItems.filter(item => {
    const matchesSearch = !searchQuery || 
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.notes.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesFilter = activeFilter === 'all' || item.category === activeFilter;
    
    return matchesSearch && matchesFilter;
  });

  // 按优先级和创建时间排序
  const sortedItems = [...filteredItems].sort((a, b) => {
    // 先按优先级排序
    const priorityOrder = { high: 1, medium: 2, low: 3 };
    const priorityCompare = priorityOrder[a.priority] - priorityOrder[b.priority];
    
    if (priorityCompare !== 0) return priorityCompare;
    
    // 再按创建时间排序
    return b.createdAt - a.createdAt;
  });

  // 统计数据
  const stats = {
    total: wishlistItems.length,
    byPriority: {
      high: wishlistItems.filter(i => i.priority === 'high').length,
      medium: wishlistItems.filter(i => i.priority === 'medium').length,
      low: wishlistItems.filter(i => i.priority === 'low').length
    },
    byCategory: wishlistItems.reduce((acc, item) => {
      acc[item.category] = (acc[item.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>),
    totalPrice: wishlistItems.reduce((acc, item) => acc + item.price, 0)
  };

  // 显示同步状态消息
  const showSyncStatus = (message: string, type: 'success' | 'error' | 'info') => {
    setSyncStatus({ message, type });
    // 3秒后自动清除状态
    setTimeout(() => setSyncStatus(null), 3000);
  };

  // 同步单个项目到规划器
  const handleSyncToSetting = async (item: WishlistItem) => {
    setIsSyncing(true);
    try {
      const result = await syncWishlistToSetting(item.id);
      if (result.success) {
        showSyncStatus(
          result.syncedItems > 0 
            ? `成功同步 ${result.syncedItems} 个项目到规划器`
            : result.conflictItems > 0 
              ? `项目已存在于规划器中`
              : `没有需要同步的项目`,
          result.syncedItems > 0 ? 'success' : 'info'
        );
      } else {
        showSyncStatus('同步失败，请重试', 'error');
      }
    } catch (error) {
      console.error('同步失败:', error);
      showSyncStatus('同步失败，请重试', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  // 批量同步所有项目到规划器
  const handleBatchSync = async () => {
    setIsSyncing(true);
    try {
      const result = await batchSync('wishlistToSetting');
      if (result.success) {
        showSyncStatus(
          `成功同步 ${result.syncedItems} 个项目到规划器，跳过 ${result.conflictItems} 个重复项`,
          'success'
        );
      } else {
        showSyncStatus('批量同步失败，请重试', 'error');
      }
    } catch (error) {
      console.error('批量同步失败:', error);
      showSyncStatus('批量同步失败，请重试', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="wishlist-page">
      <div className="page-header">
        <h1>商品愿望清单</h1>
        <p>管理您想要购买的商品，按优先级排序，追踪购买计划</p>
        
        {/* 同步状态消息 */}
        {syncStatus && (
          <div className={`sync-status ${syncStatus.type}`}>
            <span>{syncStatus.message}</span>
          </div>
        )}
        
        {/* 财务概览卡片 */}
        <div className="finance-overview">
          <div className="finance-card">
            <div className="card-header">
              <h3>当前总余额</h3>
              <span className="card-icon">💰</span>
            </div>
            <div className="card-value">¥{totalBalance.toFixed(2)}</div>
            <div className="card-description">基于您所有账户的总余额</div>
          </div>
        </div>
        
        <div className="header-actions">
          <div className="stats-overview">
            <div className="stat-item">
              <span className="stat-number">{stats.total}</span>
              <span className="stat-label">总商品数</span>
            </div>
            <div className="stat-item">
              <span className="stat-number">¥{stats.totalPrice.toFixed(2)}</span>
              <span className="stat-label">总价值</span>
            </div>
          </div>
          
          <div className="header-buttons">
            <button 
              className="btn btn-secondary" 
              onClick={handleBatchSync}
              disabled={isSyncing || wishlistItems.length === 0}
            >
              {isSyncing ? '同步中...' : '批量同步到规划器'}
            </button>
            <button 
              className="btn btn-primary" 
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
            >
              添加商品
            </button>
          </div>
        </div>
      </div>

      <div className="page-content">
        {/* 搜索和过滤 */}
        <div className="filter-section">
          <div className="search-bar">
            <input 
              type="text" 
              placeholder="搜索商品..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          
          <div className="filter-controls">
            <button 
              className={`filter-btn ${activeFilter === 'all' ? 'active' : ''}`}
              onClick={() => setActiveFilter('all')}
            >
              全部
            </button>
            {categoryOptions.map(category => (
              <button 
                key={category.value}
                className={`filter-btn ${activeFilter === category.value ? 'active' : ''}`}
                onClick={() => setActiveFilter(category.value)}
              >
                {category.icon} {category.label}
              </button>
            ))}
          </div>
        </div>

        {/* 表单部分 */}
        {showForm && selectedItem && (
          <div className="form-section">
            <form onSubmit={(e) => {
              e.preventDefault();
              saveWishlistItem(selectedItem);
            }} className="wishlist-form">
              <div className="form-header">
                <h2>{isEditing ? '编辑商品' : '添加商品'}</h2>
                <div className="form-actions">
                  <button 
                    className="btn btn-secondary" 
                    onClick={resetForm}
                  >
                    取消
                  </button>
                  <button 
                    className="btn btn-primary" 
                    type="submit"
                  >
                    {isEditing ? '更新' : '保存'}
                  </button>
                </div>
              </div>
              
              <div className="form-content">
                <div className="form-row">
                  <div className="form-group">
                    <label>商品名称</label>
                    <input
                      type="text"
                      value={selectedItem.name}
                      onChange={(e) => setSelectedItem({ ...selectedItem, name: e.target.value })}
                      required
                    />
                  </div>
                  
                  <div className="form-group">
                    <label>分类</label>
                    <select
                      value={selectedItem.category}
                      onChange={(e) => setSelectedItem({ ...selectedItem, category: e.target.value as WishlistItem['category'] })}
                    >
                      {categoryOptions.map(category => (
                        <option key={category.value} value={category.value}>
                          {category.icon} {category.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>优先级</label>
                    <select
                      value={selectedItem.priority}
                      onChange={(e) => setSelectedItem({ ...selectedItem, priority: e.target.value as WishlistItem['priority'] })}
                    >
                      {priorityOptions.map(priority => (
                        <option key={priority.value} value={priority.value}>
                          <span className="priority-dot" style={{ backgroundColor: priority.color }}></span>
                          {priority.label} - {priority.description}
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  <div className="form-group">
                    <label>价格 (元)</label>
                    <input
                      type="number"
                      value={selectedItem.price}
                      onChange={(e) => setSelectedItem({ ...selectedItem, price: parseFloat(e.target.value) || 0 })}
                      min="0"
                      step="0.01"
                    />
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>商品图片 URL (可选)</label>
                    <input
                      type="text"
                      value={selectedItem.imageUrl || ''}
                      onChange={(e) => setSelectedItem({ ...selectedItem, imageUrl: e.target.value || undefined })}
                      placeholder="https://example.com/image.jpg"
                    />
                  </div>
                  
                  <div className="form-group">
                    <label>商品链接 (可选)</label>
                    <input
                      type="text"
                      value={selectedItem.productUrl}
                      onChange={(e) => setSelectedItem({ ...selectedItem, productUrl: e.target.value })}
                      placeholder="https://example.com/product"
                    />
                  </div>
                </div>
                
                <div className="form-group">
                  <label>备注 (可选)</label>
                  <textarea
                    value={selectedItem.notes || ''}
                    onChange={(e) => setSelectedItem({ ...selectedItem, notes: e.target.value })}
                    placeholder="添加备注..."
                    rows={3}
                  />
                </div>
              </div>
            </form>
          </div>
        )}

        {/* 商品列表 */}
        <div className="items-section">
          <h2>商品清单</h2>
          
          {sortedItems.length === 0 ? (
            <div className="empty-state">
              <h3>暂无商品</h3>
              <p>点击"添加商品"按钮开始创建你的愿望清单</p>
            </div>
          ) : (
            <div className="items-grid">
              {sortedItems.map(item => {
                const categoryInfo = categoryOptions.find(cat => cat.value === item.category);
                const priorityInfo = priorityOptions.find(p => p.value === item.priority);
                
                // 判断商品是否可购买
                const isAffordable = item.price <= totalBalance;
                
                return (
                  <div key={item.id} className={`wishlist-item ${isAffordable ? 'affordable' : 'not-affordable'}`}>
                    {item.imageUrl && (
                      <div className="item-image">
                        <img src={item.imageUrl} alt={item.name} />
                        {isAffordable ? (
                          <div className="affordability-badge affordable">可购买</div>
                        ) : (
                          <div className="affordability-badge not-affordable">余额不足</div>
                        )}
                      </div>
                    )}
                    
                    <div className="item-content">
                      <div className="item-header">
                        <h3 className="item-name">{item.name}</h3>
                        <div className="item-priority" style={{ color: priorityInfo?.color }}>
                          <span className="priority-dot" style={{ backgroundColor: priorityInfo?.color }}></span>
                          {priorityInfo?.label}
                        </div>
                      </div>
                      
                      <div className="item-meta">
                        <div className="item-category">
                          {categoryInfo?.icon} {categoryInfo?.label}
                        </div>
                        <div className="item-price">
                          ¥{item.price.toFixed(2)}
                          <span className={`affordability-indicator ${isAffordable ? 'affordable' : 'not-affordable'}`}>
                            {isAffordable ? '✓ 余额充足' : '✗ 余额不足'}
                          </span>
                        </div>
                      </div>
                      
                      {item.notes && (
                        <div className="item-notes">
                          {item.notes}
                        </div>
                      )}
                      
                      {item.productUrl && (
                        <div className="item-link">
                          <a href={item.productUrl} target="_blank" rel="noopener noreferrer">
                            查看商品详情
                          </a>
                        </div>
                      )}
                      
                      <div className="item-actions">
                        <button 
                          className="btn btn-sm btn-edit"
                          onClick={() => handleEditItem(item)}
                        >
                          编辑
                        </button>
                        <button 
                          className="btn btn-sm btn-sync"
                          onClick={() => handleSyncToSetting(item)}
                          disabled={isSyncing}
                        >
                          {isSyncing ? '同步中...' : '同步到规划器'}
                        </button>
                        <button 
                          className="btn btn-sm btn-delete"
                          onClick={() => deleteWishlistItem(item.id)}
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 统计分析 */}
        <div className="stats-section">
          <h2>统计分析</h2>
          <div className="stats-grid">
            {/* 按优先级统计 */}
            <div className="stat-card">
              <h3>按优先级分布</h3>
              <div className="priority-stats">
                {priorityOptions.map(priority => (
                  <div key={priority.value} className="priority-stat-item">
                    <span className="priority-info">
                      <span className="priority-dot" style={{ backgroundColor: priority.color }}></span>
                      {priority.label} ({priority.description})
                    </span>
                    <div className="stat-bar">
                      <div 
                        className="stat-bar-fill" 
                        style={{ 
                          width: `${(stats.byPriority[priority.value as keyof typeof stats.byPriority] / stats.total) * 100}%`,
                          backgroundColor: priority.color 
                        }}
                      ></div>
                      <span className="stat-number">
                        {stats.byPriority[priority.value as keyof typeof stats.byPriority]}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            {/* 按分类统计 */}
            <div className="stat-card">
              <h3>按分类分布</h3>
              <div className="category-stats">
                {categoryOptions.map(category => (
                  <div key={category.value} className="category-stat-item">
                    <span className="category-info">
                      {category.icon} {category.label}
                    </span>
                    <div className="stat-bar">
                      <div 
                        className="stat-bar-fill" 
                        style={{ 
                          width: `${((stats.byCategory[category.value] || 0) / stats.total) * 100}%`
                        }}
                      ></div>
                      <span className="stat-number">
                        {stats.byCategory[category.value] || 0}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WishlistPage;