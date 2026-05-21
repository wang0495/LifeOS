import React, { useState, useEffect } from 'react';
import { Asset } from '../types';
import { saveData, getData } from '../services/storageService';
import './AssetManagementPage.css';

const AssetManagementPage: React.FC = () => {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    type: 'cash' as Asset['type'],
    amount: 0,
    yieldRate: 0,
    purchaseDate: Date.now(),
    tags: '',
    notes: ''
  });

  useEffect(() => {
    const fetchAssets = async () => {
      const savedAssets = await getData<Asset[]>('assets', []);
      setAssets(savedAssets);
    };
    fetchAssets();
  }, []);

  const handleSaveAsset = async () => {
    const newAsset: Asset = {
      id: editingAsset?.id || crypto.randomUUID(),
      ...formData,
      tags: formData.tags.split(',').map(tag => tag.trim()).filter(tag => tag),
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
    setIsModalOpen(false);
    resetForm();
  };

  const handleDeleteAsset = async (id: string) => {
    const updatedAssets = assets.filter(asset => asset.id !== id);
    await saveData('assets', updatedAssets);
    setAssets(updatedAssets);
  };

  const handleEditAsset = (asset: Asset) => {
    setEditingAsset(asset);
    setFormData({
      name: asset.name,
      type: asset.type,
      amount: asset.amount,
      yieldRate: asset.yieldRate,
      purchaseDate: asset.purchaseDate,
      tags: asset.tags.join(', '),
      notes: asset.notes
    });
    setIsModalOpen(true);
  };

  const handleAddAsset = () => {
    setEditingAsset(null);
    resetForm();
    setIsModalOpen(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      type: 'cash',
      amount: 0,
      yieldRate: 0,
      purchaseDate: Date.now(),
      tags: '',
      notes: ''
    });
  };

  const calculateTotalAssets = () => {
    return assets.reduce((sum, asset) => sum + asset.amount, 0);
  };

  const calculateTotalYield = () => {
    return assets.reduce((sum, asset) => sum + (asset.amount * asset.yieldRate / 100), 0);
  };

  return (
    <div className="asset-management-page">
      <header className="page-header">
        <h1>资产管理系统</h1>
        <div className="header-stats">
          <div className="stat-card">
            <h3>总资产</h3>
            <p className="stat-value">¥{calculateTotalAssets().toLocaleString()}</p>
          </div>
          <div className="stat-card">
            <h3>总收益</h3>
            <p className="stat-value">¥{calculateTotalYield().toFixed(2)}</p>
          </div>
        </div>
      </header>

      <main className="page-content">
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
      </main>

      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>{editingAsset ? '编辑资产' : '添加资产'}</h2>
              <button 
                className="close-button" 
                onClick={() => setIsModalOpen(false)}
              >
                ×
              </button>
            </div>
            
            <div className="modal-body">
              <form className="asset-form">
                <div className="form-group">
                  <label htmlFor="name">资产名称</label>
                  <input
                    type="text"
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="type">资产类型</label>
                  <select
                    id="type"
                    value={formData.type}
                    onChange={(e) => setFormData({...formData, type: e.target.value as Asset['type']})}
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
                  <label htmlFor="amount">金额</label>
                  <input
                    type="number"
                    id="amount"
                    value={formData.amount}
                    onChange={(e) => setFormData({...formData, amount: parseFloat(e.target.value) || 0})}
                    min="0"
                    step="0.01"
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="yieldRate">收益率 (%)</label>
                  <input
                    type="number"
                    id="yieldRate"
                    value={formData.yieldRate}
                    onChange={(e) => setFormData({...formData, yieldRate: parseFloat(e.target.value) || 0})}
                    step="0.01"
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="purchaseDate">购买日期</label>
                  <input
                    type="date"
                    id="purchaseDate"
                    value={new Date(formData.purchaseDate).toISOString().split('T')[0]}
                    onChange={(e) => setFormData({...formData, purchaseDate: new Date(e.target.value).getTime()})}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="tags">标签 (逗号分隔)</label>
                  <input
                    type="text"
                    id="tags"
                    value={formData.tags}
                    onChange={(e) => setFormData({...formData, tags: e.target.value})}
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="notes">备注</label>
                  <textarea
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData({...formData, notes: e.target.value})}
                    rows={3}
                  />
                </div>
              </form>
            </div>
            
            <div className="modal-footer">
              <button 
                className="secondary-button" 
                onClick={() => setIsModalOpen(false)}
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
    </div>
  );
};

export default AssetManagementPage;
