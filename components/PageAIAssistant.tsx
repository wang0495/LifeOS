/**
 * 页面AI助手组件 - 为各个页面提供AI提醒和问答功能
 */

import React, { useState, useEffect, useRef } from 'react';
import { Bot, MessageSquare, Lightbulb, Send, X, RefreshCw, Loader2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { 
  pageAIIntegrationService, 
  PageData, 
  PageType, 
  AIQA 
} from '../services/PageAIIntegrationService';
import { isModuleAIEnabled } from './settings/AISettings';

interface PageAIAssistantProps {
  pageType: PageType;
  pageData: any;
  userContext?: {
    currentMood?: string;
    recentActivities?: string[];
    goals?: string[];
    preferences?: Record<string, any>;
  };
  className?: string;
}

export const PageAIAssistant: React.FC<PageAIAssistantProps> = ({
  pageType,
  pageData,
  userContext,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'reminders' | 'qa'>('qa');
  const [qaHistory, setQaHistory] = useState<AIQA[]>([]);
  const [question, setQuestion] = useState<string>('');
  const [isLoadingQA, setIsLoadingQA] = useState<boolean>(false);
  const [isAIEnabled, setIsAIEnabled] = useState<boolean>(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 初始化加载数据
  useEffect(() => {
    // 检查AI功能是否启用
    const aiEnabled = isModuleAIEnabled('aiAssistant');
    setIsAIEnabled(aiEnabled);
    
    loadQAHistory();
  }, [pageType]);

  // 滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [qaHistory]);

  /**
   * 加载问答历史
   */
  const loadQAHistory = () => {
    const savedHistory = pageAIIntegrationService.getPageQAHistory(pageType);
    setQaHistory(savedHistory);
  };

  /**
   * 提交问题
   */
  const submitQuestion = async () => {
    if (!question.trim()) return;
    
    if (!isAIEnabled) {
      console.warn('AI功能已禁用，无法回答问题');
      // 添加一个提示回答
      const aiDisabledQA: AIQA = {
        id: `qa-${Date.now()}`,
        question,
        answer: 'AI功能已禁用，无法回答您的问题。请在设置中开启AI功能后重试。',
        context: {},
        timestamp: new Date().toISOString(),
        pageType
      };
      setQaHistory(prev => [...prev, aiDisabledQA]);
      setQuestion('');
      return;
    }
    
    setIsLoadingQA(true);
    try {
      const pageDataForAI: PageData = {
        pageType,
        data: pageData,
        userContext
      };
      
      const qa = await pageAIIntegrationService.answerPageQuestion(pageDataForAI, question);
      setQaHistory(prev => [...prev, qa]);
      setQuestion('');
    } catch (error) {
      console.error('提交问题失败:', error);
    } finally {
      setIsLoadingQA(false);
    }
  };



  // 如果助手未打开，显示浮动按钮
  if (!isOpen) {
    return (
      <div className={`fixed bottom-6 right-6 z-50 ${className}`}>
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center justify-center w-14 h-14 bg-blue-600 text-white rounded-full shadow-lg hover:bg-blue-700 transition-colors"
          title="AI助手"
        >
          <Bot className="w-6 h-6" />
        </button>
      </div>
    );
  }

  return (
    <div className={`fixed bottom-6 right-6 z-50 w-96 bg-white rounded-lg shadow-xl border border-gray-200 ${className}`}>
      {/* 头部 */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-t-lg">
        <div className="flex items-center space-x-2">
          <Bot className="w-5 h-5" />
          <h3 className="font-medium">AI助手</h3>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsOpen(false)}
            className="p-1 rounded hover:bg-white hover:bg-opacity-20 transition-colors"
            title="关闭"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 内容区域 */}
      {/* 标签页 */}
      <div className="flex border-b border-gray-200">
        <button
          onClick={() => setActiveTab('qa')}
          className={`flex-1 py-3 text-sm font-medium transition-colors ${
            activeTab === 'qa'
              ? 'text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          问答
        </button>
      </div>

      {/* 问答标签页 */}
      {activeTab === 'qa' && (
        <div className="flex flex-col h-96">
          {/* 问答历史 */}
          <div className="flex-1 p-4 overflow-y-auto">
            {qaHistory.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <MessageSquare className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                <p>暂无问答记录</p>
                <p className="text-xs mt-1">在下方输入问题，AI将基于当前页面数据为您解答</p>
              </div>
            ) : (
              <div className="space-y-3">
                {qaHistory.map((qa) => (
                  <div key={qa.id} className="space-y-2">
                    <div className="flex items-start space-x-2">
                      <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                        <span className="text-xs text-blue-600 font-medium">您</span>
                      </div>
                      <div className="flex-1 bg-gray-100 rounded-lg p-2">
                        <p className="text-sm text-gray-900">{qa.question}</p>
                      </div>
                    </div>
                    <div className="flex items-start space-x-2">
                      <div className="w-6 h-6 rounded-full bg-purple-100 flex items-center justify-center flex-shrink-0">
                        <Bot className="w-3 h-3 text-purple-600" />
                      </div>
                      <div className="flex-1 bg-purple-50 rounded-lg p-2">
                        <div className="prose prose-sm max-w-none">
                          <ReactMarkdown 
                            remarkPlugins={[remarkGfm]}
                            rehypePlugins={[rehypeHighlight]}
                            components={{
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
                            {qa.answer}
                          </ReactMarkdown>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* 输入区域 */}
          <div className="p-4 border-t border-gray-200">
            <div className="flex items-center space-x-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && submitQuestion()}
                placeholder="基于当前页面数据提问..."
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                disabled={isLoadingQA}
              />
              <button
                onClick={submitQuestion}
                disabled={!question.trim() || isLoadingQA}
                className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoadingQA ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PageAIAssistant;