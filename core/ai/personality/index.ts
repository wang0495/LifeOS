/**
 * personality/index.ts — 灵犀人格引擎统一导出
 *
 * 所有灵犀移植模块的入口点
 */

// 人设 prompt
export { SOUL_PROMPT } from './soul';

// 情绪引擎
export { LingxiEmotionEngine, EMOTION_DISPLAY } from './EmotionEngine';
export type { EmotionType, EmotionState, BehaviorModifiers } from './EmotionEngine';

// 情绪关键词
export { PRAISE_WORDS, APOLOGY_WORDS, IGNORE_WORDS, SHY_WORDS } from './emotionKeywords';

// 生命引擎
export { LingxiLifeEngine } from './LifeEngine';
export type { LifeState, LifeStateSnapshot, LLMCaller, ProactiveMessageHandler } from './LifeEngine';

// React Context
export { LingxiProvider, useLingxi } from './LingxiContext';
export type { LingxiContextValue } from './LingxiContext';

// 行为模式检测
export { PatternEngine } from './PatternEngine';
export type { PatternType, LifecycleStage, Insight } from './PatternEngine';

// 人生轨迹
export { LifeTrajectoryEngine } from './LifeTrajectory';
export type { StoryArc, LifeEvent, TrajectoryLLMCaller } from './LifeTrajectory';

// 朋友圈
export { SocialTimeline } from './SocialTimeline';
export type { TimelinePost, PostType, TimelineLLMCaller } from './SocialTimeline';

// 视觉分析 + 语音转写
export { VisionAnalyzer, VoiceTranscriber } from './VisionAnalyzer';
export type { VisionConfig, STTConfig } from './VisionAnalyzer';
