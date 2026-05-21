import React, { useState, useEffect } from 'react';
import { CreativeIdea } from '../types/index';
import { getData, saveData } from '../services/storageService';
import { callQwenModel } from '../services/AIService';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { dataManager } from '../core/data/DataManager';
import { FileFormat } from '../components/import-export/ImportExportButton';

export const CreativeIdeaPage: React.FC = () => {
  const [ideas, setIdeas] = useState<CreativeIdea[]>([]);
  const [newIdea, setNewIdea] = useState<Partial<CreativeIdea>>({
    title: '',
    description: '',
    status: 'not-started',
    priority: 'medium',
    domain: 'personal',
    implementationPlan: '',
    goals: [],
    tags: []
  });
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>(['creativeIdeas']);
  const [dataStats, setDataStats] = useState<Record<string, number>>({});

  // 加载创意数据
  useEffect(() => {
    const loadIdeas = async () => {
      const savedIdeas = await getData<CreativeIdea[]>('creativeIdeas', []);
      setIdeas(savedIdeas);
      updateDataStats(savedIdeas);
    };
    
    loadIdeas();
  }, []);
  
  // 更新数据统计
  const updateDataStats = (ideas: CreativeIdea[]) => {
    setDataStats({
      creativeIdeas: ideas.length
    });
  };

  // 保存创意数据
  const saveIdeas = async (updatedIdeas: CreativeIdea[]) => {
    await saveData('creativeIdeas', updatedIdeas);
    setIdeas(updatedIdeas);
    updateDataStats(updatedIdeas);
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
  const handleImportComplete = (result: any) => {
    console.log('创意数据导入完成:', result);
    // 刷新数据
    const loadIdeas = async () => {
      const savedIdeas = await getData<CreativeIdea[]>('creativeIdeas', []);
      setIdeas(savedIdeas);
      updateDataStats(savedIdeas);
    };
    loadIdeas();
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

  // 处理表单提交
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newIdea.title) return;

    const ideaToSave: CreativeIdea = {
      id: editingId || Date.now().toString(),
      title: newIdea.title,
      description: newIdea.description || '',
      createdAt: editingId ? ideas.find(i => i.id === editingId)?.createdAt || Date.now() : Date.now(),
      updatedAt: Date.now(),
      status: newIdea.status as CreativeIdea['status'],
      priority: newIdea.priority as CreativeIdea['priority'],
      domain: newIdea.domain as CreativeIdea['domain'],
      implementationPlan: newIdea.implementationPlan || '',
      goals: newIdea.goals || [],
      tags: newIdea.tags || []
    };

    let updatedIdeas;
    if (editingId) {
      updatedIdeas = ideas.map(idea => idea.id === editingId ? ideaToSave : idea);
    } else {
      updatedIdeas = [...ideas, ideaToSave];
    }

    await saveIdeas(updatedIdeas);
    resetForm();
  };

  // 重置表单
  const resetForm = () => {
    setNewIdea({
      title: '',
      description: '',
      status: 'not-started',
      priority: 'medium',
      domain: 'personal',
      implementationPlan: '',
      goals: [],
      tags: []
    });
    setIsEditing(false);
    setEditingId('');
    setShowForm(false);
  };

  // 编辑创意
  const handleEdit = (idea: CreativeIdea) => {
    setNewIdea(idea);
    setIsEditing(true);
    setEditingId(idea.id);
    setShowForm(true);
  };

  // 删除创意
  const handleDelete = async (id: string) => {
    const updatedIdeas = ideas.filter(idea => idea.id !== id);
    await saveIdeas(updatedIdeas);
  };

  // AI生成创意
  const generateIdeaWithAI = async () => {
    try {
      const prompt = `请生成5个创意灵感，每个创意包含标题、描述、领域和实现建议。格式要求：每个创意用---分隔，包含title:、description:、domain:、implementationPlan:等字段。`;
      const response = await callQwenModel(prompt, 'creative-partner');
      
      const ideasText = response;
      const newIdeas = ideasText.split('---')
          .map(ideaText => {
            const titleMatch = ideaText.match(/title: (.*)/i);
            const descriptionMatch = ideaText.match(/description: (.*)/i);
            const domainMatch = ideaText.match(/domain: (.*)/i);
            const planMatch = ideaText.match(/implementationPlan: (.*)/i);
            
            if (titleMatch) {
              return {
                id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
                title: titleMatch[1].trim(),
                description: descriptionMatch?.[1]?.trim() || '',
                createdAt: Date.now(),
                updatedAt: Date.now(),
                status: 'not-started' as CreativeIdea['status'],
                priority: 'medium' as CreativeIdea['priority'],
                domain: (domainMatch?.[1]?.trim() || 'personal') as CreativeIdea['domain'],
                implementationPlan: planMatch?.[1]?.trim() || '',
                goals: [],
                tags: []
              };
            }
            return null;
          })
          .filter((idea): idea is CreativeIdea => idea !== null);
        
        const updatedIdeas = [...ideas, ...newIdeas];
        await saveIdeas(updatedIdeas);
    } catch (error) {
      console.error('生成创意失败:', error);
    }
  };

  return (
    <div className="creative-idea-page">
      <div className="page-header">
        <h1>创意灵感集中营</h1>
        <p>记录和管理你的创意灵感，让灵感转化为行动</p>
        <div className="header-actions">
          <button 
            className="btn btn-primary" 
            onClick={() => setShowForm(true)}
          >
            添加创意
          </button>
          <button 
            className="btn btn-secondary" 
            onClick={generateIdeaWithAI}
          >
            AI生成创意
          </button>
          <ImportExportButton
            operations={['import', 'export']}
            formats={['json', 'csv', 'excel']}
            onImport={handleImportClick}
            onExport={handleExportClick}
            buttonText="创意数据管理"
            className=""
          />
        </div>
      </div>

      <div className="page-content">
        {showForm && (
          <div className="form-section">
            <form onSubmit={handleSubmit} className="creative-idea-form">
              <div className="form-header">
                <h2>{isEditing ? '编辑创意' : '添加创意'}</h2>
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
                    <label>标题</label>
                    <input
                      type="text"
                      value={newIdea.title}
                      onChange={(e) => setNewIdea({ ...newIdea, title: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>状态</label>
                    <select
                      value={newIdea.status}
                      onChange={(e) => setNewIdea({ ...newIdea, status: e.target.value as CreativeIdea['status'] })}
                    >
                      <option value="not-started">未开始</option>
                      <option value="in-progress">进行中</option>
                      <option value="completed">已完成</option>
                      <option value="archived">已归档</option>
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>优先级</label>
                    <select
                      value={newIdea.priority}
                      onChange={(e) => setNewIdea({ ...newIdea, priority: e.target.value as CreativeIdea['priority'] })}
                    >
                      <option value="low">低</option>
                      <option value="medium">中</option>
                      <option value="high">高</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>领域</label>
                    <select
                      value={newIdea.domain}
                      onChange={(e) => setNewIdea({ ...newIdea, domain: e.target.value as CreativeIdea['domain'] })}
                    >
                      <option value="business">商业</option>
                      <option value="hobby">爱好</option>
                      <option value="family">家庭</option>
                      <option value="personal">个人</option>
                      <option value="finance">财务</option>
                      <option value="other">其他</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label>描述</label>
                  <textarea
                    value={newIdea.description}
                    onChange={(e) => setNewIdea({ ...newIdea, description: e.target.value })}
                    rows={3}
                  />
                </div>
                <div className="form-group">
                  <label>实施计划</label>
                  <textarea
                    value={newIdea.implementationPlan}
                    onChange={(e) => setNewIdea({ ...newIdea, implementationPlan: e.target.value })}
                    rows={4}
                  />
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>目标（用逗号分隔）</label>
                    <input
                      type="text"
                      placeholder="例如：增加收入, 学习新技能"
                      onChange={(e) => setNewIdea({ ...newIdea, goals: e.target.value.split(',').map(g => g.trim()).filter(Boolean) })}
                    />
                  </div>
                  <div className="form-group">
                    <label>标签（用逗号分隔）</label>
                    <input
                      type="text"
                      placeholder="例如：创意, 创业, 技术"
                      onChange={(e) => setNewIdea({ ...newIdea, tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean) })}
                    />
                  </div>
                </div>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">
                  {isEditing ? '更新创意' : '保存创意'}
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="ideas-section">
          <h2>创意列表</h2>
          <div className="ideas-grid">
            {ideas.map(idea => (
              <div key={idea.id} className="idea-card">
                <div className="idea-header">
                  <h3>{idea.title}</h3>
                  <div className="idea-meta">
                    <span className={`status-badge ${idea.status}`}>
                      {idea.status === 'not-started' && '未开始'}
                      {idea.status === 'in-progress' && '进行中'}
                      {idea.status === 'completed' && '已完成'}
                      {idea.status === 'archived' && '已归档'}
                    </span>
                    <span className={`priority-badge ${idea.priority}`}>
                      {idea.priority === 'high' && '高'}
                      {idea.priority === 'medium' && '中'}
                      {idea.priority === 'low' && '低'}
                    </span>
                    <span className="domain-badge">{idea.domain}</span>
                  </div>
                </div>
                <div className="idea-description">
                  {idea.description}
                </div>
                <div className="idea-tags">
                  {idea.tags.map(tag => (
                    <span key={tag} className="tag">{tag}</span>
                  ))}
                </div>
                <div className="idea-footer">
                  <div className="idea-date">
                    创建于: {new Date(idea.createdAt).toLocaleDateString()}
                  </div>
                  <div className="idea-actions">
                    <button 
                      className="btn btn-sm btn-edit" 
                      onClick={() => handleEdit(idea)}
                    >
                      编辑
                    </button>
                    <button 
                      className="btn btn-sm btn-delete" 
                      onClick={() => handleDelete(idea.id)}
                    >
                      删除
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {ideas.length === 0 && (
            <div className="empty-state">
              <h3>暂无创意</h3>
              <p>点击"添加创意"按钮开始记录你的灵感</p>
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
        dataType="creative"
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
          creativeIdeas: '创意灵感数据'
        }}
      />
    </div>
  );
};

export default CreativeIdeaPage;