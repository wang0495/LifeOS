import React from 'react';
import { Activity, Target, Brain, Clock, TrendingUp } from 'lucide-react';

interface DashboardOverviewCardsProps {
  dashboardData: any;
  visibleCards: Record<string, boolean>;
}

const DashboardOverviewCards: React.FC<DashboardOverviewCardsProps> = ({ dashboardData, visibleCards }) => {
  if (!visibleCards.overview) return null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      <div className="bg-[var(--background-primary)] p-6 rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] border border-[var(--border-color)] hover:shadow-[var(--shadow-xl)] transition-all [var(--transition-default)] transform hover:-translate-y-1">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--text-muted)]">整体表现</p>
            <p className="text-2xl font-bold text-[var(--text-primary)]">
              {Math.round((dashboardData.productivity.efficiencyScore + dashboardData.habits.consistency) / 2)}%
            </p>
          </div>
          <div className="w-12 h-12 bg-blue-100 rounded-[var(--radius-lg)] flex items-center justify-center">
            <Activity className="w-6 h-6 text-blue-600" />          </div>
        </div>
        <div className="mt-4 flex items-center text-sm">
          <TrendingUp className="w-4 h-4 text-[var(--color-success)] mr-1" />
          <span className="text-[var(--color-success)]">比上周提升 12%</span>
        </div>
      </div>

      <div className="bg-[var(--background-primary)] p-6 rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] border border-[var(--border-color)] hover:shadow-[var(--shadow-xl)] transition-all [var(--transition-default)] transform hover:-translate-y-1">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--text-muted)]">任务完成率</p>
            <p className="text-2xl font-bold text-[var(--text-primary)]">
              {dashboardData.taskStats.completionRate.toFixed(1)}%
            </p>
          </div>
          <div className="w-12 h-12 bg-green-100 rounded-[var(--radius-lg)] flex items-center justify-center">
            <Target className="w-6 h-6 text-green-600" />          </div>
        </div>
        <div className="mt-4 flex items-center text-sm">
          <TrendingUp className="w-4 h-4 text-[var(--color-success)] mr-1" />
          <span className="text-[var(--color-success)]">
            {dashboardData.taskStats.completed}/{dashboardData.taskStats.total} 已完成
          </span>
        </div>
      </div>

      <div className="bg-[var(--background-primary)] p-6 rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] border border-[var(--border-color)] hover:shadow-[var(--shadow-xl)] transition-all [var(--transition-default)] transform hover:-translate-y-1">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--text-muted)]">平均情绪</p>
            <p className="text-2xl font-bold text-[var(--text-primary)]">
              {dashboardData.emotionStats.averageMood.toFixed(1)}/10
            </p>
          </div>
          <div className="w-12 h-12 bg-yellow-100 rounded-[var(--radius-lg)] flex items-center justify-center">
            <Brain className="w-6 h-6 text-yellow-600" />          </div>
        </div>
        <div className="mt-4 flex items-center text-sm">
          {dashboardData.emotionStats.moodTrend === 'improving' ? (
            <>
              <TrendingUp className="w-4 h-4 text-[var(--color-success)] mr-1" />
              <span className="text-[var(--color-success)]">情绪持续改善</span>
            </>
          ) : (
            <>
              <TrendingUp className="w-4 h-4 text-[var(--text-muted)] mr-1" />
              <span className="text-[var(--text-muted)]">情绪状态稳定</span>
            </>
          )}
        </div>
      </div>

      <div className="bg-[var(--background-primary)] p-6 rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] border border-[var(--border-color)] hover:shadow-[var(--shadow-xl)] transition-all [var(--transition-default)] transform hover:-translate-y-1">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--text-muted)]">专注时长</p>
            <p className="text-2xl font-bold text-[var(--text-primary)]">
              {Math.floor(dashboardData.pomodoroStats.totalFocusTime / 60)}h
            </p>
          </div>
          <div className="w-12 h-12 bg-purple-100 rounded-[var(--radius-lg)] flex items-center justify-center">
            <Clock className="w-6 h-6 text-purple-600" />          </div>
        </div>
        <div className="mt-4 flex items-center text-sm">
          <TrendingUp className="w-4 h-4 text-[var(--color-success)] mr-1" />
          <span className="text-[var(--color-success)]">
            {dashboardData.pomodoroStats.totalSessions} 个番茄钟
          </span>
        </div>
      </div>
    </div>
  );
};

export default DashboardOverviewCards;