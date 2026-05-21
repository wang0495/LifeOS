import React, { useState, useEffect } from 'react';
import { sceneAwareAI, Scene } from '../core/ai/SceneAwareAI';
import { executionPlanner, executionEngine, ExecutionPlan, PlanPreview } from '../core/ai/ExecutionPlanner';
import {
  AIResponseCard,
  AISuggestionCard,
  ExecutionPlanPreview,
  SceneIndicator
} from '../components/InteractiveAISuggestion';

/**
 * AI助手页面 - 差异化版本
 *
 * 核心差异化:
 * 1. 场景感知 - AI自动知道用户在哪个场景
 * 2. 可视化响应 - 不只是文本,还有图表和建议
 * 3. 可控执行 - 用户可以预览和确认AI的执行计划
 */
const AIAssistantPage: React.FC = () => {
  const [currentScene, setCurrentScene] = useState<Scene>('home');
  const [userInput, setUserInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState<any>(null);
  const [executionPlan, setExecutionPlan] = useState<ExecutionPlan | null>(null);
  const [planPreview, setPlanPreview] = useState<PlanPreview | null>(null);
  const [conversationHistory, setConversationHistory] = useState<any[]>([]);

  // 检测当前场景
  useEffect(() => {
    const scene = sceneAwareAI.detectCurrentScene();
    setCurrentScene(scene);
  }, []);

  // 处理用户输入
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userInput.trim()) return;

    setIsLoading(true);

    try {
      // 1. 场景化AI响应
      const response = await sceneAwareAI.respond(userInput);
      setAiResponse(response);

      // 2. 添加到对话历史
      setConversationHistory(prev => [
        ...prev,
        { role: 'user', content: userInput },
        { role: 'assistant', content: response.content, suggestions: response.suggestions }
      ]);

      // 3. 如果有执行意图,生成执行计划
      if (shouldGeneratePlan(userInput)) {
        const plan = await executionPlanner.generatePlan(userInput);
        const preview = await executionPlanner.previewPlan(plan);
        setExecutionPlan(plan);
        setPlanPreview(preview);
      }

    } catch (error) {
      console.error('AI响应失败:', error);
    } finally {
      setIsLoading(false);
      setUserInput('');
    }
  };

  // 判断是否需要生成执行计划
  const shouldGeneratePlan = (input: string): boolean => {
    const actionKeywords = ['整理', '规划', '安排', '优化', '调整', '创建', '删除'];
    return actionKeywords.some(keyword => input.includes(keyword));
  };

  // 确认执行计划
  const handleConfirmExecution = async () => {
    if (!executionPlan) return;

    setIsLoading(true);
    try {
      const result = await executionEngine.executePlan(
        executionPlan,
        (step, index) => {
          console.log(`执行进度: ${index + 1}/${executionPlan.steps.length}`);
        }
      );

      if (result.success) {
        setAiResponse({
          content: '✅ 执行完成!所有步骤已成功执行。',
          suggestions: []
        });
      } else {
        setAiResponse({
          content: `❌ 执行失败: ${result.error?.message}`,
          suggestions: []
        });
      }

      setExecutionPlan(null);
      setPlanPreview(null);

    } catch (error) {
      console.error('执行失败:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // 取消执行
  const handleCancelExecution = () => {
    setExecutionPlan(null);
    setPlanPreview(null);
  };

  return (
    <div className="page-container" style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      {/* 页面标题 */}
      <div className="page-header" style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: 700, marginBottom: '8px' }}>
          🤖 AI智能助手
        </h1>
        <p style={{ color: '#6b7280', fontSize: '16px' }}>
          场景感知 · 智能建议 · 可控执行
        </p>
      </div>

      {/* 差异化特性说明 */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
        gap: '16px',
        marginBottom: '24px'
      }}>
        <div style={{
          padding: '16px',
          backgroundColor: '#eff6ff',
          borderRadius: '8px',
          border: '1px solid #bfdbfe'
        }}>
          <h3 style={{ margin: '0 0 8px 0', fontSize: '15px', color: '#1e40af' }}>
            🎯 场景感知
          </h3>
          <p style={{ margin: 0, fontSize: '13px', color: '#3b82f6' }}>
            AI自动理解当前场景,无需重复描述上下文
          </p>
        </div>

        <div style={{
          padding: '16px',
          backgroundColor: '#f0fdf4',
          borderRadius: '8px',
          border: '1px solid #bbf7d0'
        }}>
          <h3 style={{ margin: '0 0 8px 0', fontSize: '15px', color: '#166534' }}>
            📊 可视化响应
          </h3>
          <p style={{ margin: 0, fontSize: '13px', color: '#22c55e' }}>
            不只是文本,还有图表、数据和建议
          </p>
        </div>

        <div style={{
          padding: '16px',
          backgroundColor: '#fef3c7',
          borderRadius: '8px',
          border: '1px solid #fde68a'
        }}>
          <h3 style={{ margin: '0 0 8px 0', fontSize: '15px', color: '#92400e' }}>
            ⚙️ 可控执行
          </h3>
          <p style={{ margin: 0, fontSize: '13px', color: '#f59e0b' }}>
            预览执行计划,确认后再执行,可撤销
          </p>
        </div>
      </div>

      {/* 场景指示器 */}
      <SceneIndicator scene={currentScene} />

      {/* 对话历史 */}
      {conversationHistory.length > 0 && (
        <div style={{ marginBottom: '24px' }}>
          {conversationHistory.map((msg, index) => (
            <div
              key={index}
              style={{
                marginBottom: '16px',
                padding: '16px',
                backgroundColor: msg.role === 'user' ? '#f3f4f6' : '#fff',
                borderRadius: '8px',
                border: `1px solid ${msg.role === 'user' ? '#e5e7eb' : '#3b82f6'}`
              }}
            >
              <div style={{
                fontSize: '12px',
                color: '#6b7280',
                marginBottom: '8px',
                fontWeight: 500
              }}>
                {msg.role === 'user' ? '👤 你' : '🤖 AI助手'}
              </div>
              <div style={{ fontSize: '15px' }}>{msg.content}</div>

              {/* AI建议 */}
              {msg.suggestions && msg.suggestions.length > 0 && (
                <div style={{ marginTop: '12px' }}>
                  {msg.suggestions.map((s: any, i: number) => (
                    <AISuggestionCard
                      key={i}
                      {...s}
                      onExecute={s.execute || (async () => console.log('执行建议'))}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 执行计划预览 */}
      {executionPlan && planPreview && (
        <div style={{ marginBottom: '24px' }}>
          <ExecutionPlanPreview
            plan={executionPlan}
            preview={planPreview}
            onConfirm={handleConfirmExecution}
            onCancel={handleCancelExecution}
          />
        </div>
      )}

      {/* AI响应 */}
      {aiResponse && !executionPlan && (
        <div style={{ marginBottom: '24px' }}>
          <AIResponseCard
            content={aiResponse.content}
            suggestions={aiResponse.suggestions?.map((s: any) => ({
              ...s,
              onExecute: s.execute || (async () => console.log('执行'))
            }))}
            visualization={aiResponse.visualization}
          />
        </div>
      )}

      {/* 输入框 */}
      <form onSubmit={handleSubmit} style={{
        display: 'flex',
        gap: '12px',
        alignItems: 'flex-end'
      }}>
        <div style={{ flex: 1 }}>
          <textarea
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            placeholder="输入你的问题或需求...&#10;&#10;示例:&#10;- 帮我整理任务&#10;- 规划下周安排&#10;- 分析我的习惯完成情况"
            style={{
              width: '100%',
              minHeight: '100px',
              padding: '12px',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              fontSize: '15px',
              resize: 'vertical',
              fontFamily: 'inherit'
            }}
            disabled={isLoading}
          />
        </div>
        <button
          type="submit"
          disabled={isLoading || !userInput.trim()}
          style={{
            padding: '12px 24px',
            backgroundColor: isLoading ? '#9ca3af' : '#3b82f6',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            cursor: isLoading ? 'not-allowed' : 'pointer',
            fontSize: '15px',
            fontWeight: 500,
            whiteSpace: 'nowrap'
          }}
        >
          {isLoading ? '处理中...' : '发送'}
        </button>
      </form>

      {/* 使用提示 */}
      <div style={{
        marginTop: '24px',
        padding: '16px',
        backgroundColor: '#f9fafb',
        borderRadius: '8px',
        fontSize: '13px',
        color: '#6b7280'
      }}>
        <p style={{ margin: '0 0 8px 0', fontWeight: 500 }}>💡 使用提示:</p>
        <ul style={{ margin: 0, paddingLeft: '20px' }}>
          <li>AI会自动感知你当前所在的场景(任务、日历、习惯等)</li>
          <li>对于执行类请求,AI会生成执行计划供你预览和确认</li>
          <li>所有建议都可以一键执行,或先预览详情</li>
        </ul>
      </div>
    </div>
  );
};

export default AIAssistantPage;
