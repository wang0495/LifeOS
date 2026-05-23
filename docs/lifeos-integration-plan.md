# LifeOS 最小可用整合方案

## 现状

能用：任务、财务、日记、情绪、习惯、健身 — 都是 localStorage CRUD，页面功能完整。
不能用：AI 对话（API key 是占位符）、灵犀人格（没 LLM 就是空壳）、/lifeos 页面（假气泡）。
没用过：用户从没实际用过这个项目。

## 目标

让 /lifeos 页面变成"一个能用的入口"——跟真 AI 对话，快捷打开各功能模块。

## 改动清单（6步）

### Step 1: 配 API key

文件：`.env`

```
VITE_SILICONFLOW_API_KEY=sk-placeholder-replace-with-real-key
VITE_OPENAI_API_KEY=
VITE_ANTHROPIC_API_KEY=
```

文件：`core/ai/config/aiConfig.js` 第 39-49 行

`getEnvVar` 函数目前只查 `window.__ENV__` 和 `process.env`，在 Vite 前端里两个都拿不到 `.env` 里的 `VITE_` 变量。需要加一条：

```js
function getEnvVar(name, defaultValue = '') {
  // Vite 注入的环境变量（优先级最高）
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    const val = import.meta.env[name];
    if (val) return val;
  }
  // 浏览器环境
  if (typeof window !== 'undefined' && window.__ENV__) {
    return window.__ENV__[name] || defaultValue;
  }
  // Node.js环境
  if (typeof process !== 'undefined' && process.env) {
    return process.env[name] || defaultValue;
  }
  return defaultValue;
}
```

另外 API key 的变量名要对应。`.env` 里写的是 `VITE_SILICONFLOW_API_KEY`，但 aiConfig.js 第 291 行查的是 `SILICONFLOW_API_KEY`。需要改一处：

```js
// 第 288-292 行
apiKeys: {
  openai: getEnvVar('VITE_OPENAI_API_KEY', ''),
  anthropic: getEnvVar('VITE_ANTHROPIC_API_KEY', ''),
  siliconflow: getEnvVar('VITE_SILICONFLOW_API_KEY', ''),
},
```

### Step 2: 把真 AI 接到 /lifeos 的聊天

文件：`canvas/components/InfiniteCanvas.tsx`

现在的 ChatArea 组件用的是 useState 硬编码消息。改成：

1. 接入 SOPAgentEngine，用 `submitUserInput()` 的 AsyncGenerator 拿流式响应
2. 保持现在的 iOS 聊天气泡 UI 不变
3. 发消息时调用引擎，接收流式 token 逐字显示

具体改法：

```tsx
// 1. 新增 import
import { SOPAgentEngine } from '../../core/ai/SOPAgentLoop';
import { AIModelManager } from '../../core/ai/AIModelManager';
import { PromptBuilder } from '../../core/ai/PromptBuilder';

// 2. ChatArea 组件内
const ChatArea = ({ onOpenModule }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const engineRef = useRef<SOPAgentEngine | null>(null);

  useEffect(() => {
    // 初始化引擎
    const aiModelManager = new AIModelManager();
    const promptBuilder = new PromptBuilder();
    promptBuilder.buildSystemPrompt({...}).then(result => {
      engineRef.current = new SOPAgentEngine({
        systemPrompt: result.systemPrompt,
        userId: 'user1',
        sessionId: `lifeos-${Date.now()}`,
        aiModelManager,
        toolOrchestrator: null, // 先不接工具
      });
    });
  }, []);

  const send = async () => {
    if (!input.trim() || !engineRef.current) return;
    const userMsg = input;
    setInput('');
    setStreaming(true);

    // 添加用户消息
    setMessages(prev => [...prev, { id: Date.now().toString(), role: 'user', content: userMsg }]);

    // 流式接收
    let aiContent = '';
    const aiId = (Date.now() + 1).toString();
    setMessages(prev => [...prev, { id: aiId, role: 'ai', content: '' }]);

    try {
      for await (const event of engineRef.current.submitUserInput(userMsg)) {
        if (event.type === 'assistant_delta') {
          aiContent += event.content;
          setMessages(prev => prev.map(m => m.id === aiId ? { ...m, content: aiContent } : m));
        }
      }
    } catch (err) {
      aiContent = '抱歉，出了点问题...';
      setMessages(prev => prev.map(m => m.id === aiId ? { ...m, content: aiContent } : m));
    }
    setStreaming(false);
  };

  // ... 其余 UI 不变
};
```

注意：需要确认 SOPAgentEngine.submitUserInput yield 的事件结构。查看 SOPAgentLoop.ts 第 100-180 行的 AgentEvent 类型定义，事件类型包括 `assistant_delta`（token 流）、`tool_call`（工具调用）等。ChatArea 只需要处理 `assistant_delta` 即可。

### Step 3: SlidePanel 加载真实页面

文件：`canvas/components/InfiniteCanvas.tsx` 的 SlidePanel 组件

现在面板内容是硬编码的 `[{def.label} 内容区域]`。改成动态 import 对应页面组件。

```tsx
// 模块ID → 页面路径映射
const MODULE_PAGE_MAP: Record<string, () => Promise<any>> = {
  tasks: () => import('../../pages/TasksPage'),
  calendar: () => import('../../pages/CalendarPage'),
  habits: () => import('../../pages/HabitManagementPage'),
  emotions: () => import('../../pages/EmotionsPage'),
  diary: () => import('../../pages/MultiYearDiaryPage'),
  finance: () => import('../../pages/FinanceHubPage'),
};

const SlidePanel = ({ moduleId, onClose }) => {
  const [PageComponent, setPageComponent] = useState<React.ComponentType | null>(null);

  useEffect(() => {
    if (moduleId && MODULE_PAGE_MAP[moduleId]) {
      MODULE_PAGE_MAP[moduleId]().then(mod => setPageComponent(() => mod.default));
    }
  }, [moduleId]);

  // ... header 不变
  // body 改为：
  <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
    {PageComponent ? <PageComponent /> : <p>加载中...</p>}
  </div>
};
```

### Step 4: 让 /lifeos 也能拿到全局 Context

文件：`App.tsx` 第 262-271 行

现在 /lifeos 路由在 LingxiProvider 外面单独 return，拿不到 TaskProvider、EmotionProvider 等上下文。但各功能页面（TasksPage 等）依赖这些 Context。

改法：把 /lifeos 的判断移到 LingxiInitializer 内部，保持所有 Provider 包裹：

```tsx
// AppContent 内部
const AppContent = () => {
  const location = useLocation();
  // ... 初始化逻辑不变

  if (!isInitialized) return <LoadingScreen systemStatus={systemStatus} />;

  // lifeos 模式：同样在所有 Provider 内，但不用 Sidebar
  if (location.pathname === '/lifeos') {
    return (
      <div className="app-container">
        <Toaster position="top-right" />
        <Routes>
          <Route path="/lifeos" element={<CanvasPage />} />
        </Routes>
      </div>
    );
  }

  // 正常模式
  return (
    <div className="app-container">
      <Toaster position="top-right" />
      <div className="app-layout">
        <Sidebar ... />
        // ... 其余不变
      </div>
    </div>
  );
};
```

这个位置已经在所有 Provider 内部（App 组件的 LingxiProvider → LingxiInitializer → AppContent），所以 CanvasPage 内的页面组件能拿到 Context。

### Step 5: 首条 AI 消息改为动态生成

文件：`canvas/components/InfiniteCanvas.tsx` 的 ChatArea

去掉硬编码的三条初始消息。改为引擎初始化完成后，发一条 system prompt 让 AI 自己打招呼：

```tsx
useEffect(() => {
  // 引擎初始化完成后
  if (engineRef.current) {
    // AI 自动打招呼（不显示用户消息）
    const greetings = [
      '嘿，你来啦～',
      '在呢，有什么事？',
      '你好呀，今天怎么样',
    ];
    setMessages([{
      id: 'greeting',
      role: 'ai',
      content: greetings[Math.floor(Math.random() * greetings.length)],
    }]);
  }
}, []);
```

### Step 6: 默认路由改为 /lifeos

文件：`App.tsx` 第 286 行

```tsx
// 原来
<Route path="/" element={<Navigate to="/ai-assistant" replace />} />

// 改为
<Route path="/" element={<Navigate to="/lifeos" replace />} />
```

## 文件改动汇总

| 文件 | 改什么 | 行数估计 |
|------|--------|----------|
| `.env` | 填真实 API key | 1行 |
| `core/ai/config/aiConfig.js` | getEnvVar 加 import.meta.env；apiKeys 变量名加 VITE_ 前缀 | ~10行 |
| `canvas/components/InfiniteCanvas.tsx` | ChatArea 接真 AI、SlidePanel 加载真页面、去掉假消息 | ~80行 |
| `App.tsx` | 默认路由改 /lifeos | 1行 |

## 风险点

1. **AIModelManager 是 .js 文件**，SOPAgentLoop 是 .ts 文件。TypeScript 调用 JS 可能有类型问题。aiConfig.js 没有类型声明文件。临时解法：用 `as any`。
2. **SOPAgentEngine 的 submitUserInput 需要 toolOrchestrator**。先传 null，意味着 AI 只能聊天不能调工具。后续再加。
3. **各页面组件直接渲染在 SlidePanel 里**，可能样式冲突（各页面有自己的 CSS）。需要测试。最坏情况用 iframe 隔离。

## 优先级

1 → 2 → 4 → 5 → 6 → 3

先让 AI 能说话（1+2），再调路由（4+5+6），最后接真实页面（3）。
