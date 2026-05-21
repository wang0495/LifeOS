import { EventEmitter } from '../../utils/EventEmitter.js';

class PomodoroTimer extends EventEmitter {
  constructor() {
    super();
    this.currentSession = null;
    this.sessions = [];
    this.stats = {
      totalSessions: 0,
      completedSessions: 0,
      totalFocusTime: 0,
      dailyGoal: 8,
      currentStreak: 0,
      longestStreak: 0
    };
    this.presets = [
      { name: '标准番茄钟', work: 25, shortBreak: 5, longBreak: 15, longBreakInterval: 4 },
      { name: '52/17法则', work: 52, shortBreak: 17, longBreak: 30, longBreakInterval: 3 },
      { name: '90分钟深度工作', work: 90, shortBreak: 20, longBreak: 30, longBreakInterval: 2 },
      { name: '自定义', work: 25, shortBreak: 5, longBreak: 15, longBreakInterval: 4 }
    ];
    this.currentPreset = 0;
    this.timer = null;
    this.isRunning = false;
    this.timeRemaining = 0;
    this.currentCycle = 0;
    this.soundEnabled = true;
    this.notificationsEnabled = true;
    this.autoStartBreaks = false;
    this.autoStartWork = false;
    this.dataStore = null;
    this.initialized = false;
  }

  async initialize(dataStore) {
    if (this.initialized) return;
    
    this.dataStore = dataStore;
    
    try {
      const savedData = await this.dataStore.getData('PomodoroTimer');
      if (savedData) {
        this.sessions = savedData.history || savedData.sessions || [];
        this.stats = { ...this.stats, ...savedData.stats };
        this.presets = savedData.presets || this.presets;
        this.currentPreset = savedData.currentPreset || 0;
        this.soundEnabled = savedData.soundEnabled ?? true;
        this.notificationsEnabled = savedData.notificationsEnabled ?? true;
        this.autoStartBreaks = savedData.autoStartBreaks ?? false;
        this.autoStartWork = savedData.autoStartWork ?? false;
      }
      
      this.initialized = true;
      this.emit('initialized');
    } catch (error) {
      console.error('初始化番茄钟失败:', error);
      this.emit('error', error);
    }
  }

  async saveData() {
    if (!this.dataStore) return;
    
    try {
      await this.dataStore.saveData('PomodoroTimer', null, {
        history: this.sessions,
        stats: this.stats,
        presets: this.presets,
        currentPreset: this.currentPreset,
        soundEnabled: this.soundEnabled,
        notificationsEnabled: this.notificationsEnabled,
        autoStartBreaks: this.autoStartBreaks,
        autoStartWork: this.autoStartWork,
        currentSession: this.currentSession,
        isRunning: this.isRunning,
        timeRemaining: this.timeRemaining,
        currentCycle: this.currentCycle
      });
    } catch (error) {
      console.error('保存番茄钟数据失败:', error);
    }
  }

  startSession(type = 'work') {
    if (this.isRunning) {
      this.pauseSession();
    }

    const preset = this.presets[this.currentPreset];
    let duration;
    
    switch (type) {
      case 'work':
        duration = preset.work * 60;
        break;
      case 'shortBreak':
        duration = preset.shortBreak * 60;
        break;
      case 'longBreak':
        duration = preset.longBreak * 60;
        break;
      default:
        duration = preset.work * 60;
    }

    this.currentSession = {
      id: Date.now(),
      type,
      duration,
      remaining: duration,
      startTime: new Date(),
      endTime: null,
      completed: false,
      interrupted: false,
      notes: ''
    };

    this.timeRemaining = duration;
    this.isRunning = true;
    
    this.emit('sessionStarted', this.currentSession);
    this.startTimer();
    
    if (this.notificationsEnabled && 'Notification' in window) {
      this.showNotification(`${type === 'work' ? '专注时间' : '休息时间'}开始`, `持续 ${Math.floor(duration / 60)} 分钟`);
    }
  }

  pauseSession() {
    if (!this.isRunning || !this.currentSession) return;
    
    this.isRunning = false;
    this.currentSession.interrupted = true;
    this.stopTimer();
    
    this.emit('sessionPaused', this.currentSession);
  }

  resumeSession() {
    if (this.isRunning || !this.currentSession) return;
    
    this.isRunning = true;
    this.currentSession.interrupted = false;
    this.startTimer();
    
    this.emit('sessionResumed', this.currentSession);
  }

  stopSession() {
    if (!this.currentSession) return;
    
    this.isRunning = false;
    this.currentSession.interrupted = true;
    this.currentSession.endTime = new Date();
    
    this.stopTimer();
    this.emit('sessionStopped', this.currentSession);
    
    this.currentSession = null;
    this.timeRemaining = 0;
  }

  completeSession() {
    if (!this.currentSession) return;
    
    this.isRunning = false;
    this.currentSession.completed = true;
    this.currentSession.endTime = new Date();
    
    this.sessions.push({ ...this.currentSession });
    this.updateStats();
    
    this.stopTimer();
    this.emit('sessionCompleted', this.currentSession);
    
    if (this.soundEnabled) {
      this.playCompletionSound();
    }
    
    if (this.notificationsEnabled && 'Notification' in window) {
      const type = this.currentSession.type;
      this.showNotification(
        `${type === 'work' ? '专注时间' : '休息时间'}完成！`,
        `已完成 ${Math.floor(this.currentSession.duration / 60)} 分钟`
      );
    }
    
    this.handleNextSession();
    this.saveData();
  }

  handleNextSession() {
    const preset = this.presets[this.currentPreset];
    
    if (this.currentSession.type === 'work') {
      this.currentCycle++;
      
      if (this.currentCycle % preset.longBreakInterval === 0) {
        if (this.autoStartBreaks) {
          setTimeout(() => this.startSession('longBreak'), 1000);
        } else {
          this.emit('nextSessionSuggested', 'longBreak');
        }
      } else {
        if (this.autoStartBreaks) {
          setTimeout(() => this.startSession('shortBreak'), 1000);
        } else {
          this.emit('nextSessionSuggested', 'shortBreak');
        }
      }
    } else {
      if (this.autoStartWork) {
        setTimeout(() => this.startSession('work'), 1000);
      } else {
        this.emit('nextSessionSuggested', 'work');
      }
    }
  }

  startTimer() {
    this.stopTimer();
    
    this.timer = setInterval(() => {
      if (this.timeRemaining > 0) {
        this.timeRemaining--;
        this.currentSession.remaining = this.timeRemaining;
        
        this.emit('timerTick', {
          remaining: this.timeRemaining,
          total: this.currentSession.duration,
          percentage: (this.timeRemaining / this.currentSession.duration) * 100
        });
        
        if (this.timeRemaining <= 0) {
          this.completeSession();
        }
      }
    }, 1000);
  }

  stopTimer() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  updateStats() {
    if (this.currentSession && this.currentSession.completed) {
      this.stats.completedSessions++;
      this.stats.totalFocusTime += this.currentSession.duration;
      
      const today = new Date().toDateString();
      const todaySessions = this.sessions.filter(s => 
        s.completed && 
        s.type === 'work' && 
        new Date(s.startTime).toDateString() === today
      );
      
      if (todaySessions.length >= this.stats.dailyGoal) {
        this.stats.currentStreak++;
        this.stats.longestStreak = Math.max(this.stats.longestStreak, this.stats.currentStreak);
      }
    }
    
    this.stats.totalSessions = this.sessions.length;
    this.emit('statsUpdated', this.stats);
  }

  setPreset(index) {
    if (index >= 0 && index < this.presets.length) {
      this.currentPreset = index;
      this.saveData();
      this.emit('presetChanged', this.presets[index]);
    }
  }

  addCustomPreset(name, work, shortBreak, longBreak, longBreakInterval) {
    const preset = {
      name,
      work,
      shortBreak,
      longBreak,
      longBreakInterval
    };
    
    this.presets.push(preset);
    this.saveData();
    this.emit('presetAdded', preset);
  }

  updateSettings(settings) {
    Object.keys(settings).forEach(key => {
      if (this.hasOwnProperty(key)) {
        this[key] = settings[key];
      }
    });
    
    this.saveData();
    this.emit('settingsUpdated', settings);
  }

  getDailyProgress() {
    const today = new Date().toDateString();
    const todaySessions = this.sessions.filter(s => 
      s.completed && 
      s.type === 'work' && 
      new Date(s.startTime).toDateString() === today
    );
    
    return {
      completed: todaySessions.length,
      goal: this.stats.dailyGoal,
      percentage: (todaySessions.length / this.stats.dailyGoal) * 100,
      totalTime: todaySessions.reduce((acc, s) => acc + s.duration, 0)
    };
  }

  getWeeklyStats() {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    
    const weeklySessions = this.sessions.filter(s => 
      s.completed && 
      s.type === 'work' && 
      new Date(s.startTime) >= weekAgo
    );
    
    const dailyStats = {};
    weeklySessions.forEach(session => {
      const date = new Date(session.startTime).toDateString();
      if (!dailyStats[date]) {
        dailyStats[date] = { count: 0, time: 0 };
      }
      dailyStats[date].count++;
      dailyStats[date].time += session.duration;
    });
    
    return {
      totalSessions: weeklySessions.length,
      totalTime: weeklySessions.reduce((acc, s) => acc + s.duration, 0),
      dailyStats
    };
  }

  getFocusQuality() {
    const recentSessions = this.sessions.slice(-10).filter(s => s.completed && s.type === 'work');
    
    if (recentSessions.length === 0) return 0;
    
    const avgDuration = recentSessions.reduce((acc, s) => acc + s.duration, 0) / recentSessions.length;
    const consistency = recentSessions.length / 10;
    
    return Math.min(100, (avgDuration / 3600) * 50 + consistency * 50);
  }

  playCompletionSound() {
    try {
      const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIG2m98OScTgwOUarm7blmGgU7k9n1unEiBC13yO/eizEIHWq+8+OWT');
      audio.play().catch(() => {});
    } catch (error) {
      console.log('无法播放提示音:', error);
    }
  }

  showNotification(title, body) {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body, icon: '/favicon.ico' });
    }
  }

  async requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  }

  exportData() {
    return {
      sessions: this.sessions,
      stats: this.stats,
      presets: this.presets,
      currentPreset: this.currentPreset,
      settings: {
        soundEnabled: this.soundEnabled,
        notificationsEnabled: this.notificationsEnabled,
        autoStartBreaks: this.autoStartBreaks,
        autoStartWork: this.autoStartWork
      }
    };
  }

  importData(data) {
    if (data.sessions) this.sessions = data.sessions;
    if (data.stats) this.stats = { ...this.stats, ...data.stats };
    if (data.presets) this.presets = data.presets;
    if (data.currentPreset !== undefined) this.currentPreset = data.currentPreset;
    if (data.settings) {
      this.soundEnabled = data.settings.soundEnabled ?? this.soundEnabled;
      this.notificationsEnabled = data.settings.notificationsEnabled ?? this.notificationsEnabled;
      this.autoStartBreaks = data.settings.autoStartBreaks ?? this.autoStartBreaks;
      this.autoStartWork = data.settings.autoStartWork ?? this.autoStartWork;
    }
    
    this.saveData();
    this.emit('dataImported', data);
  }

  destroy() {
    this.stopTimer();
    this.removeAllListeners();
    this.currentSession = null;
    this.sessions = [];
    this.isRunning = false;
    this.initialized = false;
  }
}

export default PomodoroTimer;