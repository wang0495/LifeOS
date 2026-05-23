/**
 * LingxiStatusCard.tsx — 灵犀状态卡片
 *
 * 展示灵犀的实时情绪状态 + 生命体征，嵌入 Home 仪表板。
 * 使用 useLingxi() 获取响应式状态。
 */

import React from 'react';
import { useLingxi } from '../../core/ai/personality/LingxiContext';
import { EMOTION_DISPLAY, type EmotionType } from '../../core/ai/personality/EmotionEngine';

// ─── 进度条 ──────────────────────────────────────────────

function ProgressBar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div style={{
      height: 6,
      borderRadius: 3,
      backgroundColor: '#e5e7eb',
      overflow: 'hidden',
    }}>
      <div style={{
        width: `${pct}%`,
        height: '100%',
        borderRadius: 3,
        backgroundColor: color,
        transition: 'width 0.6s ease',
      }} />
    </div>
  );
}

// ─── 状态指示点 ──────────────────────────────────────────

function StateDot({ state }: { state: string }) {
  const colors: Record<string, string> = {
    idle: '#9ca3af',
    exploring: '#3b82f6',
    interacting: '#22c55e',
    resting: '#8b5cf6',
    curious: '#f59e0b',
    worried: '#ef4444',
  };
  const labels: Record<string, string> = {
    idle: '闲逛中',
    exploring: '探索中',
    interacting: '互动中',
    resting: '休息中',
    curious: '好奇中',
    worried: '担心中',
  };
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      fontSize: 13,
      color: '#6b7280',
    }}>
      <span style={{
        width: 8,
        height: 8,
        borderRadius: '50%',
        backgroundColor: colors[state] || '#9ca3af',
        display: 'inline-block',
      }} />
      {labels[state] || state}
    </span>
  );
}

// ─── 主卡片 ──────────────────────────────────────────────

const LingxiStatusCard: React.FC = () => {
  const { emotionState, lifeState } = useLingxi();

  const [emoji, label] = EMOTION_DISPLAY[emotionState.currentEmotion as EmotionType] ?? ['😐', '平静'];
  const grumpyTag = emotionState.isGrumpy ? ' (傲娇中)' : '';
  const shyTag = emotionState.isShy ? ' (害羞中)' : '';

  return (
    <div style={{
      padding: 20,
      borderRadius: 12,
      backgroundColor: '#fff',
      border: '1px solid #e5e7eb',
      boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
    }}>
      {/* 标题行 */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
      }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
          灵犀状态
        </h3>
        <StateDot state={lifeState.state} />
      </div>

      {/* 情绪展示 */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        marginBottom: 16,
        padding: '12px 16px',
        borderRadius: 8,
        backgroundColor: '#f9fafb',
      }}>
        <span style={{ fontSize: 32 }}>{emoji}</span>
        <div>
          <div style={{ fontSize: 15, fontWeight: 500 }}>
            {label}{grumpyTag}{shyTag}
          </div>
          <div style={{ fontSize: 12, color: '#9ca3af', marginTop: 2 }}>
            情绪强度 {emotionState.intensity.toFixed(1)}
          </div>
        </div>
      </div>

      {/* 生命体征 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {/* 精力 */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
            <span style={{ color: '#6b7280' }}>精力</span>
            <span style={{ fontWeight: 500 }}>{lifeState.energyLabel}</span>
          </div>
          <ProgressBar value={lifeState.energy} max={100} color="#22c55e" />
        </div>

        {/* 心情 */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
            <span style={{ color: '#6b7280' }}>心情</span>
            <span style={{ fontWeight: 500 }}>{lifeState.moodLabel}</span>
          </div>
          <ProgressBar value={lifeState.mood + 5} max={10} color="#f59e0b" />
        </div>

        {/* 社交需求 */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
            <span style={{ color: '#6b7280' }}>社交需求</span>
            <span style={{ fontWeight: 500 }}>{lifeState.socialLabel}</span>
          </div>
          <ProgressBar value={lifeState.socialNeed} max={100} color="#3b82f6" />
        </div>

        {/* 好奇心 */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
            <span style={{ color: '#6b7280' }}>好奇心</span>
            <span style={{ fontWeight: 500 }}>{lifeState.curiosity}</span>
          </div>
          <ProgressBar value={lifeState.curiosity} max={100} color="#8b5cf6" />
        </div>
      </div>
    </div>
  );
};

export default LingxiStatusCard;
