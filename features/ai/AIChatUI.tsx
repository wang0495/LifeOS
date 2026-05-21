import React, { useState, useEffect, useRef } from 'react';
import { getAIChatManager } from './AIChatManager';
import { AIChatMessage, AIChatConversation, AIModelConfig } from './types';
import { 
  Send, 
  Settings, 
  Download, 
  Trash2, 
  Plus, 
  Edit3, 
  ChevronDown,
  X,
  Bot,
  User
} from 'lucide-react';

interface AIChatUIProps {
  className?: string;
}

const AIChatUI: React.FC<AIChatUIProps> = ({ className = '' }) => {
  const [messages, setMessages] = useState<AIChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversations, setConversations] = useState<AIChatConversation[]>([]);
  const [currentConversation, setCurrentConversation] = useState<AIChatConversation | null>(null);
  const [isModelModalOpen, setIsModelModalOpen] = useState(false);
  const [isConversationModalOpen, setIsConversationModalOpen] = useState(false);
  const [selectedModel, setSelectedModel] = useState('openai/GLM-4.1V-9B-Thinking');
  const [modelConfigs, setModelConfigs] = useState<AIModelConfig[]>([]);
  const [newConversationName, setNewConversationName] = useState('');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatManager = useRef(getAIChatManager());

  useEffect(() => {
    loadConversations();
    loadModelConfigs();
    
    // 监听AI聊天事件
    const handleAIResponse = (event: any) => {
      const { message, conversationId } = event.detail;
      if (conversationId === currentConversation?.id) {
        setMessages(prev => [...prev, message]);
      }
    };

    const handleAIError = (event: any) => {
      const { error } = event.detail;
      console.error('AI聊天错误:', error);
      setIsLoading(false);
    };

    window.addEventListener('ai-response', handleAIResponse);
    window.addEventListener('ai-error', handleAIError);

    return () => {
      window.removeEventListener('ai-response', handleAIResponse);
      window.removeEventListener('ai-error', handleAIError);
    };
  }, [currentConversation]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadConversations = async () => {
    try {
      const convs = await chatManager.current.getConversations();
      setConversations(convs);
      if (convs.length > 0 && !currentConversation) {
        setCurrentConversation(convs[0]);
        setMessages(convs[0].messages || []);
      }
    } catch (error) {
      console.error('加载对话列表失败:', error);
    }
  };

  const loadModelConfigs = async () => {
    try {
      const configs = await chatManager.current.getModelConfigs();
      setModelConfigs(configs);
    } catch (error) {
      console.error('加载模型配置失败:', error);
    }
  };

  const sendMessage = async () => {
    if (!inputMessage.trim() || isLoading || !currentConversation) return;

    setIsLoading(true);
    const userMessage: AIChatMessage = {
      id: Date.now().toString(),
      content: inputMessage,
      role: 'user',
      timestamp: new Date(),
      conversationId: currentConversation.id
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');

    try {
      await chatManager.current.sendMessage(currentConversation.id, inputMessage, selectedModel);
    } catch (error) {
      console.error('发送消息失败:', error);
      setIsLoading(false);
    }
  };

  const createNewConversation = async () => {
    if (!newConversationName.trim()) return;

    try {
      const conversation = await chatManager.current.createConversation(newConversationName);
      setConversations(prev => [...prev, conversation]);
      setCurrentConversation(conversation);
      setMessages([]);
      setNewConversationName('');
      setIsConversationModalOpen(false);
    } catch (error) {
      console.error('创建对话失败:', error);
    }
  };

  const deleteConversation = async (conversationId: string) => {
    try {
      await chatManager.current.deleteConversation(conversationId);
      setConversations(prev => prev.filter(c => c.id !== conversationId));
      if (currentConversation?.id === conversationId) {
        const remaining = conversations.filter(c => c.id !== conversationId);
        setCurrentConversation(remaining.length > 0 ? remaining[0] : null);
        setMessages(remaining.length > 0 ? remaining[0].messages || [] : []);
      }
    } catch (error) {
      console.error('删除对话失败:', error);
    }
  };

  const exportConversation = async (conversationId: string) => {
    try {
      await chatManager.current.exportConversation(conversationId);
    } catch (error) {
      console.error('导出对话失败:', error);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className={`ai-chat-ui ${className}`}>
      <div className="chat-container">
        {/* 头部工具栏 */}
        <div className="chat-header">
          <div className="chat-title">
            <Bot className="title-icon" />
            <h3>AI智能助手</h3>
            {currentConversation && (
              <span className="conversation-name">{currentConversation.name}</span>
            )}
          </div>
          
          <div className="chat-controls">
            <div className="dropdown-menu">
              <button 
                className="menu-button"
                onClick={() => setIsMenuOpen(!isMenuOpen)}
              >
                <Settings className="icon" />
                <ChevronDown className="icon-small" />
              </button>
              
              {isMenuOpen && (
                <div className="menu-list">
                  <button 
                    className="menu-item"
                    onClick={() => {
                      setIsModelModalOpen(true);
                      setIsMenuOpen(false);
                    }}
                  >
                    <Plus className="icon" />
                    模型配置
                  </button>
                  <button 
                    className="menu-item"
                    onClick={() => {
                      setIsConversationModalOpen(true);
                      setIsMenuOpen(false);
                    }}
                  >
                    <Edit3 className="icon" />
                    对话管理
                  </button>
                </div>
              )}
            </div>
            
            <select 
              className="model-select"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
            >
              <option value="openai/GLM-4.1V-9B-Thinking">GLM-4.1V-9B-Thinking</option>
              <option value="ollama/llama2">Llama 2</option>
              <option value="ollama/mistral">Mistral</option>
              <option value="ollama/codellama">CodeLlama</option>
            </select>
          </div>
        </div>

        {/* 统计信息 */}
        <div className="chat-stats">
          <div className="stat-item">
            <div className="stat-label">消息数</div>
            <div className="stat-value">{messages.length}</div>
          </div>
          <div className="stat-item">
            <div className="stat-label">对话数</div>
            <div className="stat-value">{conversations.length}</div>
          </div>
          <div className="stat-item">
            <div className="stat-label">当前模型</div>
            <div className="stat-value">{selectedModel.split('/')[1]}</div>
          </div>
        </div>

        {/* 对话选择 */}
        <div className="conversation-selector">
          <select 
            className="conversation-select"
            value={currentConversation?.id || ''}
            onChange={(e) => {
              const conv = conversations.find(c => c.id === e.target.value);
              if (conv) {
                setCurrentConversation(conv);
                setMessages(conv.messages || []);
              }
            }}
          >
            <option value="">选择对话</option>
            {conversations.map(conv => (
              <option key={conv.id} value={conv.id}>
                {conv.name}
              </option>
            ))}
          </select>
          <button 
            className="new-conversation-btn"
            onClick={() => setIsConversationModalOpen(true)}
          >
            <Plus className="icon" />
          </button>
        </div>

        {/* 消息列表 */}
        <div className="messages-container">
          {messages.length === 0 ? (
            <div className="empty-state">
              <Bot className="empty-icon" />
              <h3>开始与AI对话</h3>
              <p>输入您的问题或请求，AI助手将为您提供帮助</p>
              <button 
                className="start-chat-btn"
                onClick={() => setIsModelModalOpen(true)}
              >
                <Plus className="icon" />
                选择AI模型
              </button>
            </div>
          ) : (
            <div className="messages-list">
              {messages.map((message) => (
                <div key={message.id} className={`message ${message.role}`}>
                  <div className="message-avatar">
                    {message.role === 'assistant' ? (
                      <Bot className="avatar-icon" />
                    ) : (
                      <User className="avatar-icon" />
                    )}
                  </div>
                  <div className="message-content">
                    <div className="message-header">
                      <span className="message-role">
                        {message.role === 'assistant' ? 'AI助手' : '用户'}
                      </span>
                      <span className="message-time">
                        {message.timestamp.toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="message-text">{message.content}</div>
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="message assistant loading">
                  <div className="message-avatar">
                    <Bot className="avatar-icon" />
                  </div>
                  <div className="message-content">
                    <div className="message-header">
                      <span className="message-role">AI助手</span>
                      <span className="message-time">思考中...</span>
                    </div>
                    <div className="message-text">
                      <div className="loading-dots">
                        <span></span>
                        <span></span>
                        <span></span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* 输入区域 */}
        <div className="input-container">
          <div className="input-wrapper">
            <textarea
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="输入消息..."
              className="message-input"
              rows={3}
              disabled={isLoading}
            />
            <button 
              className="send-button"
              onClick={sendMessage}
              disabled={isLoading || !inputMessage.trim()}
            >
              <Send className="icon" />
            </button>
          </div>
          
          <div className="input-actions">
            <button 
              className="action-button"
              onClick={() => setMessages([])}
              disabled={isLoading}
            >
              <Trash2 className="icon" />
              清空
            </button>
            {currentConversation && (
              <button 
                className="action-button"
                onClick={() => exportConversation(currentConversation.id)}
                disabled={isLoading}
              >
                <Download className="icon" />
                导出
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 模型配置模态框 */}
      {isModelModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModelModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>AI模型配置</h3>
              <button 
                className="modal-close"
                onClick={() => setIsModelModalOpen(false)}
              >
                <X className="icon" />
              </button>
            </div>
            
            <div className="modal-body">
              <div className="form-group">
                <label>选择AI模型:</label>
                <select 
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="form-select"
                >
                  <option value="openai/GLM-4.1V-9B-Thinking">GLM-4.1V-9B-Thinking</option>
                  <option value="ollama/llama2">Llama 2 (本地)</option>
                  <option value="ollama/mistral">Mistral (本地)</option>
                  <option value="ollama/codellama">CodeLlama (本地)</option>
                </select>
              </div>
              
              <div className="model-info">
                <h4>模型信息</h4>
                <p>当前选择的模型: {selectedModel}</p>
                <p>模型类型: {selectedModel.includes('ollama') ? '本地模型' : '云端模型'}</p>
              </div>
            </div>
            
            <div className="modal-footer">
              <button 
                className="btn btn-secondary"
                onClick={() => setIsModelModalOpen(false)}
              >
                取消
              </button>
              <button 
                className="btn btn-primary"
                onClick={() => setIsModelModalOpen(false)}
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 对话管理模态框 */}
      {isConversationModalOpen && (
        <div className="modal-overlay" onClick={() => setIsConversationModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>对话管理</h3>
              <button 
                className="modal-close"
                onClick={() => setIsConversationModalOpen(false)}
              >
                <X className="icon" />
              </button>
            </div>
            
            <div className="modal-body">
              <div className="form-group">
                <label>新对话名称:</label>
                <input
                  type="text"
                  value={newConversationName}
                  onChange={(e) => setNewConversationName(e.target.value)}
                  placeholder="输入对话名称"
                  className="form-input"
                />
              </div>
              
              <div className="conversations-list">
                <h4>现有对话</h4>
                {conversations.map(conv => (
                  <div key={conv.id} className="conversation-item">
                    <span className="conversation-name">{conv.name}</span>
                    <div className="conversation-actions">
                      <button 
                        className="btn-icon"
                        onClick={() => exportConversation(conv.id)}
                      >
                        <Download className="icon-small" />
                      </button>
                      <button 
                        className="btn-icon btn-danger"
                        onClick={() => deleteConversation(conv.id)}
                      >
                        <Trash2 className="icon-small" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="modal-footer">
              <button 
                className="btn btn-secondary"
                onClick={() => setIsConversationModalOpen(false)}
              >
                取消
              </button>
              <button 
                className="btn btn-primary"
                onClick={createNewConversation}
                disabled={!newConversationName.trim()}
              >
                创建对话
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AIChatUI;