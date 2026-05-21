import React, { useState, useEffect } from 'react';
import { CreativeProject } from '../types/index';
import { getData, saveData } from '../services/storageService';
import './CreativeProjectPage.css';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { dataManager } from '../core/data/DataManager';
import { FileFormat } from '../components/import-export/ImportExportButton';

const CreativeProjectPage: React.FC = () => {
  const [projects, setProjects] = useState<CreativeProject[]>([]);
  const [selectedProject, setSelectedProject] = useState<CreativeProject | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [activeFilter, setActiveFilter] = useState<string>('all');
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>(['creativeProjects']);
  const [dataStats, setDataStats] = useState<Record<string, number>>({});

  // 初始化项目数据
  useEffect(() => {
    const initializeProjects = async () => {
      try {
        console.log('初始化创意项目数据');
        const savedProjects = await getData<CreativeProject[]>('creativeProjects', []);
        console.log('加载创意项目数据成功:', savedProjects);
        setProjects(savedProjects);
        updateDataStats(savedProjects);
      } catch (error) {
        console.error('初始化创意项目数据失败:', error);
        window.alert('加载创意项目数据失败，请刷新页面重试');
      }
    };

    initializeProjects();
  }, []);
  
  // 更新数据统计
  const updateDataStats = (projects: CreativeProject[]) => {
    setDataStats({
      creativeProjects: projects.length
    });
  };

  // 保存项目
  const saveProject = async (project: CreativeProject) => {
    try {
      console.log('保存创意项目前的数据:', { project, projects });
      
      // 检查项目ID是否已存在于数组中，来判断是更新还是添加
      const isExistingProject = projects.some(p => p.id === project.id);
      console.log('是否为现有项目:', isExistingProject);
      
      const updatedProjects = isExistingProject 
        ? projects.map(p => p.id === project.id ? project : p)
        : [...projects, project];

      console.log('保存创意项目数据:', { project, updatedProjects });
      await saveData('creativeProjects', updatedProjects);
      console.log('创意项目数据保存成功');
      
      setProjects(updatedProjects);
      updateDataStats(updatedProjects);
      setSelectedProject(null);
      setShowForm(false);
    } catch (error) {
      console.error('保存创意项目失败:', error);
      window.alert('保存创意项目失败，请重试');
    }
  };

  // 删除项目
  const deleteProject = async (id: string) => {
    try {
      if (window.confirm('确定要删除这个创意项目吗？')) {
        const updatedProjects = projects.filter(p => p.id !== id);
        
        console.log('删除创意项目:', { id, updatedProjects });
      await saveData('creativeProjects', updatedProjects);
      console.log('创意项目删除成功');
      
      setProjects(updatedProjects);
      updateDataStats(updatedProjects);
      }
    } catch (error) {
      console.error('删除创意项目失败:', error);
      window.alert('删除创意项目失败，请重试');
    }
  };

  // 打开编辑表单
  const openEditForm = (project: CreativeProject) => {
    setSelectedProject(project);
    setShowForm(true);
  };

  // 打开新建表单
  const openNewForm = () => {
    setSelectedProject(createNewProject());
    setShowForm(true);
  };

  // 创建新项目
  const createNewProject = (): CreativeProject => ({
    id: `project-${Date.now()}`,
    name: '',
    status: 'not-validated',
    confidenceLevel: 'medium',
    targetAudience: '',
    solution: '',
    validationMethod: 'survey',
    result: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    tags: []
  });

  // 更新项目字段
  const updateProjectField = (field: keyof CreativeProject, value: any) => {
    if (selectedProject) {
      setSelectedProject(prev => {
        if (!prev) return null;
        return {
          ...prev,
          [field]: value,
          updatedAt: Date.now()
        };
      });
    }
  };

  // 更新标签
  const updateTags = (tags: string[]) => {
    updateProjectField('tags', tags);
  };

  // 添加标签
  const addTag = (tag: string) => {
    if (tag && selectedProject && !selectedProject.tags.includes(tag)) {
      updateTags([...selectedProject.tags, tag]);
    }
  };

  // 删除标签
  const removeTag = (tag: string) => {
    if (selectedProject) {
      updateTags(selectedProject.tags.filter(t => t !== tag));
    }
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
    console.log('创意项目数据导入完成:', result);
    // 刷新数据
    try {
      const savedProjects = await getData<CreativeProject[]>('creativeProjects', []);
      setProjects(savedProjects);
      updateDataStats(savedProjects);
    } catch (error) {
      console.error('刷新创意项目数据失败:', error);
    }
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

  // 过滤项目
  const filteredProjects = projects.filter(project => {
    if (activeFilter === 'all') return true;
    return project.status === activeFilter;
  });

  return (
    <div className="creative-project-page">
      <div className="page-header">
        <h1>创意验证日志</h1>
        <p>验证创意想法的可行性，跟踪验证过程和结果</p>
        <div className="header-actions">
          <button 
            className="btn btn-primary" 
            onClick={openNewForm}
          >
            新建创意项目
          </button>
          <ImportExportButton
            operations={['import', 'export']}
            formats={['json', 'csv', 'excel']}
            onImport={handleImportClick}
            onExport={handleExportClick}
            buttonText="创意项目管理"
            className=""
          />
        </div>
      </div>

      <div className="page-content">
        {/* 过滤控件 */}
        <div className="filter-controls">
          <button 
            className={`filter-btn ${activeFilter === 'all' ? 'active' : ''}`}
            onClick={() => setActiveFilter('all')}
          >
            全部
          </button>
          <button 
            className={`filter-btn ${activeFilter === 'validated' ? 'active' : ''}`}
            onClick={() => setActiveFilter('validated')}
          >
            已验证
          </button>
          <button 
            className={`filter-btn ${activeFilter === 'testing' ? 'active' : ''}`}
            onClick={() => setActiveFilter('testing')}
          >
            测试中
          </button>
          <button 
            className={`filter-btn ${activeFilter === 'not-validated' ? 'active' : ''}`}
            onClick={() => setActiveFilter('not-validated')}
          >
            未验证
          </button>
          <button 
            className={`filter-btn ${activeFilter === 'backlog' ? 'active' : ''}`}
            onClick={() => setActiveFilter('backlog')}
          >
            待办
          </button>
        </div>

        {/* 项目列表 */}
        <div className="project-list">
          {filteredProjects.length === 0 ? (
            <div className="empty-state">
              <h3>暂无创意项目</h3>
              <p>点击右上角按钮开始创建第一个创意项目</p>
            </div>
          ) : (
            filteredProjects.map(project => (
              <div 
                key={project.id} 
                className={`project-card ${project.status}`}
              >
                <div className="project-header">
                  <h3>{project.name}</h3>
                  <div className="project-meta">
                    <span className={`status-badge ${project.status}`}>
                      {project.status === 'validated' && '已验证'}
                      {project.status === 'testing' && '测试中'}
                      {project.status === 'not-validated' && '未验证'}
                      {project.status === 'backlog' && '待办'}
                    </span>
                    <span className={`confidence-badge ${project.confidenceLevel}`}>
                      信心: {project.confidenceLevel === 'high' && '高'}
                      {project.confidenceLevel === 'medium' && '中'}
                      {project.confidenceLevel === 'low' && '低'}
                    </span>
                  </div>
                </div>
                
                <div className="project-content">
                  <p className="target-audience">
                    <strong>目标受众:</strong> {project.targetAudience}
                  </p>
                  <p className="solution">
                    <strong>解决方案:</strong> {project.solution.substring(0, 100)}{project.solution.length > 100 ? '...' : ''}
                  </p>
                  <p className="validation-method">
                    <strong>验证方法:</strong> {project.validationMethod}
                  </p>
                  {project.result && (
                    <p className="result">
                      <strong>验证结果:</strong> {project.result.substring(0, 100)}{project.result.length > 100 ? '...' : ''}
                    </p>
                  )}
                </div>
                
                <div className="project-tags">
                  {project.tags.map(tag => (
                    <span key={tag} className="tag">{tag}</span>
                  ))}
                </div>
                
                <div className="project-actions">
                  <button 
                    className="btn btn-secondary" 
                    onClick={() => openEditForm(project)}
                  >
                    编辑
                  </button>
                  <button 
                    className="btn btn-danger" 
                    onClick={() => deleteProject(project.id)}
                  >
                    删除
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 项目表单 */}
      {showForm && (
        <div className="project-form-modal">
          <div className="modal-content">
            <div className="form-header">
              <h2>{selectedProject ? '编辑创意项目' : '新建创意项目'}</h2>
              <button 
                className="close-btn" 
                onClick={() => setShowForm(false)}
              >
                ×
              </button>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              if (selectedProject) {
                saveProject(selectedProject);
              }
            }}>
              <div className="form-content">
                <div className="form-group">
                  <label htmlFor="name">创意名称</label>
                  <input 
                    type="text" 
                    id="name" 
                    value={selectedProject?.name || ''}
                    onChange={(e) => updateProjectField('name', e.target.value)}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="targetAudience">目标受众</label>
                  <input 
                    type="text" 
                    id="targetAudience" 
                    value={selectedProject?.targetAudience || ''}
                    onChange={(e) => updateProjectField('targetAudience', e.target.value)}
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="solution">解决方案</label>
                  <textarea 
                    id="solution" 
                    value={selectedProject?.solution || ''}
                    onChange={(e) => updateProjectField('solution', e.target.value)}
                    rows={4}
                    required
                  />
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="status">状态</label>
                    <select 
                      id="status" 
                      value={selectedProject?.status || 'not-validated'}
                      onChange={(e) => updateProjectField('status', e.target.value as CreativeProject['status'])}
                    >
                      <option value="validated">已验证</option>
                      <option value="testing">测试中</option>
                      <option value="not-validated">未验证</option>
                      <option value="backlog">待办</option>
                    </select>
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="confidenceLevel">信心水平</label>
                    <select 
                      id="confidenceLevel" 
                      value={selectedProject?.confidenceLevel || 'medium'}
                      onChange={(e) => updateProjectField('confidenceLevel', e.target.value as CreativeProject['confidenceLevel'])}
                    >
                      <option value="high">高</option>
                      <option value="medium">中</option>
                      <option value="low">低</option>
                    </select>
                  </div>
                </div>
                
                <div className="form-group">
                  <label htmlFor="validationMethod">验证方法</label>
                  <select 
                    id="validationMethod" 
                    value={selectedProject?.validationMethod || 'survey'}
                    onChange={(e) => updateProjectField('validationMethod', e.target.value as CreativeProject['validationMethod'])}
                  >
                    <option value="pre-sale">预售</option>
                    <option value="survey">调查问卷</option>
                    <option value="prototype">原型测试</option>
                    <option value="customer-interview">用户访谈</option>
                  </select>
                </div>
                
                <div className="form-group">
                  <label htmlFor="result">验证结果</label>
                  <textarea 
                    id="result" 
                    value={selectedProject?.result || ''}
                    onChange={(e) => updateProjectField('result', e.target.value)}
                    rows={4}
                  />
                </div>
                
                <div className="form-group">
                  <label>标签</label>
                  <div className="tags-section">
                    <div className="tags-list">
                      {selectedProject?.tags.map(tag => (
                        <span key={tag} className="tag-item">
                          {tag}
                          <button 
                            type="button" 
                            className="remove-tag" 
                            onClick={() => removeTag(tag)}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="add-tag-section">
                      <input 
                        type="text" 
                        className="tag-input" 
                        placeholder="添加标签" 
                        onKeyPress={(e) => {
                          if (e.key === 'Enter') {
                            addTag(e.currentTarget.value);
                            e.currentTarget.value = '';
                          }
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="form-actions">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setShowForm(false)}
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
          creativeProjects: '创意项目数据'
        }}
      />
    </div>
  );
};

export default CreativeProjectPage;