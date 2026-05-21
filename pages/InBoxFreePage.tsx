import React, { useState, useEffect } from 'react';
import { InBoxItem } from '../types/index';
import { getData, saveData } from '../services/storageService';
import './InBoxFreePage.css';

const InBoxFreePage: React.FC = () => {
  const [items, setItems] = useState<InBoxItem[]>([]);
  const [newItem, setNewItem] = useState<Partial<InBoxItem>>({ 
    title: '',
    tags: [],
    domain: '',
    category: '',
    content: '',
    type: 'idea',
    relatedItems: []
  });
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedType, setSelectedType] = useState<string>('idea');

  // 项目类型选项
  const typeOptions = [
    { value: 'idea', label: '想法', icon: '💡' },
    { value: 'field', label: '知识点', icon: '📚' },
    { value: 'note', label: '笔记', icon: '📝' }
  ];

  // 加载数据
  useEffect(() => {
    const loadItems = async () => {
      const savedItems = await getData<InBoxItem[]>('inBoxItems', []);
      setItems(savedItems);
    };
    loadItems();
  }, []);

  // 保存数据
  const saveItems = async (updatedItems: InBoxItem[]) => {
    await saveData('inBoxItems', updatedItems);
    setItems(updatedItems);
  };

  // 处理表单提交
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newItem.title) return;

    const itemToSave: InBoxItem = {
      id: editingId || Date.now().toString(),
      title: newItem.title,
      tags: newItem.tags || [],
      domain: newItem.domain || '',
      createdAt: editingId ? items.find(i => i.id === editingId)?.createdAt || Date.now() : Date.now(),
      updatedAt: Date.now(),
      category: newItem.category || '',
      content: newItem.content || '',
      type: newItem.type as InBoxItem['type'],
      relatedItems: newItem.relatedItems || []
    };

    let updatedItems;
    if (editingId) {
      updatedItems = items.map(item => item.id === editingId ? itemToSave : item);
    } else {
      updatedItems = [...items, itemToSave];
    }

    await saveItems(updatedItems);
    resetForm();
  };

  // 重置表单
  const resetForm = () => {
    setNewItem({ 
      title: '',
      tags: [],
      domain: '',
      category: '',
      content: '',
      type: 'idea',
      relatedItems: []
    });
    setIsEditing(false);
    setEditingId('');
    setShowForm(false);
  };

  // 编辑项目
  const handleEdit = (item: InBoxItem) => {
    setNewItem(item);
    setIsEditing(true);
    setEditingId(item.id);
    setShowForm(true);
    setSelectedType(item.type);
  };

  // 删除项目
  const handleDelete = async (id: string) => {
    const updatedItems = items.filter(item => item.id !== id);
    await saveItems(updatedItems);
  };

  // 更新项目类型
  const updateItemType = async (id: string, type: InBoxItem['type']) => {
    const updatedItems = items.map(item => {
      if (item.id === id) {
        return {
          ...item,
          type,
          updatedAt: Date.now()
        };
      }
      return item;
    });
    await saveItems(updatedItems);
  };

  // 添加关联项目
  const addRelatedItem = (relatedId: string) => {
    setNewItem(prev => ({
      ...prev,
      relatedItems: [...(prev.relatedItems || []), relatedId]
    }));
  };

  // 移除关联项目
  const removeRelatedItem = (index: number) => {
    setNewItem(prev => {
      const updatedRelatedItems = [...(prev.relatedItems || [])];
      updatedRelatedItems.splice(index, 1);
      return {
        ...prev,
        relatedItems: updatedRelatedItems
      };
    });
  };

  // 过滤项目
  const filteredItems = items.filter(item => {
    const matchesSearch = !searchQuery || 
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesFilter = activeFilter === 'all' || item.type === activeFilter;
    
    return matchesSearch && matchesFilter;
  });

  // 按创建时间排序
  const sortedItems = [...filteredItems].sort((a, b) => b.createdAt - a.createdAt);

  // 统计数据
  const stats = {
    total: items.length,
    processed: items.filter(item => item.content && item.content.length > 0).length,
    unprocessed: items.filter(item => !item.content || item.content.length === 0).length,
    processingRate: items.length > 0 ? Math.round((items.filter(item => item.content && item.content.length > 0).length / items.length) * 100) : 0,
    byType: {
      idea: items.filter(item => item.type === 'idea').length,
      field: items.filter(item => item.type === 'field').length,
      note: items.filter(item => item.type === 'note').length
    }
  };

  return (
    <div className="inbox-free-page">
      <div className="page-content">
        {/* 页面头部 */}
        <div className="page-header">
          <h1>inBox Free</h1>
          <p>高效的灵感速记系统，让每个想法都有归宿</p>
          
          <div className="header-actions">
            <button 
              className="btn btn-primary" 
              onClick={() => setShowForm(true)}
            >
              添加项目
            </button>
          </div>
        </div>

        {/* 搜索和过滤 */}
        <div className="filter-section">
          <div className="search-bar">
            <input 
              type="text" 
              placeholder="搜索想法、知识点或笔记..." 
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
            {typeOptions.map(type => (
              <button 
                key={type.value}
                className={`filter-btn ${activeFilter === type.value ? 'active' : ''}`}
                onClick={() => setActiveFilter(type.value)}
              >
                {type.icon} {type.label}
              </button>
            ))}
          </div>
        </div>

        {/* 统计概览 */}
        <div className="stats-overview">
          <div className="stat-item">
            <span className="stat-number">{stats.total}</span>
            <span className="stat-label">总项目</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{stats.byType.idea}</span>
            <span className="stat-label">想法</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{stats.byType.field}</span>
            <span className="stat-label">知识点</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{stats.byType.note}</span>
            <span className="stat-label">笔记</span>
          </div>
        </div>

        {/* 表单部分 */}
        {showForm && (
          <div className="form-section">
            <form onSubmit={handleSubmit} className="inbox-form">
              <div className="form-header">
                <h2>{isEditing ? '编辑项目' : '添加项目'}</h2>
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
                    {isEditing ? '更新项目' : '保存项目'}
                  </button>
                </div>
              </div>
              
              <div className="form-content">
                <div className="form-row">
                  <div className="form-group">
                    <label>标题</label>
                    <input
                      type="text"
                      value={newItem.title}
                      onChange={(e) => setNewItem({ ...newItem, title: e.target.value })}
                      required
                    />
                  </div>
                  
                  <div className="form-group">
                    <label>类型</label>
                    <select
                      value={newItem.type}
                      onChange={(e) => setNewItem({ ...newItem, type: e.target.value as InBoxItem['type'] })}
                    >
                      {typeOptions.map(type => (
                        <option key={type.value} value={type.value}>
                          {type.icon} {type.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>领域</label>
                    <input
                      type="text"
                      value={newItem.domain}
                      onChange={(e) => setNewItem({ ...newItem, domain: e.target.value })}
                      placeholder="例如：商业、科技、健康、投资"
                    />
                  </div>
                  
                  <div className="form-group">
                    <label>分类</label>
                    <input
                      type="text"
                      value={newItem.category}
                      onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
                      placeholder="例如：自我管理-时间管理"
                    />
                  </div>
                </div>
                
                <div className="form-group">
                  <label>内容</label>
                  <textarea
                    value={newItem.content}
                    onChange={(e) => setNewItem({ ...newItem, content: e.target.value })}
                    placeholder="详细内容..."
                    rows={10}
                  />
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>标签（用逗号分隔）</label>
                    <input
                      type="text"
                      onChange={(e) => setNewItem({ ...newItem, tags: e.target.value.split(',').map(tag => tag.trim()).filter(Boolean) })}
                      placeholder="例如：创意, 创业, 技术"
                    />
                  </div>
                </div>
                
                <div className="form-section">
                  <div className="section-header">
                    <h3>关联项目</h3>
                  </div>
                  
                  <div className="related-items">
                    {newItem.relatedItems?.map((relatedId, index) => {
                      const relatedItem = items.find(item => item.id === relatedId);
                      return (
                        <div key={index} className="related-item">
                          <span>{relatedItem?.title || '未知项目'}</span>
                          <button 
                            type="button" 
                            className="btn btn-sm btn-delete"
                            onClick={() => removeRelatedItem(index)}
                          >
                            删除
                          </button>
                        </div>
                      );
                    })}
                    
                    <div className="add-related-item">
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value) {
                            addRelatedItem(e.target.value);
                            e.target.value = '';
                          }
                        }}
                      >
                        <option value="">选择关联项目...</option>
                        {items.map(item => (
                          <option key={item.id} value={item.id}>
                            {item.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* 项目列表 */}
        <div className="items-section">
          <div className="items-grid">
            {sortedItems.map(item => {
              const typeInfo = typeOptions.find(opt => opt.value === item.type);
              
              return (
                <div key={item.id} className={`inbox-item ${item.type}`}>
                  <div className="item-header">
                    <div className="item-type">
                      {typeInfo?.icon}
                    </div>
                    <div className="item-meta">
                      <span className="item-domain">{item.domain || '未分类'}</span>
                      <span className="item-date">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  
                  <h3 className="item-title">{item.title}</h3>
                  
                  <div className="item-content">
                    {item.content.length > 100 ? 
                      `${item.content.substring(0, 100)}...` : 
                      item.content
                    }
                  </div>
                  
                  {item.tags.length > 0 && (
                    <div className="item-tags">
                      {item.tags.map(tag => (
                        <span key={tag} className="tag">{tag}</span>
                      ))}
                    </div>
                  )}
                  
                  {item.relatedItems.length > 0 && (
                    <div className="item-related">
                      <h4>关联项目</h4>
                      <div className="related-list">
                        {item.relatedItems.map(relatedId => {
                          const relatedItem = items.find(i => i.id === relatedId);
                          return relatedItem ? (
                            <span key={relatedId} className="related-tag">
                              {relatedItem.title}
                            </span>
                          ) : null;
                        })}
                      </div>
                    </div>
                  )}
                  
                  <div className="item-footer">
                    <div className="item-actions">
                      <button 
                        className="btn btn-sm btn-edit"
                        onClick={() => handleEdit(item)}
                      >
                        编辑
                      </button>
                      <button 
                        className="btn btn-sm btn-delete"
                        onClick={() => handleDelete(item.id)}
                      >
                        删除
                      </button>
                    </div>
                    
                    <div className="item-type-selector">
                      <select
                        value={item.type}
                        onChange={(e) => updateItemType(item.id, e.target.value as InBoxItem['type'])}
                      >
                        {typeOptions.map(type => (
                          <option key={type.value} value={type.value}>
                            {type.icon} {type.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          
          {sortedItems.length === 0 && (
            <div className="empty-state">
              <h3>暂无项目</h3>
              <p>点击"添加项目"按钮开始记录你的灵感和想法</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default InBoxFreePage;