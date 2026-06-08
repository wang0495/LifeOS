# LifeOS

AI 驱动的生活管理平台，以无限画布为交互核心，内置具备人格、情绪与记忆的 AI 助手「灵犀」。

## 核心特性

- **AI Agent 架构** — 完整的工具调用循环：意图识别 → 执行规划 → 工具调用 → 流式响应
- **灵犀人格系统** — Plutchik 情绪轮模型 + 傲娇/害羞状态机 + 行为模式检测
- **4 层记忆架构** — 观察 → 经验 → 模式 → 模型，艾宾浩斯遗忘曲线 + 向量相似度检索
- **无限画布 UI** — Konva 驱动的空间画布，节点即模块，点击展开功能面板
- **14 个 AI 工具模块** — 任务、日历、日记、财务、健康、习惯、阅读、知识、提醒、番茄钟、灵犀、技能、搜索、自动化
- **双端同步** — localStorage（客户端）+ AceBase（服务端）通过 WebSocket 实时同步

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | React 19, TypeScript, Konva, Zustand, TailwindCSS |
| 后端 | Express 5, Socket.IO, AceBase |
| AI | OpenAI / Anthropic / Google / SiliconFlow 多模型路由，自动降级 |
| 测试 | Vitest |
| 构建 | Vite |

## 快速开始

```bash
# 安装依赖
npm install

# 全栈开发（前端 :5173 + 后端 :3030）
npm run dev:full

# 仅前端
npm run dev

# 构建
npm run build
```

## 项目架构

```
├── core/ai/           # AI Agent 核心
│   ├── SOPAgentLoop   # 主编排器
│   ├── IntentProcessor# 意图分类（61KB）
│   ├── ExecutionPlanner# 多步执行规划
│   ├── ToolRegistry   # 工具注册（OpenAI function-calling 格式）
│   ├── ToolOrchestrator# 工具执行
│   └── personality/   # 灵犀人格引擎
├── core/memory/       # 4 层记忆系统
├── core/workflow/     # 工作流自动化
├── core/hooks/        # 事件驱动钩子
├── core/skills/       # 可扩展技能系统
├── canvas/            # Konva 无限画布
├── components/        # UI 组件
├── features/          # 功能模块页面
├── services/          # 同步服务
└── server/            # Express 后端
```

## 环境变量

参考 `.env.example`，需要配置：
- JWT Secret
- AI API Key（支持 SiliconFlow / Anthropic / Google）
- CORS 源
- AceBase 数据库路径

## 开发工具

本项目深度使用 AI 辅助开发工具链：
- **Claude Code** — 代码生成、重构、架构设计
- **Trae** — IDE 内 AI 辅助
- **WorkBuddy** — 工作流自动化与项目管理

## License

MIT
