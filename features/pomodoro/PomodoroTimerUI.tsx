import React, { useState, useEffect, useCallback } from 'react';
import { 
  Play, 
  Pause, 
  Square, 
  Settings, 
  Plus,
  BarChart3,
  Target,
  Clock,
  Volume2,
  VolumeX,
  Bell,
  BellOff
} from 'lucide-react';
import PomodoroTimer from './PomodoroTimer';
import { dataStoreCenter } from '../social/utils/DataStoreCenter';

const PomodoroTimerUI: React.FC = () => {
  const [timer] = useState(() => new PomodoroTimer());
  const [currentSession, setCurrentSession] = useState(timer.currentSession);
  const [isRunning, setIsRunning] = useState(timer.isRunning);
  const [timeRemaining, setTimeRemaining] = useState(timer.timeRemaining);
  const [stats, setStats] = useState(timer.stats);
  const [currentPreset, setCurrentPreset] = useState(timer.currentPreset);
  const [settings, setSettings] = useState({
    soundEnabled: timer.soundEnabled,
    notificationsEnabled: timer.notificationsEnabled,
    autoStartBreaks: timer.autoStartBreaks,
    autoStartWork: timer.autoStartWork
  });
  const [dailyProgress, setDailyProgress] = useState(timer.getDailyProgress());
  const [weeklyStats, setWeeklyStats] = useState(timer.getWeeklyStats());
  const [showSettings, setShowSettings] = useState(false);
  const [customPresets, setCustomPresets] = useState(timer.getCustomPresets());
  const [activeTab, setActiveTab] = useState<'timer' | 'stats' | 'settings'>('timer');

  // 定时器更新回调
  useEffect(() => {
    const updateTimer = () => {
      setTimeRemaining(timer.timeRemaining);
      setCurrentSession(timer.currentSession);
      setIsRunning(timer.isRunning);
      setStats(timer.stats);
      setDailyProgress(timer.getDailyProgress());
      setWeeklyStats(timer.getWeeklyStats());
    };

    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [timer]);

  // 事件监听
  useEffect(() => {
    const handleSessionComplete = () => {
      // 播放提示音
      if (settings.soundEnabled) {
        playNotificationSound();
      }
      
      // 显示通知
      if (settings.notificationsEnabled && 'Notification' in window) {
        new Notification('番茄钟提醒', {
          body: `${currentSession} 时间结束！`,
          icon: '/favicon.ico'
        });
      }
      
      // 更新统计数据
      setDailyProgress(timer.getDailyProgress());
      setWeeklyStats(timer.getWeeklyStats());
    };

    timer.on('sessionComplete', handleSessionComplete);
    return () => timer.off('sessionComplete', handleSessionComplete);
  }, [timer, currentSession, settings]);

  const playNotificationSound = () => {
    // 创建音频上下文播放提示音
    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
      oscillator.frequency.setValueAtTime(600, audioContext.currentTime + 0.1);
      
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.5);
    } catch (error) {
      console.warn('无法播放提示音:', error);
    }
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getProgressPercentage = (): number => {
    const totalTime = timer.getCurrentSessionDuration();
    const elapsed = totalTime - timeRemaining;
    return Math.round((elapsed / totalTime) * 100);
  };

  const getProgressColor = (): string => {
    const percentage = getProgressPercentage();
    if (percentage >= 80) return '#e53e3e'; // danger
    if (percentage >= 60) return '#dd6b20'; // warning
    return '#3182ce'; // info
  };

  const handleStart = () => {
    timer.start();
  };

  const handlePause = () => {
    timer.pause();
  };

  const handleStop = () => {
    timer.stop();
  };

  const handleReset = () => {
    timer.reset();
  };

  const handlePresetChange = (preset: string) => {
    timer.setPreset(preset);
    setCurrentPreset(preset);
  };

  const handleSettingChange = (setting: string, value: boolean) => {
    const newSettings = { ...settings, [setting]: value };
    setSettings(newSettings);
    
    // 更新定时器设置
    switch (setting) {
      case 'soundEnabled':
        timer.soundEnabled = value;
        break;
      case 'notificationsEnabled':
        timer.notificationsEnabled = value;
        break;
      case 'autoStartBreaks':
        timer.autoStartBreaks = value;
        break;
      case 'autoStartWork':
        timer.autoStartWork = value;
        break;
    }
  };

  const saveCustomPreset = (name: string, workDuration: number, breakDuration: number, longBreakDuration: number) => {
    timer.addCustomPreset(name, workDuration, breakDuration, longBreakDuration);
    setCustomPresets(timer.getCustomPresets());
  };

  const deleteCustomPreset = (name: string) => {
    timer.removeCustomPreset(name);
    setCustomPresets(timer.getCustomPresets());
  };

  const exportData = async () => {
    try {
      const dataStore = dataStoreCenter;
      const pomodoroData = await dataStore.getData('pomodoro', 'all');
      const dataStr = JSON.stringify(pomodoroData, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `pomodoro-data-${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('导出数据失败:', error);
      alert('导出数据失败，请重试');
    }
  };

  const importData = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        const dataStore = dataStoreCenter;
        await dataStore.saveData('pomodoro', 'all', data);
        
        // 重新加载数据
        timer.loadFromDataStore();
        setDailyProgress(timer.getDailyProgress());
        setWeeklyStats(timer.getWeeklyStats());
        setCustomPresets(timer.getCustomPresets());
        
        alert('数据导入成功！');
      } catch (error) {
        console.error('导入数据失败:', error);
        alert('导入数据失败，请检查文件格式');
      }
    };
    reader.readAsText(file);
  };

  const resetStats = () => {
    if (confirm('确定要重置所有统计数据吗？此操作不可恢复。')) {
      timer.resetStats();
      setDailyProgress(timer.getDailyProgress());
      setWeeklyStats(timer.getWeeklyStats());
      alert('统计数据已重置');
    }
  };

  // 请求通知权限
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  return (
    <div className="pomodoro-timer-ui">
      <div className="timer-container">
        {/* 标签页导航 */}
        <div className="tab-navigation">
          <button 
            className={`tab-button ${activeTab === 'timer' ? 'active' : ''}`}
            onClick={() => setActiveTab('timer')}
          >
            <Clock size={16} />
            计时器
          </button>
          <button 
            className={`tab-button ${activeTab === 'stats' ? 'active' : ''}`}
            onClick={() => setActiveTab('stats')}
          >
            <BarChart3 size={16} />
            统计
          </button>
          <button 
            className={`tab-button ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <Settings size={16} />
            设置
          </button>
        </div>

        {/* 计时器标签页 */}
        {activeTab === 'timer' && (
          <div className="timer-section">
            {/* 预设选择 */}
            <div className="preset-selector">
              <h3>选择预设</h3>
              <div className="preset-buttons">
                {['classic', 'long', 'short', 'custom'].map(preset => (
                  <button
                    key={preset}
                    className={`preset-button ${currentPreset === preset ? 'active' : ''}`}
                    onClick={() => handlePresetChange(preset)}
                  >
                    {preset === 'classic' && '经典 (25/5)'}
                    {preset === 'long' && '长时 (45/15)'}
                    {preset === 'short' && '短时 (15/3)'}
                    {preset === 'custom' && '自定义'}
                  </button>
                ))}
              </div>
            </div>

            {/* 当前会话信息 */}
            <div className="session-info">
              <div className="session-type">
                <Target size={20} />
                <span>
                  {currentSession === 'work' && '工作时间'}
                  {currentSession === 'break' && '休息时间'}
                  {currentSession === 'longBreak' && '长休息时间'}
                </span>
              </div>
              <div className="session-number">
                第 {stats.totalSessions} 个番茄钟
              </div>
            </div>

            {/* 圆形进度条 */}
            <div className="timer-display">
              <div className="circular-progress">
                <svg className="progress-ring" width="200" height="200">
                  <circle
                    className="progress-ring-circle-bg"
                    stroke="#e2e8f0"
                    strokeWidth="8"
                    fill="transparent"
                    r="90"
                    cx="100"
                    cy="100"
                  />
                  <circle
                    className="progress-ring-circle"
                    stroke={getProgressColor()}
                    strokeWidth="8"
                    fill="transparent"
                    r="90"
                    cx="100"
                    cy="100"
                    strokeDasharray={`${2 * Math.PI * 90}`}
                    strokeDashoffset={`${2 * Math.PI * 90 * (1 - getProgressPercentage() / 100)}`}
                    transform="rotate(-90 100 100)"
                  />
                </svg>
                <div className="timer-text">
                  <div className="time-display">{formatTime(timeRemaining)}</div>
                  <div className="progress-text">{getProgressPercentage()}%</div>
                </div>
              </div>
            </div>

            {/* 控制按钮 */}
            <div className="timer-controls">
              <button 
                className="control-button primary"
                onClick={isRunning ? handlePause : handleStart}
                disabled={timeRemaining === 0}
              >
                {isRunning ? <Pause size={20} /> : <Play size={20} />}
                {isRunning ? '暂停' : '开始'}
              </button>
              <button 
                className="control-button secondary"
                onClick={handleStop}
                disabled={!isRunning && timeRemaining === timer.getCurrentSessionDuration()}
              >
                <Square size={20} />
                停止
              </button>
              <button 
                className="control-button secondary"
                onClick={handleReset}
              >
                🔄
                重置
              </button>
            </div>

            {/* 每日进度 */}
            <div className="daily-progress">
              <h4>今日进度</h4>
              <div className="progress-bar">
                <div 
                  className="progress-fill" 
                  style={{ width: `${Math.min(dailyProgress.completionRate, 100)}%` }}
                ></div>
              </div>
              <div className="progress-info">
                <span>{dailyProgress.completedSessions}/{dailyProgress.targetSessions} 个番茄钟</span>
                <span>{dailyProgress.completionRate}% 完成</span>
              </div>
            </div>
          </div>
        )}

        {/* 统计标签页 */}
        {activeTab === 'stats' && (
          <div className="stats-section">
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon">🍅</div>
                <div className="stat-content">
                  <div className="stat-number">{stats.totalSessions}</div>
                  <div className="stat-label">总番茄钟数</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon">⏱️</div>
                <div className="stat-content">
                  <div className="stat-number">{Math.round(stats.totalFocusTime / 60)}</div>
                  <div className="stat-label">总专注时间(分钟)</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon">📈</div>
                <div className="stat-content">
                  <div className="stat-number">{stats.currentStreak}</div>
                  <div className="stat-label">当前连续天数</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon">🏆</div>
                <div className="stat-content">
                  <div className="stat-number">{stats.bestStreak}</div>
                  <div className="stat-label">最佳连续天数</div>
                </div>
              </div>
            </div>

            <div className="weekly-chart">
              <h4>本周统计</h4>
              <div className="week-days">
                {['周一', '周二', '周三', '周四', '周五', '周六', '周日'].map((day, index) => {
                  const dayData = weeklyStats[index];
                  const height = dayData ? (dayData.sessions / Math.max(...weeklyStats.map(d => d.sessions))) * 100 : 0;
                  return (
                    <div key={day} className="day-bar">
                      <div className="bar-container">
                        <div 
                          className="bar" 
                          style={{ height: `${height}%` }}
                        ></div>
                      </div>
                      <div className="day-label">{day}</div>
                      <div className="day-count">{dayData?.sessions || 0}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="data-actions">
              <button className="btn btn-secondary" onClick={exportData}>
                📊 导出数据
              </button>
              <label className="btn btn-secondary">
                📥 导入数据
                <input
                  type="file"
                  accept=".json"
                  onChange={importData}
                  style={{ display: 'none' }}
                />
              </label>
              <button className="btn btn-danger" onClick={resetStats}>
                🔄 重置统计
              </button>
            </div>
          </div>
        )}

        {/* 设置标签页 */}
        {activeTab === 'settings' && (
          <div className="settings-section">
            <div className="settings-group">
              <h4>提醒设置</h4>
              <div className="setting-item">
                <div className="setting-info">
                  <Volume2 size={16} />
                  <span>声音提醒</span>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.soundEnabled}
                    onChange={(e) => handleSettingChange('soundEnabled', e.target.checked)}
                  />
                  <span className="slider"></span>
                </label>
              </div>
              <div className="setting-item">
                <div className="setting-info">
                  <Bell size={16} />
                  <span>桌面通知</span>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.notificationsEnabled}
                    onChange={(e) => handleSettingChange('notificationsEnabled', e.target.checked)}
                  />
                  <span className="slider"></span>
                </label>
              </div>
            </div>

            <div className="settings-group">
              <h4>自动开始</h4>
              <div className="setting-item">
                <div className="setting-info">
                  <Clock size={16} />
                  <span>自动开始休息</span>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.autoStartBreaks}
                    onChange={(e) => handleSettingChange('autoStartBreaks', e.target.checked)}
                  />
                  <span className="slider"></span>
                </label>
              </div>
              <div className="setting-item">
                <div className="setting-info">
                  <Target size={16} />
                  <span>自动开始工作</span>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.autoStartWork}
                    onChange={(e) => handleSettingChange('autoStartWork', e.target.checked)}
                  />
                  <span className="slider"></span>
                </label>
              </div>
            </div>

            <div className="settings-group">
              <h4>自定义预设</h4>
              <div className="custom-presets">
                {customPresets.map(preset => (
                  <div key={preset.name} className="preset-item">
                    <div className="preset-info">
                      <span className="preset-name">{preset.name}</span>
                      <span className="preset-duration">
                        {preset.workDuration}分/{preset.breakDuration}分/{preset.longBreakDuration}分
                      </span>
                    </div>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => deleteCustomPreset(preset.name)}
                    >
                      删除
                    </button>
                  </div>
                ))}
              </div>
              <button 
                className="btn btn-secondary"
                onClick={() => {
                  const name = prompt('输入预设名称:');
                  if (name) {
                    const workDuration = parseInt(prompt('工作时长(分钟):') || '25');
                    const breakDuration = parseInt(prompt('休息时长(分钟):') || '5');
                    const longBreakDuration = parseInt(prompt('长休息时长(分钟):') || '15');
                    saveCustomPreset(name, workDuration, breakDuration, longBreakDuration);
                  }
                }}
              >
                <Plus size={16} />
                添加预设
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PomodoroTimerUI;