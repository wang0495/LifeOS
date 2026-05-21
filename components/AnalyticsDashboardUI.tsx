import React from 'react';
import DataAnalyticsDashboard from './DataAnalyticsDashboard';

interface AnalyticsData {
  taskStats: {
    total: number;
    completed: number;
    pending: number;
    overdue: number;
    completionRate: number;
  };
  emotionStats: {
    averageMood: number;
    moodTrend: 'improving' | 'stable' | 'declining';
    dominantEmotion: string;
    emotionLogCount: number;
  };
  pomodoroStats: {
    totalSessions: number;
    totalFocusTime: number;
    averageSessionLength: number;
    dailyGoalProgress: number;
  };
  aiStats: {
    totalInteractions: number;
    averageConfidence: number;
    mostUsedFeature: string;
    learningProgress: number;
  };
  productivity: {
    daily: number[];
    weekly: number[];
    monthly: number[];
    trend: 'up' | 'down' | 'stable';
  };
  habits: {
    streak: number;
    consistency: number;
    improvement: number;
    patterns: string[];
  };
  predictions: {
    tomorrowProductivity: number;
    recommendedFocusTime: string;
    emotionForecast: string;
    taskCompletionProbability: number;
  };
  aiAnalysis?: {
    insights: string[];
    recommendations: string[];
    patterns: string[];
    productivityScore: number;
    efficiencyTrend: 'up' | 'down' | 'stable';
    emotionTrend: 'improving' | 'stable' | 'declining';
    focusTrend: 'improving' | 'stable' | 'declining';
  };
}

const AnalyticsDashboardUI: React.FC = () => {
  return <DataAnalyticsDashboard />;
};

export default AnalyticsDashboardUI;