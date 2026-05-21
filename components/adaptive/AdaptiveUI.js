import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { getData, saveData, removeData, getLocalStorageItem, setLocalStorageItem, removeLocalStorageItem } from '../../services/storageService';
import { Settings, Zap, TrendingUp, AlertCircle } from 'lucide-react';

// 自适应布局引擎
class AdaptiveLayoutEngine {
  constructor() {
    this.userPreferences = new Map();
    this.layoutHistory = [];
    this.optimizationScores = new Map();
    this.componentMetrics = new Map();
    this.isLearning = false;
    
    this.config = {
      updateInterval: 30000, // 30秒
      learningRate: 0.01,
      adaptationThreshold: 0.3,
      maxLayoutHistory: 100,
      enableRealTimeOptimization: true,
      enablePredictiveOptimization: true,
      enableAccessibilityMode: true,
      optimizationStrategies: ['layout', 'theme', 'typography', 'spacing', 'navigation']
    };
    
    this.initializeEngine();
  }
  
  initializeEngine() {
    this.loadUserPreferences();
    this.startOptimizationLoop();
  }
  
  loadUserPreferences() {
    const saved = getLocalStorageItem('adaptiveLayoutPreferences', null);
    if (saved) {
      try {
        const prefs = typeof saved === 'string' ? JSON.parse(saved) : saved;
        for (const [key, value] of Object.entries(prefs)) {
          this.userPreferences.set(key, value);
        }
      } catch (error) {
        console.warn('Failed to load user preferences:', error);
      }
    }
  }
  
  saveUserPreferences() {
    const prefs = Object.fromEntries(this.userPreferences);
    setLocalStorageItem('adaptiveLayoutPreferences', prefs);
  }
  
  startOptimizationLoop() {
    if (this.config.enableRealTimeOptimization) {
      setInterval(() => {
        this.performLayoutOptimization();
      }, this.config.updateInterval);
    }
  }
  
  performLayoutOptimization() {
    if (this.isLearning) return;
    
    this.isLearning = true;
    
    try {
      const currentMetrics = this.collectCurrentMetrics();
      const optimization = this.calculateOptimalLayout(currentMetrics);
      
      this.applyLayoutOptimization(optimization);
      this.updateOptimizationScores(optimization);
      
      if (this.config.enablePredictiveOptimization) {
        this.predictFutureLayoutNeeds(currentMetrics);
      }
      
    } catch (error) {
      console.error('Layout optimization failed:', error);
    } finally {
      this.isLearning = false;
    }
  }
  
  collectCurrentMetrics() {
    return {
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight,
        devicePixelRatio: window.devicePixelRatio
      },
      performance: {
        memory: performance.memory ? {
          used: performance.memory.usedJSHeapSize,
          total: performance.memory.totalJSHeapSize,
          limit: performance.memory.jsHeapSizeLimit
        } : null,
        timing: performance.timing
      },
      userBehavior: this.analyzeUserBehavior(),
      environmental: this.collectEnvironmentalData()
    };
  }
  
  analyzeUserBehavior() {
    const behavior = {
      clickPatterns: this.analyzeClickPatterns(),
      scrollBehavior: this.analyzeScrollBehavior(),
      interactionFrequency: this.calculateInteractionFrequency(),
      featureUsage: this.analyzeFeatureUsage()
    };
    
    return behavior;
  }
  
  analyzeClickPatterns() {
    // 简化的点击模式分析
    return {
      averageClickInterval: 5000, // 毫秒
      preferredClickTargets: ['button', 'link', 'input'],
      clickAccuracy: 0.95
    };
  }
  
  analyzeScrollBehavior() {
    return {
      averageScrollSpeed: 100, // 像素/秒
      scrollDirection: 'vertical',
      readingPattern: 'skimming'
    };
  }
  
  calculateInteractionFrequency() {
    return {
      interactionsPerMinute: 15,
      sessionDuration: 1800, // 秒
      breakFrequency: 0.2
    };
  }
  
  analyzeFeatureUsage() {
    return {
      mostUsedFeatures: ['navigation', 'search', 'settings'],
      leastUsedFeatures: ['help', 'advanced'],
      featureLearningCurve: 0.8
    };
  }
  
  collectEnvironmentalData() {
    return {
      timeOfDay: new Date().getHours(),
      dayOfWeek: new Date().getDay(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      locale: navigator.language
    };
  }
  
  calculateOptimalLayout(metrics) {
    const layout = {
      container: this.optimizeContainerLayout(metrics),
      navigation: this.optimizeNavigationLayout(metrics),
      typography: this.optimizeTypography(metrics),
      spacing: this.optimizeSpacing(metrics),
      colors: this.optimizeColorScheme(metrics)
    };
    
    return {
      layout,
      score: this.calculateLayoutScore(layout, metrics),
      confidence: this.calculateConfidence(metrics)
    };
  }
  
  optimizeContainerLayout(metrics) {
    const { viewport } = metrics;
    
    if (viewport.width < 768) {
      return {
        type: 'mobile',
        columns: 1,
        sidebar: false,
        compactMode: true
      };
    } else if (viewport.width < 1024) {
      return {
        type: 'tablet',
        columns: 2,
        sidebar: true,
        compactMode: false
      };
    } else {
      return {
        type: 'desktop',
        columns: 3,
        sidebar: true,
        compactMode: false
      };
    }
  }
  
  optimizeNavigationLayout(metrics) {
    const { userBehavior } = metrics;
    
    if (userBehavior.interactionFrequency.interactionsPerMinute > 20) {
      return {
        type: 'minimal',
        items: 3,
        position: 'top'
      };
    } else {
      return {
        type: 'standard',
        items: 5,
        position: 'sidebar'
      };
    }
  }
  
  optimizeTypography(metrics) {
    const { viewport, userBehavior } = metrics;
    
    let fontSize = 16; // 基础字体大小
    
    if (viewport.devicePixelRatio > 1.5) {
      fontSize *= 1.1; // 高DPI屏幕增大字体
    }
    
    if (userBehavior.interactionFrequency.interactionsPerMinute < 10) {
      fontSize *= 1.05; // 低交互频率用户增大字体
    }
    
    return {
      fontSize: `${fontSize}px`,
      lineHeight: 1.6,
      fontFamily: this.userPreferences.get('preferredFont') || 'Inter, sans-serif'
    };
  }
  
  optimizeSpacing(metrics) {
    const { userBehavior } = metrics;
    
    let baseSpacing = 16; // 基础间距
    
    if (userBehavior.interactionFrequency.interactionsPerMinute > 25) {
      baseSpacing *= 0.9; // 高交互频率用户减少间距
    }
    
    return {
      container: `${baseSpacing}px`,
      component: `${baseSpacing * 0.75}px`,
      element: `${baseSpacing * 0.5}px`
    };
  }
  
  optimizeColorScheme(metrics) {
    const { environmental } = metrics;
    
    // 基于时间优化颜色方案
    const hour = environmental.timeOfDay;
    
    if (hour < 6 || hour > 20) {
      return {
        mode: 'dark',
        primary: '#4a9eff',
        background: '#1a1a1a',
        text: '#ffffff'
      };
    } else {
      return {
        mode: 'light',
        primary: '#2196f3',
        background: '#ffffff',
        text: '#333333'
      };
    }
  }
  
  calculateLayoutScore(layout, metrics) {
    let score = 0;
    let factors = 0;
    
    // 设备适配分数
    const deviceScore = this.calculateDeviceScore(layout.container, metrics.viewport);
    score += deviceScore;
    factors += 1;
    
    // 用户行为匹配分数
    const behaviorScore = this.calculateBehaviorScore(layout, metrics.userBehavior);
    score += behaviorScore;
    factors += 1;
    
    // 性能分数
    const performanceScore = this.calculatePerformanceScore(layout, metrics.performance);
    score += performanceScore;
    factors += 1;
    
    return factors > 0 ? score / factors : 0;
  }
  
  calculateDeviceScore(containerLayout, viewport) {
    const { width } = viewport;
    
    if (width < 768 && containerLayout.type === 'mobile') return 1.0;
    if (width >= 768 && width < 1024 && containerLayout.type === 'tablet') return 1.0;
    if (width >= 1024 && containerLayout.type === 'desktop') return 1.0;
    
    return 0.5; // 部分匹配
  }
  
  calculateBehaviorScore(layout, userBehavior) {
    let score = 0;
    let factors = 0;
    
    // 交互频率匹配
    if (userBehavior.interactionFrequency.interactionsPerMinute > 20 && layout.navigation.type === 'minimal') {
      score += 1.0;
    } else if (userBehavior.interactionFrequency.interactionsPerMinute <= 20 && layout.navigation.type === 'standard') {
      score += 1.0;
    }
    factors += 1;
    
    return factors > 0 ? score / factors : 0;
  }
  
  calculatePerformanceScore(layout, performance) {
    // 基于性能指标计算分数
    if (!performance.memory) return 0.5;
    
    const memoryUsage = performance.memory.used / performance.memory.total;
    
    if (memoryUsage < 0.5) return 1.0;
    if (memoryUsage < 0.8) return 0.7;
    return 0.3;
  }
  
  calculateConfidence(metrics) {
    // 基于数据质量计算置信度
    let confidence = 0.5; // 基础置信度
    
    if (metrics.userBehavior.interactionFrequency.interactionsPerMinute > 5) {
      confidence += 0.2; // 有足够的交互数据
    }
    
    if (metrics.performance.memory) {
      confidence += 0.1; // 有性能数据
    }
    
    return Math.min(1.0, confidence);
  }
  
  applyLayoutOptimization(optimization) {
    // 应用布局优化到DOM
    const { layout } = optimization;
    
    this.applyTypographyOptimization(layout.typography);
    this.applySpacingOptimization(layout.spacing);
    this.applyColorSchemeOptimization(layout.colors);
    
    // 触发布局更新事件
    window.dispatchEvent(new CustomEvent('adaptiveLayoutUpdated', { 
      detail: { layout, score: optimization.score } 
    }));
  }
  
  applyTypographyOptimization(typography) {
    document.documentElement.style.setProperty('--adaptive-font-size', typography.fontSize);
    document.documentElement.style.setProperty('--adaptive-line-height', typography.lineHeight);
    document.documentElement.style.setProperty('--adaptive-font-family', typography.fontFamily);
  }
  
  applySpacingOptimization(spacing) {
    document.documentElement.style.setProperty('--adaptive-container-spacing', spacing.container);
    document.documentElement.style.setProperty('--adaptive-component-spacing', spacing.component);
    document.documentElement.style.setProperty('--adaptive-element-spacing', spacing.element);
  }
  
  applyColorSchemeOptimization(colors) {
    document.documentElement.style.setProperty('--adaptive-primary-color', colors.primary);
    document.documentElement.style.setProperty('--adaptive-background-color', colors.background);
    document.documentElement.style.setProperty('--adaptive-text-color', colors.text);
    
    if (colors.mode === 'dark') {
      document.documentElement.classList.add('dark-mode');
      document.documentElement.classList.remove('light-mode');
    } else {
      document.documentElement.classList.add('light-mode');
      document.documentElement.classList.remove('dark-mode');
    }
  }
  
  updateOptimizationScores(optimization) {
    const timestamp = Date.now();
    this.optimizationScores.set(timestamp, {
      score: optimization.score,
      confidence: optimization.confidence,
      layout: optimization.layout
    });
    
    // 保持历史记录在限制范围内
    if (this.optimizationScores.size > this.config.maxLayoutHistory) {
      const oldestKey = this.optimizationScores.keys().next().value;
      this.optimizationScores.delete(oldestKey);
    }
  }
  
  predictFutureLayoutNeeds(metrics) {
    // 基于历史数据预测未来的布局需求
    const recentScores = Array.from(this.optimizationScores.values()).slice(-10);
    
    if (recentScores.length < 3) return;
    
    const trend = this.calculateTrend(recentScores.map(s => s.score));
    
    if (trend > 0.1) {
      console.log('布局优化趋势：改善中');
    } else if (trend < -0.1) {
      console.log('布局优化趋势：恶化中，需要调整');
    }
  }
  
  calculateTrend(values) {
    if (values.length < 2) return 0;
    
    const recent = values.slice(-5);
    const older = values.slice(0, 5);
    
    const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
    const olderAvg = older.reduce((a, b) => a + b, 0) / older.length;
    
    return recentAvg - olderAvg;
  }
  
  // 公共API
  getOptimizationScore() {
    const scores = Array.from(this.optimizationScores.values());
    if (scores.length === 0) return 0;
    
    return scores.reduce((sum, score) => sum + score.score, 0) / scores.length;
  }
  
  getUserPreference(key) {
    return this.userPreferences.get(key);
  }
  
  setUserPreference(key, value) {
    this.userPreferences.set(key, value);
    this.saveUserPreferences();
  }
  
  getLayoutHistory() {
    return Array.from(this.optimizationScores.entries()).map(([timestamp, data]) => ({
      timestamp,
      score: data.score,
      confidence: data.confidence
    }));
  }
  
  reset() {
    this.userPreferences.clear();
    this.optimizationScores.clear();
    this.layoutHistory = [];
    removeLocalStorageItem('adaptiveLayoutPreferences');
  }
}

// React Hook
export function useAdaptiveUI(userId, options = {}) {
  const [currentLayout, setCurrentLayout] = useState(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [optimizationScore, setOptimizationScore] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  
  const layoutEngine = useMemo(() => {
    if (!window.adaptiveLayoutEngine) {
      window.adaptiveLayoutEngine = new AdaptiveLayoutEngine();
    }
    return window.adaptiveLayoutEngine;
  }, []);
  
  useEffect(() => {
    if (!userId) return;
    
    const handleLayoutUpdate = (event) => {
      setCurrentLayout(event.detail.layout);
      setOptimizationScore(event.detail.score);
      
      // 生成优化建议
      const newSuggestions = generateOptimizationSuggestions(event.detail.layout);
      setSuggestions(newSuggestions);
    };
    
    window.addEventListener('adaptiveLayoutUpdated', handleLayoutUpdate);
    
    // 初始化布局
    const initializeLayout = async () => {
      setIsOptimizing(true);
      
      try {
        await layoutEngine.performLayoutOptimization();
        const score = layoutEngine.getOptimizationScore();
        setOptimizationScore(score);
        
        const layout = layoutEngine.getCurrentLayout();
        setCurrentLayout(layout);
        
      } catch (error) {
        console.error('Failed to initialize adaptive layout:', error);
      } finally {
        setIsOptimizing(false);
      }
    };
    
    initializeLayout();
    
    return () => {
      window.removeEventListener('adaptiveLayoutUpdated', handleLayoutUpdate);
    };
  }, [userId, layoutEngine]);
  
  const generateOptimizationSuggestions = (layout) => {
    const suggestions = [];
    
    if (layout.container.type === 'mobile') {
      suggestions.push({
        type: 'layout',
        title: '移动设备优化',
        description: '当前使用移动设备布局，建议简化界面元素',
        priority: 'high'
      });
    }
    
    if (optimizationScore < 0.7) {
      suggestions.push({
        type: 'performance',
        title: '性能优化',
        description: '布局优化分数较低，建议调整界面复杂度',
        priority: 'medium'
      });
    }
    
    return suggestions;
  };
  
  const updatePreference = useCallback((key, value) => {
    layoutEngine.setUserPreference(key, value);
  }, [layoutEngine]);
  
  const getPreference = useCallback((key) => {
    return layoutEngine.getUserPreference(key);
  }, [layoutEngine]);
  
  const forceOptimization = useCallback(() => {
    setIsOptimizing(true);
    
    setTimeout(() => {
      layoutEngine.performLayoutOptimization();
      setIsOptimizing(false);
    }, 1000);
  }, [layoutEngine]);
  
  return {
    currentLayout,
    isOptimizing,
    optimizationScore,
    suggestions,
    updatePreference,
    getPreference,
    forceOptimization
  };
}

// 自适应UI组件
export function AdaptiveContainer({ children, userId, className = '', style = {} }) {
  const { currentLayout, isOptimizing } = useAdaptiveUI(userId);
  
  const containerStyle = {
    '--adaptive-container-type': currentLayout?.container?.type || 'desktop',
    '--adaptive-columns': currentLayout?.container?.columns || 1,
    transition: 'all 0.3s ease',
    ...style
  };
  
  return (
    <div 
      className={`adaptive-container ${isOptimizing ? 'optimizing' : ''} ${className}`}
      style={containerStyle}
    >
      {children}
    </div>
  );
}

export function AdaptiveLayout({ 
  children, 
  userId, 
  layoutType = 'auto',
  className = '',
  style = {} 
}) {
  const { currentLayout, suggestions } = useAdaptiveUI(userId);
  
  const layoutClass = `adaptive-layout adaptive-layout--${layoutType}`;
  
  return (
    <div className={`${layoutClass} ${className}`} style={style}>
      <div className="adaptive-layout__content">
        {children}
      </div>
      
      {suggestions.length > 0 && (
        <div className="adaptive-layout__suggestions">
          <h4>优化建议</h4>
          {suggestions.map((suggestion, index) => (
            <div key={index} className={`suggestion suggestion--${suggestion.priority}`}>
              <div className="suggestion__title">{suggestion.title}</div>
              <div className="suggestion__description">{suggestion.description}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdaptiveNavigation({ 
  items, 
  userId, 
  orientation = 'horizontal',
  className = '',
  style = {} 
}) {
  const { currentLayout } = useAdaptiveUI(userId);
  
  const navClass = `adaptive-navigation adaptive-navigation--${orientation}`;
  
  return (
    <nav className={`${navClass} ${className}`} style={style}>
      <ul className="adaptive-navigation__list">
        {items.map((item, index) => (
          <li key={index} className="adaptive-navigation__item">
            <a 
              href={item.href || '#'} 
              className={`adaptive-navigation__link ${item.active ? 'is-active' : ''}`}
              onClick={item.onClick}
            >
              {item.icon && <span className="adaptive-navigation__icon">{item.icon}</span>}
              <span className="adaptive-navigation__label">{item.label}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function AdaptiveButton({ 
  children, 
  variant = 'primary',
  size = 'medium',
  adaptive = true,
  userId,
  className = '',
  ...props 
}) {
  const { currentLayout } = adaptive && userId ? useAdaptiveUI(userId) : { currentLayout: null };
  
  const buttonClass = `adaptive-button adaptive-button--${variant} adaptive-button--${size}`;
  
  return (
    <button 
      className={`${buttonClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function AdaptiveCard({ 
  children, 
  variant = 'default',
  padding = 'medium',
  userId,
  className = '',
  style = {},
  ...props 
}) {
  const { currentLayout } = userId ? useAdaptiveUI(userId) : { currentLayout: null };
  
  const cardClass = `adaptive-card adaptive-card--${variant} adaptive-card--padding-${padding}`;
  
  return (
    <div 
      className={`${cardClass} ${className}`}
      style={style}
      {...props}
    >
      {children}
    </div>
  );
}

// 自适应优化面板
export function AdaptiveOptimizationPanel({ userId }) {
  const { 
    optimizationScore, 
    isOptimizing, 
    suggestions, 
    forceOptimization 
  } = useAdaptiveUI(userId);
  
  return (
    <div className="adaptive-optimization-panel">
      <div className="panel-header">
        <h3>自适应优化</h3>
        <button 
          onClick={forceOptimization}
          disabled={isOptimizing}
          className="optimization-button"
        >
          {isOptimizing ? (
            <span className="loading-spinner">⟳</span>
          ) : (
            <Zap className="w-4 h-4" />
          )}
          {isOptimizing ? '优化中...' : '立即优化'}
        </button>
      </div>
      
      <div className="optimization-score">
        <div className="score-label">优化分数</div>
        <div className="score-value">{optimizationScore ? (optimizationScore * 100).toFixed(1) : '0.0'}%</div>
        <div className="score-bar">
          <div 
            className="score-bar-fill"
            style={{ width: `${(optimizationScore || 0) * 100}%` }}
          />
        </div>
      </div>
      
      {suggestions.length > 0 && (
        <div className="optimization-suggestions">
          <h4>优化建议</h4>
          {suggestions.map((suggestion, index) => (
            <div key={index} className={`suggestion suggestion--${suggestion.priority}`}>
              <div className="suggestion-icon">
                {suggestion.type === 'performance' && <TrendingUp className="w-4 h-4" />}
                {suggestion.type === 'layout' && <Settings className="w-4 h-4" />}
                {suggestion.type === 'accessibility' && <AlertCircle className="w-4 h-4" />}
              </div>
              <div className="suggestion-content">
                <div className="suggestion-title">{suggestion.title}</div>
                <div className="suggestion-description">{suggestion.description}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default {
  AdaptiveLayoutEngine,
  useAdaptiveUI,
  AdaptiveContainer,
  AdaptiveLayout,
  AdaptiveNavigation,
  AdaptiveButton,
  AdaptiveCard,
  AdaptiveOptimizationPanel
};