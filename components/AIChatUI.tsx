import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Send, Bot, User, Settings, Download, RefreshCw, Brain, Lightbulb } from 'lucide-react';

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
  confidence?: number;
}

interface AIChatConfig {
  model: string;
  temperature: number;
  maxTokens: number;
  enableSuggestions: boolean;
  enableContext: boolean;
  enableLearning: boolean;
}

interface AIModelStatus {
  name: string;
  status: 'online' | 'offline' | 'loading';
  responseTime?: number;
  lastUsed?: string;
}

const AIChatUI: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [config, setConfig] = useState<AIChatConfig>({
    model: 'llama2',
    temperature: 0.7,
    maxTokens: 1000,
    enableSuggestions: true,
    enableContext: true,
    enableLearning: true
  });
  const [showSettings, setShowSettings] = useState(false);
  const [modelStatuses, setModelStatuses] = useState<AIModelStatus[]>([
    { name: 'llama2', status: 'online', responseTime: 120 },
    { name: 'mistral', status: 'loading' },
    { name: 'codellama', status: 'offline' }
  ]);
  const [isConnected, setIsConnected] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // 初始化消息
  useEffect(() => {
    const initialMessages: Message[] = [
      {
        id: '1',
        role: 'assistant',
        content: '你好！我是你的AI助手，具备深度学习和智能对话能力。我可以帮助你处理任务、分析情绪、提供建议，甚至预测你的需求。有什么可以帮助你的吗？',
        timestamp: new Date().toISOString(),
        suggestions: ['今天有什么任务需要完成？', '帮我分析最近的情绪状态', '预测一下我今天的工作效率', '推荐一个番茄工作法设置']
      }
    ];
    setMessages(initialMessages);
  }, []);

  // 滚动到底部
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // 发送消息
  const sendMessage = useCallback(async () => {
    if (!inputMessage.trim() || isTyping) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputMessage.trim(),
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsTyping(true);

    // 模拟AI响应
    setTimeout(() => {
      const aiResponses = [
        '基于你的输入，我分析了相关的模式和趋势。根据我的学习算法，建议如下：',
        '我理解你的需求。通过深度学习分析，我可以为你提供个性化的建议：',
        '很有趣的问题！让我运用我的智能分析能力来帮助你：',
        '根据我的预测模型和上下文理解，这里是最佳解决方案：'
      ];

      const randomResponse = aiResponses[Math.floor(Math.random() * aiResponses.length)];
      const contextualResponse = `${randomResponse}\n\n${generateContextualResponse(inputMessage)}`;

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: contextualResponse,
        timestamp: new Date().toISOString(),
        confidence: Math.random() * 0.3 + 0.7,
        suggestions: generateSuggestions(inputMessage)
      };

      setMessages(prev => [...prev, aiMessage]);
      setIsTyping(false);
    }, 1500 + Math.random() * 2000);
  }, [inputMessage, isTyping]);

  // 生成上下文相关的响应
  const generateContextualResponse = (input: string): string => {
    const lowerInput = input.toLowerCase();
    
    if (lowerInput.includes('任务') || lowerInput.includes('工作')) {
      return '我建议你使用番茄工作法来提高效率。根据你的历史数据，25分钟工作+5分钟休息的模式最适合你。另外，我可以帮你分析任务的优先级和预计完成时间。';
    } else if (lowerInput.includes('情绪') || lowerInput.includes('心情')) {
      return '我检测到你最近的情绪波动。建议进行5分钟的正念冥想，或者听一些轻音乐。根据我的情感分析模型，你的情绪曲线显示下午3-5点是情绪低谷期。';
    } else if (lowerInput.includes('预测') || lowerInput.includes('效率')) {
      return '基于我的机器学习模型分析，你今天的工作效率预计为85%。高峰期在上午9-11点，建议安排重要任务在这个时段。下午2-3点效率可能下降20%。';
    } else if (lowerInput.includes('提醒') || lowerInput.includes('通知')) {
      return '我的智能提醒系统已经学习了你的行为模式。建议设置基于位置的提醒（到家后）、时间提醒（晚上8点）和情境提醒（天气变冷时）。';
    } else {
      return '我的深度分析表明，你的问题涉及多个维度。我可以运用自然语言处理、情感分析和预测建模来为你提供全面的解决方案。需要我详细解释任何特定方面吗？';
    }
  };

  // 生成建议
  const generateSuggestions = (input: string): string[] => {
    const suggestions = [
      '告诉我更多关于你的具体需求',
      '需要我分析你的历史数据吗？',
      '想要查看个性化推荐吗？',
      '需要设置智能提醒吗？'
    ];
    return suggestions.slice(0, 3);
  };

  // 处理按键
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // 处理建议点击
  const handleSuggestionClick = (suggestion: string) => {
    setInputMessage(suggestion);
    inputRef.current?.focus();
  };

  // 刷新模型状态
  const refreshModelStatus = () => {
    setModelStatuses(prev => prev.map(model => ({
      ...model,
      status: Math.random() > 0.3 ? 'online' : Math.random() > 0.5 ? 'loading' : 'offline' as 'online' | 'offline' | 'loading',
      responseTime: model.status === 'online' ? Math.floor(Math.random() * 200) + 50 : undefined
    })));
  };

  // 导出聊天记录
  const exportChat = () => {
    const chatData = {
      messages,
      config,
      exportTime: new Date().toISOString(),
      stats: {
        totalMessages: messages.length,
        userMessages: messages.filter(m => m.role === 'user').length,
        aiMessages: messages.filter(m => m.role === 'assistant').length,
        averageConfidence: messages.filter(m => m.confidence).reduce((acc, m) => acc + (m.confidence || 0), 0) / messages.filter(m => m.confidence).length
      }
    };

    const blob = new Blob([JSON.stringify(chatData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-chat-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full flex flex-col bg-white rounded-lg shadow-lg overflow-hidden">
      {/* 头部 */}
      <div className="bg-gradient-to-r from-blue-500 to-purple-600 text-white p-5 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold">AI智能助手</h2>
              <p className="text-sm opacity-80">深度学习 · 智能对话 · 个性化推荐</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-400'}`}></div>
            <span className="text-sm">{isConnected ? '在线' : '离线'}</span>
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
        
        {/* 快速操作 */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={refreshModelStatus}
            className="px-3 py-1 bg-white bg-opacity-20 rounded-full text-xs hover:bg-opacity-30 transition-colors flex items-center space-x-1"
          >
            <RefreshCw className="w-3 h-3" />
            <span>刷新模型</span>
          </button>
          <button
            onClick={exportChat}
            className="px-3 py-1 bg-white bg-opacity-20 rounded-full text-xs hover:bg-opacity-30 transition-colors flex items-center space-x-1"
          >
            <Download className="w-3 h-3" />
            <span>导出记录</span>
          </button>
        </div>
      </div>

      {/* 消息区域 */}
      <div className="flex-1 overflow-y-auto p-5 bg-gray-50">
        {messages.map((message) => (
          <div key={message.id} className={`flex mb-4 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`flex items-start space-x-2 max-w-md ${message.role === 'user' ? 'flex-row-reverse space-x-reverse' : ''}`}>
              {message.role !== 'user' && (
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                  message.role === 'assistant' ? 'bg-blue-500 text-white' : 'bg-yellow-500 text-white'
                }`}>
                  {message.role === 'assistant' ? <Bot className="w-4 h-4" /> : <Lightbulb className="w-4 h-4" />}
                </div>
              )}
              <div className={`space-y-2 ${message.role === 'user' ? 'items-end' : 'items-start'} flex flex-col`}>
                <div className={`px-4 py-2 rounded-lg ${
                  message.role === 'user' 
                    ? 'bg-green-500 text-white' 
                    : message.role === 'system'
                    ? 'bg-yellow-100 border border-yellow-300 text-yellow-800'
                    : 'bg-white border border-gray-200 text-gray-800'
                }`}>
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  {message.confidence && (
                    <div className="mt-1 text-xs opacity-70">
                      置信度: {(message.confidence * 100).toFixed(1)}%
                    </div>
                  )}
                </div>
                <div className="flex items-center space-x-2 text-xs text-gray-500">
                  <span>{new Date(message.timestamp).toLocaleTimeString()}</span>
                  {message.role === 'assistant' && <Brain className="w-3 h-3" />}
                </div>
                
                {/* 建议 */}
                {message.suggestions && message.suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {message.suggestions.map((suggestion, index) => (
                      <button
                        key={index}
                        onClick={() => handleSuggestionClick(suggestion)}
                        className="px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs rounded-full transition-colors"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        
        {/* 打字指示器 */}
        {isTyping && (
          <div className="flex mb-4">
            <div className="flex items-start space-x-2">
              <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center flex-shrink-0">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div className="bg-white border border-gray-200 rounded-lg px-4 py-2">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                </div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* 输入区域 */}
      <div className="border-t border-gray-200 bg-white p-4">
        <div className="flex space-x-3">
          <textarea
            ref={inputRef}
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="输入你的消息... (Shift+Enter换行)"
            className="flex-1 p-3 border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            rows={2}
            disabled={isTyping}
          />
          <button
            onClick={sendMessage}
            disabled={!inputMessage.trim() || isTyping}
            className="px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center space-x-2"
          >
            <Send className="w-4 h-4" />
            <span>发送</span>
          </button>
        </div>
      </div>

      {/* 设置面板 */}
      {showSettings && (
        <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="bg-gradient-to-r from-blue-500 to-purple-600 text-white p-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold flex items-center space-x-2">
                <Settings className="w-5 h-5" />
                <span>AI设置</span>
              </h3>
              <button
                onClick={() => setShowSettings(false)}
                className="p-1 hover:bg-white hover:bg-opacity-20 rounded transition-colors"
              >
                ✕
              </button>
            </div>
            
            <div className="p-4 space-y-4">
              {/* 模型状态 */}
              <div>
                <h4 className="font-medium text-gray-800 mb-2">模型状态</h4>
                <div className="space-y-2">
                  {modelStatuses.map((model) => (
                    <div key={model.name} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                      <div className="flex items-center space-x-2">
                        <div className={`w-2 h-2 rounded-full ${
                          model.status === 'online' ? 'bg-green-500' :
                          model.status === 'loading' ? 'bg-yellow-500' : 'bg-red-500'
                        }`}></div>
                        <span className="text-sm font-medium">{model.name}</span>
                      </div>
                      <div className="text-xs text-gray-500">
                        {model.status === 'online' && model.responseTime && `${model.responseTime}ms`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 配置选项 */}
              <div>
                <h4 className="font-medium text-gray-800 mb-2">配置选项</h4>
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">模型选择</label>
                    <select
                      value={config.model}
                      onChange={(e) => setConfig(prev => ({ ...prev, model: e.target.value }))}
                      className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="llama2">Llama 2</option>
                      <option value="mistral">Mistral</option>
                      <option value="codellama">Code Llama</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">温度: {config.temperature}</label>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.1"
                      value={config.temperature}
                      onChange={(e) => setConfig(prev => ({ ...prev, temperature: parseFloat(e.target.value) }))}
                      className="w-full"
                    />
                  </div>

                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="suggestions"
                      checked={config.enableSuggestions}
                      onChange={(e) => setConfig(prev => ({ ...prev, enableSuggestions: e.target.checked }))}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <label htmlFor="suggestions" className="text-sm font-medium text-gray-700">启用智能建议</label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="context"
                      checked={config.enableContext}
                      onChange={(e) => setConfig(prev => ({ ...prev, enableContext: e.target.checked }))}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <label htmlFor="context" className="text-sm font-medium text-gray-700">启用上下文理解</label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="learning"
                      checked={config.enableLearning}
                      onChange={(e) => setConfig(prev => ({ ...prev, enableLearning: e.target.checked }))}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <label htmlFor="learning" className="text-sm font-medium text-gray-700">启用自适应学习</label>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="p-4 border-t border-gray-200 flex justify-end space-x-2">
              <button
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
              >
                取消
              </button>
              <button
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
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

export default AIChatUI;