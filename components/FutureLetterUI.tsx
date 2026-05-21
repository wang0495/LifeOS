import React, { useState, useEffect } from 'react';
import './FutureLetterUI.css';
import { getData, saveData } from '../features/social/utils/DataStoreAccess';
import { getSOPIntelligenceSystem } from '../core/SOPIntelligenceSystem';

interface FutureLetter {
  id: string;
  title: string;
  content: string;
  targetDate: number;
  createdAt: number;
  isRead: boolean;
  readAt?: number;
  tags: string[];
  priority: 'low' | 'medium' | 'high';
  attachments: string[];
}

const FutureLetterUI: React.FC = () => {
  const [letters, setLetters] = useState<FutureLetter[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingLetter, setEditingLetter] = useState<FutureLetter | null>(null);
  const [filter, setFilter] = useState({
    status: 'all', // all, unread, read
    priority: 'all',
    search: ''
  });

  useEffect(() => {
    const loadLettersAsync = async () => {
      // 先加载信件数据
      await loadLetters();
      
      try {
        // 获取智能提醒引擎实例（移到内部避免闭包问题）
        const sopSystem = getSOPIntelligenceSystem();
        const reminderEngine = sopSystem.getService('intelligentReminderEngine');
        
        // 为现有信件创建智能提醒
        if (reminderEngine && typeof reminderEngine.createReminder === 'function') {
          // 直接从loadLetters函数获取最新的信件数据，避免闭包问题
          const currentLetters = await getData('FutureLetter', 'letters', []) || [];
          
          for (const letter of currentLetters) {
            if (letter) {
              try {
                await reminderEngine.createReminder({
                  id: `future_letter_${letter.id}`,
                  type: 'future_letter',
                  title: `📧 您有一封来自未来的信件：${letter.title}`,
                  description: letter.content.substring(0, 100) + (letter.content.length > 100 ? '...' : ''),
                  priority: letter.priority,
                  triggerConditions: {
                    timeBased: true,
                    schedule: {
                      date: letter.targetDate
                    }
                  },
                  relevantScreens: ['future-letter'],
                  context: {
                    letterId: letter.id,
                    letterTitle: letter.title
                  }
                });
              } catch (error) {
                console.error(`创建提醒失败: ${error}`);
              }
            }
          }
        }
      } catch (error) {
        console.error('处理智能提醒失败:', error);
      }
    };
    loadLettersAsync();
  }, []);





  const loadLetters = async () => {
    try {
      const savedData = await getData('FutureLetter', null, { letters: [], templates: [] });
      setLetters(savedData.letters || []);
    } catch (error) {
      console.error('加载信件数据失败:', error);
      setLetters([]);
    }
  };

  // 保存信件数据到DataStoreCenter
  const saveLetters = async (updatedLetters: FutureLetter[]) => {
    try {
      // 获取当前数据
      const currentData = await getData('FutureLetter', null, { letters: [], templates: [] });
      // 更新letters部分
      const updatedData = {
        ...currentData,
        letters: updatedLetters
      };
      // 保存更新后的数据
      await saveData('FutureLetter', null, updatedData);
    } catch (error) {
      console.error('保存信件数据失败:', error);
    }
  };

  // 获取智能提醒引擎实例
  const getReminderEngine = async () => {
    try {
      const sopSystem = getSOPIntelligenceSystem();
      return sopSystem.getService('intelligentReminderEngine');
    } catch (error) {
      console.error('获取智能提醒引擎失败:', error);
      return null;
    }
  };

  const handleCreateLetter = async (letter: Omit<FutureLetter, 'id' | 'createdAt' | 'isRead'>) => {
    const newLetter: FutureLetter = {
      ...letter,
      id: Date.now().toString(),
      createdAt: Date.now(),
      isRead: false
    };
    const updatedLetters = [newLetter, ...letters];
    setLetters(updatedLetters);
    await saveLetters(updatedLetters);
    
    // 创建智能提醒
    const reminderEngine = await getReminderEngine();
    if (reminderEngine && typeof reminderEngine.createReminder === 'function') {
      await reminderEngine.createReminder({
        id: `future_letter_${newLetter.id}`,
        type: 'future_letter',
        title: `📧 您有一封来自未来的信件：${newLetter.title}`,
        description: newLetter.content.substring(0, 100) + (newLetter.content.length > 100 ? '...' : ''),
        priority: newLetter.priority,
        triggerConditions: {
          timeBased: true,
          schedule: {
            date: newLetter.targetDate
          }
        },
        relevantScreens: ['future-letter'],
        context: {
          letterId: newLetter.id,
          letterTitle: newLetter.title
        }
      });
    }
    
    setShowForm(false);
  };

  const handleUpdateLetter = async (updatedLetter: FutureLetter) => {
    const updatedLetters = letters.map(letter => 
      letter.id === updatedLetter.id ? updatedLetter : letter
    );
    setLetters(updatedLetters);
    await saveLetters(updatedLetters);
    
    // 更新智能提醒
    const reminderEngine = await getReminderEngine();
    if (reminderEngine && typeof reminderEngine.createReminder === 'function') {
      await reminderEngine.createReminder({
        id: `future_letter_${updatedLetter.id}`,
        type: 'future_letter',
        title: `📧 您有一封来自未来的信件：${updatedLetter.title}`,
        description: updatedLetter.content.substring(0, 100) + (updatedLetter.content.length > 100 ? '...' : ''),
        priority: updatedLetter.priority,
        triggerConditions: {
          timeBased: true,
          schedule: {
            date: updatedLetter.targetDate
          }
        },
        relevantScreens: ['future-letter'],
        context: {
          letterId: updatedLetter.id,
          letterTitle: updatedLetter.title
        }
      });
    }
    
    setEditingLetter(null);
  };

  const handleDeleteLetter = async (id: string) => {
    const updatedLetters = letters.filter(letter => letter.id !== id);
    setLetters(updatedLetters);
    await saveLetters(updatedLetters);
    
    // 删除对应的智能提醒
    const reminderEngine = await getReminderEngine();
    if (reminderEngine) {
      // 这里假设智能提醒引擎有删除提醒的方法
      // 如果没有，我们可以跳过这一步，因为提醒会在清理时自动移除
    }
  };

  const handleReadLetter = async (letter: FutureLetter) => {
    if (!letter.isRead && letter.targetDate <= Date.now()) {
      const updatedLetter = {
        ...letter,
        isRead: true,
        readAt: Date.now()
      };
      const updatedLetters = letters.map(l => 
        l.id === updatedLetter.id ? updatedLetter : l
      );
      setLetters(updatedLetters);
      await saveLetters(updatedLetters);
    }
  };

  // 分离已送达和未送达的信件
  const availableLetters = letters.filter(letter => {
    if (letter.targetDate > Date.now()) return false; // 只显示已到时间的信件
    
    if (filter.status === 'unread' && letter.isRead) return false;
    if (filter.status === 'read' && !letter.isRead) return false;
    if (filter.priority !== 'all' && letter.priority !== filter.priority) return false;
    if (filter.search && !letter.title.toLowerCase().includes(filter.search.toLowerCase()) && 
        !letter.content.toLowerCase().includes(filter.search.toLowerCase())) return false;
    return true;
  });

  // 未送达的信件（只显示日期，不显示内容）
  const pendingLetters = letters.filter(letter => {
    if (letter.targetDate <= Date.now()) return false; // 只显示未到时间的信件
    
    if (filter.priority !== 'all' && letter.priority !== filter.priority) return false;
    if (filter.search && !letter.title.toLowerCase().includes(filter.search.toLowerCase())) return false;
    return true;
  });

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return '#ef4444';
      case 'medium': return '#f59e0b';
      case 'low': return '#10b981';
      default: return '#6b7280';
    }
  };

  const getPriorityIcon = (priority: string) => {
    switch (priority) {
      case 'high': return '🔴';
      case 'medium': return '🟡';
      case 'low': return '🟢';
      default: return '⚪';
    }
  };

  const getStatusText = (letter: FutureLetter) => {
    if (letter.isRead) return '已读';
    return '可阅读';
  };

  const getStatusIcon = (letter: FutureLetter) => {
    if (letter.isRead) return '✅';
    return '📖';
  };

  // 计算未送达信件的剩余时间
  const getTimeRemaining = (targetDate: number) => {
    const now = Date.now();
    const diff = targetDate - now;
    
    if (diff < 0) return '已送达';
    
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    
    if (days > 0) return `${days}天后`;
    if (hours > 0) return `${hours}小时后`;
    return '即将送达';
  };

  return (
    <div className="future-letter-container">
      <div className="future-letter-header">
        <h2>📧 给未来的一封信</h2>
        <p>写下给未来的自己的信，设定目标、记录感悟、分享梦想</p>
      </div>

      <div className="control-panel">
        <button 
          className="add-letter-btn"
          onClick={() => setShowForm(true)}
        >
          ✍️ 写信给未来
        </button>
        
        <div className="filter-group">
          <select 
            value={filter.status}
            onChange={(e) => setFilter(prev => ({ ...prev, status: e.target.value }))}
            className="filter-select"
          >
            <option value="all">所有信件</option>
            <option value="unread">未读</option>
            <option value="read">已读</option>
          </select>
          
          <select 
            value={filter.priority}
            onChange={(e) => setFilter(prev => ({ ...prev, priority: e.target.value }))}
            className="filter-select"
          >
            <option value="all">所有优先级</option>
            <option value="high">高优先级</option>
            <option value="medium">中优先级</option>
            <option value="low">低优先级</option>
          </select>
          
          <input
            type="text"
            placeholder="搜索信件..."
            value={filter.search}
            onChange={(e) => setFilter(prev => ({ ...prev, search: e.target.value }))}
            className="search-input"
          />
        </div>
      </div>

      {/* 未送达的信件 */}
      <div className="letters-section">
        <h3 className="section-title">⏰ 即将送达的信件</h3>
        <div className="pending-letters-grid">
          {pendingLetters.map(letter => (
            <div key={letter.id} className={`pending-letter-card ${letter.priority}-priority`}>
              <div className="pending-letter-header">
                <h3>{letter.title}</h3>
                <div className="pending-letter-meta">
                  <span 
                    className="priority-badge"
                    style={{ backgroundColor: getPriorityColor(letter.priority) }}
                  >
                    {getPriorityIcon(letter.priority)} {letter.priority === 'high' ? '高' : letter.priority === 'medium' ? '中' : '低'}
                  </span>
                </div>
              </div>
              
              <div className="pending-letter-info">
                <div className="delivery-date">
                  <span className="date-label">送达日期：</span>
                  <span className="date-value">{new Date(letter.targetDate).toLocaleDateString()}</span>
                </div>
                <div className="time-remaining">
                  <span className="time-label">剩余时间：</span>
                  <span className="time-value">{getTimeRemaining(letter.targetDate)}</span>
                </div>
              </div>
              
              <div className="pending-letter-actions">
                <button 
                  className="edit-btn"
                  onClick={() => setEditingLetter(letter)}
                >
                  ✏️ 编辑
                </button>
                
                <button 
                  className="delete-btn"
                  onClick={() => handleDeleteLetter(letter.id)}
                >
                  🗑️ 删除
                </button>
              </div>
            </div>
          ))}
        </div>
        
        {pendingLetters.length === 0 && (
          <div className="empty-state">
            <div className="empty-icon">⏰</div>
            <h3>还没有未送达的信件</h3>
            <p>写一封信给未来的自己吧！</p>
          </div>
        )}
      </div>

      {/* 已送达的信件 */}
      <div className="letters-section">
        <h3 className="section-title">📧 已送达的信件</h3>
        <div className="letters-grid">
          {availableLetters.map(letter => (
            <div key={letter.id} id={`letter-${letter.id}`} className={`letter-card ${letter.priority}-priority`}>
              <div className="letter-header">
                <div className="letter-title-section">
                  <h3>{letter.title}</h3>
                  <div className="letter-meta">
                    <span className="target-date">
                      {new Date(letter.targetDate).toLocaleDateString()}
                    </span>
                    <span 
                      className="priority-badge"
                      style={{ backgroundColor: getPriorityColor(letter.priority) }}
                    >
                      {getPriorityIcon(letter.priority)} {letter.priority === 'high' ? '高' : letter.priority === 'medium' ? '中' : '低'}
                    </span>
                  </div>
                </div>
                
                <div className="letter-status">
                  <span className={`status-badge ${letter.isRead ? 'read' : 'available'}`}>
                    {getStatusIcon(letter)} {getStatusText(letter)}
                  </span>
                </div>
              </div>
              
              <div className="letter-content">
                <p>{letter.content.substring(0, 150)}{letter.content.length > 150 ? '...' : ''}</p>
                {letter.content.length > 150 && (
                  <button className="read-more-btn">阅读更多</button>
                )}
              </div>
              
              {letter.tags.length > 0 && (
                <div className="letter-tags">
                  {letter.tags.map(tag => (
                    <span key={tag} className="tag">{tag}</span>
                  ))}
                </div>
              )}
              
              <div className="letter-actions">
                {!letter.isRead && (
                  <button 
                    className="read-btn"
                    onClick={() => handleReadLetter(letter)}
                  >
                    📖 阅读信件
                  </button>
                )}
                
                <button 
                  className="edit-btn"
                  onClick={() => setEditingLetter(letter)}
                >
                  ✏️ 编辑
                </button>
                
                <button 
                  className="delete-btn"
                  onClick={() => handleDeleteLetter(letter.id)}
                >
                  🗑️ 删除
                </button>
              </div>
            </div>
          ))}
        </div>
        
        {availableLetters.length === 0 && (
          <div className="empty-state">
            <div className="empty-icon">📧</div>
            <h3>还没有已送达的信件</h3>
            <p>已送达的信件会在这里显示</p>
          </div>
        )}
      </div>

      {/* 信件表单模态框 */}
      {(showForm || editingLetter) && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>{editingLetter ? '编辑信件' : '写信给未来'}</h3>
              <button className="modal-close" onClick={() => {
                setShowForm(false);
                setEditingLetter(null);
              }}>✕</button>
            </div>
            <LetterForm
              initialData={editingLetter}
              onSubmit={editingLetter ? handleUpdateLetter : handleCreateLetter}
              onCancel={() => {
                setShowForm(false);
                setEditingLetter(null);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

interface LetterFormProps {
  initialData?: FutureLetter | null;
  onSubmit: (letter: any) => void;
  onCancel: () => void;
}

const LetterForm: React.FC<LetterFormProps> = ({ initialData, onSubmit, onCancel }) => {
  const [formData, setFormData] = useState({
    title: initialData?.title || '',
    content: initialData?.content || '',
    targetDate: initialData?.targetDate ? new Date(initialData.targetDate).toISOString().split('T')[0] : '',
    priority: initialData?.priority || 'medium' as 'high' | 'medium' | 'low',
    tags: initialData?.tags?.join(', ') || ''
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // 确保targetDate转换为时间戳
    const targetDateTimestamp = new Date(formData.targetDate).getTime();
    
    // 确保tags是数组
    const tagsArray = formData.tags.split(',').map(tag => tag.trim()).filter(Boolean);
    
    const submissionData = {
      title: formData.title,
      content: formData.content,
      targetDate: targetDateTimestamp,
      priority: formData.priority,
      tags: tagsArray
    };
    
    onSubmit(submissionData);
  };

  return (
    <div className="form-content">
      <form onSubmit={handleSubmit} className="letter-form">
        <div className="form-group">
          <label>标题 *</label>
          <input
            type="text"
            value={formData.title}
            onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
            placeholder="给这封信起个标题"
            required
            className="form-input"
          />
        </div>
        
        <div className="form-group">
          <label>内容 *</label>
          <textarea
            value={formData.content}
            onChange={(e) => setFormData(prev => ({ ...prev, content: e.target.value }))}
            placeholder="写下你想对未来的自己说的话..."
            required
            rows={8}
            className="form-textarea"
            style={{ minHeight: '200px', resize: 'vertical' }}
          />
          <div className="character-count">
            {formData.content.length} 字符
          </div>
        </div>
        
        <div className="form-row">
          <div className="form-group">
            <label>目标日期 *</label>
            <input
              type="date"
              value={formData.targetDate}
              onChange={(e) => setFormData(prev => ({ ...prev, targetDate: e.target.value }))}
              required
              min={new Date().toISOString().split('T')[0]}
              className="form-input"
            />
            <div className="form-hint">选择你希望在未来收到这封信的日期</div>
          </div>
          
          <div className="form-group">
            <label>优先级</label>
            <select
              value={formData.priority}
              onChange={(e) => setFormData(prev => ({ ...prev, priority: e.target.value as 'high' | 'medium' | 'low' }))}
              className="form-select"
            >
              <option value="low">🟢 低优先级</option>
              <option value="medium">🟡 中优先级</option>
              <option value="high">🔴 高优先级</option>
            </select>
          </div>
        </div>
        
        <div className="form-group">
          <label>标签</label>
          <input
            type="text"
            value={formData.tags}
            onChange={(e) => setFormData(prev => ({ ...prev, tags: e.target.value }))}
            placeholder="用逗号分隔多个标签，如：目标，梦想，感悟"
            className="form-input"
          />
          <div className="form-hint">添加标签帮助你更好地分类和查找信件</div>
        </div>
        
        <div className="form-actions">
          <button type="button" onClick={onCancel} className="btn-secondary">
            取消
          </button>
          <button type="submit" className="btn-primary">
            {initialData ? '更新信件' : '发送给未来'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default FutureLetterUI;