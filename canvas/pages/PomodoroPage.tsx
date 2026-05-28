import React, { useState, useEffect, useCallback } from 'react';
import { PageShell } from '../components/PageShell';
import { Btn, Stat, Tabs, Tag, Empty, Row } from '../components/Primitives';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { usePomodoroContext } from '../../core/tasks/PomodoroContext';

const ff = { fontFamily: typography.fontFamily };

const MODES = [
  { key: 'work', label: '工作', emoji: '🍅', defaultMin: 25 },
  { key: 'shortBreak', label: '短休息', emoji: '☕', defaultMin: 5 },
  { key: 'longBreak', label: '长休息', emoji: '🌴', defaultMin: 15 },
] as const;

const PomodoroPage: React.FC = () => {
  const {
    state,
    startTimer, pauseTimer, resetTimer, switchMode, completePomodoro,
    setCurrentTask, updateSettings,
  } = usePomodoroContext();

  const { isRunning, isPaused, timeLeft, mode, completedPomodoros, currentTask, sessions, settings, tasks } = state;

  const currentMode = MODES.find(m => m.key === mode) ?? MODES[0];
  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const totalTime = (mode === 'work' ? (settings?.workDuration ?? 25) : mode === 'shortBreak' ? (settings?.shortBreak ?? 5) : (settings?.longBreak ?? 15)) * 60;
  const progress = totalTime > 0 ? Math.round((1 - timeLeft / totalTime) * 100) : 0;

  // 今日番茄数
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todaySessions = sessions.filter(s => new Date(s.startTime).getTime() >= today.getTime());
  const todayCount = todaySessions.length;

  // 计时结束时自动完成
  useEffect(() => {
    if (timeLeft === 0 && isRunning) { completePomodoro(); }
  }, [timeLeft, isRunning]);

  const modeLabel = (key: string) => MODES.find(m => m.key === key)?.label ?? key;

  return (
    <PageShell subtitle={`今日 ${todayCount} 个番茄 · 累计 ${completedPomodoros}`}>
      {/* 模式切换 */}
      <Tabs
        items={MODES.map(m => ({ key: m.key, label: `${m.emoji} ${m.label}` }))}
        active={mode}
        onChange={key => switchMode(key as typeof mode)}
      />

      {/* 倒计时 */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '24px 0 16px' }}>
        {/* 进度圆环 */}
        <div style={{
          width: 160, height: 160, borderRadius: 80, position: 'relative',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: `${colors.accent}08`,
          boxShadow: `inset 0 0 0 4px ${colors.accent}15`,
        }}>
          <svg width="160" height="160" style={{ position: 'absolute', top: 0, left: 0, transform: 'rotate(-90deg)' }}>
            <circle cx="80" cy="80" r="74" fill="none" stroke={`${colors.accent}20`} strokeWidth="5" />
            <circle cx="80" cy="80" r="74" fill="none" stroke={colors.accent} strokeWidth="5"
              strokeDasharray={`${2 * Math.PI * 74}`} strokeDashoffset={`${2 * Math.PI * 74 * (1 - progress / 100)}`}
              strokeLinecap="round" style={{ transition: 'stroke-dashoffset 0.5s' }} />
          </svg>
          <span style={{
            fontSize: 40, fontWeight: 300, color: colors.textPrimary, ...ff,
            fontVariantNumeric: 'tabular-nums', letterSpacing: 2,
          }}>
            {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
          </span>
        </div>

        {/* 当前任务 */}
        {currentTask && (
          <div style={{ marginTop: 8, fontSize: 12, color: colors.textSecondary, ...ff, textAlign: 'center' }}>
            正在做：<span style={{ color: colors.textPrimary, fontWeight: 500 }}>{currentTask.title}</span>
          </div>
        )}
      </div>

      {/* 控制按钮 */}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 16 }}>
        {!isRunning ? (
          <Btn onClick={startTimer}>开始</Btn>
        ) : (
          <>
            <Btn variant="secondary" onClick={isPaused ? startTimer : pauseTimer}>
              {isPaused ? '继续' : '暂停'}
            </Btn>
            <Btn variant="ghost" onClick={resetTimer}>重置</Btn>
          </>
        )}
      </div>

      {/* 统计 */}
      <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginBottom: 12 }}>
        <Stat value={todayCount} label="今日" color={colors.pillRed} />
        <Stat value={completedPomodoros} label="累计" color={colors.accent} />
      </div>

      {/* 任务列表（可选关联） */}
      {tasks.length > 0 && (
        <>
          <div style={{ fontSize: 11, color: colors.textMuted, ...ff, marginBottom: 6, marginTop: 8 }}>关联任务</div>
          {tasks.filter(t => t.status !== 'completed').slice(0, 5).map(task => (
            <Row key={task.id} style={{
              background: currentTask?.id === task.id ? `${colors.accent}08` : undefined,
              borderRadius: currentTask?.id === task.id ? 8 : undefined,
            }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <span style={{ fontSize: 13, color: colors.textPrimary, ...ff, fontWeight: currentTask?.id === task.id ? 500 : 400 }}>{task.title}</span>
              </div>
              <Btn variant={currentTask?.id === task.id ? 'primary' : 'secondary'} size="sm"
                onClick={() => setCurrentTask(currentTask?.id === task.id ? null : task)}>
                {currentTask?.id === task.id ? '取消' : '选择'}
              </Btn>
            </Row>
          ))}
        </>
      )}
    </PageShell>
  );
};

export default PomodoroPage;
