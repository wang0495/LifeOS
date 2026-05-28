/**
 * LingxiContext.tsx — 灵犀人格引擎 React Context
 *
 * 将 EmotionEngine + LifeEngine + SOUL_PROMPT 整合到 React 树中
 * 供 PromptBuilder / SOPAgentLoop / UI 组件使用
 */

import React, { createContext, useContext, useRef, useEffect, useState, useCallback, type ReactNode } from 'react';
import { LingxiEmotionEngine, type EmotionState } from './EmotionEngine';
import { LingxiLifeEngine, type LifeStateSnapshot, type LLMCaller, type ProactiveMessageHandler } from './LifeEngine';
import { SOUL_PROMPT } from './soul';
import { SocialTimeline } from './SocialTimeline';
import { PatternEngine } from './PatternEngine';
import { VisionAnalyzer } from './VisionAnalyzer';
import { LifeTrajectoryEngine } from './LifeTrajectory';
import { VectorIndex } from '../../memory/VectorIndex';
import { UnifiedDataService } from '../../unified/UnifiedDataService';

// ─── Context 接口 ────────────────────────────────────────

export interface LingxiContextValue {
  /** 灵犀人设 prompt */
  soulPrompt: string;
  /** 情绪引擎实例 */
  emotionEngine: LingxiEmotionEngine;
  /** 生命引擎实例 */
  lifeEngine: LingxiLifeEngine;
  /** 朋友圈引擎实例 */
  socialTimeline: SocialTimeline;
  /** 行为模式引擎实例 */
  patternEngine: PatternEngine;
  /** 视觉分析引擎实例 */
  visionAnalyzer: VisionAnalyzer;
  /** 人生轨迹引擎实例 */
  trajectoryEngine: LifeTrajectoryEngine;
  /** 记忆向量索引用于语义搜索 */
  memoryIndex: VectorIndex;
  /** 当前情绪状态（响应式） */
  emotionState: EmotionState;
  /** 当前生命状态（响应式） */
  lifeState: LifeStateSnapshot;
  /** 处理用户消息：自动检测交互类型 + 更新生命状态 */
  handleUserMessage: (message: string) => void;
  /** 设置 LLM 调用器（由 AI 层注入） */
  setLLMCaller: (caller: LLMCaller) => void;
  /** 设置主动消息回调 */
  setProactiveHandler: (handler: ProactiveMessageHandler) => void;
  /** 获取组合后的行为 prompt（注入到 system prompt） */
  getBehaviorPrompt: () => string;
  /** 刷新状态（用于 UI 定时刷新） */
  refreshState: () => void;
}

const LingxiContext = createContext<LingxiContextValue | null>(null);

// ─── Provider ────────────────────────────────────────────

export interface LingxiProviderProps {
  children: ReactNode;
}

export function LingxiProvider({ children }: LingxiProviderProps) {
  // 引擎实例（生命周期跟随 Provider）
  const emotionRef = useRef<LingxiEmotionEngine>(new LingxiEmotionEngine());
  const lifeRef = useRef<LingxiLifeEngine>(new LingxiLifeEngine());
  const timelineRef = useRef<SocialTimeline>(new SocialTimeline());
  const patternRef = useRef<PatternEngine>(new PatternEngine());
  const visionRef = useRef<VisionAnalyzer>(new VisionAnalyzer());
  const trajectoryRef = useRef<LifeTrajectoryEngine>(new LifeTrajectoryEngine());
  // 提前读取 SiliconFlow API Key（用于 VectorIndex + VisionAnalyzer）
  const sfKey = typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_SILICONFLOW_API_KEY || ''
    : '';

  const memoryIndexRef = useRef<VectorIndex>(new VectorIndex({ apiKey: sfKey }));

  // 响应式状态（驱动 UI 更新）
  const [emotionState, setEmotionState] = useState<EmotionState>(emotionRef.current.getState());
  const [lifeState, setLifeState] = useState<LifeStateSnapshot>(lifeRef.current.getState());

  // 初始化引擎关联
  useEffect(() => {
    const emo = emotionRef.current;
    const life = lifeRef.current;

    life.setEmotionEngine(emo);
    life.start();

    // 从 localStorage 加载朋友圈历史
    timelineRef.current.loadFromStorage();

    // 加载行为模式历史
    patternRef.current.loadFromStorage();

    // 给视觉分析注入 SiliconFlow API Key（复用组件级 sfKey）
    if (sfKey) {
      visionRef.current.setApiKey(sfKey);
    }

    // 从 localStorage 构建记忆向量索引
    buildMemoryIndex(memoryIndexRef.current);

    // 定时刷新 UI 状态（每 30 秒）
    const refreshTimer = setInterval(() => {
      setEmotionState(emo.getState());
      setLifeState(life.getState());
    }, 30_000);

    return () => {
      life.stop();
      clearInterval(refreshTimer);
    };
  }, []);

  // 处理用户消息
  const handleUserMessage = useCallback((message: string) => {
    const emo = emotionRef.current;
    const life = lifeRef.current;

    // 自动检测交互类型
    emo.autoDetectInteraction(message);

    // 更新生命状态
    life.onUserMessage(message);

    // 行为模式检测（内容感知，检测 5 种模式）
    const hour = new Date().getHours();
    const activeTaskCount = getActiveTaskCount();
    patternRef.current.analyzeMessage(message, { hour, activeTaskCount });
    patternRef.current.saveToStorage();

    // 刷新响应式状态
    setEmotionState(emo.getState());
    setLifeState(life.getState());
  }, []);

  // 设置 LLM 调用器
  const setLLMCaller = useCallback((caller: LLMCaller) => {
    lifeRef.current.setLLMCaller(caller);
    // 同时给朋友圈引擎注入 LLM，让自动发帖能生成自然文案
    timelineRef.current.setLLMCaller(caller);
  }, []);

  // 设置主动消息回调
  const setProactiveHandler = useCallback((handler: ProactiveMessageHandler) => {
    lifeRef.current.setProactiveHandler(handler);
  }, []);

  // 获取组合行为 prompt
  const getBehaviorPrompt = useCallback(() => {
    const emo = emotionRef.current;
    const life = lifeRef.current;
    const parts: string[] = [];

    const emoPrompt = emo.getBehaviorPrompt();
    if (emoPrompt) parts.push(emoPrompt);

    const lifePrompt = life.getBehaviorPrompt();
    if (lifePrompt) parts.push(lifePrompt);

    const patternPrompt = patternRef.current.getContextPrompt();
    if (patternPrompt) parts.push(patternPrompt);

    const trajectoryCtx = trajectoryRef.current.getTrajectoryContext();
    if (trajectoryCtx) parts.push(trajectoryCtx);

    return parts.join('\n');
  }, []);

  // 手动刷新状态
  const refreshState = useCallback(() => {
    setEmotionState(emotionRef.current.getState());
    setLifeState(lifeRef.current.getState());
  }, []);

  const value: LingxiContextValue = {
    soulPrompt: SOUL_PROMPT,
    emotionEngine: emotionRef.current,
    lifeEngine: lifeRef.current,
    socialTimeline: timelineRef.current,
    patternEngine: patternRef.current,
    visionAnalyzer: visionRef.current,
    trajectoryEngine: trajectoryRef.current,
    memoryIndex: memoryIndexRef.current,
    emotionState,
    lifeState,
    handleUserMessage,
    setLLMCaller,
    setProactiveHandler,
    getBehaviorPrompt,
    refreshState,
  };

  return (
    <LingxiContext.Provider value={value}>
      {children}
    </LingxiContext.Provider>
  );
}

// ─── Hook ────────────────────────────────────────────────

export function useLingxi(): LingxiContextValue {
  const ctx = useContext(LingxiContext);
  if (!ctx) {
    throw new Error('useLingxi 必须在 <LingxiProvider> 内使用');
  }
  return ctx;
}

export default LingxiContext;

// ─── 辅助：从 localStorage 构建记忆向量索引 ──────────────

function buildMemoryIndex(index: VectorIndex): void {
  try {
    index.clear();
    const data = UnifiedDataService.getInstance().getData() as any;
    if (!data) return;

    // 日记条目
    const diaries: any[] = data?.diaryEntries || [];
    for (const d of diaries) {
      const text = [d.content, d.emotionNotes, ...(d.tags || [])].filter(Boolean).join(' ');
      if (text) {
        index.add(`diary_${d.date || Date.now()}`, text, { type: 'diary', date: d.date }).catch(() => {});
      }
    }

    // 知识条目
    const entries: any[] = data?.knowledgeEntries || [];
    for (const e of entries) {
      const text = [e.title, e.content, ...(e.tags || [])].filter(Boolean).join(' ');
      if (text) {
        index.add(`knowledge_${e.id || Date.now()}`, text, { type: 'knowledge', title: e.title }).catch(() => {});
      }
    }
  } catch { /* ignore */ }
}

// ─── 辅助：获取未完成任务数 ────────────────────────────────

function getActiveTaskCount(): number {
  try {
    const data = UnifiedDataService.getInstance().getData() as any;
    if (!data) return 0;
    const tasks: any[] = data?.tasks || [];
    return tasks.filter(t => t.status !== 'completed' && t.status !== 'cancelled').length;
  } catch {
    return 0;
  }
}
