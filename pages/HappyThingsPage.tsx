import React, { useState, useEffect } from 'react';
import { HappyActivity } from '../types/index';
import { getData, saveData } from '../services/storageService';
import { happyThingsReference } from '../data/happyThingsReference';
import { dataManager } from '../core/data/DataManager';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { FileFormat } from '../components/import-export/ImportExportButton';
import './HappyThingsPage.css';

const HappyThingsPage: React.FC = () => {
  const [activities, setActivities] = useState<HappyActivity[]>([]);
  const [newActivity, setNewActivity] = useState<Partial<HappyActivity>>({
    title: '',
    category: 'energy',
    energyValue: 5,
    completed: false,
    photos: [],
    notes: ''
  });
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  const [activeFilter, setActiveFilter] = useState<string>('all');
  // 参考库相关状态
  const [showReference, setShowReference] = useState(false);
  const [referenceFilter, setReferenceFilter] = useState<string>('all');
  const [selectedActivities, setSelectedActivities] = useState<Set<string>>(new Set());
  const [filteredReferenceActivities, setFilteredReferenceActivities] = useState<HappyActivity[]>(happyThingsReference);
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>(['happyActivities']);
  const [dataStats, setDataStats] = useState<any>({});

  // 活动分类选项
  const categoryOptions = [
    { value: 'experience', label: '体验挑战' },
    { value: 'skill', label: '能力拓展' },
    { value: 'relationship', label: '人际家庭' },
    { value: 'health', label: '身体健康' },
    { value: 'energy', label: '能量小事' },
    { value: 'learning', label: '学习成长' },
    { value: 'finance', label: '财务理财' },
    { value: 'entertainment', label: '娱乐活动' }
  ];

  // 加载活动数据
  useEffect(() => {
    const loadActivities = async () => {
      // 定义默认活动数据
      const defaultActivities: HappyActivity[] = [
        { id: '1', title: '早起喝一杯温水', category: 'energy', energyValue: 3, completed: false, photos: [], notes: '' },
        { id: '2', title: '冥想5分钟', category: 'energy', energyValue: 4, completed: false, photos: [], notes: '' },
        { id: '3', title: '做10分钟伸展运动', category: 'health', energyValue: 5, completed: false, photos: [], notes: '' },
        { id: '4', title: '听一首喜欢的音乐', category: 'entertainment', energyValue: 4, completed: false, photos: [], notes: '' },
        { id: '5', title: '写3件感恩的事', category: 'relationship', energyValue: 5, completed: false, photos: [], notes: '' },
        { id: '6', title: '读10页书', category: 'learning', energyValue: 4, completed: false, photos: [], notes: '' },
        { id: '7', title: '喝一杯咖啡或茶', category: 'energy', energyValue: 3, completed: false, photos: [], notes: '' },
        { id: '8', title: '与家人或朋友通电话', category: 'relationship', energyValue: 5, completed: false, photos: [], notes: '' },
        { id: '9', title: '做一次深呼吸练习', category: 'health', energyValue: 3, completed: false, photos: [], notes: '' },
        { id: '10', title: '整理桌面', category: 'energy', energyValue: 4, completed: false, photos: [], notes: '' },
        { id: '11', title: '晒太阳10分钟', category: 'energy', energyValue: 3, completed: false, photos: [], notes: '' },
        { id: '12', title: '喝一杯温水加柠檬', category: 'energy', energyValue: 2, completed: false, photos: [], notes: '' },
        { id: '13', title: '做5分钟瑜伽', category: 'energy', energyValue: 4, completed: false, photos: [], notes: '' },
        { id: '14', title: '写一句鼓励自己的话', category: 'energy', energyValue: 3, completed: false, photos: [], notes: '' },
        { id: '15', title: '闻喜欢的香气', category: 'energy', energyValue: 2, completed: false, photos: [], notes: '' },
        { id: '16', title: '做一次眼保健操', category: 'energy', energyValue: 3, completed: false, photos: [], notes: '' },
        { id: '17', title: '喝一杯热可可', category: 'energy', energyValue: 3, completed: false, photos: [], notes: '' },
        { id: '18', title: '看一张喜欢的照片', category: 'energy', energyValue: 2, completed: false, photos: [], notes: '' },
        { id: '19', title: '做一次颈椎按摩', category: 'energy', energyValue: 4, completed: false, photos: [], notes: '' },
        { id: '20', title: '听一段自然声音', category: 'energy', energyValue: 3, completed: false, photos: [], notes: '' },
        { id: '21', title: '吃一份健康的早餐', category: 'energy', energyValue: 5, completed: false, photos: [], notes: '' },
        { id: '22', title: '整理衣柜5分钟', category: 'energy', energyValue: 3, completed: false, photos: [], notes: '' },
        { id: '23', title: '浇花或植物', category: 'energy', energyValue: 2, completed: false, photos: [], notes: '' },
        { id: '24', title: '做一次拉伸运动', category: 'energy', energyValue: 3, completed: false, photos: [], notes: '' },
        { id: '25', title: '写一个小目标', category: 'energy', energyValue: 4, completed: false, photos: [], notes: '' }
      ];
      
      const savedActivities = await getData<HappyActivity[]>('happyActivities', defaultActivities);
      setActivities(savedActivities);
      
      // 更新数据统计
      setDataStats({
        happyActivities: savedActivities.length
      });
    };
    loadActivities();
  }, []);

  // 保存活动数据
  const saveActivities = async (updatedActivities: HappyActivity[]) => {
    await saveData('happyActivities', updatedActivities);
    setActivities(updatedActivities);
  };

  // 处理表单提交
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newActivity.title) return;

    const activityToSave: HappyActivity = {
      id: editingId || Date.now().toString(),
      title: newActivity.title,
      category: newActivity.category as HappyActivity['category'],
      energyValue: newActivity.energyValue || 5,
      completed: newActivity.completed || false,
      completedDate: newActivity.completed ? Date.now() : undefined,
      photos: newActivity.photos || [],
      notes: newActivity.notes || ''
    };

    let updatedActivities;
    if (editingId) {
      updatedActivities = activities.map(activity => activity.id === editingId ? activityToSave : activity);
    } else {
      updatedActivities = [...activities, activityToSave];
    }

    await saveActivities(updatedActivities);
    resetForm();
  };

  // 重置表单
  const resetForm = () => {
    setNewActivity({
      title: '',
      category: 'energy',
      energyValue: 5,
      completed: false,
      photos: [],
      notes: ''
    });
    setIsEditing(false);
    setEditingId('');
    setShowForm(false);
  };

  // 编辑活动
  const handleEdit = (activity: HappyActivity) => {
    setNewActivity(activity);
    setIsEditing(true);
    setEditingId(activity.id);
    setShowForm(true);
  };

  // 删除活动
  const handleDelete = async (id: string) => {
    const updatedActivities = activities.filter(activity => activity.id !== id);
    await saveActivities(updatedActivities);
  };

  // 切换完成状态
  const toggleCompletion = async (id: string) => {
    const updatedActivities = activities.map(activity => {
      if (activity.id === id) {
        return {
          ...activity,
          completed: !activity.completed,
          completedDate: !activity.completed ? Date.now() : undefined
        };
      }
      return activity;
    });
    await saveActivities(updatedActivities);
  };

  // 过滤活动
  const filteredActivities = activeFilter === 'all' 
    ? activities 
    : activities.filter(activity => activity.category === activeFilter);

  // 过滤参考库活动
  useEffect(() => {
    const filtered = referenceFilter === 'all' 
      ? happyThingsReference 
      : happyThingsReference.filter(activity => activity.category === referenceFilter);
    setFilteredReferenceActivities(filtered);
  }, [referenceFilter]);

  // 处理参考库活动选择
  const handleActivitySelect = (activityId: string) => {
    setSelectedActivities(prev => {
      const newSet = new Set(prev);
      if (newSet.has(activityId)) {
        newSet.delete(activityId);
      } else {
        newSet.add(activityId);
      }
      return newSet;
    });
  };

  // 全选/取消全选参考库活动
  const handleSelectAll = () => {
    if (selectedActivities.size === filteredReferenceActivities.length) {
      setSelectedActivities(new Set());
    } else {
      setSelectedActivities(new Set(filteredReferenceActivities.map(activity => activity.id)));
    }
  };

  // 从参考库添加活动到用户列表
  const addFromReference = async () => {
    // 获取已选择的参考库活动
    const selectedReferenceActivities = happyThingsReference.filter(activity => 
      selectedActivities.has(activity.id)
    );

    if (selectedReferenceActivities.length === 0) return;

    // 避免重复添加，检查用户列表中是否已存在相同标题的活动
    const existingTitles = new Set(activities.map(activity => activity.title.toLowerCase()));
    const newActivitiesToAdd = selectedReferenceActivities.filter(activity => 
      !existingTitles.has(activity.title.toLowerCase())
    );

    if (newActivitiesToAdd.length === 0) {
      alert('所选活动已全部存在于您的列表中');
      return;
    }

    // 生成新的活动对象，使用当前时间作为ID
    const activitiesToAdd = newActivitiesToAdd.map(activity => ({
      ...activity,
      id: Date.now().toString() + Math.floor(Math.random() * 1000), // 生成唯一ID
      completed: false,
      completedDate: undefined
    }));

    const updatedActivities = [...activities, ...activitiesToAdd];
    await saveActivities(updatedActivities);

    // 清空选择
    setSelectedActivities(new Set());
    
    // 可以选择是否关闭参考库视图
    // setShowReference(false);
    
    alert(`成功添加了${activitiesToAdd.length}个活动到您的列表中`);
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
    console.log('导入完成:', result);
    // 导入完成后刷新数据
    const savedActivities = await getData<HappyActivity[]>('happyActivities', []);
    setActivities(savedActivities);
    
    // 更新数据统计
    setDataStats({
      happyActivities: savedActivities.length
    });
    
    setImportModalOpen(false);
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

  // 统计信息
  const completedActivities = activities.filter(a => a.completed);
  const today = new Date();
  const thisWeekStart = new Date(today.setDate(today.getDate() - today.getDay()));
  const thisMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  
  const stats = {
    // 现有统计数据，保持向后兼容
    total: activities.length,
    completed: completedActivities.length,
    percentage: activities.length > 0 ? Math.round((completedActivities.length / activities.length) * 100) : 0,
    // AI期望的统计数据格式
    totalHappyThings: activities.length,
    weeklyHappyThings: completedActivities.filter(a => a.completedDate && new Date(a.completedDate) >= thisWeekStart).length,
    monthlyHappyThings: completedActivities.filter(a => a.completedDate && new Date(a.completedDate) >= thisMonthStart).length
  };

  return (
    <div className="happy-things-page">
      <div className="page-header">
        <h1>100件让你开心的能量小事</h1>
        <p>通过简单可行的小事提升生活幸福感和能量水平</p>
        <div className="header-stats">
          <div className="stat-item">
            <span className="stat-number">{stats.total}</span>
            <span className="stat-label">总活动数</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{stats.completed}</span>
            <span className="stat-label">已完成</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{stats.percentage}%</span>
            <span className="stat-label">完成率</span>
          </div>
        </div>
        <div className="header-actions">
          <button 
            className="btn btn-primary" 
            onClick={() => setShowForm(true)}
          >
            添加活动
          </button>
          <button 
            className="btn btn-secondary" 
            onClick={() => setShowReference(!showReference)}
          >
            {showReference ? '关闭参考库' : '打开参考库'}
          </button>
          <ImportExportButton
            operations={['import', 'export']}
            formats={['json', 'csv', 'excel']}
            onImport={handleImportClick}
            onExport={handleExportClick}
            buttonText="能量小事管理"
            className=""
          />
        </div>
      </div>

      <div className="page-content">
        
        {/* 表单部分 */}
        {showForm && (
          <div className="form-section">
            <form onSubmit={handleSubmit} className="happy-activity-form">
              <div className="form-header">
                <h2>{isEditing ? '编辑活动' : '添加活动'}</h2>
                <button 
                  type="button" 
                  className="btn btn-cancel" 
                  onClick={resetForm}
                >
                  取消
                </button>
              </div>
              <div className="form-content">
                <div className="form-row">
                  <div className="form-group">
                    <label>活动名称</label>
                    <input
                      type="text"
                      value={newActivity.title}
                      onChange={(e) => setNewActivity({ ...newActivity, title: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>分类</label>
                    <select
                      value={newActivity.category}
                      onChange={(e) => setNewActivity({ ...newActivity, category: e.target.value as HappyActivity['category'] })}
                    >
                      {categoryOptions.map(option => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>能量值 (1-10)</label>
                    <input
                      type="range"
                      min="1"
                      max="10"
                      value={newActivity.energyValue}
                      onChange={(e) => setNewActivity({ ...newActivity, energyValue: parseInt(e.target.value) })}
                    />
                    <span className="energy-value-display">{newActivity.energyValue}</span>
                  </div>
                  <div className="form-group">
                    <label>完成状态</label>
                    <input
                      type="checkbox"
                      checked={newActivity.completed || false}
                      onChange={(e) => setNewActivity({ ...newActivity, completed: e.target.checked })}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>活动备注</label>
                  <textarea
                    value={newActivity.notes}
                    onChange={(e) => setNewActivity({ ...newActivity, notes: e.target.value })}
                    rows={3}
                    placeholder="记录活动感受、心得体会等"
                  />
                </div>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">
                  {isEditing ? '更新活动' : '保存活动'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* 参考库部分 */}
        {showReference && (
          <div className="reference-section">
            <div className="reference-header">
              <h2>能量小事参考库</h2>
              <p>从下方选择感兴趣的活动，添加到您的列表中</p>
            </div>
            
            {/* 参考库过滤和操作栏 */}
            <div className="reference-controls">
              <div className="filter-group">
                <button 
                  className={`filter-btn ${referenceFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setReferenceFilter('all')}
                >
                  全部
                </button>
                {categoryOptions.map(option => (
                  <button 
                    key={option.value}
                    className={`filter-btn ${referenceFilter === option.value ? 'active' : ''}`}
                    onClick={() => setReferenceFilter(option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              
              <div className="selection-controls">
                <button 
                  className="btn btn-sm btn-secondary"
                  onClick={handleSelectAll}
                >
                  {selectedActivities.size === filteredReferenceActivities.length ? '取消全选' : '全选'}
                </button>
                <button 
                  className="btn btn-sm btn-primary"
                  onClick={addFromReference}
                  disabled={selectedActivities.size === 0}
                >
                  添加所选 ({selectedActivities.size})
                </button>
              </div>
            </div>
            
            {/* 参考库活动列表 */}
            <div className="reference-grid">
              {filteredReferenceActivities.map(activity => (
                <div 
                  key={activity.id} 
                  className={`reference-card ${selectedActivities.has(activity.id) ? 'selected' : ''}`}
                >
                  <div className="reference-checkbox">
                    <input
                      type="checkbox"
                      checked={selectedActivities.has(activity.id)}
                      onChange={() => handleActivitySelect(activity.id)}
                    />
                  </div>
                  <div className="reference-content">
                    <div className="reference-title">{activity.title}</div>
                    <div className="reference-meta">
                      <span className="category-badge">
                        {categoryOptions.find(opt => opt.value === activity.category)?.label}
                      </span>
                      <span className="energy-badge">
                        ⚡ {activity.energyValue}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 过滤和活动列表部分 */}
        <div className="activities-section">
          {/* 过滤选项 */}
          <div className="filter-section">
            <div className="filter-group">
              <button 
                className={`filter-btn ${activeFilter === 'all' ? 'active' : ''}`}
                onClick={() => setActiveFilter('all')}
              >
                全部
              </button>
              {categoryOptions.map(option => (
                <button 
                  key={option.value}
                  className={`filter-btn ${activeFilter === option.value ? 'active' : ''}`}
                  onClick={() => setActiveFilter(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {/* 活动列表 */}
          <div className="activities-grid">
            {filteredActivities.map(activity => (
              <div 
                key={activity.id} 
                className={`activity-card ${activity.completed ? 'completed' : ''}`}
              >
                <div className="activity-header">
                  <div className="activity-title-row">
                    <h3>{activity.title}</h3>
                    <div className="activity-completion">
                      <input
                        type="checkbox"
                        checked={activity.completed}
                        onChange={() => toggleCompletion(activity.id)}
                        className="completion-checkbox"
                      />
                    </div>
                  </div>
                  <div className="activity-meta">
                    <span className="category-badge">
                      {categoryOptions.find(opt => opt.value === activity.category)?.label}
                    </span>
                    <span className="energy-badge">
                      ⚡ {activity.energyValue}
                    </span>
                  </div>
                </div>
                
                {activity.notes && (
                  <div className="activity-notes">
                    {activity.notes}
                  </div>
                )}
                
                {activity.completed && activity.completedDate && (
                  <div className="activity-completed-date">
                    完成于: {new Date(activity.completedDate).toLocaleDateString()}
                  </div>
                )}
                
                <div className="activity-footer">
                  <div className="activity-actions">
                    <button 
                      className="btn btn-sm btn-edit" 
                      onClick={() => handleEdit(activity)}
                    >
                      编辑
                    </button>
                    <button 
                      className="btn btn-sm btn-delete" 
                      onClick={() => handleDelete(activity.id)}
                    >
                      删除
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          
          {filteredActivities.length === 0 && (
            <div className="empty-state">
              <h3>暂无活动</h3>
              <p>点击"添加活动"按钮开始记录让你开心的小事吧</p>
            </div>
          )}
        </div>
      </div>
      
      {/* 导入模态框 */}
      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        format={selectedImportFormat}
        onImportComplete={handleImportComplete}
        onImport={handleImport}
        dataType="happyActivities"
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
          happyActivities: '能量小事'
        }}
      />
    </div>
  );
};

export default HappyThingsPage;