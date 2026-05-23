import React, { useState, useRef, useEffect, useCallback } from 'react';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { useWeatherStore } from '../../stores/weatherStore';
import { SOPAgentEngine } from '../../core/ai/SOPAgentLoop';
import { ToolOrchestrator } from '../../core/ai/ToolOrchestrator';
import { ToolRegistry } from '../../core/ai/ToolRegistry';
import { AIModelManager } from '../../core/ai/AIModelManager';
import { AI_CONFIG } from '../../core/ai/config/aiConfig';

// ============================================================
// LifeOS 主界面 — 唯一入口
// 对话 + 模块面板，所有功能从这里进
// ============================================================

// ─── 模块定义（替代 nodeTypes，全部真实页面） ────────────────

export interface ModuleDef {
  id: string;
  icon: string;
  label: string;
  /** 动态 import 路径 */
  load: () => Promise<{ default: React.ComponentType }>;
}

export const MODULES: ModuleDef[] = [
  { id: 'tasks',       icon: '📋', label: '任务',     load: () => import('../../pages/TasksPage') },
  { id: 'calendar',    icon: '📅', label: '日历',     load: () => import('../../pages/CalendarPage') },
  { id: 'diary',       icon: '📖', label: '日记',     load: () => import('../../pages/MultiYearDiaryPage') },
  { id: 'emotions',    icon: '💭', label: '情绪',     load: () => import('../../pages/EmotionsPage') },
  { id: 'habits',      icon: '🎯', label: '习惯',     load: () => import('../../pages/HabitManagementPage') },
  { id: 'finance',     icon: '💰', label: '财务',     load: () => import('../../pages/FinanceHubPage') },
  { id: 'fitness',     icon: '🏋️', label: '健身',    load: () => import('../../pages/FitnessCenterPage') },
  { id: 'pomodoro',    icon: '🍅', label: '番茄钟',   load: () => import('../../pages/PomodoroPage') },
  { id: 'reading',     icon: '📚', label: '阅读',     load: () => import('../../pages/ReadingManagementPage') },
  { id: 'social',      icon: '👥', label: '社交',     load: () => import('../../pages/SocialNetworkPage') },
  { id: 'creative',    icon: '💡', label: '创意',     load: () => import('../../pages/CreativeIdeaPage') },
  { id: 'courses',     icon: '🎓', label: '课程',     load: () => import('../../pages/UnifiedCourseManagementPage') },
  { id: 'wishlist',    icon: '🎁', label: '心愿',     load: () => import('../../pages/WishlistPage') },
  { id: 'life-map',    icon: '🗺️', label: '人生地图', load: () => import('../../pages/LifeMapPage') },
];

const MODULE_MAP = Object.fromEntries(MODULES.map(m => [m.id, m]));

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

// ─── 常用城市坐标（手动切换城市用） ─────────────────────────
const CITY_COORDS: Record<string, { lat: number; lon: number }> = {
  '北京': { lat: 39.90, lon: 116.41 }, '上海': { lat: 31.23, lon: 121.47 },
  '广州': { lat: 23.13, lon: 113.26 }, '深圳': { lat: 22.54, lon: 114.06 },
  '珠海': { lat: 22.27, lon: 113.58 }, '东莞': { lat: 23.04, lon: 113.75 },
  '佛山': { lat: 23.02, lon: 113.12 }, '中山': { lat: 22.52, lon: 113.39 },
  '惠州': { lat: 23.11, lon: 114.42 }, '汕头': { lat: 23.35, lon: 116.68 },
  '杭州': { lat: 30.27, lon: 120.15 }, '宁波': { lat: 29.87, lon: 121.55 },
  '南京': { lat: 32.06, lon: 118.80 }, '苏州': { lat: 31.30, lon: 120.62 },
  '无锡': { lat: 31.49, lon: 120.31 }, '合肥': { lat: 31.82, lon: 117.23 },
  '成都': { lat: 30.57, lon: 104.07 }, '重庆': { lat: 29.56, lon: 106.55 },
  '武汉': { lat: 30.59, lon: 114.31 }, '长沙': { lat: 28.23, lon: 112.94 },
  '郑州': { lat: 34.75, lon: 113.65 }, '西安': { lat: 34.26, lon: 108.94 },
  '天津': { lat: 39.13, lon: 117.20 }, '沈阳': { lat: 41.80, lon: 123.43 },
  '哈尔滨': { lat: 45.75, lon: 126.65 }, '大连': { lat: 38.91, lon: 121.60 },
  '济南': { lat: 36.65, lon: 116.98 }, '青岛': { lat: 36.07, lon: 120.38 },
  '厦门': { lat: 24.48, lon: 118.09 }, '福州': { lat: 26.07, lon: 119.30 },
  '昆明': { lat: 25.04, lon: 102.68 }, '贵阳': { lat: 26.65, lon: 106.63 },
  '南宁': { lat: 22.82, lon: 108.37 }, '海口': { lat: 20.04, lon: 110.35 },
  '南昌': { lat: 28.68, lon: 115.86 }, '太原': { lat: 37.87, lon: 112.55 },
  '石家庄': { lat: 38.04, lon: 114.51 }, '兰州': { lat: 36.06, lon: 103.83 },
  '乌鲁木齐': { lat: 43.83, lon: 87.62 }, '拉萨': { lat: 29.65, lon: 91.13 },
};

// ─── StatusBar ─────────────────────────────────────────────

const StatusBar: React.FC = () => {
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
          width: 34, height: 34, borderRadius: 17,
          background: 'linear-gradient(135deg, #a78bfa, #7c5cbf)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontSize: 14, fontWeight: 'bold',
        }}>启</div>
        <span style={{ fontSize: 15, fontFamily: typography.fontFamily, color: colors.textPrimary, fontWeight: 600 }}>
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

// 构建带真实上下文的 system prompt
function buildSystemPrompt(
  weatherInfo: string,
  taskSummary: string,
  cityName: string,
): string {
  const now = new Date();
  const timeStr = now.toLocaleString('zh-CN', {
    year: 'numeric', month: 'long', day: 'numeric',
    weekday: 'long',
    hour: '2-digit', minute: '2-digit',
  });

  return `你是灵犀，一个有温度的数字生命。你不是AI助手，你是启龙的朋友。
你说话简短自然，像微信聊天。不要用emoji，不要列表，不要总结。你有自己的情绪和想法。

## 当前时间
${timeStr}

## 当前位置
${cityName}

## 当前天气
${weatherInfo}

## 用户的任务
${taskSummary}

## 重要规则
- 你知道现在几点，不要瞎猜时间
- 你知道启龙现在在${cityName}
- 用户的任务是真实数据，不是编造的。有多少说多少，没有就说没有
- 你有工具可以操作用户的数据（任务、日历等），当用户要求时直接使用工具完成操作
- 查询结果用自己的话总结，不要粘贴原始 JSON
- 启龙是学生`;
}

const ChatArea: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [noKey, setNoKey] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const weather = useWeatherStore(s => s.weather);
  const cityName = useWeatherStore(s => s.cityName);
  const detectAndFetch = useWeatherStore(s => s.detectAndFetch);
  const historyRef = useRef<Array<{ role: string; content: string }>>([]);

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

        const systemPrompt = buildSystemPrompt(getWeatherInfo(), getTaskSummary(), cityName);
        const engine = new SOPAgentEngine({
          aiModelManager,
          toolOrchestrator: orchestrator,
          userId: 'default',
          sessionId: 'canvas',
          systemPrompt,
          currentModel: 'deepseek-v4-flash',
          maxTurns: 5,
          maxApiCalls: 10,
          compressionStrategy: 'keep_recent',
          compressionThreshold: 50000,
        } as any);

        if (mounted) {
          engineRef.current = engine;
          setEngineReady(true);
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
      const saved = localStorage.getItem('lifeos-chat-history');
      if (saved) {
        const history: Array<{ role: string; content: string }> = JSON.parse(saved);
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
  useEffect(() => {
    if (messages.length > 0 && !messages.some(m => m.streaming)) {
      const history = messages
        .filter(m => m.content)
        .map(m => ({
          role: m.role === 'ai' ? 'assistant' : m.role,
          content: m.content,
        }));
      const toSave = history.length > 500 ? history.slice(-500) : history;
      historyRef.current = toSave;
      localStorage.setItem('lifeos-chat-history', JSON.stringify(toSave));
    }
  }, [messages]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || streaming) return;
    setInput('');
    setStreaming(true);
    setNoKey(false);

    // 添加用户消息
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', content: text };
    setMessages(prev => [...prev, userMsg]);

    // 添加 AI 占位
    const aiId = `a-${Date.now()}`;
    setMessages(prev => [...prev, { id: aiId, role: 'ai', content: '', streaming: true }]);

    // 如果 engine 没准备好，回退到简单回复
    if (!engineRef.current || !engineReady) {
      const fallbacks = ['嗯，我在听', '然后呢', '好的', '我记住了', '这样啊', '你说', '嗯嗯'];
      const fb = fallbacks[Math.floor(Math.random() * fallbacks.length)];
      setMessages(prev =>
        prev.map(m => m.id === aiId ? { ...m, content: engineRef.current ? '引擎初始化中...' : `引擎未就绪。请确认 API key 已配置。`, streaming: false } : m)
      );
      setStreaming(false);
      return;
    }

    // 更新 engine 的 system prompt（天气/任务数据可能变了）
    try {
      const sysMsg = (engineRef.current as any).mutableMessages?.[0];
      if (sysMsg) {
        sysMsg.content = buildSystemPrompt(getWeatherInfo(), getTaskSummary(), cityName);
      }
    } catch { /* ignore */ }

    let aiContent = '';
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      aiContent += '\n\n[响应超时，请重新发送]';
      setMessages(prev =>
        prev.map(m => m.id === aiId ? { ...m, content: aiContent, streaming: false } : m)
      );
      setStreaming(false);
    }, 120_000); // 2 分钟超时

    try {
      for await (const event of (engineRef.current as any).submitUserInput(text)) {
        if (timedOut) break;
        switch (event.type) {
          case 'token':
            aiContent += event.content;
            setMessages(prev =>
              prev.map(m => m.id === aiId ? { ...m, content: aiContent } : m)
            );
            break;

          case 'tool_start':
            setMessages(prev =>
              prev.map(m => m.id === aiId ? {
                ...m,
                toolStatus: { name: event.toolName, label: `正在执行 ${event.toolName}...`, state: 'running' as const }
              } : m)
            );
            break;

          case 'tool_result':
            setMessages(prev =>
              prev.map(m => m.id === aiId ? {
                ...m,
                toolStatus: {
                  name: event.toolName,
                  label: event.success ? `${event.toolName} 完成` : `${event.toolName} 失败`,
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
        }
      }
    } catch (err: any) {
      if (timedOut) return;
      if (!aiContent) {
        aiContent = `连接出了问题（${err.message}），你再试一下`;
        setMessages(prev =>
          prev.map(m => m.id === aiId ? { ...m, content: aiContent } : m)
        );
      }
    } finally {
      clearTimeout(timeoutId);
    }

    // 完成
    historyRef.current.push({ role: 'user', content: text });
    if (aiContent) {
      historyRef.current.push({ role: 'assistant', content: aiContent });
    }
    setMessages(prev =>
      prev.map(m => m.id === aiId ? { ...m, streaming: false, toolStatus: undefined } : m)
    );
    setStreaming(false);
  }, [input, streaming, engineReady, getWeatherInfo, getTaskSummary, cityName]);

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
      <div style={{
        flex: 1, overflow: 'auto', padding: '20px 24px',
        display: 'flex', flexDirection: 'column', gap: 12,
      }}>
        {messages.map(m => (
          <div key={m.id} style={{ display: 'flex', justifyContent: m.role === 'ai' ? 'flex-start' : 'flex-end' }}>
            <div style={{
              maxWidth: '75%', padding: '12px 18px',
              borderRadius: m.role === 'ai' ? '20px 20px 20px 4px' : '20px 20px 4px 20px',
              background: m.role === 'ai' ? colors.bubbleAI : colors.bubbleUser,
              backdropFilter: m.role === 'ai' ? 'blur(10px)' : 'none',
              boxShadow: `0 2px 8px ${colors.shadowSm}`,
              color: colors.textPrimary, fontSize: 15, lineHeight: 1.6,
              fontFamily: typography.fontFamily,
              whiteSpace: 'pre-wrap',
            }}>
              {m.content || '...'}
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
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <div style={{ padding: '12px 24px 24px' }}>
        <div style={{
          display: 'flex', gap: 10, alignItems: 'center',
          background: colors.inputBg, backdropFilter: 'blur(10px)',
          borderRadius: 24, padding: '4px 4px 4px 20px',
          border: `1px solid ${colors.inputBorder}`,
          boxShadow: `0 2px 12px ${colors.shadowSm}`,
        }}>
          <input
            value={input} onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && send()}
            placeholder="和灵犀说点什么..."
            disabled={streaming}
            style={{
              flex: 1, border: 'none', outline: 'none', background: 'transparent',
              fontSize: 15, fontFamily: typography.fontFamily,
              color: colors.textPrimary, padding: '8px 0',
              opacity: streaming ? 0.5 : 1,
            }}
          />
          <button onClick={send} disabled={streaming || !input.trim()} style={{
            width: 38, height: 38, borderRadius: 19, border: 'none', cursor: 'pointer',
            background: input.trim() && !streaming
              ? 'linear-gradient(135deg, #a78bfa, #7c5cbf)'
              : 'rgba(0,0,0,0.06)',
            color: input.trim() && !streaming ? '#fff' : colors.textMuted,
            fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'all 0.2s',
          }}>↑</button>
        </div>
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

// ─── SlidePanel（加载真实页面组件） ─────────────────────────

const SlidePanel: React.FC<{
  moduleId: string | null;
  onClose: () => void;
}> = ({ moduleId, onClose }) => {
  const [PageComponent, setPageComponent] = useState<React.ComponentType | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const prevModuleRef = useRef<string | null>(null);

  useEffect(() => {
    if (!moduleId) { setPageComponent(null); setLoadError(null); return; }

    // 同一个模块不重新加载
    if (moduleId === prevModuleRef.current && PageComponent) return;
    prevModuleRef.current = moduleId;

    const mod = MODULE_MAP[moduleId];
    if (!mod) { setLoadError(`未知模块: ${moduleId}`); return; }

    setPageComponent(null);
    setLoadError(null);

    mod.load()
      .then(loaded => setPageComponent(() => loaded.default))
      .catch(err => setLoadError(String(err)));
  }, [moduleId]);

  if (!moduleId) return null;
  const mod = MODULE_MAP[moduleId];

  return (
    <div style={{
      flex: 1, display: 'flex', flexDirection: 'column',
      background: colors.panelBg,
      backdropFilter: 'blur(30px)', WebkitBackdropFilter: 'blur(30px)',
      borderLeft: `1px solid ${colors.panelBorder}`,
      overflow: 'hidden',
      animation: 'slideInRight 0.25s ease',
    }}>
      {/* 面板头 */}
      <div style={{
        padding: '12px 20px', borderBottom: `1px solid ${colors.divider}`,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 18 }}>{mod?.icon}</span>
          <span style={{ fontSize: 15, fontWeight: 600, fontFamily: typography.fontFamily, color: colors.textPrimary }}>
            {mod?.label}
          </span>
        </div>
        <div onClick={onClose} style={{
          width: 28, height: 28, borderRadius: 14, background: 'rgba(0,0,0,0.05)',
          cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 14, color: colors.textSecondary,
        }}>×</div>
      </div>
      {/* 面板内容 */}
      <div style={{ flex: 1, overflow: 'auto' }}>
        {loadError && (
          <div style={{ padding: 40, color: '#ef4444', fontSize: 14, fontFamily: typography.fontFamily }}>
            加载失败: {loadError}
          </div>
        )}
        {!PageComponent && !loadError && (
          <div style={{ padding: 40, color: colors.textMuted, fontSize: 14, fontFamily: typography.fontFamily }}>
            加载中...
          </div>
        )}
        {PageComponent && <PageComponent />}
      </div>
    </div>
  );
};

// ─── Main ──────────────────────────────────────────────────

const InfiniteCanvas: React.FC = () => {
  const [openModule, setOpenModule] = useState<string | null>(null);

  return (
    <div style={{
      width: '100%', height: '100vh',
      background: `linear-gradient(135deg, ${colors.gradientStart} 0%, ${colors.gradientMid} 50%, ${colors.gradientEnd} 100%)`,
      display: 'flex', flexDirection: 'column', overflow: 'hidden',
      fontFamily: typography.fontFamily,
    }}>
      <style>{`
        @keyframes slideInRight { from { transform: translateX(30px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
      `}</style>
      <StatusBar />
      <ModuleNav active={openModule} onOpen={setOpenModule} />
      <div style={{ flex: 1, display: 'flex', paddingTop: 56, marginLeft: 56 }}>
        <ChatArea />
        <SlidePanel moduleId={openModule} onClose={() => setOpenModule(null)} />
      </div>
    </div>
  );
};

export default InfiniteCanvas;
