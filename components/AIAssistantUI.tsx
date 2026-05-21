import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Send, Bot, User, Settings, Download, RefreshCw, Brain, Zap, Lightbulb, Target, TrendingUp, Calendar, Clock, BarChart3, Loader2, AlertCircle, Trash2, Plus, Save, MessageSquare, ChevronRight, Search } from 'lucide-react';
import { callQwenModel, checkOllamaAvailability, getAvailableModels, generateSuggestions, ConversationHistory, saveConversationHistory as saveConversationToStorage, getConversationHistory, deleteConversationHistory, clearConversationHistory, generateConversationTitle, getAllConversationHistories, ConversationMessage } from '../services/AIService';
import { LocalDataService } from '@/services/localDataService';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import 'highlight.js/styles/github.css';
import { getLocalStorageItem, setLocalStorageItem } from '../services/storageService';

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  context?: {
    type: string;
    data?: any;
  };
  suggestions?: string[];
}

interface AIAssistant {
  id: string;
  name: string;
  personality: string;
  expertise: string[];
  avatar: string;
  status: 'active' | 'inactive' | 'thinking';
  lastActive: string;
}

interface ConversationContext {
  userMood?: string;
  currentTask?: string;
  recentActivity?: string[];
  goals?: string[];
  preferences?: Record<string, any>;
}

export const AIAssistantUI: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState<string>('');
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [selectedAssistant, setSelectedAssistant] = useState<AIAssistant | null>(null);
  const [conversationContext, setConversationContext] = useState<ConversationContext>({});
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [aiCapabilities, setAICapabilities] = useState<string[]>([]);
  const [ollamaAvailable, setOllamaAvailable] = useState<boolean>(false);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [showHistory, setShowHistory] = useState(false);
  const [conversationHistory, setConversationHistory] = useState<ConversationHistory[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredHistory, setFilteredHistory] = useState<ConversationHistory[]>([]);
  const [autoSaveHistory, setAutoSaveHistory] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dataService = LocalDataService.getInstance();

  const buildSemanticContext = useCallback(async (userMessage: string): Promise<string> => {
    try {
      const svc = dataService || LocalDataService.getInstance();
      const [taskResult, emotionResult, pomodoroResult, aiResult] = await Promise.all([
        svc.getTaskData(),
        svc.getEmotionData(),
        svc.getPomodoroData(),
        svc.getAIInteractionData()
      ]);

      const keywords = Array.from(new Set(userMessage.split(/\s+|，|。|、|；|\.|,|;|\n/).filter(k => k.length > 1))).slice(0, 6);

      const matchText = (text: string) => keywords.some(k => text.includes(k));

      const tasks = (taskResult.success ? taskResult.data : []).filter((t: any) => matchText(`${t.title || ''}${t.description || ''}`)).slice(0, 3);
      const emotions = (emotionResult.success ? emotionResult.data : []).slice(-5);
      const sessions = (pomodoroResult.success ? pomodoroResult.data.sessions || [] : []).slice(-5);
      const recentConversations = (aiResult.success ? aiResult.data : []).slice(-3);

      const ctxParts: string[] = [];
      if (tasks.length) {
        ctxParts.push(`相关任务: ${tasks.map((t: any) => `${t.title || '未命名'}(${t.status || 'unknown'})`).join('；')}`);
      }
      if (emotions.length) {
        ctxParts.push(`近期情绪: ${emotions.map((e: any) => `${e.emotion || '中性'}@${new Date(e.timestamp).toLocaleDateString()}`).join('，')}`);
      }
      if (sessions.length) {
        ctxParts.push(`近期番茄: ${sessions.map((s: any) => `${new Date(s.startTime).toLocaleDateString()}(${s.completed ? '完成' : '未完成'})`).join('，')}`);
      }
      if (recentConversations.length) {
        ctxParts.push(`历史对话主题: ${recentConversations.map((c: any) => c.title || '未命名').join('；')}`);
      }

      return ctxParts.length ? ctxParts.join('\n') : '';
    } catch (e) {
      console.warn('构建语义上下文失败:', e);
      return '';
    }
  }, [dataService]);

  // @符号触发功能的状态
  const [showAssistantDropdown, setShowAssistantDropdown] = useState<boolean>(false);
  const [assistantDropdownPosition, setAssistantDropdownPosition] = useState<{top: number, left: number}>({top: 0, left: 0});
  const [selectedAssistantIndex, setSelectedAssistantIndex] = useState<number>(0);
  const [atSymbolPosition, setAtSymbolPosition] = useState<number>(-1);

  // AI助手配置
  const aiAssistants: AIAssistant[] = [
    {
      id: 'productivity-coach',
      name: '效率教练',
      personality: '专业、直接、结果导向',
      expertise: ['时间管理', '任务规划', '效率提升', '习惯养成'],
      avatar: '🎯',
      status: 'active',
      lastActive: new Date().toISOString()
    },
    {
      id: 'emotion-companion',
      name: '情绪伙伴',
      personality: '温暖、理解、支持性',
      expertise: ['情绪支持', '压力管理', '心理调节', '情感建议'],
      avatar: '💝',
      status: 'active',
      lastActive: new Date().toISOString()
    },
    {
      id: 'creative-partner',
      name: '创意伙伴',
      personality: '创新、启发、富有想象力',
      expertise: ['创意思维', '问题解决', '头脑风暴', '创新建议'],
      avatar: '💡',
      status: 'active',
      lastActive: new Date().toISOString()
    },
    {
      id: 'data-analyst',
      name: '数据分析师',
      personality: '理性、分析、数据驱动',
      expertise: ['数据分析', '趋势预测', '报告生成', '洞察发现'],
      avatar: '📊',
      status: 'active',
      lastActive: new Date().toISOString()
    },
    {
      id: 'wellness-advisor',
      name: '健康顾问',
      personality: '关怀、专业、预防性',
      expertise: ['健康建议', '生活方式', '营养指导', '运动规划'],
      avatar: '🌱',
      status: 'active',
      lastActive: new Date().toISOString()
    }
  ];

  // AI能力展示
  const aiCapabilitiesList = [
    '自然语言理解', '情感分析', '上下文记忆', '个性化建议',
    '任务规划', '数据分析', '模式识别', '预测建议',
    '创意生成', '问题解决', '学习适应', '多轮对话'
  ];

  // 初始化
  useEffect(() => {
    // 初始化AI服务 - 现在使用GLM-4.1V模型，不再需要检查Ollama
    const initializeAIService = async () => {
      try {
        setIsLoading(true);
        
        // 使用真实AI服务配置
        const useRealAI = true;
        
        if (useRealAI) {
          // 我们现在使用的是GLM-4.1V模型，不需要检查Ollama服务
          // 直接设置为可用，并显示GLM-4.1V模型
          setOllamaAvailable(true);
          setAvailableModels(['THUDM/GLM-4.1V-9B-Thinking']);
        } else {
          // 使用模拟AI服务时，直接设置为可用
          setOllamaAvailable(true);
          setAvailableModels(['qwen3:0.6b (模拟)']);
        }
      } catch (error) {
        console.error('初始化AI服务时出错:', error);
        setOllamaAvailable(true); // 初始化失败时，仍显示为可用
        setAvailableModels(['THUDM/GLM-4.1V-9B-Thinking']);
      } finally {
        setIsLoading(false);
      }
    };

    initializeAIService();
    
    // 设置默认助手
    setSelectedAssistant(aiAssistants[0]);
    
    // 添加欢迎消息
    const welcomeMessage: Message = {
      id: 'welcome-1',
      role: 'assistant',
      content: '您好！我是您的AI智能助手。我可以帮助您提高效率、管理情绪、激发创意、分析数据，以及提供健康建议。请告诉我您需要什么帮助？',
      timestamp: new Date().toISOString(),
      suggestions: [
        '帮我制定今天的工作计划',
        '我最近感到有些焦虑，能给我一些建议吗？',
        '我想提高工作效率，有什么方法？',
        '分析一下我最近的情绪数据',
        '给我一些创意写作的建议'
      ]
    };
    setMessages([welcomeMessage]);
    setSuggestions(welcomeMessage.suggestions || []);
    setAICapabilities(aiCapabilitiesList);
  }, []);

  // 滚动到消息底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 加载对话历史
  useEffect(() => {
    const loadHistory = async () => {
      try {
        const history = await getAllConversationHistories();
        setConversationHistory(history);
        setFilteredHistory(history); // 初始化过滤后的历史记录
      } catch (error) {
        console.error('加载对话历史失败:', error);
        setConversationHistory([]);
        setFilteredHistory([]);
      }
    };
    
    loadHistory();
    
    // 从本地存储加载自动保存设置
    const savedAutoSave = getLocalStorageItem('ai_auto_save_history', true);
    setAutoSaveHistory(savedAutoSave);
    
    if (savedAutoSave === undefined) {
      // 默认开启自动保存并持久化
      setAutoSaveHistory(true);
      setLocalStorageItem('ai_auto_save_history', true);
    }
  }, []);

  // 处理搜索历史对话
  const handleSearchHistory = (query: string) => {
    setSearchQuery(query);
    
    if (!query.trim()) {
      setFilteredHistory(conversationHistory);
      return;
    }
    
    const filtered = conversationHistory.filter(conversation => 
      conversation.title.toLowerCase().includes(query.toLowerCase()) ||
      conversation.messages.some(msg => 
        msg.content.toLowerCase().includes(query.toLowerCase())
      )
    );
    
    setFilteredHistory(filtered);
  };

  // 模拟AI响应
  // 调用真实AI模型生成响应
  const generateAIResponse = useCallback(async (userMessage: string, assistant: AIAssistant): Promise<Message> => {
    setIsTyping(true);
    
    try {
      // 准备对话历史，转换为API需要的格式
      const conversationHistory = messages
        .filter(msg => msg.role !== 'system')
        .map(msg => {
          // 移除HTML标签，确保只传递纯文本内容给AI
          let content = msg.content;
          // 使用简单的正则表达式移除HTML标签
          content = content.replace(/<[^>]*>/g, '');
          // 解码HTML实体
          content = content.replace(/&nbsp;/g, ' ')
                           .replace(/&lt;/g, '<')
                           .replace(/&gt;/g, '>')
                           .replace(/&amp;/g, '&')
                           .replace(/&quot;/g, '"')
                           .replace(/&#39;/g, "'");
          
          return {
            role: msg.role,
            content: content
          };
        })
        .slice(-10); // 只使用最近10条对话作为上下文
      
      // 注入本地语义上下文
      const semanticContext = await buildSemanticContext(userMessage);
      const finalUserMessage = semanticContext
        ? `${userMessage}\n\n[本地上下文]\n${semanticContext}`
        : userMessage;

      // 调用AI服务
      const aiResponseText = await callQwenModel(
        finalUserMessage,
        assistant.id,
        conversationHistory
      );
      
      setIsTyping(false);
      
      return {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: aiResponseText,
        timestamp: new Date().toISOString(),
        suggestions: [
          '继续这个话题',
          '提出新的问题',
          '查看相关建议'
        ]
      };
    } catch (error) {
      console.error('生成AI响应时出错:', error);
      setIsTyping(false);
      
      // 返回错误消息
      return {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: `抱歉，我在处理您的请求时遇到了问题。请检查Ollama服务是否正在运行，并确保已安装qwen3:0.6b模型。错误信息: ${error instanceof Error ? error.message : '未知错误'}`,
        timestamp: new Date().toISOString(),
        suggestions: [
          '检查Ollama服务状态',
          '确认qwen3:0.6b模型已安装',
          '重试您的请求'
        ]
      };
    }
  }, [messages, buildSemanticContext]);

  // 保存对话到历史记录
  const saveConversationToHistory = useCallback(async () => {
    if (messages.length === 0) return;
    
    const assistant = aiAssistants.find(a => a.id === selectedAssistant?.id);
    if (!assistant) return;
    
    const conversationId = currentConversationId || Date.now().toString();
    
    // 准备保存的消息（添加时间戳）
    const messagesWithTimestamp: ConversationMessage[] = messages.map(msg => {
      // 移除HTML标签，确保保存的是纯文本内容
      let content = msg.content;
      // 使用简单的正则表达式移除HTML标签
      content = content.replace(/<[^>]*>/g, '');
      // 解码HTML实体
      content = content.replace(/&nbsp;/g, ' ') 
                       .replace(/&lt;/g, '<')
                       .replace(/&gt;/g, '>')
                       .replace(/&amp;/g, '&')
                       .replace(/&quot;/g, '"')
                       .replace(/&#39;/g, "'");
      
      return {
        id: msg.id,
        role: msg.role,
        content: content,
        timestamp: msg.timestamp
      };
    });
    
    // 生成对话标题
    const conversationTitle = await generateConversationTitle(messagesWithTimestamp);
    
    const conversation: ConversationHistory = {
      id: conversationId,
      assistantId: selectedAssistant?.id || '',
      title: conversationTitle,
      messages: messagesWithTimestamp,
      createdAt: currentConversationId 
        ? conversationHistory.find(c => c.id === conversationId)?.createdAt || new Date().toISOString()
        : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    // 使用重命名后的函数保存对话历史
    saveConversationToStorage(conversation);
    setCurrentConversationId(conversationId);
  }, [messages, selectedAssistant, currentConversationId, conversationHistory]);

  const sendMessage = useCallback(async () => {
    if (!inputMessage.trim() || !selectedAssistant) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: inputMessage.trim(),
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');

    // 调试：打印传递给AI的上下文
    const contextForAI = messages
      .filter(msg => msg.role !== 'system')
      .map(msg => {
        let content = msg.content;
        content = content.replace(/<[^>]*>/g, '');
        content = content.replace(/&nbsp;/g, ' ')
                         .replace(/&lt;/g, '<')
                         .replace(/&gt;/g, '>')
                         .replace(/&amp;/g, '&')
                         .replace(/&quot;/g, '"')
                         .replace(/&#39;/g, "'");
        return {
          role: msg.role,
          content: content
        };
      })
      .slice(-10);
    
    console.log('传递给AI的上下文:', contextForAI);
    console.log('用户消息:', userMessage.content);

    // 生成AI响应
    const aiResponse = await generateAIResponse(inputMessage.trim(), selectedAssistant);
    setMessages(prev => [...prev, aiResponse]);
    setSuggestions(aiResponse.suggestions || []);
    
    // 保存对话到历史记录
    saveConversationToHistory();
  }, [inputMessage, selectedAssistant, generateAIResponse, messages, saveConversationToHistory]);

  // 开启新话题
  const handleNewConversation = () => {
    // 如果当前有对话且自动保存开启，先保存当前对话
    if (messages.length > 0 && autoSaveHistory) {
      saveConversationToHistory();
    }
    
    // 清空消息列表
    setMessages([]);
    setCurrentConversationId(null);
    setShowHistory(false);
  };

  // 加载历史对话
  const loadConversation = (conversationId: string) => {
    const conversation = conversationHistory.find(c => c.id === conversationId);
    if (!conversation) return;
    
    // 确保加载完整的对话上下文
    const loadedMessages: Message[] = conversation.messages.map(msg => ({
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      role: msg.role as 'user' | 'assistant' | 'system',
      content: msg.content,
      timestamp: msg.timestamp
    }));
    
    setMessages(loadedMessages);
    const assistant = aiAssistants.find(a => a.id === conversation.assistantId);
    if (assistant) {
      setSelectedAssistant(assistant);
    }
    setCurrentConversationId(conversationId);
    setShowHistory(false);
    
    console.log('已加载对话上下文，对话ID:', conversationId, '消息数量:', loadedMessages.length);
  };

  // 删除历史对话
  const handleDeleteConversation = async (conversationId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (window.confirm('确定要删除这个对话吗？')) {
      await deleteConversationHistory(conversationId);
      
      // 更新对话历史列表
      const updatedHistory = await getAllConversationHistories();
      setConversationHistory(updatedHistory);
      setFilteredHistory(updatedHistory);
      
      // 如果删除的是当前对话，清空消息
      if (currentConversationId === conversationId) {
        setMessages([]);
        setCurrentConversationId(null);
      }
    }
  };

  // 清空所有历史对话
  const handleClearAllHistory = async () => {
    if (window.confirm('确定要清空所有对话历史吗？此操作不可恢复。')) {
      await clearConversationHistory();
      setConversationHistory([]);
      setFilteredHistory([]);
      setMessages([]);
      setCurrentConversationId(null);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // 处理键盘事件，支持上下键导航
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (showAssistantDropdown) {
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedAssistantIndex(prev => 
            prev < aiAssistants.length - 1 ? prev + 1 : 0
          );
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedAssistantIndex(prev => 
            prev > 0 ? prev - 1 : aiAssistants.length - 1
          );
          break;
        case 'Enter':
          e.preventDefault();
          if (aiAssistants[selectedAssistantIndex]) {
            handleSelectAssistant(aiAssistants[selectedAssistantIndex]);
          }
          break;
        case 'Escape':
          e.preventDefault();
          setShowAssistantDropdown(false);
          setAtSymbolPosition(-1);
          break;
        default:
          break;
      }
    }
  };

  // 处理输入框变化，检测@符号
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputMessage(value);
    
    // 检测@符号
    const atIndex = value.lastIndexOf('@');
    // 检查@符号后面是否有空格或者没有其他内容
    const afterAtSymbol = value.substring(atIndex + 1);
    const shouldShowDropdown = atIndex !== -1 && (afterAtSymbol === '' || !afterAtSymbol.includes(' '));
    
    if (shouldShowDropdown) {
      // 显示助手选择下拉框
      console.log('显示助手选择下拉框');
      setShowAssistantDropdown(true);
      setAtSymbolPosition(atIndex);
      setSelectedAssistantIndex(0);
      
      // 计算下拉框位置
      if (inputRef.current) {
        const rect = inputRef.current.getBoundingClientRect();
        const cursorPosition = inputRef.current.selectionStart || atIndex + 1;
        const textWidth = cursorPosition * 8; // 估算字符宽度
        
        // 确保下拉框不会超出屏幕边界
        const dropdownWidth = 280; // 下拉框宽度
        const maxLeft = window.innerWidth - dropdownWidth - 10;
        const calculatedLeft = rect.left + textWidth;
        
        const position = {
          top: rect.bottom + 5,
          left: Math.min(calculatedLeft, maxLeft)
        };
        
        console.log('下拉框位置:', position);
        setAssistantDropdownPosition(position);
      }
    } else if (showAssistantDropdown) {
      // 如果输入框内容变化且不再有@符号，隐藏下拉框
      setShowAssistantDropdown(false);
    }
  };

  // 选择助手
  const handleSelectAssistant = (assistant: AIAssistant) => {
    if (atSymbolPosition !== -1) {
      // 替换@符号为助手名称
      const newMessage = inputMessage.substring(0, atSymbolPosition) + assistant.name;
      setInputMessage(newMessage);
      setSelectedAssistant(assistant);
      setShowAssistantDropdown(false);
      setAtSymbolPosition(-1);
      
      // 聚焦输入框
      inputRef.current?.focus();
    }
  };

  // 点击页面其他地方时隐藏下拉框
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (showAssistantDropdown && inputRef.current && !inputRef.current.contains(event.target as Node)) {
        setShowAssistantDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showAssistantDropdown]);

  const selectAssistant = (assistant: AIAssistant) => {
    setSelectedAssistant(assistant);
    
    // 添加系统消息
    const systemMessage: Message = {
      id: `system-${Date.now()}`,
      role: 'system',
      content: `您已切换到${assistant.name}。${assistant.personality}。`,
      timestamp: new Date().toISOString()
    };
    setMessages(prev => [...prev, systemMessage]);
  };

  const clearConversation = () => {
    if (window.confirm('确定要清空当前对话吗？')) {
      setMessages([]);
      setSuggestions([]);
    }
  };

  const exportConversation = () => {
    const conversationData = {
      messages: messages,
      assistant: selectedAssistant,
      context: conversationContext,
      exportTime: new Date().toISOString()
    };
    
    const dataStr = JSON.stringify(conversationData, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const exportFileDefaultName = `ai_conversation_${new Date().toISOString().split('T')[0]}.json`;
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  return (
    <div className="ai-assistant-container">
      <div className="ai-assistant-header">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-bold text-gray-800">AI智能助手</h1>
          <div className="flex items-center space-x-4">
            <button
              onClick={exportConversation}
              className="flex items-center px-3 py-2 text-sm bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
            >
              <Download className="w-4 h-4 mr-2" />
              导出
            </button>
            <button
              onClick={clearConversation}
              className="flex items-center px-3 py-2 text-sm bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              清空
            </button>
            <button
              onClick={() => setShowSettings(true)}
              className="flex items-center px-3 py-2 text-sm bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors"
            >
              <Settings className="w-4 h-4 mr-2" />
              设置
            </button>
          </div>
        </div>

        {/* AI助手选择 */}
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-3">选择AI助手</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {aiAssistants.map(assistant => (
              <button
                key={assistant.id}
                onClick={() => selectAssistant(assistant)}
                className={`p-4 rounded-lg border-2 transition-all ${
                  selectedAssistant?.id === assistant.id
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300 bg-white'
                }`}
              >
                <div className="flex items-center space-x-3 mb-2">
                  <div className="text-2xl">{assistant.avatar}</div>
                  <div className="text-left">
                    <div className="font-medium text-gray-800">{assistant.name}</div>
                    <div className={`text-xs ${
                      assistant.status === 'active' ? 'text-green-600' : 'text-gray-500'
                    }`}>
                      {assistant.status === 'active' ? '在线' : '离线'}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-gray-600 mb-2">{assistant.personality}</div>
                <div className="flex flex-wrap gap-1">
                  {assistant.expertise.slice(0, 2).map(skill => (
                    <span key={skill} className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded">
                      {skill}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* 当前助手信息 */}
        {selectedAssistant && (
          <div className="bg-white rounded-lg shadow-sm border p-4 mb-6">
            <div className="flex items-center space-x-4">
              <div className="text-3xl">{selectedAssistant.avatar}</div>
              <div className="flex-1">
                <div className="flex items-center space-x-2 mb-1">
                  <h3 className="font-semibold text-gray-800">{selectedAssistant.name}</h3>
                  <span className={`px-2 py-1 text-xs rounded ${
                    selectedAssistant.status === 'active' 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-gray-100 text-gray-600'
                  }`}>
                    {selectedAssistant.status === 'active' ? '在线' : '离线'}
                  </span>
                </div>
                <p className="text-sm text-gray-600 mb-2">{selectedAssistant.personality}</p>
                <div className="flex flex-wrap gap-2">
                  {selectedAssistant.expertise.map(skill => (
                    <span key={skill} className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 加载状态 */}
      {isLoading && (
        <div className="flex flex-col items-center justify-center h-64">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin mb-4" />
          <p className="text-gray-600">正在连接AI服务...</p>
        </div>
      )}
      
      {/* Ollama服务不可用提示 */}
      {!isLoading && !ollamaAvailable && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
          <div className="flex">
            <AlertCircle className="w-5 h-5 text-yellow-600 mr-2 flex-shrink-0" />
            <div>
              <h3 className="text-sm font-medium text-yellow-800">AI服务不可用</h3>
              <p className="text-sm text-yellow-700 mt-1">
                无法连接到Ollama服务。请确保Ollama已安装并正在运行，然后刷新页面。
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3 space-y-6">
          {/* AI助手选择 */}
          <div className="bg-white rounded-lg shadow-sm border p-4">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">选择AI助手</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {aiAssistants.map(assistant => (
                <button
                  key={assistant.id}
                  onClick={() => selectAssistant(assistant)}
                  className={`p-3 rounded-lg border transition-all ${
                    selectedAssistant?.id === assistant.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300 bg-white'
                  } ${!ollamaAvailable ? 'opacity-60 cursor-not-allowed' : ''}`}
                  disabled={!ollamaAvailable}
                >
                  <div className="flex flex-col items-center text-center">
                    <div className="w-12 h-12 rounded-full flex items-center justify-center mb-2 bg-blue-100">
                      <span className="text-2xl">{assistant.avatar}</span>
                    </div>
                    <h3 className="font-medium text-gray-900">{assistant.name}</h3>
                    <p className="text-xs text-gray-500 mt-1">{assistant.personality}</p>
                    <div className="flex items-center mt-2">
                      <div className={`w-2 h-2 rounded-full mr-1 ${assistant.status === 'active' ? 'bg-green-400' : 'bg-gray-300'}`}></div>
                      <span className="text-xs text-gray-500">{assistant.status === 'active' ? '在线' : '离线'}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 当前助手信息 */}
          {selectedAssistant && (
            <div className="bg-white rounded-lg shadow-sm border p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center bg-blue-100">
                    <span className="text-xl">{selectedAssistant.avatar}</span>
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-900">{selectedAssistant.name}</h3>
                    <p className="text-sm text-gray-500">{selectedAssistant.personality}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className={`px-2 py-1 text-xs rounded-full ${
                    selectedAssistant.status === 'active' 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    {selectedAssistant.status === 'active' ? '在线' : '离线'}
                  </span>
                  <button
                    onClick={() => setShowSettings(true)}
                    className="p-1 text-gray-400 hover:text-gray-600"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-gray-100">
                <div className="flex flex-wrap gap-2">
                  {selectedAssistant.expertise.map(skill => (
                    <span key={skill} className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-full">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 聊天区域 */}
          <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
            <div className="border-b border-gray-200 px-4 py-3 flex items-center justify-between">
              <h3 className="font-medium text-gray-900">对话</h3>
              <div className="flex items-center space-x-2">
                <button
                  onClick={clearConversation}
                  className="p-1 text-gray-400 hover:text-gray-600"
                  title="清空对话"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  onClick={exportConversation}
                  className="p-1 text-gray-400 hover:text-gray-600"
                  title="导出对话"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>
            
            <div className="h-96 overflow-y-auto p-4 space-y-4">
              {messages.length === 0 ? (
                <div className="text-center text-gray-500 py-8">
                  <Bot className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                  <p>开始与{selectedAssistant?.name || 'AI助手'}对话</p>
                  <p className="text-sm mt-1">输入消息或选择下方的快速建议</p>
                </div>
              ) : (
                messages.map(message => (
                  <div
                    key={message.id}
                    className={`flex space-x-3 ${
                      message.role === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {message.role === 'assistant' && (
                      <div className="flex-shrink-0">
                        <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                          <Bot className="w-4 h-4 text-white" />
                        </div>
                      </div>
                    )}
                    
                    <div className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                      message.role === 'user'
                        ? 'bg-blue-500 text-white'
                        : message.role === 'system'
                        ? 'bg-gray-100 text-gray-600'
                        : 'bg-gray-50 text-gray-800'
                    }`}>
                      {message.role === 'assistant' ? (
                        <div className="prose prose-sm max-w-none">
                          <ReactMarkdown 
                            remarkPlugins={[remarkGfm]}
                            rehypePlugins={[rehypeHighlight]}
                            components={{
                              // 自定义组件样式以适应聊天界面
                              h1: ({node, ...props}) => <h1 className="text-lg font-bold mb-2" {...props} />,
                              h2: ({node, ...props}) => <h2 className="text-md font-semibold mb-2" {...props} />,
                              h3: ({node, ...props}) => <h3 className="text-sm font-semibold mb-1" {...props} />,
                              p: ({node, ...props}) => <p className="mb-2" {...props} />,
                              ul: ({node, ...props}) => <ul className="list-disc list-inside mb-2" {...props} />,
                              ol: ({node, ...props}) => <ol className="list-decimal list-inside mb-2" {...props} />,
                              li: ({node, ...props}) => <li className="mb-1" {...props} />,
                              code: ({node, ...props}) => 
                                  <code className="bg-gray-200 px-1 py-0.5 rounded text-sm" {...props} />,
                              pre: ({node, ...props}) => <pre className="bg-gray-100 p-2 rounded overflow-x-auto mb-2" {...props} />,
                              blockquote: ({node, ...props}) => <blockquote className="border-l-4 border-gray-300 pl-3 italic my-2" {...props} />,
                              a: ({node, ...props}) => <a className="text-blue-600 underline" target="_blank" rel="noopener noreferrer" {...props} />,
                            }}
                          >
                            {message.content}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        <div className="whitespace-pre-wrap">{message.content}</div>
                      )}
                    </div>
                    
                    <div className="text-xs text-gray-500 mt-1">
                      {new Date(message.timestamp).toLocaleTimeString()}
                    </div>
                    
                    {message.suggestions && message.suggestions.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {message.suggestions.map((suggestion, index) => (
                          <button
                            key={index}
                            onClick={() => setInputMessage(suggestion)}
                            className="block w-full text-left px-3 py-2 bg-gray-100 hover:bg-gray-200 text-sm text-gray-700 rounded transition-colors"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    )}
                    
                    {message.role === 'user' && (
                      <div className="flex-shrink-0 order-2">
                        <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                          <User className="w-4 h-4 text-white" />
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
              
              {isTyping && (
                <div className="flex space-x-3">
                  <div className="flex-shrink-0">
                    <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                      <Bot className="w-4 h-4 text-white" />
                    </div>
                  </div>
                  <div className="bg-gray-50 rounded-lg px-4 py-2">
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                    </div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>
            
            {/* 输入区域 */}
            <div className="border-t border-gray-200 p-4 relative">
              {/* 快速建议 */}
              {suggestions.length > 0 && (
                <div className="mb-3">
                  <div className="text-sm text-gray-600 mb-2">快速建议:</div>
                  <div className="flex flex-wrap gap-2">
                    {suggestions.slice(0, 4).map((suggestion, index) => (
                      <button
                        key={index}
                        onClick={() => setInputMessage(suggestion)}
                        className="px-3 py-1 bg-gray-100 hover:bg-gray-200 text-sm text-gray-700 rounded-full transition-colors"
                        disabled={!ollamaAvailable}
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              <div className="flex space-x-3 relative">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputMessage}
                  onChange={handleInputChange}
                  onKeyPress={handleKeyPress}
                  onKeyDown={handleKeyDown}
                  placeholder={`与${selectedAssistant?.name}对话...`}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  disabled={!selectedAssistant || isTyping || !ollamaAvailable}
                />
                <button
                  onClick={sendMessage}
                  disabled={!inputMessage.trim() || !selectedAssistant || isTyping || !ollamaAvailable}
                  className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>

              {/* 当前助手提示 */}
              {selectedAssistant && (
                <div className="mt-2 flex items-center space-x-2 text-sm text-gray-600">
                  <span>当前助手:</span>
                  <span className="inline-flex items-center px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs">
                    <span className="mr-1">{selectedAssistant.avatar}</span>
                    {selectedAssistant.name}
                  </span>
                </div>
              )}

              {/* 助手选择下拉框 */}
              {showAssistantDropdown && (
                <div 
                  className="fixed z-[9999] bg-white border-2 border-blue-500 rounded-lg shadow-2xl max-h-60 overflow-y-auto w-80"
                  style={{
                    top: assistantDropdownPosition.top,
                    left: assistantDropdownPosition.left,
                    backgroundColor: 'white',
                    border: '2px solid blue'
                  }}
                >
                  <div className="p-2 border-b border-gray-100 bg-gray-50">
                    <span className="text-xs font-medium text-gray-700">选择AI助手</span>
                  </div>
                  {aiAssistants.map((assistant, index) => (
                    <div
                      key={assistant.id}
                      onClick={() => handleSelectAssistant(assistant)}
                      className={`px-3 py-2 cursor-pointer transition-colors ${
                        index === selectedAssistantIndex 
                          ? 'bg-blue-500 text-white' 
                          : 'hover:bg-blue-50'
                      }`}
                    >
                      <div className="flex items-center space-x-2">
                        <span className="text-lg">{assistant.avatar}</span>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm">{assistant.name}</div>
                          <div className="text-xs text-gray-500 truncate">{assistant.personality}</div>
                        </div>
                        {index === selectedAssistantIndex && (
                          <div className="w-2 h-2 bg-white rounded-full"></div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 侧边栏 */}
        <div className="space-y-6">
          {/* 快速操作 */}
          <div className="bg-white rounded-lg shadow-sm border p-4">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center">
              <Target className="w-4 h-4 mr-2" />
              快速操作
            </h3>
            <div className="space-y-2">
              <button
                onClick={handleNewConversation}
                className="w-full flex items-center justify-center gap-2 py-2 px-4 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg hover:from-blue-600 hover:to-blue-700 transition-all duration-200 shadow-sm hover:shadow-md transform hover:-translate-y-0.5"
              >
                <Plus className="w-4 h-4" />
                开始新对话
              </button>
              <button
                onClick={saveConversationToHistory}
                disabled={messages.length === 0}
                className={`w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg transition-all duration-200 shadow-sm hover:shadow-md transform hover:-translate-y-0.5 ${
                  messages.length === 0
                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    : 'bg-gradient-to-r from-green-500 to-green-600 text-white hover:from-green-600 hover:to-green-700'
                }`}
              >
                <Save className="w-4 h-4" />
                保存对话历史
              </button>
              <button
                onClick={exportConversation}
                disabled={messages.length === 0}
                className={`w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg transition-all duration-200 shadow-sm hover:shadow-md transform hover:-translate-y-0.5 ${
                  messages.length === 0
                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    : 'bg-gradient-to-r from-purple-500 to-purple-600 text-white hover:from-purple-600 hover:to-purple-700'
                }`}
              >
                <Download className="w-4 h-4" />
                导出分析报告
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 历史记录侧边栏 */}
      <div className={`fixed inset-y-0 left-0 z-50 w-80 bg-white shadow-lg transform transition-transform duration-300 ease-in-out ${
        showHistory ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="flex flex-col h-full">
          {/* 侧边栏头部 */}
          <div className="flex items-center justify-between p-4 border-b">
            <h2 className="text-lg font-semibold text-gray-800">对话历史</h2>
            <button
              onClick={() => setShowHistory(false)}
              className="p-1 rounded-full hover:bg-gray-100"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* 搜索框 */}
          <div className="px-4 pb-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              <input
                type="text"
                placeholder="搜索对话历史..."
                value={searchQuery}
                onChange={(e) => handleSearchHistory(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* 历史记录列表 */}
          <div className="flex-1 overflow-y-auto p-4">
            {filteredHistory.length === 0 ? (
              <div className="text-center text-gray-500 py-8">
                <MessageSquare className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                <p>{searchQuery ? '没有找到匹配的对话' : '暂无对话历史'}</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredHistory.map((conversation) => (
                  <div
                    key={conversation.id}
                    onClick={() => loadConversation(conversation.id)}
                    className={`p-3 rounded-lg cursor-pointer transition-colors ${
                      currentConversationId === conversation.id
                        ? 'bg-blue-500 border border-blue-200'
                        : 'bg-gray-50 hover:bg-gray-100'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-gray-900 truncate">{conversation.title}</h3>
                        <div className="flex items-center mt-1 text-xs text-gray-500">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                            {aiAssistants.find(a => a.id === conversation.assistantId)?.name || '未知助手'}
                          </span>
                          <span className="ml-2 flex items-center">
                            <Clock className="w-3 h-3 mr-1" />
                            {new Date(conversation.updatedAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={(e) => handleDeleteConversation(conversation.id, e)}
                        className="ml-2 p-1 text-gray-400 hover:text-red-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 侧边栏底部操作 */}
          <div className="p-4 border-t">
            <button
              onClick={handleClearAllHistory}
              className="w-full py-2 px-4 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors text-sm font-medium"
            >
              清空所有历史
            </button>
          </div>
        </div>
      </div>

      {/* 历史记录遮罩层 */}
      {showHistory && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40"
          onClick={() => setShowHistory(false)}
        />
      )}

      {/* 设置模态框 */}
      {showSettings && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">AI助手设置</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  响应速度
                </label>
                <select className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                  <option>快速 (0.5-1秒)</option>
                  <option>标准 (1-2秒)</option>
                  <option>慢速 (2-3秒)</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  回复详细程度
                </label>
                <select className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                  <option>简洁</option>
                  <option>标准</option>
                  <option>详细</option>
                  <option>非常详细</option>
                </select>
              </div>
              
              <div className="flex items-center">
                <input 
                  type="checkbox" 
                  id="auto-save" 
                  className="mr-2" 
                  checked={autoSaveHistory}
                  onChange={(e) => {
                    setAutoSaveHistory(e.target.checked);
                    setLocalStorageItem('ai_auto_save_history', e.target.checked);
                  }}
                />
                <label htmlFor="auto-save" className="text-sm text-gray-700">
                  自动保存对话历史
                </label>
              </div>
              
              <div className="flex items-center">
                <input type="checkbox" id="smart-suggestions" className="mr-2" defaultChecked />
                <label htmlFor="smart-suggestions" className="text-sm text-gray-700">
                  启用智能建议
                </label>
              </div>
              
              <div className="flex items-center">
                <input type="checkbox" id="context-memory" className="mr-2" defaultChecked />
                <label htmlFor="context-memory" className="text-sm text-gray-700">
                  启用上下文记忆
                </label>
              </div>
            </div>
            
            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                取消
              </button>
              <button
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
              >
                保存设置
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AIAssistantUI;