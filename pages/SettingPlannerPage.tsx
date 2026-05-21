import React, { useState, useEffect } from 'react';
import { SettingItem } from '../types/index';
import { getData, saveData } from '../services/storageService';
import { syncSettingToWishlist, batchSync } from '../services/syncService';
import './SettingPlannerPage.css';

const SettingPlannerPage: React.FC = () => {
  const [settingItems, setSettingItems] = useState<SettingItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<SettingItem | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [syncStatus, setSyncStatus] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // 项目类型选项
  const categoryOptions = [
    { value: 'furniture', label: '家具', icon: '🪑' },
    { value: 'accessory', label: '配件', icon: '🎀' },
    { value: 'peripheral', label: '外设', icon: '⌨️' },
    { value: 'other', label: '其他', icon: '📦' }
  ];

  // 状态选项
  const statusOptions = [
    { value: 'owned', label: '已拥有', color: '#4CAF50' },
    { value: 'ordered', label: '已订购', color: '#2196F3' },
    { value: 'wishlist', label: '愿望清单', color: '#FF9800' },
    { value: 'upgrade', label: '待升级', color: '#F44336' }
  ];

  // 加载数据
  useEffect(() => {
    const loadItems = async () => {
      const savedItems = await getData<SettingItem[]>('settingItems', []);
      setSettingItems(savedItems);
    };
    loadItems();
  }, []);

  // 保存数据
  const saveItems = async (updatedItems: SettingItem[]) => {
    await saveData('settingItems', updatedItems);
    setSettingItems(updatedItems);
  };

  // 处理表单提交
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedItem?.name) return;

    let updatedItems;
    if (isEditing) {
      updatedItems = settingItems.map(item => 
        item.id === selectedItem.id ? { ...selectedItem, updatedAt: Date.now() } : item
      );
    } else {
      const newItem: SettingItem = {
        ...selectedItem,
        id: Date.now().toString(),
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      updatedItems = [...settingItems, newItem];
    }

    await saveItems(updatedItems);
    resetForm();
  };

  // 重置表单
  const resetForm = () => {
    setSelectedItem({
      id: '',
      name: '',
      status: 'wishlist',
      category: 'other',
      price: 0,
      notes: '',
      createdAt: 0,
      updatedAt: 0
    });
    setIsEditing(false);
    setShowForm(false);
  };

  // 编辑项目
  const handleEdit = (item: SettingItem) => {
    setSelectedItem(item);
    setIsEditing(true);
    setShowForm(true);
  };

  // 删除项目
  const handleDelete = async (id: string) => {
    const updatedItems = settingItems.filter(item => item.id !== id);
    await saveItems(updatedItems);
  };

  // 更新项目属性
  const updateItemProperty = <K extends keyof SettingItem>(property: K, value: SettingItem[K]) => {
    if (selectedItem) {
      setSelectedItem(prev => {
        if (!prev) return null;
        return {
          ...prev,
          [property]: value
        };
      });
    }
  };

  // 过滤项目
  const filteredItems = settingItems.filter(item => {
    const matchesSearch = !searchQuery || 
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.notes.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesFilter = activeFilter === 'all' || item.status === activeFilter;
    
    return matchesSearch && matchesFilter;
  });

  // 按创建时间排序
  const sortedItems = [...filteredItems].sort((a, b) => b.createdAt - a.createdAt);

  // 统计数据
  const stats = {
    total: settingItems.length,
    byStatus: {
      owned: settingItems.filter(item => item.status === 'owned').length,
      ordered: settingItems.filter(item => item.status === 'ordered').length,
      wishlist: settingItems.filter(item => item.status === 'wishlist').length,
      upgrade: settingItems.filter(item => item.status === 'upgrade').length
    },
    byCategory: {
      furniture: settingItems.filter(item => item.category === 'furniture').length,
      accessory: settingItems.filter(item => item.category === 'accessory').length,
      peripheral: settingItems.filter(item => item.category === 'peripheral').length,
      other: settingItems.filter(item => item.category === 'other').length
    }
  };

  // 显示同步状态消息
  const showSyncStatus = (message: string, type: 'success' | 'error' | 'info') => {
    setSyncStatus({ message, type });
    // 3秒后自动清除状态
    setTimeout(() => setSyncStatus(null), 3000);
  };

  // 同步单个项目到愿望清单
  const handleSyncToWishlist = async (item: SettingItem) => {
    if (item.status !== 'wishlist') return;
    
    setIsSyncing(true);
    try {
      const result = await syncSettingToWishlist(item.id);
      if (result.success) {
        showSyncStatus(
          result.syncedItems > 0 
            ? `成功同步 ${result.syncedItems} 个项目到愿望清单`
            : result.conflictItems > 0 
              ? `项目已存在于愿望清单中`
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

  // 批量同步所有wishlist状态的项目到愿望清单
  const handleBatchSync = async () => {
    setIsSyncing(true);
    try {
      const result = await batchSync('settingToWishlist');
      if (result.success) {
        showSyncStatus(
          `成功同步 ${result.syncedItems} 个项目到愿望清单，跳过 ${result.conflictItems} 个重复项`,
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
    <div className="setting-planner-page">
      <div className="page-header">
        <h1>设置规划器</h1>
        <p>管理您的物品愿望清单和购买计划</p>
        
        {/* 同步状态消息 */}
        {syncStatus && (
          <div className={`sync-status ${syncStatus.type}`}>
            <span>{syncStatus.message}</span>
          </div>
        )}
        
        <div className="header-actions">
          <div className="stats-overview">
            <div className="stat-item">
              <span className="stat-number">{stats.total}</span>
              <span className="stat-label">总物品</span>
            </div>
            <div className="stat-item">
              <span className="stat-number">{stats.byStatus.owned}</span>
              <span className="stat-label">已拥有</span>
            </div>
            <div className="stat-item">
              <span className="stat-number">{stats.byStatus.wishlist}</span>
              <span className="stat-label">愿望清单</span>
            </div>
          </div>
          
          <div className="header-buttons">
            <button 
              className="btn btn-secondary" 
              onClick={handleBatchSync}
              disabled={isSyncing || stats.byStatus.wishlist === 0}
            >
              {isSyncing ? '同步中...' : '批量同步到愿望清单'}
            </button>
            <button 
              className="btn btn-primary" 
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
            >
              添加物品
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
              placeholder="搜索物品..." 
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
            {statusOptions.map(status => (
              <button 
                key={status.value}
                className={`filter-btn ${activeFilter === status.value ? 'active' : ''}`}
                onClick={() => setActiveFilter(status.value)}
              >
                <span className="status-dot" style={{ backgroundColor: status.color }}></span>
                {status.label}
              </button>
            ))}
          </div>
        </div>

        {/* 表单部分 */}
        {showForm && (
          <div className="form-section">
            <form onSubmit={handleSubmit} className="setting-form">
              <div className="form-header">
                <h2>{isEditing ? '编辑物品' : '添加物品'}</h2>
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
                    <label>物品名称</label>
                    <input
                      type="text"
                      value={selectedItem?.name || ''}
                      onChange={(e) => updateItemProperty('name', e.target.value)}
                      required
                    />
                  </div>
                  
                  <div className="form-group">
                    <label>状态</label>
                    <select
                      value={selectedItem?.status || 'wishlist'}
                      onChange={(e) => updateItemProperty('status', e.target.value as SettingItem['status'])}
                    >
                      {statusOptions.map(status => (
                        <option key={status.value} value={status.value}>
                          <span className="status-dot" style={{ backgroundColor: status.color }}></span>
                          {status.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>分类</label>
                    <select
                      value={selectedItem?.category || 'other'}
                      onChange={(e) => updateItemProperty('category', e.target.value as SettingItem['category'])}
                    >
                      {categoryOptions.map(category => (
                        <option key={category.value} value={category.value}>
                          {category.icon} {category.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  <div className="form-group">
                    <label>价格 (元)</label>
                    <input
                      type="number"
                      value={selectedItem?.price || 0}
                      onChange={(e) => updateItemProperty('price', parseFloat(e.target.value) || 0)}
                      min="0"
                      step="0.01"
                    />
                  </div>
                </div>
                
                <div className="form-group">
                  <label>图片 URL (可选)</label>
                  <input
                    type="text"
                    value={selectedItem?.imageUrl || ''}
                    onChange={(e) => updateItemProperty('imageUrl', e.target.value || undefined)}
                    placeholder="https://example.com/image.jpg"
                  />
                </div>
                
                <div className="form-group">
                  <label>备注</label>
                  <textarea
                    value={selectedItem?.notes || ''}
                    onChange={(e) => updateItemProperty('notes', e.target.value)}
                    placeholder="添加备注..."
                    rows={4}
                  />
                </div>
              </div>
            </form>
          </div>
        )}

        {/* 物品列表 */}
        <div className="items-section">
          <div className="items-grid">
            {sortedItems.map(item => {
              const categoryInfo = categoryOptions.find(cat => cat.value === item.category);
              const statusInfo = statusOptions.find(status => status.value === item.status);
              
              return (
                <div key={item.id} className="setting-item">
                  {item.imageUrl && (
                    <div className="item-image">
                      <img src={item.imageUrl} alt={item.name} />
                    </div>
                  )}
                  
                  <div className="item-content">
                    <div className="item-header">
                      <h3 className="item-name">{item.name}</h3>
                      <div className="item-status">
                        <span className="status-dot" style={{ backgroundColor: statusInfo?.color }}></span>
                        <span>{statusInfo?.label}</span>
                      </div>
                    </div>
                    
                    <div className="item-details">
                      <div className="detail-row">
                        <span className="detail-label">分类:</span>
                        <span className="detail-value">{categoryInfo?.icon} {categoryInfo?.label}</span>
                      </div>
                      <div className="detail-row">
                        <span className="detail-label">价格:</span>
                        <span className="detail-value">¥{item.price.toFixed(2)}</span>
                      </div>
                      {item.notes && (
                        <div className="detail-row">
                          <span className="detail-label">备注:</span>
                          <span className="detail-value">{item.notes}</span>
                        </div>
                      )}
                    </div>
                    
                    <div className="item-footer">
                      <div className="item-actions">
                        <button 
                          className="btn btn-sm btn-edit"
                          onClick={() => handleEdit(item)}
                        >
                          编辑
                        </button>
                        {item.status === 'wishlist' && (
                          <button 
                            className="btn btn-sm btn-sync"
                            onClick={() => handleSyncToWishlist(item)}
                            disabled={isSyncing}
                          >
                            {isSyncing ? '同步中...' : '同步到愿望清单'}
                          </button>
                        )}
                        <button 
                          className="btn btn-sm btn-delete"
                          onClick={() => handleDelete(item.id)}
                        >
                          删除
                        </button>
                      </div>
                      <div className="item-date">
                        添加于: {new Date(item.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          
          {sortedItems.length === 0 && (
            <div className="empty-state">
              <h3>暂无物品</h3>
              <p>点击"添加物品"按钮开始管理您的设置规划</p>
            </div>
          )}
        </div>

        {/* 统计图表 */}
        <div className="stats-section">
          <h3>统计概览</h3>
          <div className="stats-grid">
            <div className="stat-card">
              <h4>按状态分布</h4>
              <div className="stat-chart">
                {statusOptions.map(status => {
                  const count = stats.byStatus[status.value as keyof typeof stats.byStatus];
                  const percentage = stats.total > 0 ? (count / stats.total) * 100 : 0;
                  return (
                    <div key={status.value} className="stat-bar">
                      <div className="bar-info">
                        <span className="status-dot" style={{ backgroundColor: status.color }}></span>
                        <span>{status.label}</span>
                        <span>{count} 件</span>
                      </div>
                      <div className="bar-container">
                        <div 
                          className="bar-fill" 
                          style={{ 
                            width: `${percentage}%`,
                            backgroundColor: status.color 
                          }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            
            <div className="stat-card">
              <h4>按分类分布</h4>
              <div className="stat-chart">
                {categoryOptions.map(category => {
                  const count = stats.byCategory[category.value as keyof typeof stats.byCategory];
                  const percentage = stats.total > 0 ? (count / stats.total) * 100 : 0;
                  return (
                    <div key={category.value} className="stat-bar">
                      <div className="bar-info">
                        <span>{category.icon} {category.label}</span>
                        <span>{count} 件</span>
                      </div>
                      <div className="bar-container">
                        <div 
                          className="bar-fill" 
                          style={{ 
                            width: `${percentage}%`,
                            backgroundColor: '#6c757d' 
                          }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingPlannerPage;