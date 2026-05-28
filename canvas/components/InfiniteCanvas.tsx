import React, { useState, useRef, useEffect, useCallback, memo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { useWeatherStore } from '../../stores/weatherStore';
import { CITY_COORDS } from '../../services/LocationService';
import { getLocalStorageItem, setLocalStorageItem } from '../../services/storageService';
import { SOPAgentEngine } from '../../core/ai/SOPAgentLoop';
import { ToolOrchestrator } from '../../core/ai/ToolOrchestrator';
import { ToolRegistry } from '../../core/ai/ToolRegistry';
import { AIModelManager } from '../../core/ai/AIModelManager';
import { AI_CONFIG } from '../../core/ai/config/aiConfig';
import { MemoryManager } from '../../core/memory/MemoryManager';
import { LingxiMemoryProvider } from '../../core/memory/LingxiMemoryProvider';
import { BuiltinMemoryProvider } from '../../core/memory/BuiltinMemoryProvider';
import { LLMMemorySummarizer } from '../../core/memory/LLMMemorySummarizer';
import { PromptBuilder } from '../../core/ai/PromptBuilder';
import { useLingxi } from '../../core/ai/personality/LingxiContext';
import ModuleModal from './ModuleModal';
import type { ModuleDef } from './ModuleModal';
import DataManagementPanel from './DataManagementPanel';

// ============================================================
// LifeOS 主界面 — 唯一入口
// 对话 + 模块面板，所有功能从这里进
// ============================================================

// ─── 模块定义（替代 nodeTypes，全部真实页面） ────────────────
// ModuleDef 接口定义在 ModuleModal.tsx，通过顶部 import type 引入

export const MODULES: ModuleDef[] = [
  { id: 'tasks',       icon: '📋', label: '任务',     load: () => import('../pages/TasksPage') },
  { id: 'calendar',    icon: '📅', label: '日历',     load: () => import('../pages/CalendarPage') },
  { id: 'diary',       icon: '📖', label: '日记',     load: () => import('../pages/MultiYearDiaryPage') },
  { id: 'emotions',    icon: '💭', label: '情绪',     load: () => import('../pages/EmotionsPage') },
  { id: 'habits',      icon: '🎯', label: '习惯',     load: () => import('../pages/HabitManagementPage') },
  { id: 'finance',     icon: '💰', label: '财务',     load: () => import('../pages/FinanceHubPage') },
  { id: 'fitness',     icon: '🏋️', label: '健身',    load: () => import('../pages/FitnessCenterPage') },
  { id: 'pomodoro',    icon: '🍅', label: '番茄钟',   load: () => import('../pages/PomodoroPage') },
  { id: 'reading',     icon: '📚', label: '阅读',     load: () => import('../pages/ReadingManagementPage') },
  { id: 'social',      icon: '👥', label: '社交',     load: () => import('../pages/SocialNetworkPage') },
  { id: 'creative',    icon: '💡', label: '创意',     load: () => import('../pages/CreativeIdeaPage') },
  { id: 'wishlist',    icon: '🎁', label: '心愿',     load: () => import('../pages/WishlistPage') },
  { id: 'life-map',    icon: '🗺️', label: '人生地图', load: () => import('../pages/LifeMapPage') },
];

// ─── 天气图标映射 ──────────────────────────────────────────

const WEATHER_ICONS: Record<string, string> = {
  '100': '☀️', '101': '🌤️', '102': '⛅', '103': '⛅', '104': '☁️',
  '300': '🌧️', '301': '🌧️', '302': '⛈️', '303': '⛈️', '304': '⛈️',
  '305': '🌦️', '306': '🌧️', '307': '🌧️', '400': '🌨️', '500': '🌫️',
};

// ─── 聊天消息 ──────────────────────────────────────────────

interface ChatMessage {
  id: string;
  role: 'ai' | 'user';
  content: string;
  streaming?: boolean;
  toolStatus?: { name: string; label: string; state: 'running' | 'done' | 'error' };
}

// ─── MessageBubble: React.memo 避免非活跃消息重渲染 ────────

const MessageBubble = memo(function MessageBubble({
  m, onCancel,
}: {
  m: ChatMessage;
  onCancel?: () => void;
}) {
  return (
    <div style={{ display: 'flex', justifyContent: m.role === 'ai' ? 'flex-start' : 'flex-end', position: 'relative' }}>
      <div style={{
        maxWidth: '75%', padding: '14px 20px',
        borderRadius: m.role === 'ai' ? '22px 22px 22px 6px' : '22px 22px 6px 22px',
        background: m.role === 'ai' ? colors.bubbleAI : colors.bubbleUser,
        backdropFilter: m.role === 'ai' ? 'blur(12px)' : 'none',
        boxShadow: m.role === 'ai'
          ? `0 1px 12px rgba(124,92,191,0.08), 0 2px 4px rgba(0,0,0,0.04)`
          : `0 1px 8px rgba(120,90,200,0.12)`,
        color: colors.textPrimary, fontSize: 16, lineHeight: 1.7,
        fontFamily: typography.fontFamily,
        letterSpacing: '0.01em',
        ...(m.role === 'ai' ? {} : { whiteSpace: 'pre-wrap' }),
      }}>
        {m.role === 'ai' ? (
          <div className="md-body" style={{
            lineHeight: 1.7,
            wordBreak: 'break-word',
          }}>
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {m.content || ''}
            </ReactMarkdown>
          </div>
        ) : (
          m.content || '...'
        )}
        {m.toolStatus && (
          <div style={{
            marginTop: 6, padding: '3px 10px', borderRadius: 10,
            background: m.toolStatus.state === 'running' ? 'rgba(167,139,250,0.15)' :
                        m.toolStatus.state === 'done' ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)',
            color: m.toolStatus.state === 'running' ? '#7c5cbf' :
                   m.toolStatus.state === 'done' ? '#16a34a' : '#ef4444',
            fontSize: 12, display: 'inline-block',
          }}>
            {m.toolStatus.state === 'running' ? '...' : m.toolStatus.state === 'done' ? '' : ''}
            {m.toolStatus.label}
          </div>
        )}
      </div>
      {m.role === 'ai' && m.streaming && onCancel && (
        <div
          onClick={onCancel}
          style={{
            position: 'absolute', top: 4, right: -8,
            width: 22, height: 22, borderRadius: 11,
            background: 'rgba(239,68,68,0.8)', color: '#fff',
            fontSize: 12, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 1px 4px rgba(0,0,0,0.2)',
          }}
          title="取消响应"
        >&times;</div>
      )}
    </div>
  );
}, (prev, next) => {
  return prev.m.content === next.m.content
    && prev.m.streaming === next.m.streaming
    && prev.m.toolStatus?.state === next.m.toolStatus?.state
    && prev.m.toolStatus?.label === next.m.toolStatus?.label;
});

// ─── 工具调用自然语言描述 ────────────────────────────────

const TOOL_LABELS: Record<string, string> = {
  get_emotion_status: '感受灵犀的情绪',
  perceive_user_emotion: '感知你的情绪',
  comfort_lingxi: '安抚灵犀',
  get_life_status: '查看灵犀状态',
  get_behavior_context: '了解灵犀的行为',
  get_lingxi_status: '查看灵犀完整状态',
  recall_memories: '回忆相关记忆',
  update_memory: '修改一条记忆',
  delete_memory: '删除一条记忆',
  pin_memory: '固定一条记忆',
  get_timeline: '翻看朋友圈',
  publish_timeline_post: '发一条朋友圈',
  get_patterns: '分析行为模式',
  vision_analyze: '分析图片内容',
  listTasks: '查看任务列表',
  createTask: '创建新任务',
  updateTask: '更新任务',
  deleteTask: '删除任务',
  completeTask: '完成任务',
  searchDiary: '搜索日记',
  createDiary: '写日记',
  getFinanceOverview: '查看财务概况',
  recordTransaction: '记录一笔收支',
  trackHabit: '习惯打卡',
  getHabitStats: '查看习惯统计',
  get_pomodoro_stats: '查看番茄钟统计',
  record_pomodoro: '记录番茄钟',
  searchKnowledge: '搜索知识库',
  getWeather: '查看天气',
  webSearch: '搜索网页',
};

function toolStartLabel(name: string, input?: Record<string, unknown>): string {
  const label = TOOL_LABELS[name];
  if (label) return `${label}...`;
  // fallback: 从工具名生成可读文本
  return name.replace(/_/g, ' ').replace(/([A-Z])/g, ' $1').trim() + '...';
}

function toolResultLabel(name: string, success: boolean): string {
  const label = TOOL_LABELS[name];
  if (success) return label ? `${label}完成` : '完成';
  return label ? `${label}失败` : '失败';
}
// CITY_COORDS 已移至 services/LocationService.ts 统一管理

// ─── StatusBar ─────────────────────────────────────────────

const StatusBar: React.FC<{ onDataManage?: () => void }> = ({ onDataManage }) => {
  const [greeting, setGreeting] = useState('');
  const [editing, setEditing] = useState(false);
  const [editVal, setEditVal] = useState('');
  const { weather, cityName, setLocation } = useWeatherStore();

  useEffect(() => {
    const h = new Date().getHours();
    setGreeting(h < 12 ? '早上好' : h < 18 ? '下午好' : '晚上好');
  }, []);

  const weatherIcon = weather ? (WEATHER_ICONS[weather.icon] || '🌡️') : '';
  const weatherText = weather ? `${weatherIcon} ${weather.temperature}°` : '';

  const saveCity = () => {
    const name = editVal.trim().replace(/市$/, ''); // 去掉末尾"市"
    if (name) {
      const coords = CITY_COORDS[name] || CITY_COORDS[Object.keys(CITY_COORDS).find(k => name.includes(k)) || ''];
      if (coords) {
        setLocation(`${coords.lon},${coords.lat}`, name);
      } else {
        setLocation('112.94,28.23', name);
      }
    }
    setEditing(false);
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0,
      height: 56,
      background: colors.glassBg,
      backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
      borderBottom: `1px solid ${colors.glassBorder}`,
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 24px', zIndex: 100,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 18,
          background: 'linear-gradient(135deg, #c4b5fd, #7c5cbf)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontSize: 15, fontWeight: 600,
          fontFamily: typography.fontFamily,
          boxShadow: '0 2px 6px rgba(124,92,191,0.25)',
        }}>启</div>
        <span style={{ fontSize: 16, fontFamily: typography.fontFamily, color: colors.textPrimary, fontWeight: 600 }}>
          {greeting}，启龙
        </span>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {editing ? (
          <input
            autoFocus
            value={editVal}
            onChange={e => setEditVal(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') saveCity(); if (e.key === 'Escape') setEditing(false); }}
            onBlur={saveCity}
            placeholder="输入城市名"
            style={{
              padding: '4px 10px', borderRadius: 16, border: `1px solid ${colors.pillPurple}`,
              background: `${colors.pillPurple}10`, color: colors.pillPurple,
              fontSize: 12, fontFamily: typography.fontFamily, fontWeight: 500,
              outline: 'none', width: 90,
            }}
          />
        ) : (
          <div
            onClick={() => { setEditVal(cityName); setEditing(true); }}
            style={{ cursor: 'pointer' }}
            title="点击修改城市"
          >
            <Pill label={cityName} color={colors.pillPurple} />
          </div>
        )}
        {weatherText && <Pill label={weatherText} color={colors.pillBlue} />}
        <div
          onClick={onDataManage}
          title="数据管理"
          style={{
            cursor: 'pointer', padding: '4px 10px', borderRadius: 16,
            background: `${colors.pillGreen}18`, color: colors.pillGreen,
            fontSize: 12, fontWeight: 500, fontFamily: typography.fontFamily,
            userSelect: 'none',
          }}
        >
          数据
        </div>
      </div>
    </div>
  );
};

const Pill: React.FC<{ label: string; color: string }> = ({ label, color }) => (
  <div style={{
    padding: '4px 12px', borderRadius: 20,
    background: `${color}18`, color,
    fontSize: 12, fontFamily: typography.fontFamily, fontWeight: 500,
  }}>{label}</div>
);

// ─── ChatArea（接真 AI） ───────────────────────────────────
// system prompt 由 PromptBuilder 在 submitUserInput 中动态构建

const ChatArea: React.FC = () => {
  const lingxiCtx = useLingxi();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [noKey, setNoKey] = useState(false);
  const [queueCount, setQueueCount] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  const weather = useWeatherStore(s => s.weather);
  const cityName = useWeatherStore(s => s.cityName);
  const detectAndFetch = useWeatherStore(s => s.detectAndFetch);
  const historyRef = useRef<Array<{ role: string; content: string }>>([]);

  // 消息队列 + 去重 + 取消
  const queueRef = useRef<string[]>([]);
  const lastSentRef = useRef<{ text: string; time: number } | null>(null);
  const cancelledRef = useRef(false);

  // 流式 token rAF 批量更新：缓冲 token，在动画帧统一 flush
  const pendingTokensRef = useRef<string>('');
  const rafIdRef = useRef<number>(0);
  const streamingAiIdRef = useRef<string>('');

  const flushTokens = useCallback(() => {
    const pending = pendingTokensRef.current;
    if (!pending) return;
    const aiId = streamingAiIdRef.current;
    pendingTokensRef.current = '';
    setMessages(prev =>
      prev.map(m => m.id === aiId ? { ...m, content: m.content + pending } : m)
    );
  }, []);
  const streamingRef = useRef(false);

  // 启动时自动检测位置 + 拉天气
  useEffect(() => { detectAndFetch(); }, [detectAndFetch]);

  // 读取用户真实任务数据
  const getTaskSummary = useCallback((): string => {
    try {
      const raw = localStorage.getItem('sop-unified-data');
      if (!raw) return '暂无任务数据';
      const data = JSON.parse(raw);
      const tasks: any[] = data?.tasks || [];
      if (tasks.length === 0) return '当前没有任何任务';
      const active = tasks.filter((t: any) => t.status !== 'completed' && t.status !== 'cancelled');
      if (active.length === 0) return `共 ${tasks.length} 个任务，全部已完成`;
      const lines = active.slice(0, 15).map((t: any) => {
        const due = t.dueDate ? ` (截止: ${t.dueDate})` : '';
        const pri = t.priority === 'urgent' ? '❗' : t.priority === 'high' ? '⬆️' : '';
        return `- ${pri}${t.title}${due} [${t.status}]`;
      });
      return `共 ${tasks.length} 个任务，${active.length} 个未完成：\n${lines.join('\n')}`;
    } catch {
      return '任务数据读取失败';
    }
  }, []);

  // 读取天气信息
  const getWeatherInfo = useCallback((): string => {
    if (!weather) return '天气数据获取中';
    return `${weather.condition} ${weather.temperature}°C，体感${weather.feelsLike}°C，湿度${weather.humidity}%，${weather.windDirection}${weather.windScale}`;
  }, [weather]);

  // ─── SOPAgentEngine 初始化 ───
  const engineRef = useRef<SOPAgentEngine | null>(null);
  const [engineReady, setEngineReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    const initEngine = async () => {
      try {
        const registry = ToolRegistry.getInstance();
        const orchestrator = new ToolOrchestrator(registry);
        const aiModelManager = new AIModelManager(AI_CONFIG as any);
        await aiModelManager.initialize();

        // 检测后端代理是否可用，如果可用则将 AI 请求走本地后端（保护 API Key）
        try {
          const healthCheck = await fetch('/lifeos/health', { signal: AbortSignal.timeout(2000) });
          if (healthCheck.ok) {
            // 后端可用，替换模型 endpoint 为本地代理
            const proxyMap: Record<string, string> = {
              'https://api.deepseek.com': '/lifeos/api/ai/deepseek',
              'https://api.siliconflow.cn/v1': '/lifeos/api/ai/siliconflow',
              'https://api.openai.com/v1': '/lifeos/api/ai/openai',
            };
            for (const [, mc] of (aiModelManager as any).modelConfigs.entries()) {
              if (proxyMap[mc.endpoint]) {
                mc.endpoint = proxyMap[mc.endpoint];
                mc.apiKey = 'backend-proxy'; // 占位，实际 key 在后端
              }
            }
            // 同样更新已加载的模型
            for (const [, m] of (aiModelManager as any).models.entries()) {
              if (m.config && proxyMap[m.config.endpoint]) {
                m.config.endpoint = proxyMap[m.config.endpoint];
                m.config.apiKey = 'backend-proxy';
              }
            }
            console.log('[ChatArea] AI 请求已切换到后端代理模式');
          }
        } catch {
          console.log('[ChatArea] 后端不可用，AI 请求直连模式');
        }

        const engine = new SOPAgentEngine({
          aiModelManager,
          toolOrchestrator: orchestrator,
          sessionId: 'canvas',
          systemPrompt: '',  // PromptBuilder 负责动态构建
          currentModel: 'deepseek-v4-flash',
          maxTurns: 5,
          maxApiCalls: 10,
          // 不再指定 compressionStrategy/compressionThreshold，使用默认值 archive_to_memory / 8000
        } as any);

        // 注入 PromptBuilder（替代手写 system prompt）
        engine.setPromptBuilder(new PromptBuilder());

        // 注入灵犀引擎（情绪/生命/模式/轨迹）
        engine.setLingxiHandler({
          handleUserMessage: (msg: string) => lingxiCtx.handleUserMessage(msg),
          getBehaviorPrompt: () => lingxiCtx.getBehaviorPrompt(),
        });

        // 注入动态数据提供者（天气/任务/城市）
        engine.setDynamicDataProvider(() => ({
          weatherInfo: getWeatherInfo(),
          taskSummary: getTaskSummary(),
          cityName,
        }));

        // ─── 记忆系统初始化 ───
        try {
          const memoryManager = new MemoryManager();
          const memoryProvider = new LingxiMemoryProvider();
          // 注入 LLM 摘要器（用轻量模型 Qwen2.5-7B）
          const summarizer = new LLMMemorySummarizer(aiModelManager);
          // 传递 SiliconFlow API Key 给矛盾检测的 JSON mode 直接调用
          (globalThis as any).__sopSiliconFlowKey = import.meta.env.VITE_SILICONFLOW_API_KEY || '';
          memoryProvider.setSummarizer(summarizer);
          await memoryProvider.initialize('canvas');
          memoryManager.addProvider(memoryProvider);
          const builtinProvider = new BuiltinMemoryProvider();
          await builtinProvider.initialize('canvas');
          memoryManager.addProvider(builtinProvider);
          engine.setMemoryManager(memoryManager);
          (globalThis as any).__sopMemoryManager = memoryManager;
          console.log('[ChatArea] 记忆系统初始化完成');
        } catch (memErr) {
          console.warn('[ChatArea] 记忆系统初始化失败（非致命）:', memErr);
        }

        if (mounted) {
          engineRef.current = engine;
          setEngineReady(true);

          // 注入 LLM caller：让 LifeEngine 的主动消息能调用 AI 生成自然语言
          lingxiCtx.setLLMCaller(async (prompt: string, temperature = 0.8) => {
            try {
              return await aiModelManager.generate('deepseek-v4-flash', prompt, { temperature });
            } catch (e) {
              console.warn('[ChatArea] LifeEngine LLM call failed:', e);
              throw e;
            }
          });

          // 注入主动提醒 handler：LifeEngine 产生的主动消息显示到聊天
          lingxiCtx.setProactiveHandler((message: string) => {
            setMessages(prev => [...prev, {
              id: `proactive-${Date.now()}`,
              role: 'ai' as const,
              content: message,
            }]);
          });

          console.log('[ChatArea] SOPAgentEngine 初始化完成');
        }
      } catch (err) {
        console.error('[ChatArea] SOPAgentEngine 初始化失败:', err);
        if (mounted) setEngineReady(false);
      }
    };
    initEngine();
    return () => { mounted = false; };
  }, []); // 只初始化一次

  // 加载历史聊天记录或显示问候
  useEffect(() => {
    try {
      const history = getLocalStorageItem<Array<{ role: string; content: string }>>('lifeos-chat-history', []);
      if (history.length > 0) {
        historyRef.current = history;
        setMessages(history.map((m, i) => ({
          id: `saved-${i}`,
          role: (m.role === 'assistant' ? 'ai' : m.role) as 'ai' | 'user',
          content: m.content,
        })));
        return;
      }
    } catch { /* 忽略解析错误 */ }
    const greetings = ['在呢', '你来啦', '嗯？', '怎么了'];
    setMessages([{
      id: 'greeting', role: 'ai',
      content: greetings[Math.floor(Math.random() * greetings.length)],
    }]);
  }, []);

  // 自动保存聊天记录到 localStorage
  // 自动保存聊天记录（debounce 1s，避免流式时每 token 都写 localStorage）
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (messages.length === 0) return;
    if (messages.some(m => m.streaming)) return; // 流式中不保存
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      const history = messages
        .filter(m => m.content)
        .map(m => ({
          role: m.role === 'ai' ? 'assistant' : m.role,
          content: m.content,
        }));
      const toSave = history.length > 500 ? history.slice(-500) : history;
      historyRef.current = toSave;
      setLocalStorageItem('lifeos-chat-history', toSave);
    }, 1000);
    return () => { if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current); };
  }, [messages]);

  // 滚动控制：追踪是否在底部，用户上滚时不强制滚到底
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isAtBottomRef = useRef(true);
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  const checkBottom = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    // streaming 期间不显示滚动按钮（auto-scroll 在工作）
    if (streamingRef.current) return;
    const threshold = 80;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < threshold;
    isAtBottomRef.current = atBottom;
    setShowScrollBtn(!atBottom);
  }, []);

  const scrollToBottom = useCallback((smooth = true) => {
    endRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
    isAtBottomRef.current = true;
    setShowScrollBtn(false);
  }, []);

  // 新消息时：只有用户在底部才自动滚
  useEffect(() => {
    if (isAtBottomRef.current) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const send = useCallback(async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text) return;

    // 去重：3 秒内相同文本忽略
    const last = lastSentRef.current;
    if (last && last.text === text && Date.now() - last.time < 3000) return;

    // 排队：如果正在流式响应，加入队列
    if (streamingRef.current) {
      queueRef.current.push(text);
      setQueueCount(queueRef.current.length);
      setInput('');
      return;
    }

    setInput('');
    setStreaming(true);
    streamingRef.current = true;
    setNoKey(false);
    lastSentRef.current = { text, time: Date.now() };

    // 添加用户消息
    isAtBottomRef.current = true;  // 发消息时强制标记在底部，防止误触发滚动按钮
    setShowScrollBtn(false);
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', content: text };
    setMessages(prev => [...prev, userMsg]);

    // 添加 AI 占位
    const aiId = `a-${Date.now()}`;
    streamingAiIdRef.current = aiId;
    setMessages(prev => [...prev, { id: aiId, role: 'ai', content: '', streaming: true }]);

    // 如果 engine 没准备好，回退
    if (!engineRef.current || !engineReady) {
      setMessages(prev =>
        prev.map(m => m.id === aiId ? { ...m, content: engineRef.current ? '引擎初始化中...' : '引擎未就绪。请确认 API key 已配置。', streaming: false } : m)
      );
      setStreaming(false);
      streamingRef.current = false;
      return;
    }

    // 每次发消息前，检查历史是否被压缩清掉了，如果是则补注入
    try {
      const engine = engineRef.current as any;
      const msgs: any[] = engine.mutableMessages || [];
      const nonSystemMsgs = msgs.filter((m: any) => m.role !== 'system');
      if (nonSystemMsgs.length < 5) {
        const history = getLocalStorageItem<Array<{ role: string; content: string }>>('lifeos-chat-history', []);
        if (history.length > 0) {
          const recent = history.slice(-10);
          for (const m of recent) {
            if (m.role === 'user' || m.role === 'assistant') {
              const exists = nonSystemMsgs.some((em: any) => em.content === m.content && em.role === m.role);
              if (!exists) {
                msgs.push({ role: m.role, content: m.content, timestamp: Date.now() });
              }
            }
          }
        }
      }
    } catch { /* ignore */ }

    let aiContent = '';
    let timedOut = false;
    cancelledRef.current = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      aiContent += '\n\n[响应超时，请重新发送]';
      setMessages(prev =>
        prev.map(m => m.id === aiId ? { ...m, content: aiContent, streaming: false } : m)
      );
      setStreaming(false);
      streamingRef.current = false;
    }, 120_000);

    try {
      for await (const event of (engineRef.current as any).submitUserInput(text)) {
        if (timedOut || cancelledRef.current) break;
        switch (event.type) {
          case 'token':
            aiContent += event.content;
            // rAF 批量更新：缓冲 token，在动画帧统一 flush
            pendingTokensRef.current += event.content;
            if (!rafIdRef.current) {
              rafIdRef.current = requestAnimationFrame(() => {
                rafIdRef.current = 0;
                flushTokens();
              });
            }
            break;

          case 'tool_start':
            setMessages(prev =>
              prev.map(m => m.id === aiId ? {
                ...m,
                toolStatus: { name: event.toolName, label: toolStartLabel(event.toolName, event.input), state: 'running' as const }
              } : m)
            );
            break;

          case 'tool_result':
            setMessages(prev =>
              prev.map(m => m.id === aiId ? {
                ...m,
                toolStatus: {
                  name: event.toolName,
                  label: toolResultLabel(event.toolName, event.success),
                  state: event.success ? 'done' as const : 'error' as const
                }
              } : m)
            );
            break;

          case 'error':
            aiContent += `\n\n[错误: ${event.message}]`;
            setMessages(prev =>
              prev.map(m => m.id === aiId ? { ...m, content: aiContent } : m)
            );
            break;

          case 'complete':
            // agentLoop 正常终止（如 max_turns）但 AI 没有输出文字时，
            // 用 finalMessage 兜底，避免用户看到空白或超时提示
            if (!aiContent && event.finalMessage) {
              aiContent = event.finalMessage;
              setMessages(prev =>
                prev.map(m => m.id === aiId ? { ...m, content: aiContent } : m)
              );
            }
            break;
        }
      }
    } catch (err: any) {
      if (timedOut || cancelledRef.current) { /* handled */ }
      else if (!aiContent) {
        aiContent = `连接出了问题（${err.message}），你再试一下`;
        setMessages(prev =>
          prev.map(m => m.id === aiId ? { ...m, content: aiContent } : m)
        );
      }
    } finally {
      clearTimeout(timeoutId);
      // 取消 rAF 并 flush 剩余 token
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = 0;
      }
      pendingTokensRef.current = '';
      streamingAiIdRef.current = '';
    }

    // 取消标记
    if (cancelledRef.current && aiContent) {
      aiContent += '\n\n[已取消]';
      cancelledRef.current = false;
    }

    // 完成
    historyRef.current.push({ role: 'user', content: text });
    // 兜底：aiContent 为空时给用户明确提示
    if (!aiContent) {
      aiContent = '响应超时或未返回内容，请重新发送试试';
    }
    historyRef.current.push({ role: 'assistant', content: aiContent });
    setMessages(prev =>
      prev.map(m => m.id === aiId ? { ...m, content: aiContent, streaming: false, toolStatus: undefined } : m)
    );
    setStreaming(false);
    streamingRef.current = false;
    // streaming 结束后重置滚动状态（确保按钮消失）
    isAtBottomRef.current = true;
    setShowScrollBtn(false);

    // ========== 记忆系统：对话后同步新记忆 ==========
    if (aiContent && text) {
      try {
        const mm = (engineRef.current as any)?.getMemoryManager?.();
        if (mm) {
          mm.syncAll(text, aiContent, 'canvas');
        }
      } catch (memErr) {
        console.warn('[ChatArea] 记忆同步失败（非致命）:', memErr);
      }
    }

    // 处理排队消息
    if (queueRef.current.length > 0) {
      const next = queueRef.current.shift()!;
      setQueueCount(queueRef.current.length);
      setTimeout(() => send(next), 50);
    }
  }, [input, streaming, engineReady, getWeatherInfo, getTaskSummary, cityName]);

  // 取消当前响应
  const cancelResponse = useCallback(() => {
    cancelledRef.current = true;
    (engineRef.current as any)?.cancel?.();
  }, []);

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {noKey && (
        <div style={{
          padding: '8px 24px', background: '#fef3c7', color: '#92400e',
          fontSize: 13, fontFamily: typography.fontFamily, textAlign: 'center',
        }}>
          API key 未配置，AI 回复为随机文字。在 .env 文件中设置 VITE_DEEPSEEK_API_KEY
        </div>
      )}
      <div style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
        <div ref={scrollContainerRef} onScroll={checkBottom} style={{
          height: '100%', overflow: 'auto', padding: '24px 28px',
          display: 'flex', flexDirection: 'column', gap: 16,
        }}>
          {messages.map(m => (
            <MessageBubble key={m.id} m={m} onCancel={cancelResponse} />
          ))}
          <div ref={endRef} />
        </div>
        {showScrollBtn && (
          <div
            onClick={() => scrollToBottom()}
            style={{
              position: 'absolute', bottom: 12, left: '50%', transform: 'translateX(-50%)',
              background: 'rgba(124,92,191,0.85)', color: '#fff',
              borderRadius: 20, padding: '6px 16px', fontSize: 13,
              cursor: 'pointer', fontFamily: typography.fontFamily,
              boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
              zIndex: 10, display: 'flex', alignItems: 'center', gap: 4,
              transition: 'opacity 0.2s',
            }}
          >↓ 回到最新</div>
        )}
      </div>

      <div style={{ padding: '12px 28px 28px' }}>
        <div style={{
          display: 'flex', gap: 10, alignItems: 'center',
          background: colors.inputBg, backdropFilter: 'blur(12px)',
          borderRadius: 26, padding: '6px 6px 6px 22px',
          border: `1px solid ${colors.inputBorder}`,
          boxShadow: `0 2px 16px ${colors.shadowSm}, 0 0 0 0 transparent`,
          transition: 'box-shadow 0.2s, border-color 0.2s',
        }}>
          <input
            value={input} onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && send()}
            placeholder="和灵犀说点什么..."
            disabled={streaming}
            style={{
              flex: 1, border: 'none', outline: 'none', background: 'transparent',
              fontSize: 16, fontFamily: typography.fontFamily,
              color: colors.textPrimary, padding: '10px 0',
              opacity: streaming ? 0.5 : 1,
              letterSpacing: '0.01em',
            }}
          />
          <button onClick={() => send()} disabled={streaming || !input.trim()} style={{
            width: 42, height: 42, borderRadius: 21, border: 'none', cursor: 'pointer',
            background: input.trim() && !streaming
              ? 'linear-gradient(135deg, #a78bfa, #7c5cbf)'
              : 'rgba(0,0,0,0.06)',
            color: input.trim() && !streaming ? '#fff' : colors.textMuted,
            fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
            boxShadow: input.trim() && !streaming ? '0 2px 8px rgba(124,92,191,0.3)' : 'none',
          }}>↑</button>
        </div>
        {queueCount > 0 && (
          <div style={{
            marginTop: 6, textAlign: 'center',
            fontSize: 12, fontFamily: typography.fontFamily,
            color: colors.textSecondary,
          }}>{queueCount} 条消息排队中...</div>
        )}
      </div>
    </div>
  );
};

// ─── ModuleNav（左侧竖排模块导航） ──────────────────────────

const ModuleNav: React.FC<{ active: string | null; onOpen: (id: string) => void }> = ({ active, onOpen }) => {
  return (
    <div style={{
      position: 'fixed', left: 0, top: 56, bottom: 0,
      width: 56, background: colors.glassBg,
      backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
      borderRight: `1px solid ${colors.glassBorder}`,
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: '12px 0', gap: 4, overflowY: 'auto', overflowX: 'hidden',
      zIndex: 50,
    }}>
      {MODULES.map(m => (
        <div
          key={m.id}
          onClick={() => onOpen(m.id)}
          title={m.label}
          style={{
            width: 40, height: 40, borderRadius: 12,
            background: active === m.id ? 'rgba(124, 92, 191, 0.15)' : 'transparent',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 18, cursor: 'pointer',
            transition: 'background 0.15s',
          }}
        >
          {m.icon}
        </div>
      ))}
    </div>
  );
};

// ─── Main ──────────────────────────────────────────────────

const InfiniteCanvas: React.FC = () => {
  const [openModule, setOpenModule] = useState<string | null>(null);
  const [showDataPanel, setShowDataPanel] = useState(false);

  return (
    <div style={{
      width: '100%', height: '100vh',
      background: `linear-gradient(135deg, ${colors.gradientStart} 0%, ${colors.gradientMid} 50%, ${colors.gradientEnd} 100%)`,
      display: 'flex', flexDirection: 'column', overflow: 'hidden',
      fontFamily: typography.fontFamily,
    }}>
      <StatusBar onDataManage={() => setShowDataPanel(true)} />
      <ModuleNav active={openModule} onOpen={setOpenModule} />
      <div style={{ flex: 1, paddingTop: 56, marginLeft: 56, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <ChatArea />
      </div>
      <ModuleModal moduleId={openModule} modules={MODULES} onClose={() => setOpenModule(null)} />
      {showDataPanel && <DataManagementPanel onClose={() => setShowDataPanel(false)} />}
    </div>
  );
};

export default InfiniteCanvas;
