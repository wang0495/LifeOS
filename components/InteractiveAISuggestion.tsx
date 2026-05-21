/**
 * 交互式AI建议组件
 * 核心差异化: 可视化+可交互的AI建议,而非纯文本
 */

import React, { useState } from 'react';
import { ExecutionPlan, PlanPreview } from '../core/ai/ExecutionPlanner';

interface AISuggestionProps {
  id: string;
  title: string;
  description: string;
  impact: 'low' | 'medium' | 'high';
  reversible: boolean;
  onExecute: () => Promise<void>;
  onDismiss?: () => void;
}

interface AIResponseCardProps {
  content: string;
  suggestions?: AISuggestionProps[];
  visualization?: {
    type: string;
    data: any;
  };
}

/**
 * AI建议卡片
 *
 * vs OpenAI CLAW:
 * - CLAW: 纯文本建议,用户需要手动执行
 * - SOP: 可交互的建议卡片,一键执行
 */
export function AISuggestionCard({
  id,
  title,
  description,
  impact,
  reversible,
  onExecute,
  onDismiss
}: AISuggestionProps) {
  const [isExecuting, setIsExecuting] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const impactColors = {
    low: '#10b981',
    medium: '#f59e0b',
    high: '#ef4444'
  };

  const handleExecute = async () => {
    setIsExecuting(true);
    try {
      await onExecute();
    } catch (error) {
      console.error('执行失败:', error);
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div className="ai-suggestion-card" style={{
      border: '1px solid #e5e7eb',
      borderRadius: '8px',
      padding: '16px',
      marginBottom: '12px',
      backgroundColor: '#fff'
    }}>
      {/* 标题和影响标签 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <h4 style={{ margin: 0, fontSize: '16px', fontWeight: 600 }}>{title}</h4>
        <span style={{
          padding: '4px 8px',
          borderRadius: '4px',
          fontSize: '12px',
          backgroundColor: impactColors[impact] + '20',
          color: impactColors[impact],
          fontWeight: 500
        }}>
          {impact === 'high' ? '高影响' : impact === 'medium' ? '中影响' : '低影响'}
        </span>
      </div>

      {/* 描述 */}
      <p style={{ margin: '0 0 12px 0', color: '#6b7280', fontSize: '14px' }}>{description}</p>

      {/* 可逆性提示 */}
      {reversible && (
        <div style={{ fontSize: '12px', color: '#10b981', marginBottom: '12px' }}>
          ✓ 此操作可撤销
        </div>
      )}

      {/* 操作按钮 */}
      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          onClick={handleExecute}
          disabled={isExecuting}
          style={{
            padding: '8px 16px',
            backgroundColor: isExecuting ? '#9ca3af' : '#3b82f6',
            color: '#fff',
            border: 'none',
            borderRadius: '6px',
            cursor: isExecuting ? 'not-allowed' : 'pointer',
            fontSize: '14px',
            fontWeight: 500
          }}
        >
          {isExecuting ? '执行中...' : '立即执行'}
        </button>

        <button
          onClick={() => setIsExpanded(!isExpanded)}
          style={{
            padding: '8px 16px',
            backgroundColor: '#f3f4f6',
            color: '#374151',
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            cursor: 'pointer',
            fontSize: '14px'
          }}
        >
          {isExpanded ? '收起详情' : '查看详情'}
        </button>

        {onDismiss && (
          <button
            onClick={onDismiss}
            style={{
              padding: '8px 16px',
              backgroundColor: 'transparent',
              color: '#6b7280',
              border: 'none',
              cursor: 'pointer',
              fontSize: '14px'
            }}
          >
            忽略
          </button>
        )}
      </div>

      {/* 展开详情 */}
      {isExpanded && (
        <div style={{
          marginTop: '12px',
          padding: '12px',
          backgroundColor: '#f9fafb',
          borderRadius: '6px',
          fontSize: '13px'
        }}>
          <p style={{ margin: '0 0 8px 0' }}><strong>执行影响:</strong> 将修改相关数据</p>
          <p style={{ margin: '0 0 8px 0' }}><strong>预计耗时:</strong> 约2秒</p>
          <p style={{ margin: 0 }}><strong>可撤销:</strong> {reversible ? '是' : '否'}</p>
        </div>
      )}
    </div>
  );
}

/**
 * AI响应卡片
 * 包含文本响应、可视化、建议
 */
export function AIResponseCard({ content, suggestions, visualization }: AIResponseCardProps) {
  return (
    <div className="ai-response-card" style={{
      padding: '20px',
      backgroundColor: '#fff',
      borderRadius: '8px',
      border: '1px solid #e5e7eb'
    }}>
      {/* AI文本响应 */}
      <div style={{ marginBottom: '16px' }}>
        <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.6 }}>{content}</p>
      </div>

      {/* 可视化部分 */}
      {visualization && (
        <div style={{
          marginBottom: '16px',
          padding: '16px',
          backgroundColor: '#f9fafb',
          borderRadius: '6px'
        }}>
          <h5 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#374151' }}>
            📊 数据可视化
          </h5>
          <AIVisualization type={visualization.type} data={visualization.data} />
        </div>
      )}

      {/* 智能建议 */}
      {suggestions && suggestions.length > 0 && (
        <div>
          <h5 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#374151' }}>
            💡 智能建议
          </h5>
          {suggestions.map((suggestion, index) => (
            <AISuggestionCard key={suggestion.id || index} {...suggestion} />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * 执行计划预览组件
 * 核心差异化: 透明化AI执行过程
 */
export function ExecutionPlanPreview({
  plan,
  preview,
  onConfirm,
  onCancel
}: {
  plan: ExecutionPlan;
  preview: PlanPreview;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="execution-plan-preview" style={{
      padding: '20px',
      backgroundColor: '#fff',
      borderRadius: '8px',
      border: '2px solid #3b82f6'
    }}>
      <h3 style={{ margin: '0 0 16px 0', fontSize: '18px' }}>
        📋 执行计划预览
      </h3>

      {/* 摘要 */}
      <div style={{
        padding: '12px',
        backgroundColor: '#eff6ff',
        borderRadius: '6px',
        marginBottom: '16px'
      }}>
        <p style={{ margin: 0, fontSize: '14px' }}>{preview.summary}</p>
      </div>

      {/* 警告 */}
      {preview.warnings.length > 0 && (
        <div style={{
          padding: '12px',
          backgroundColor: '#fef3c7',
          borderRadius: '6px',
          marginBottom: '16px'
        }}>
          {preview.warnings.map((warning, index) => (
            <p key={index} style={{ margin: '4px 0', fontSize: '13px', color: '#92400e' }}>
              {warning}
            </p>
          ))}
        </div>
      )}

      {/* 执行步骤 */}
      <div style={{ marginBottom: '16px' }}>
        <h4 style={{ margin: '0 0 12px 0', fontSize: '15px' }}>执行步骤:</h4>
        <ol style={{ margin: 0, paddingLeft: '20px' }}>
          {preview.details.map((step, index) => (
            <li key={step.id} style={{ marginBottom: '8px', fontSize: '14px' }}>
              <strong>{step.description}</strong>
              <span style={{ color: '#6b7280', marginLeft: '8px' }}>
                (预计 {step.estimatedTime}ms)
              </span>
            </li>
          ))}
        </ol>
      </div>

      {/* 操作按钮 */}
      <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
        <button
          onClick={onCancel}
          style={{
            padding: '10px 20px',
            backgroundColor: '#f3f4f6',
            color: '#374151',
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            cursor: 'pointer',
            fontSize: '14px'
          }}
        >
          取消
        </button>
        <button
          onClick={onConfirm}
          style={{
            padding: '10px 20px',
            backgroundColor: '#3b82f6',
            color: '#fff',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: 500
          }}
        >
          确认执行
        </button>
      </div>
    </div>
  );
}

/**
 * AI可视化组件
 * 根据不同类型渲染不同的可视化图表
 */
export function AIVisualization({ type, data }: { type: string; data: any }) {
  switch (type) {
    case 'task-stats':
      return <TaskStatsVisualization data={data} />;
    case 'progress-chart':
      return <ProgressChart data={data} />;
    case 'timeline':
      return <TimelineVisualization data={data} />;
    case 'distribution':
      return <DistributionChart data={data} />;
    default:
      return <DefaultVisualization type={type} data={data} />;
  }
}

/**
 * 任务统计可视化
 */
function TaskStatsVisualization({ data }: { data: any }) {
  const { total, completed, pending, inProgress, overdue } = data;

  const stats = [
    { label: '总计', value: total, color: '#3b82f6', icon: '📋' },
    { label: '已完成', value: completed, color: '#10b981', icon: '✅' },
    { label: '进行中', value: inProgress, color: '#f59e0b', icon: '🔄' },
    { label: '待处理', value: pending, color: '#6b7280', icon: '⏳' },
    { label: '已逾期', value: overdue, color: '#ef4444', icon: '⚠️' }
  ];

  const maxValue = Math.max(...stats.map(s => s.value), 1);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '12px' }}>
      {stats.map((stat, index) => (
        <div key={index} style={{
          padding: '12px',
          backgroundColor: '#fff',
          borderRadius: '6px',
          border: `2px solid ${stat.color}20`,
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '24px', marginBottom: '4px' }}>{stat.icon}</div>
          <div style={{ fontSize: '24px', fontWeight: 700, color: stat.color }}>{stat.value}</div>
          <div style={{ fontSize: '12px', color: '#6b7280' }}>{stat.label}</div>
          {/* 进度条 */}
          <div style={{
            marginTop: '8px',
            height: '4px',
            backgroundColor: '#e5e7eb',
            borderRadius: '2px',
            overflow: 'hidden'
          }}>
            <div style={{
              width: `${(stat.value / maxValue) * 100}%`,
              height: '100%',
              backgroundColor: stat.color,
              transition: 'width 0.3s ease'
            }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * 进度图表
 */
function ProgressChart({ data }: { data: any }) {
  const { current, total, label } = data;
  const percentage = total > 0 ? Math.round((current / total) * 100) : 0;

  return (
    <div style={{ textAlign: 'center', padding: '20px' }}>
      {/* 圆形进度 */}
      <div style={{
        width: '120px',
        height: '120px',
        margin: '0 auto 16px',
        position: 'relative',
        borderRadius: '50%',
        background: `conic-gradient(#3b82f6 0deg ${percentage * 3.6}deg, #e5e7eb ${percentage * 3.6}deg 360deg)`
      }}>
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '90px',
          height: '90px',
          backgroundColor: '#fff',
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '24px',
          fontWeight: 700,
          color: '#3b82f6'
        }}>
          {percentage}%
        </div>
      </div>
      <div style={{ fontSize: '16px', fontWeight: 600, color: '#374151' }}>
        {current} / {total}
      </div>
      {label && <div style={{ fontSize: '14px', color: '#6b7280', marginTop: '4px' }}>{label}</div>}
    </div>
  );
}

/**
 * 时间线可视化
 */
function TimelineVisualization({ data }: { data: any }) {
  const { events = [] } = data;

  return (
    <div style={{ padding: '8px 0' }}>
      {events.map((event: any, index: number) => (
        <div key={index} style={{
          display: 'flex',
          alignItems: 'flex-start',
          marginBottom: '16px',
          position: 'relative'
        }}>
          {/* 时间点 */}
          <div style={{
            width: '12px',
            height: '12px',
            borderRadius: '50%',
            backgroundColor: '#3b82f6',
            marginRight: '12px',
            marginTop: '4px',
            flexShrink: 0
          }} />
          {/* 连接线 */}
          {index < events.length - 1 && (
            <div style={{
              position: 'absolute',
              left: '5px',
              top: '20px',
              width: '2px',
              height: 'calc(100% + 4px)',
              backgroundColor: '#e5e7eb'
            }} />
          )}
          {/* 内容 */}
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '14px', fontWeight: 600, color: '#374151' }}>
              {event.title}
            </div>
            <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '2px' }}>
              {event.time}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * 分布图表
 */
function DistributionChart({ data }: { data: any }) {
  const { items = [] } = data;
  const total = items.reduce((sum: number, item: any) => sum + item.value, 0);

  return (
    <div>
      {items.map((item: any, index: number) => {
        const percentage = total > 0 ? (item.value / total) * 100 : 0;

        return (
          <div key={index} style={{ marginBottom: '12px' }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: '4px',
              fontSize: '13px'
            }}>
              <span style={{ color: '#374151' }}>{item.label}</span>
              <span style={{ color: '#6b7280' }}>{item.value} ({percentage.toFixed(1)}%)</span>
            </div>
            <div style={{
              height: '8px',
              backgroundColor: '#e5e7eb',
              borderRadius: '4px',
              overflow: 'hidden'
            }}>
              <div style={{
                width: `${percentage}%`,
                height: '100%',
                backgroundColor: item.color || '#3b82f6',
                transition: 'width 0.3s ease'
              }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * 默认可视化
 */
function DefaultVisualization({ type, data }: { type: string; data: any }) {
  return (
    <div style={{ fontSize: '13px', color: '#6b7280' }}>
      <p style={{ marginBottom: '8px' }}>可视化类型: {type}</p>
      <pre style={{
        padding: '8px',
        backgroundColor: '#f3f4f6',
        borderRadius: '4px',
        overflow: 'auto',
        fontSize: '12px'
      }}>
        {JSON.stringify(data, null, 2)}
      </pre>
    </div>
  );
}

/**
 * 场景指示器
 * 显示当前AI感知的场景
 */
export function SceneIndicator({ scene }: { scene: string }) {
  const sceneNames: Record<string, string> = {
    tasks: '📋 任务管理',
    calendar: '📅 日历规划',
    habits: '🎯 习惯养成',
    finance: '💰 财务管理',
    learning: '📚 学习成长',
    health: '🏃 健康管理',
    social: '👥 社交网络',
    diary: '📔 日记',
    home: '🏠 首页'
  };

  return (
    <div style={{
      display: 'inline-flex',
      alignItems: 'center',
      padding: '6px 12px',
      backgroundColor: '#eff6ff',
      borderRadius: '20px',
      fontSize: '13px',
      color: '#1e40af',
      marginBottom: '12px'
    }}>
      <span style={{ marginRight: '6px' }}>🤖</span>
      <span>AI已感知场景: {sceneNames[scene] || scene}</span>
    </div>
  );
}
