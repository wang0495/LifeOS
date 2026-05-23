# SOP x 灵犀 融合方案

> 目标：把 28 个零散页面精简成 ~15 个功能中心，同时把灵犀的 AI 灵魂移植进来

---

## 一、页面合并计划（28 → 15）

### 1. 任务中心（合并 3 → 1）

| 原页面 | 处理 |
|--------|------|
| TasksPage | 保留为主体，增加 Tab 切换 |
| TodayTaskPage | 合并为 Tab「今日」 |
| WorkersTaskListPage | 合并为 Tab「工作」 |

新页面：**TasksPage** — 三个 Tab（全部 / 今日 / 工作），共用 TaskManagerUI 组件

### 2. 习惯中心（合并 3 → 1）

| 原页面 | 处理 |
|--------|------|
| HabitManagementPage | 保留为主体 |
| HabitTrackingPage | 合并为 Tab「打卡」 |
| HabitGoalPage | 合并为 Tab「目标」 |

新页面：**HabitManagementPage** — 三个 Tab（管理 / 打卡 / 目标 OKR）

### 3. 课程中心（合并 2 → 1）

| 原页面 | 处理 |
|--------|------|
| UnifiedCourseManagementPage | 保留，已经是增强版 |
| CourseManagementPage | 删除，路由重定向到统一版 |

### 4. 创意中心（合并 2 → 1）

| 原页面 | 处理 |
|--------|------|
| CreativeIdeaPage | 保留为主体 |
| CreativeProjectPage | 合并为 Tab「项目验证」 |

新页面：**CreativeIdeaPage** — 两个 Tab（灵感收集 / 项目验证）

### 5. 财务中心（保持不变）

FinanceHubPage 已经吞了 AssetManagement 和 FinancialManagement，保持现状

### 6. 其余独立页面（不变）

| 页面 | 理由 |
|------|------|
| Home | 首页仪表板，独一份 |
| AIAssistantPage | AI 对话主入口，核心 |
| CalendarPage | 日历视图，独立功能 |
| FinanceHubPage | 财务中心，已合并完成 |
| FitnessCenterPage | 健身，独立功能 |
| ReadingManagementPage | 阅读，独立 |
| LearningPartnerPage | 学习伴侣，独立 |
| MultiYearDiaryPage | 日记，独立 |
| EmotionsPage | 情绪，后续加入灵犀情绪引擎 |
| SocialNetworkPage | 社交，独立 |
| LifeMapPage | 人生地图，独立 |
| FutureLetterPage | 未来信，独立 |
| PomodoroPage | 番茄钟，独立 |
| InBoxFreePage | 快速记录，独立 |
| WishlistPage | 愿望清单，独立 |
| YORecipePage | 食谱，独立 |
| SettingPlannerPage | 设置，独立 |
| HappyThingsPage | 快乐小事，独立 |

---

## 二、代码清理

### 删除（真正的死代码/重复代码）

```
# 页面（已废弃 / 已合并 / 空壳）
pages/LoginPage.tsx                    — 登录已禁用
pages/RegisterPage.tsx                 — 注册已禁用
pages/AssetManagementPage.tsx          — 已合并到 FinanceHub
pages/FinancialManagementPage.tsx      — 已合并到 FinanceHub
pages/RelationshipManagementPage.tsx   — 仅重定向壳
pages/HistoricalArchivePage.tsx        — 无路由
pages/HealthManagementPage.tsx         — 从未 import
pages/CourseManagementPage.tsx         — Unified 版替代
pages/IntegratedViewPage.tsx           — 空壳

# 孤立组件（真正的重复/无用的）
components/Empty.tsx                   — 空壳
components/SmartReminderCard.tsx + CSS — 硬编码"暂无提醒"
components/AnalyticsDashboardUI.tsx    — 仅包裹已有组件
components/HealthDashboard.tsx + CSS   — 有 props 但无人传
features/tasks/TaskManagerUI.tsx       — 和 components/ 下重复

# 孤立服务（写完了但确实没用）
services/predictionService.ts
services/WeatherService.js
services/HealthTracker.js
```

### 保留并接入（功能完整但未接入的子系统）

| 子系统 | 功能 | 应接入到 |
|--------|------|---------|
| `core/workflow/` | 工作流引擎（WorkflowEngine + 3 个内置 workflow） | SOPAgentLoop 的执行计划流程，让 AI 可以编排多步骤任务 |
| `core/hooks/` | Hook 引擎（HookEngine + HookExecutor + 内置 Hook） | ServiceRegistry 的生命周期，模块加载/销毁时触发钩子 |
| `core/skills/` | 技能系统（SkillRegistry + SkillExecutor + SkillDiscovery 等 10 个文件） | AI Agent 的 ToolOrchestrator，扩展 AI 可调用的技能 |
| `core/memory/` | 记忆系统（MemoryManager + VectorIndex + BuiltinMemoryProvider，~77KB） | 灵犀记忆系统移植时，在此基础上扩展 4 层记忆 + 艾宾浩斯，不替换 |
| `core/context/ContextManager.ts` | 上下文管理器（32KB） | SOPAgentLoop 的上下文注入，为 AI 对话提供全局状态 |
| `core/api/SOPAgentPlatform.ts` | Agent 平台 API | 后端 Express 路由，暴露 Agent 能力为 API |
| `core/ModuleLoader.js` | 模块加载器 | ModuleLifecycleManager 的加载阶段，动态加载功能模块 |
| `core/ServiceContext.tsx` | 服务 React Context | App.tsx 顶层，提供全局服务注入 |
| `sdk/` | 智能体 SDK | 后端 API 的客户端 SDK，供第三方集成 |

### App.tsx 清理

- 删除死 import：HistoricalArchivePage、AuthGuard
- 删除死路由：LoginPage、RegisterPage 的重定向改为直接跳 /ai-assistant
- 删除已合并页面的独立路由（AssetManagement、FinancialManagement、RelationshipManagement、CourseManagement → 重定向到合并后的页面）

---

## 三、灵犀能力移植

### Phase 1：情绪引擎（Python → TypeScript）

从 `lingxi_qwenpaw/plugins/emotion_engine.py` 移植：

- **EmotionEngine** 类：Plutchik 情绪轮（13 种情绪）、傲娇系统、行为修饰符
- **接入点**：EmotionsPage 的 Context（替换现有的 EmotionContext.tsx）
- **AI 联动**：情绪状态注入到 PromptBuilder，让 AI 助手的语气随情绪变化
- **文件位置**：`core/ai/emotion/EmotionEngine.ts`

关键数据结构：
```typescript
interface EmotionState {
  currentEmotion: EmotionType      // 13种Plutchik情绪
  intensity: number                // 0-1
  isGrumpy: boolean                // 傲娇状态
  isShy: boolean                   // 害羞状态
  grumpyReason: string
  behaviors: BehaviorModifiers     // verbosity/proactivity/warmth
}
```

### Phase 2：生命引擎（Python → TypeScript）

从 `lingxi_qwenpaw/plugins/life_engine.py` 移植：

- **LifeEngine** 类：能量/心情/好奇心/社交需求四维状态机
- **30s tick 循环**：定时衰减，模拟"灵犀在活着"
- **接入点**：全局 Context，所有页面可读取灵犀状态
- **AI 联动**：生命状态注入 AI prompt，影响回复风格
- **文件位置**：`core/ai/emotion/LifeEngine.ts`

关键数据结构：
```typescript
interface LifeState {
  energy: number        // 0-100
  mood: number          // -5 ~ 5
  curiosity: number     // 0-100
  socialNeed: number    // 0-100
  state: LingxiState    // idle/exploring/interacting/resting/curious/worried
}
```

### Phase 3：记忆系统（在 core/memory/ 基础上扩展）

SOP 已有 `core/memory/`（MemoryManager + VectorIndex + BuiltinMemoryProvider，~77KB），在此基础上补充灵犀的高级能力：

从 `lingxi_qwenpaw/plugins/memory_manager.py` 移植：

- **4 层记忆架构**：在现有 MemoryManager 上增加层级（observation → experience → pattern → model）
- **艾宾浩斯遗忘曲线**：记忆强度 = importance × e^(-λ × days) × (1 + recall × 0.2)
- **Embedding 召回增强**：灵犀的语义召回逻辑接入现有 VectorIndex
- **接入点**：接入 SOPAgentLoop，AI 对话时自动召回相关记忆
- **存储**：用 AceBase 替代灵犀的 SQLite
- **文件位置**：在 `core/memory/` 目录内扩展，不新建目录

### Phase 4：行为模式检测（新增）

从 `lingxi_qwenpaw/plugins/pattern_engine.py` 移植：

- **PatternEngine** 类：自动检测拖延/冲动消费/作息紊乱等模式
- **生命周期**：discovered → monitoring → intervening → resolved
- **接入点**：AI Agent 每次对话后调用 check_and_detect
- **输出**：主动推送告警到 Home 仪表板
- **文件位置**：`core/ai/pattern/PatternEngine.ts`

### Phase 5：补充 Agent 工具

SOP 现有 10 个工具（Calendar/Task/Diary/Finance/Habit/Health/Knowledge/Reading/Reminder/Skill）
灵犀有 27 个工具，差距主要在：

| 需要新增的 | 来源 | 说明 |
|-----------|------|------|
| TimeTrackingTools | 灵犀 log_time + get_time_summary | 时间追踪 |
| BriefingTools | 灵犀 get_daily_briefing + get_weekly_report | 每日简报/周报 |
| AlertTools | 灵犀 get_alerts + 停滞检测 | 主动告警 |
| EmotionTools | 灵犀 情绪感知+哄+安慰 | 情绪交互 |
| MemoryTools | 灵犀 recall + record + context | 记忆召回 |

### Phase 6：AI 每日简报（新增页面功能）

从 `lingxi_qwenpaw/tools/__init__.py` 的 get_daily_briefing 移植：

- **接入点**：Home 仪表板新增「今日简报」卡片
- **内容**：今日截止任务 + 时间分布 + 停滞告警 + 情绪趋势
- **AI 生成**：调用 LLM 基于数据生成个性化简报文本

---

## 四、执行顺序

```
Step 1: 删除死代码（清理战场）
Step 2: 合并页面（任务3→1、习惯3→1、课程2→1、创意2→1）
Step 3: 移植情绪引擎 + 生命引擎（AI 有了灵魂）
Step 4: 移植记忆系统（AI 有了记忆）
Step 5: 移植行为模式检测（AI 主动推送告警）
Step 6: 补充 Agent 工具（时间追踪/简报/告警/情绪/记忆）
Step 7: Home 仪表板加入每日简报卡片
Step 8: 全局验证（build + test + 跑起来看）
```

---

## 五、不移植的东西

| 灵犀模块 | 原因 |
|---------|------|
| 朋友圈引擎（social_timeline） | 桌面端没有社交场景 |
| QQ 机器人桥接（bridge.py） | SOP 不走 QQ |
| soul.md 人设 prompt | 保留 SOP 自己的 PromptBuilder |
| vision_analyze 图片分析 | SOP 暂时不需要 |
| FastAPI + SQLite 后端 | SOP 用 AceBase + Express |
