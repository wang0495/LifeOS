import React, { useState, useEffect } from 'react';
import './LifeMapUI.css';
import { getLocalStorageItem, setLocalStorageItem } from '../services/storageService';

interface LifeEvent {
  id: string;
  title: string;
  description: string;
  date: number;
  category: 'personal' | 'career' | 'health' | 'relationship' | 'education' | 'travel';
  importance: 1 | 2 | 3 | 4 | 5;
  status: 'completed' | 'in-progress' | 'planned' | 'cancelled';
  location?: string;
  people?: string[];
  tags: string[];
  memories: string[];
  photos: string[];
  emotions: string[];
  lessons: string[];
}

interface LifeMap {
  events: LifeEvent[];
  categories: Record<string, {
    name: string;
    color: string;
    icon: string;
    count: number;
  }>;
  timeline: {
    startYear: number;
    endYear: number;
    currentYear: number;
  };
}

const LifeMapUI: React.FC = () => {
  const [lifeMap, setLifeMap] = useState<LifeMap>({
    events: [],
    categories: {
      personal: { name: '个人成长', color: '#3b82f6', icon: '🌱', count: 0 },
      career: { name: '职业发展', color: '#10b981', icon: '💼', count: 0 },
      health: { name: '健康生活', color: '#ef4444', icon: '💪', count: 0 },
      relationship: { name: '人际关系', color: '#f59e0b', icon: '👥', count: 0 },
      education: { name: '学习成长', color: '#8b5cf6', icon: '📚', count: 0 },
      travel: { name: '旅行探索', color: '#06b6d4', icon: '✈️', count: 0 }
    },
    timeline: {
      startYear: 2020,
      endYear: 2030,
      currentYear: new Date().getFullYear()
    }
  });
  
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedEvent, setSelectedEvent] = useState<LifeEvent | null>(null);
  const [viewMode, setViewMode] = useState<'timeline' | 'category' | 'map'>('timeline');
  const [showForm, setShowForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<LifeEvent | null>(null);

  // 提前定义saveEventsToStorage函数，避免在useEffect中引用未初始化的函数
  const saveEventsToStorage = (events: LifeEvent[]) => {
    try {
      setLocalStorageItem('lifeMapEvents', events);
    } catch (error) {
      console.error('Error saving events to localStorage:', error);
    }
  };

  useEffect(() => {
    loadLifeEvents();
  }, []);

  // 添加事件监听器以响应PageAIAssistant的自定义事件
  useEffect(() => {
    // 定义事件处理函数
    const handleCreateNewMilestone = () => {
      setShowForm(true);
      setEditingEvent(null);
    };
    
    const handleViewLifeGoals = () => {
      // 切换到分类视图并筛选目标相关事件
      setViewMode('category');
      setSelectedCategory('all');
    };
    
    const handleViewLifeTimeline = () => {
      // 切换到时间线视图
      setViewMode('timeline');
      setSelectedCategory('all');
    };
    
    const handleAddLifeReflection = () => {
      // 创建一个新的反思事件
      const today = new Date();
      const newReflectionEvent: LifeEvent = {
        id: Date.now().toString(),
        title: '生活反思',
        description: '记录今日所思所想',
        date: today.getTime(),
        category: 'personal',
        importance: 3,
        status: 'completed',
        tags: ['反思', '个人成长'],
        memories: [],
        photos: [],
        emotions: [],
        lessons: []
      };
      
      const updatedEvents = [...lifeMap.events, newReflectionEvent];
      setLifeMap(prev => ({
        ...prev,
        events: updatedEvents
      }));
      
      saveEventsToStorage(updatedEvents);
      setSelectedEvent(newReflectionEvent);
    };
    
    // 添加事件监听器
    window.addEventListener('createNewMilestone', handleCreateNewMilestone);
    window.addEventListener('viewLifeGoals', handleViewLifeGoals);
    window.addEventListener('viewLifeTimeline', handleViewLifeTimeline);
    window.addEventListener('addLifeReflection', handleAddLifeReflection);
    
    // 清理函数：移除事件监听器
    return () => {
      window.removeEventListener('createNewMilestone', handleCreateNewMilestone);
      window.removeEventListener('viewLifeGoals', handleViewLifeGoals);
      window.removeEventListener('viewLifeTimeline', handleViewLifeTimeline);
      window.removeEventListener('addLifeReflection', handleAddLifeReflection);
    };
  }, [lifeMap.events]); // 移除saveEventsToStorage依赖，因为它现在在组件内部定义

  const loadLifeEvents = () => {
    // 尝试从localStorage加载事件数据
    const storedEvents = getLocalStorageItem<LifeEvent[]>('lifeMapEvents', []);
    
    setLifeMap(prev => ({
      ...prev,
      events: storedEvents
    }));
  };

  const handleCreateEvent = (eventData: Omit<LifeEvent, 'id'>) => {
    const newEvent: LifeEvent = {
      ...eventData,
      id: Date.now().toString()
    };
    
    const updatedEvents = [...lifeMap.events, newEvent];
    setLifeMap(prev => ({
      ...prev,
      events: updatedEvents
    }));
    
    // 保存到localStorage
    saveEventsToStorage(updatedEvents);
    setShowForm(false);
  };

  const handleUpdateEvent = (updatedEvent: LifeEvent) => {
    const updatedEvents = lifeMap.events.map(event => 
      event.id === updatedEvent.id ? updatedEvent : event
    );
    
    setLifeMap(prev => ({
      ...prev,
      events: updatedEvents
    }));
    
    // 保存到localStorage
    saveEventsToStorage(updatedEvents);
    setEditingEvent(null);
    setSelectedEvent(null);
  };

  const handleDeleteEvent = (id: string) => {
    const updatedEvents = lifeMap.events.filter(event => event.id !== id);
    
    setLifeMap(prev => ({
      ...prev,
      events: updatedEvents
    }));
    
    // 从localStorage中删除
    saveEventsToStorage(updatedEvents);
    setSelectedEvent(null);
  };

  const filteredEvents = selectedCategory === 'all' 
    ? lifeMap.events 
    : lifeMap.events.filter(event => event.category === selectedCategory);

  const sortedEvents = [...filteredEvents].sort((a, b) => a.date - b.date);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return '#10b981';
      case 'in-progress': return '#f59e0b';
      case 'planned': return '#3b82f6';
      case 'cancelled': return '#ef4444';
      default: return '#6b7280';
    }
  };

  const getImportanceStars = (importance: number) => {
    return '★'.repeat(importance) + '☆'.repeat(5 - importance);
  };

  const renderTimeline = () => {
    return (
      <div className="timeline-container">
        <div className="timeline-line"></div>
        {sortedEvents.map((event, index) => {
          const isLeft = index % 2 === 0;
          const category = lifeMap.categories[event.category];
          
          return (
            <div key={event.id} className={`timeline-item ${isLeft ? 'left' : 'right'}`}>
              <div className="timeline-dot" style={{ backgroundColor: category.color }}></div>
              <div className="timeline-content">
                <div className="event-card">
                  <div className="event-header">
                    <div className="event-title-section">
                      <h3>{event.title}</h3>
                      <div className="event-meta">
                        <span className="event-date">
                          {new Date(event.date).toLocaleDateString()}
                        </span>
                        <span className="event-importance">
                          {getImportanceStars(event.importance)}
                        </span>
                      </div>
                    </div>
                    <div className="event-category" style={{ backgroundColor: category.color }}>
                      <span className="category-icon">{category.icon}</span>
                      <span>{category.name}</span>
                    </div>
                  </div>
                  
                  <p className="event-description">{event.description}</p>
                  
                  <div className="event-details">
                    {event.location && (
                      <div className="detail-item">
                        <span className="detail-icon">📍</span>
                        <span>{event.location}</span>
                      </div>
                    )}
                    
                    {event.people && event.people.length > 0 && (
                      <div className="detail-item">
                        <span className="detail-icon">👥</span>
                        <span>{event.people.join(', ')}</span>
                      </div>
                    )}
                    
                    <div className="detail-item">
                      <span className="detail-icon">🎯</span>
                      <span className="status-badge" style={{ color: getStatusColor(event.status) }}>
                        {event.status === 'completed' ? '已完成' : 
                         event.status === 'in-progress' ? '进行中' :
                         event.status === 'planned' ? '计划中' : '已取消'}
                      </span>
                    </div>
                  </div>
                  
                  {event.tags.length > 0 && (
                    <div className="event-tags">
                      {event.tags.map(tag => (
                        <span key={tag} className="tag">{tag}</span>
                      ))}
                    </div>
                  )}
                  
                  <div className="event-actions">
                    <button 
                      className="view-btn"
                      onClick={() => setSelectedEvent(event)}
                    >
                      📖 查看详情
                    </button>
                    <button 
                      className="edit-btn"
                      onClick={() => setEditingEvent(event)}
                    >
                      ✏️ 编辑
                    </button>
                    <button 
                      className="delete-btn"
                      onClick={() => handleDeleteEvent(event.id)}
                      title="删除事件"
                    >
                      🗑️ 删除
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderCategoryView = () => {
    return (
      <div className="category-view">
        <div className="category-grid">
          {Object.entries(lifeMap.categories).map(([key, category]) => {
            const categoryEvents = lifeMap.events.filter(event => event.category === key);
            const completedCount = categoryEvents.filter(event => event.status === 'completed').length;
            
            return (
              <div key={key} className="category-card" style={{ borderColor: category.color }}>
                <div className="category-header">
                  <div className="category-icon-large">{category.icon}</div>
                  <h3>{category.name}</h3>
                  <div className="category-stats">
                    {completedCount}/{categoryEvents.length} 完成
                  </div>
                </div>
                
                <div className="category-progress">
                  <div 
                    className="progress-bar"
                    style={{ 
                      width: `${categoryEvents.length > 0 ? (completedCount / categoryEvents.length) * 100 : 0}%`,
                      backgroundColor: category.color 
                    }}
                  ></div>
                </div>
                
                <div className="category-events">
                  {categoryEvents.slice(0, 3).map(event => (
                    <div key={event.id} className="mini-event">
                      <span className="mini-event-title">{event.title}</span>
                      <span className="mini-event-status" style={{ color: getStatusColor(event.status) }}>
                        {event.status === 'completed' ? '✅' : 
                         event.status === 'in-progress' ? '⏳' : '📅'}
                      </span>
                    </div>
                  ))}
                  {categoryEvents.length > 3 && (
                    <div className="more-events">
                      还有 {categoryEvents.length - 3} 个事件...
                    </div>
                  )}
                </div>
                
                <button 
                  className="category-btn"
                  style={{ backgroundColor: category.color }}
                  onClick={() => setSelectedCategory(key)}
                >
                  查看全部
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="life-map-container">
      <div className="life-map-header">
        <h2>🗺️ 人生地图</h2>
        <p>记录人生中的重要时刻，绘制属于你的生命轨迹</p>
      </div>

      <div className="life-map-controls">
        <div className="view-mode-selector">
          <button 
            className={`mode-btn ${viewMode === 'timeline' ? 'active' : ''}`}
            onClick={() => setViewMode('timeline')}
          >
            📅 时间线
          </button>
          <button 
            className={`mode-btn ${viewMode === 'category' ? 'active' : ''}`}
            onClick={() => setViewMode('category')}
          >
            🏷️ 分类视图
          </button>
          <button 
            className={`mode-btn ${viewMode === 'map' ? 'active' : ''}`}
            onClick={() => setViewMode('map')}
          >
            🌍 地图视图
          </button>
        </div>
        
        <button 
          className="add-event-btn"
          onClick={() => setShowForm(true)}
        >
          ➕ 添加事件
        </button>
      </div>

      <div className="category-filter">
        <button 
          className={`filter-btn ${selectedCategory === 'all' ? 'active' : ''}`}
          onClick={() => setSelectedCategory('all')}
        >
          全部
        </button>
        {Object.entries(lifeMap.categories).map(([key, category]) => (
          <button 
            key={key}
            className={`filter-btn ${selectedCategory === key ? 'active' : ''}`}
            onClick={() => setSelectedCategory(key)}
            style={{ borderColor: category.color }}
          >
            <span className="filter-icon">{category.icon}</span>
            {category.name}
          </button>
        ))}
      </div>

      <div className="life-map-content">
        {viewMode === 'timeline' && renderTimeline()}
        {viewMode === 'category' && renderCategoryView()}
        {viewMode === 'map' && (
          <div className="map-view">
            <div className="map-placeholder">
              <div className="map-icon">🌍</div>
              <h3>地图视图</h3>
              <p>在地图上显示你的人生事件</p>
              <p>（此功能需要地图API集成）</p>
            </div>
          </div>
        )}
      </div>

      {selectedEvent && (
        <div className="modal-overlay">
          <div className="modal-content">
            <EventDetail 
              event={selectedEvent} 
              category={lifeMap.categories[selectedEvent.category]}
              onClose={() => setSelectedEvent(null)}
              onEdit={() => setEditingEvent(selectedEvent)}
              onDelete={() => handleDeleteEvent(selectedEvent.id)}
            />
          </div>
        </div>
      )}

      {showForm && (
        <div className="modal-overlay">
          <div className="modal-content">
            <EventForm
              onSubmit={handleCreateEvent}
              onCancel={() => setShowForm(false)}
            />
          </div>
        </div>
      )}

      {editingEvent && (
        <div className="modal-overlay">
          <div className="modal-content">
            <EventForm
              initialData={editingEvent}
              onSubmit={handleUpdateEvent}
              onCancel={() => setEditingEvent(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
};

interface EventDetailProps {
  event: LifeEvent;
  category: { name: string; color: string; icon: string };
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

const EventDetail: React.FC<EventDetailProps> = ({ event, category, onClose, onEdit, onDelete }) => {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return '#10b981';
      case 'in-progress': return '#f59e0b';
      case 'planned': return '#3b82f6';
      case 'cancelled': return '#ef4444';
      default: return '#6b7280';
    }
  };

  return (
    <div className="event-detail">
      <div className="detail-header">
        <div className="detail-title-section">
          <div className="detail-category" style={{ backgroundColor: category.color }}>
            <span className="category-icon">{category.icon}</span>
            <span>{category.name}</span>
          </div>
          <h2>{event.title}</h2>
        </div>
        <button className="close-btn" onClick={onClose}>✕</button>
      </div>

      <div className="detail-content">
        <div className="detail-section">
          <h3>📖 描述</h3>
          <p>{event.description}</p>
        </div>

        <div className="detail-grid">
          <div className="detail-item">
            <span className="detail-label">📅 日期:</span>
            <span>{new Date(event.date).toLocaleDateString()}</span>
          </div>
          
          {event.location && (
            <div className="detail-item">
              <span className="detail-label">📍 地点:</span>
              <span>{event.location}</span>
            </div>
          )}
          
          <div className="detail-item">
            <span className="detail-label">⭐ 重要性:</span>
            <span>{'★'.repeat(event.importance)}</span>
          </div>
          
          <div className="detail-item">
            <span className="detail-label">🎯 状态:</span>
            <span className="status-badge" style={{ color: getStatusColor(event.status) }}>
              {event.status === 'completed' ? '已完成' : 
               event.status === 'in-progress' ? '进行中' :
               event.status === 'planned' ? '计划中' : '已取消'}
            </span>
          </div>
        </div>

        {event.people && event.people.length > 0 && (
          <div className="detail-section">
            <h3>👥 相关人物</h3>
            <div className="people-list">
              {event.people.map(person => (
                <span key={person} className="person-tag">{person}</span>
              ))}
            </div>
          </div>
        )}

        {event.tags.length > 0 && (
          <div className="detail-section">
            <h3>🏷️ 标签</h3>
            <div className="tag-list">
              {event.tags.map(tag => (
                <span key={tag} className="tag">{tag}</span>
              ))}
            </div>
          </div>
        )}

        {event.memories.length > 0 && (
          <div className="detail-section">
            <h3>💭 回忆</h3>
            <ul className="memories-list">
              {event.memories.map((memory, index) => (
                <li key={index}>{memory}</li>
              ))}
            </ul>
          </div>
        )}

        {event.emotions.length > 0 && (
          <div className="detail-section">
            <h3>😊 情感体验</h3>
            <div className="emotions-list">
              {event.emotions.map(emotion => (
                <span key={emotion} className="emotion-tag">{emotion}</span>
              ))}
            </div>
          </div>
        )}

        {event.lessons.length > 0 && (
          <div className="detail-section">
            <h3>📖 经验教训</h3>
            <ul className="lessons-list">
              {event.lessons.map((lesson, index) => (
                <li key={index}>{lesson}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="detail-actions">
        <button className="edit-btn" onClick={onEdit}>
          ✏️ 编辑
        </button>
        <button className="delete-btn" onClick={onDelete}>
          🗑️ 删除
        </button>
      </div>
    </div>
  );
};

interface EventFormProps {
  initialData?: LifeEvent | null;
  onSubmit: (event: any) => void;
  onCancel: () => void;
}

const EventForm: React.FC<EventFormProps> = ({ initialData, onSubmit, onCancel }) => {
  const [formData, setFormData] = useState({
    title: initialData?.title || '',
    description: initialData?.description || '',
    date: initialData?.date ? new Date(initialData.date).toISOString().split('T')[0] : '',
    category: initialData?.category || 'personal' as const,
    importance: initialData?.importance || 3,
    status: initialData?.status || 'planned' as const,
    location: initialData?.location || '',
    people: initialData?.people?.join(', ') || '',
    tags: initialData?.tags?.join(', ') || '',
    memories: initialData?.memories?.join('\n') || '',
    emotions: initialData?.emotions?.join(', ') || '',
    lessons: initialData?.lessons?.join('\n') || ''
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const submissionData = {
      ...formData,
      date: new Date(formData.date).getTime(),
      people: formData.people.split(',').map(p => p.trim()).filter(Boolean),
      tags: formData.tags.split(',').map(t => t.trim()).filter(Boolean),
      memories: formData.memories.split('\n').filter(Boolean),
      emotions: formData.emotions.split(',').map(e => e.trim()).filter(Boolean),
      lessons: formData.lessons.split('\n').filter(Boolean)
    };
    
    onSubmit(submissionData);
  };

  return (
    <form onSubmit={handleSubmit} className="event-form">
      <div className="form-header">
        <h3>{initialData ? '编辑事件' : '添加人生事件'}</h3>
      </div>
      
      <div className="form-content">
        <div className="form-group">
          <label>事件标题 *</label>
          <input
            type="text"
            value={formData.title}
            onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
            placeholder="事件的标题"
            required
            className="form-input"
          />
        </div>
        
        <div className="form-group">
          <label>详细描述</label>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
            placeholder="详细描述这个事件..."
            rows={3}
            className="form-textarea"
          />
        </div>
        
        <div className="form-row">
          <div className="form-group">
            <label>日期 *</label>
            <input
              type="date"
              value={formData.date}
              onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
              required
              className="form-input"
            />
          </div>
          
          <div className="form-group">
            <label>分类</label>
            <select
              value={formData.category}
              onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value as any }))}
              className="form-select"
            >
              <option value="personal">个人成长</option>
              <option value="career">职业发展</option>
              <option value="health">健康生活</option>
              <option value="relationship">人际关系</option>
              <option value="education">学习成长</option>
              <option value="travel">旅行探索</option>
            </select>
          </div>
        </div>
        
        <div className="form-row">
          <div className="form-group">
            <label>重要性 (1-5星)</label>
            <select
              value={formData.importance}
              onChange={(e) => setFormData(prev => ({ ...prev, importance: parseInt(e.target.value) as any }))}
              className="form-select"
            >
              <option value={1}>⭐</option>
              <option value={2}>⭐⭐</option>
              <option value={3}>⭐⭐⭐</option>
              <option value={4}>⭐⭐⭐⭐</option>
              <option value={5}>⭐⭐⭐⭐⭐</option>
            </select>
          </div>
          
          <div className="form-group">
            <label>状态</label>
            <select
              value={formData.status}
              onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as any }))}
              className="form-select"
            >
              <option value="planned">计划中</option>
              <option value="in-progress">进行中</option>
              <option value="completed">已完成</option>
              <option value="cancelled">已取消</option>
            </select>
          </div>
        </div>
        
        <div className="form-group">
          <label>地点</label>
          <input
            type="text"
            value={formData.location}
            onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
            placeholder="事件发生的地点"
            className="form-input"
          />
        </div>
        
        <div className="form-group">
          <label>相关人物</label>
          <input
            type="text"
            value={formData.people}
            onChange={(e) => setFormData(prev => ({ ...prev, people: e.target.value }))}
            placeholder="用逗号分隔多个人物"
            className="form-input"
          />
        </div>
        
        <div className="form-group">
          <label>标签</label>
          <input
            type="text"
            value={formData.tags}
            onChange={(e) => setFormData(prev => ({ ...prev, tags: e.target.value }))}
            placeholder="用逗号分隔多个标签"
            className="form-input"
          />
        </div>
        
        <div className="form-group">
          <label>回忆</label>
          <textarea
            value={formData.memories}
            onChange={(e) => setFormData(prev => ({ ...prev, memories: e.target.value }))}
            placeholder="记录美好的回忆（每行一个）"
            rows={3}
            className="form-textarea"
          />
        </div>
        
        <div className="form-group">
          <label>情感体验</label>
          <input
            type="text"
            value={formData.emotions}
            onChange={(e) => setFormData(prev => ({ ...prev, emotions: e.target.value }))}
            placeholder="用逗号分隔多种情感"
            className="form-input"
          />
        </div>
        
        <div className="form-group">
          <label>经验教训</label>
          <textarea
            value={formData.lessons}
            onChange={(e) => setFormData(prev => ({ ...prev, lessons: e.target.value }))}
            placeholder="从这次经历中学到的东西（每行一个）"
            rows={3}
            className="form-textarea"
          />
        </div>
      </div>
      
      <div className="form-actions">
        <button type="button" onClick={onCancel} className="btn-secondary">
          取消
        </button>
        <button type="submit" className="btn-primary">
          {initialData ? '更新事件' : '添加事件'}
        </button>
      </div>
    </form>
  );
};

export default LifeMapUI;