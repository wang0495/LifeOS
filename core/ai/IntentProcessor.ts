/**
 * 意图处理器 - LLM 驱动版本
 * 
 * 从正则匹配升级为 LLM 驱动的意图识别系统，保留原有正则匹配作为 fallback。
 * 支持多意图解析、实体提取、上下文分析等功能。
 */

import { EventEmitter } from '../../utils/EventEmitter.js';
import { AIModelManager } from './AIModelManager.js';

/**
 * 事件发射器类型（由于 EventEmitter 是 JS 模块，需要手动声明类型）
 */
interface IEventEmitter {
  emit(event: string, ...args: unknown[]): boolean;
  removeAllListeners(event?: string): IEventEmitter;
}

// 单例 AIModelManager 实例（懒加载）
let _aiModelManagerInstance: AIModelManager | null = null;

/**
 * 获取 AIModelManager 单例实例
 * 
 * @returns AIModelManager 实例
 */
function getAIModelManager(): AIModelManager {
  if (!_aiModelManagerInstance) {
    _aiModelManagerInstance = new AIModelManager();
  }
  return _aiModelManagerInstance;
}

// ============================================
// 意图类型常量定义
// ============================================

/**
 * 任务管理相关意图
 */
export const TASK_INTENTS = {
  TASK_CREATE: 'task_create',
  TASK_UPDATE: 'task_update',
  TASK_QUERY: 'task_query',
  TASK_DELETE: 'task_delete',
} as const;

/**
 * 日历相关意图
 */
export const CALENDAR_INTENTS = {
  CALENDAR_CREATE: 'calendar_create',
  CALENDAR_QUERY: 'calendar_query',
} as const;

/**
 * 提醒相关意图
 */
export const REMINDER_INTENTS = {
  REMINDER_SET: 'reminder_set',
  REMINDER_QUERY: 'reminder_query',
  REMINDER_CANCEL: 'reminder_cancel',
} as const;

/**
 * 日记与情绪相关意图
 */
export const DIARY_INTENTS = {
  DIARY_WRITE: 'diary_write',
  EMOTION_RECORD: 'emotion_record',
  EMOTION_QUERY: 'emotion_query',
} as const;

/**
 * 财务相关意图
 */
export const FINANCE_INTENTS = {
  FINANCE_ADD: 'finance_add',
  FINANCE_QUERY: 'finance_query',
} as const;

/**
 * 健康与习惯相关意图
 */
export const HEALTH_INTENTS = {
  HEALTH_LOG: 'health_log',
  HABIT_TRACK: 'habit_track',
} as const;

/**
 * 通用对话意图
 */
export const GENERAL_INTENTS = {
  GENERAL_CHAT: 'general_chat',
  GREETING: 'greeting',
  QUESTION: 'question',
  HELP_REQUEST: 'help_request',
} as const;

/**
 * 所有意图类型联合
 */
export type IntentType =
  | typeof TASK_INTENTS[keyof typeof TASK_INTENTS]
  | typeof CALENDAR_INTENTS[keyof typeof CALENDAR_INTENTS]
  | typeof REMINDER_INTENTS[keyof typeof REMINDER_INTENTS]
  | typeof DIARY_INTENTS[keyof typeof DIARY_INTENTS]
  | typeof FINANCE_INTENTS[keyof typeof FINANCE_INTENTS]
  | typeof HEALTH_INTENTS[keyof typeof HEALTH_INTENTS]
  | typeof GENERAL_INTENTS[keyof typeof GENERAL_INTENTS]
  | 'unknown';

// ============================================
// 实体类型定义
// ============================================

/**
 * 时间实体
 */
export interface TimeEntity {
  type: 'time';
  value: string;
  raw: string;
  parsed?: Date;
}

/**
 * 优先级实体
 */
export interface PriorityEntity {
  type: 'priority';
  value: 'urgent' | 'high' | 'medium' | 'low';
  raw: string;
}

/**
 * 任务描述实体
 */
export interface TaskDescriptionEntity {
  type: 'task_description';
  value: string;
  raw: string;
}

/**
 * 联系人实体
 */
export interface ContactEntity {
  type: 'contact';
  value: string;
  raw: string;
}

/**
 * 地点实体
 */
export interface LocationEntity {
  type: 'location';
  value: string;
  raw: string;
}

/**
 * 情绪类型实体
 */
export interface EmotionEntity {
  type: 'emotion_type';
  value: string;
  raw: string;
}

/**
 * 所有实体类型联合
 */
export type Entity =
  | TimeEntity
  | PriorityEntity
  | TaskDescriptionEntity
  | ContactEntity
  | LocationEntity
  | EmotionEntity;

// ============================================
// 意图结果类型定义
// ============================================

/**
 * 单个意图识别结果
 */
export interface IntentResult {
  type: IntentType;
  entities: Entity[];
  confidence: number;
  rawText?: string;
  metadata?: Record<string, unknown>;
}

/**
 * LLM 意图识别结果（支持多意图）
 */
export interface LLMIntentResult {
  intents: IntentResult[];
  rawResponse?: string;
  processingTime?: number;
  error?: string;
}

/**
 * 上下文信息
 */
export interface IntentContext {
  conversationHistory?: string[];
  userData?: Record<string, unknown>;
  currentTime?: string;
  currentLocation?: string;
  activeTasks?: Array<{ id: string; name: string }>;
  [key: string]: unknown;
}

/**
 * 处理选项
 */
export interface ProcessOptions {
  useLLM?: boolean;
  timeout?: number;
  maxIntents?: number;
  fallbackToRegex?: boolean;
  [key: string]: unknown;
}

// ============================================
// LLM 提示词模板
// ============================================

/**
 * 意图识别系统提示词
 */
const INTENT_RECOGNITION_SYSTEM_PROMPT = `你是一个专业的意图识别助手。你的任务是分析用户的输入，识别出用户想要执行的操作意图。

支持的意图类型：
- 任务管理：task_create（创建任务）、task_update（更新任务）、task_query（查询任务）、task_delete（删除任务）
- 日历：calendar_create（创建日历事件）、calendar_query（查询日历）
- 提醒：reminder_set（设置提醒）、reminder_query（查询提醒）、reminder_cancel（取消提醒）
- 日记与情绪：diary_write（写日记）、emotion_record（记录情绪）、emotion_query（查询情绪历史）
- 财务：finance_add（添加财务记录）、finance_query（查询财务）
- 健康与习惯：health_log（记录健康数据）、habit_track（追踪习惯）
- 通用对话：general_chat（普通聊天）、greeting（打招呼）、question（提问）、help_request（请求帮助）

你需要提取的实体类型：
- time：时间（如"明天下午3点"、"本周五"）
- priority：优先级（urgent紧急、high高、medium中、low低）
- task_description：任务描述
- contact：联系人
- location：地点
- emotion_type：情绪类型

请以 JSON 格式返回结果，格式如下：
{
  "intents": [
    {
      "type": "意图类型",
      "entities": [
        { "type": "实体类型", "value": "标准化值", "raw": "原始文本" }
      ],
      "confidence": 0.0-1.0
    }
  ]
}

注意：
1. 如果输入包含多个意图，请在 intents 数组中返回所有意图
2. confidence 是置信度，范围 0.0 到 1.0
3. 如果无法确定意图，返回 type 为 "unknown"，confidence 为 0.1
4. 只返回 JSON，不要包含其他文本`;

// ============================================
// 意图处理器类
// ============================================

export class IntentProcessor extends EventEmitter {
  // 原有属性
  private intentPatterns: Map<string, { patterns: Array<{
    regex: RegExp;
    intent: string;
    confidence: number;
    entities: string[];
  }>; }> = new Map();
  
  private entityExtractors: Map<string, { patterns: Array<{
    regex: RegExp;
    extractor: (match: RegExpMatchArray) => { type: string; value: string | object; raw: string };
  }>; }> = new Map();
  
  private contextAnalyzers: Map<string, {
    analyze: (messages: string[], userData?: Record<string, unknown>) => Record<string, unknown>;
  }> = new Map();
  
  private intentCache: Map<string, {
    intent: string;
    confidence: number;
    entities: Entity[];
    context: Record<string, unknown>;
    alternatives: Array<{ intent: string; confidence: number }>;
    processingTime: number;
    timestamp: string;
  }> = new Map();

  private confidenceThreshold: number = 0.7;
  private maxCacheSize: number = 1000;
  private llmTimeout: number = 10000; // LLM 超时时间（毫秒）
  private llmModelName: string = 'openai/GLM-4.1V-9B-Thinking'; // 默认使用的 LLM 模型

  constructor(options?: { llmTimeout?: number; llmModelName?: string }) {
    super();
    
    if (options?.llmTimeout) {
      this.llmTimeout = options.llmTimeout;
    }
    if (options?.llmModelName) {
      this.llmModelName = options.llmModelName;
    }
    
    this.initializeIntentPatterns();
    this.initializeEntityExtractors();
    this.initializeContextAnalyzers();
  }

  // ============================================
  // 初始化方法（保持原有实现）
  // ============================================

  private initializeIntentPatterns(): void {
    // 任务管理相关意图
    this.intentPatterns.set('task_management', {
      patterns: [
        {
          regex: /(创建|添加|新建|安排|计划)(一个|个|项)?(任务|工作|事项|活动|计划)/i,
          intent: 'create_task',
          confidence: 0.9,
          entities: ['task_name', 'task_description', 'deadline', 'priority']
        },
        {
          regex: /(查看|查询|显示|列出|获取)(我的|全部|所有)?(任务|工作|事项|待办)/i,
          intent: 'list_tasks',
          confidence: 0.9,
          entities: ['task_status', 'time_range', 'category']
        },
        {
          regex: /(更新|修改|编辑|更改|完成|标记)(这个|那个|该)?(任务|工作|事项)/i,
          intent: 'update_task',
          confidence: 0.85,
          entities: ['task_id', 'task_status', 'task_name', 'deadline']
        },
        {
          regex: /(删除|移除|取消|清除)(这个|那个|该)?(任务|工作|事项)/i,
          intent: 'delete_task',
          confidence: 0.85,
          entities: ['task_id', 'task_name']
        }
      ]
    });

    // 提醒相关意图
    this.intentPatterns.set('reminder', {
      patterns: [
        {
          regex: /(设置|创建|添加)(一个|个)?(提醒|闹钟|通知|提示)/i,
          intent: 'set_reminder',
          confidence: 0.9,
          entities: ['reminder_time', 'reminder_content', 'reminder_type', 'repeat_pattern']
        },
        {
          regex: /(查看|查询|显示|列出)(我的|全部|所有)?(提醒|闹钟|通知)/i,
          intent: 'list_reminders',
          confidence: 0.9,
          entities: ['time_range', 'reminder_status']
        },
        {
          regex: /(取消|删除|移除|关闭)(这个|那个|该)?(提醒|闹钟|通知)/i,
          intent: 'cancel_reminder',
          confidence: 0.85,
          entities: ['reminder_id', 'reminder_content']
        }
      ]
    });

    // 情绪分析相关意图
    this.intentPatterns.set('emotion', {
      patterns: [
        {
          regex: /(记录|记录|更新)(我的|当前)?(情绪|心情|感受|状态)/i,
          intent: 'record_emotion',
          confidence: 0.9,
          entities: ['emotion_type', 'emotion_intensity', 'emotion_cause']
        },
        {
          regex: /(查看|查询|显示|分析)(我的|过去)?(情绪|心情|感受)(历史|记录|趋势)?/i,
          intent: 'analyze_emotion',
          confidence: 0.85,
          entities: ['time_range', 'emotion_type']
        },
        {
          regex: /(建议|推荐|帮助|如何)(改善|调节|管理|处理)(情绪|心情|感受)/i,
          intent: 'emotion_advice',
          confidence: 0.8,
          entities: ['emotion_type', 'situation']
        }
      ]
    });

    // AI对话相关意图
    this.intentPatterns.set('ai_chat', {
      patterns: [
        {
          regex: /(你好|嗨|hello|hi|早上好|下午好|晚上好)/i,
          intent: 'greeting',
          confidence: 0.95,
          entities: ['time_of_day']
        },
        {
          regex: /(什么|怎么|为什么|如何|哪里|何时|谁)(.*)/i,
          intent: 'question',
          confidence: 0.9,
          entities: ['question_type', 'question_content']
        },
        {
          regex: /(帮助|帮忙|支持|协助|指导)(我|一下)?/i,
          intent: 'help_request',
          confidence: 0.85,
          entities: ['help_type', 'situation']
        },
        {
          regex: /(建议|推荐|意见|想法|方案)(.*)/i,
          intent: 'suggestion_request',
          confidence: 0.8,
          entities: ['topic', 'context']
        }
      ]
    });

    // 番茄钟相关意图
    this.intentPatterns.set('pomodoro', {
      patterns: [
        {
          regex: /(开始|启动|开启)(一个|个)?(番茄钟|番茄工作法|专注模式)/i,
          intent: 'start_pomodoro',
          confidence: 0.9,
          entities: ['duration', 'task_name']
        },
        {
          regex: /(暂停|停止|结束|中断)(这个|当前)?(番茄钟|专注模式)/i,
          intent: 'pause_pomodoro',
          confidence: 0.85,
          entities: []
        },
        {
          regex: /(查看|查询|显示)(番茄钟|专注模式)(状态|进度)?/i,
          intent: 'check_pomodoro',
          confidence: 0.85,
          entities: []
        }
      ]
    });

    // 数据分析相关意图
    this.intentPatterns.set('analytics', {
      patterns: [
        {
          regex: /(生成|创建|制作|导出)(一个|个)?(报告|分析|统计|图表)/i,
          intent: 'generate_report',
          confidence: 0.85,
          entities: ['report_type', 'time_range', 'metrics']
        },
        {
          regex: /(查看|查询|显示|分析)(我的|过去)?(数据|统计|分析|趋势)/i,
          intent: 'view_analytics',
          confidence: 0.85,
          entities: ['time_range', 'metrics', 'chart_type']
        }
      ]
    });

    // 系统设置相关意图
    this.intentPatterns.set('settings', {
      patterns: [
        {
          regex: /(修改|更改|设置|调整|配置)(.*)(设置|配置|选项)/i,
          intent: 'update_settings',
          confidence: 0.8,
          entities: ['setting_name', 'setting_value']
        },
        {
          regex: /(查看|显示|查询)(我的|当前)?(设置|配置|选项)/i,
          intent: 'view_settings',
          confidence: 0.85,
          entities: ['setting_category']
        }
      ]
    });
  }

  private initializeEntityExtractors(): void {
    // 时间实体提取器
    this.entityExtractors.set('time', {
      patterns: [
        {
          regex: /(今天|明天|后天|昨天|前天)/i,
          extractor: (match) => {
            const now = new Date();
            const dayMap: Record<string, number> = { '今天': 0, '明天': 1, '后天': 2, '昨天': -1, '前天': -2 };
            const dayOffset = dayMap[match[1]] || 0;
            const targetDate = new Date(now);
            targetDate.setDate(now.getDate() + dayOffset);
            return { type: 'time', value: targetDate.toISOString().split('T')[0], raw: match[1], parsed: targetDate };
          }
        },
        {
          regex: /(\d{1,2}):(\d{2})(:(\d{2}))?/i,
          extractor: (match) => {
            const hours = parseInt(match[1]);
            const minutes = parseInt(match[2]);
            const seconds = match[4] ? parseInt(match[4]) : 0;
            return { type: 'time', value: `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`, raw: match[0] };
          }
        },
        {
          regex: /(\d+)(分钟|小时|天|周|月)(后|前)?/i,
          extractor: (match) => {
            const amount = parseInt(match[1]);
            const unit = match[2];
            const direction = match[3] || '后';
            const multiplier = direction === '前' ? -1 : 1;
            return { type: 'time', value: { amount: amount * multiplier, unit }, raw: match[0] };
          }
        }
      ]
    });

    // 优先级实体提取器
    this.entityExtractors.set('priority', {
      patterns: [
        {
          regex: /(紧急|urgent)/i,
          extractor: (match) => ({ type: 'priority', value: 'urgent' as const, raw: match[1] })
        },
        {
          regex: /(高|重要|critical|high)/i,
          extractor: (match) => ({ type: 'priority', value: 'high' as const, raw: match[1] })
        },
        {
          regex: /(中|普通|normal|medium)/i,
          extractor: (match) => ({ type: 'priority', value: 'medium' as const, raw: match[1] })
        },
        {
          regex: /(低|不重要|low)/i,
          extractor: (match) => ({ type: 'priority', value: 'low' as const, raw: match[1] })
        }
      ]
    });

    // 情绪类型实体提取器
    this.entityExtractors.set('emotion', {
      patterns: [
        {
          regex: /(开心|高兴|快乐|愉快|兴奋|happy|joy)/i,
          extractor: (match) => ({ type: 'emotion_type', value: 'happy', raw: match[1] })
        },
        {
          regex: /(难过|悲伤|沮丧|伤心|sad|depressed)/i,
          extractor: (match) => ({ type: 'emotion_type', value: 'sad', raw: match[1] })
        },
        {
          regex: /(焦虑|紧张|担心|焦虑不安|anxious|worried)/i,
          extractor: (match) => ({ type: 'emotion_type', value: 'anxious', raw: match[1] })
        },
        {
          regex: /(愤怒|生气|恼火|愤怒|angry|mad)/i,
          extractor: (match) => ({ type: 'emotion_type', value: 'angry', raw: match[1] })
        },
        {
          regex: /(平静|放松|宁静|peaceful|calm|relaxed)/i,
          extractor: (match) => ({ type: 'emotion_type', value: 'calm', raw: match[1] })
        }
      ]
    });

    // 任务相关实体提取器
    this.entityExtractors.set('task', {
      patterns: [
        {
          regex: /(工作|任务|项目|作业|assignment|project|work)/i,
          extractor: (match) => ({ type: 'task_category', value: 'work', raw: match[1] })
        },
        {
          regex: /(学习|研究|阅读|study|learn|read)/i,
          extractor: (match) => ({ type: 'task_category', value: 'study', raw: match[1] })
        },
        {
          regex: /(生活|家务|购物|锻炼|life|housework|shopping|exercise)/i,
          extractor: (match) => ({ type: 'task_category', value: 'life', raw: match[1] })
        }
      ]
    });
  }

  private initializeContextAnalyzers(): void {
    // 对话上下文分析器
    this.contextAnalyzers.set('conversation', {
      analyze: (messages, currentMessage) => {
        const context = {
          topic: this.extractTopic(messages),
          sentiment: this.analyzeSentiment(typeof currentMessage === 'string' ? currentMessage : ''),
          urgency: this.analyzeUrgency(typeof currentMessage === 'string' ? currentMessage : ''),
          userState: this.analyzeUserState(messages)
        };
        return context;
      }
    });

    // 用户状态分析器
    this.contextAnalyzers.set('user_state', {
      analyze: (messages, userData) => {
        const recentMessages = messages.slice(-5);
        const state = {
          stressLevel: this.assessStressLevel(recentMessages),
          productivity: this.assessProductivity(recentMessages),
          emotionalState: this.assessEmotionalState(recentMessages),
          focusLevel: this.assessFocusLevel(recentMessages)
        };
        return state;
      }
    });
  }

  // ============================================
  // LLM 驱动的核心方法
  // ============================================

  /**
   * 使用 LLM 进行意图识别
   * 
   * 调用 AIModelManager 进行 LLM 意图识别，支持多意图解析和实体提取。
   * 
   * @param input 用户输入文本
   * @param context 上下文信息
   * @returns LLM 意图识别结果
   */
  async llmRecognizeIntent(
    input: string,
    context: IntentContext = {}
  ): Promise<LLMIntentResult> {
    const startTime = Date.now();

    try {
      // 构建系统消息，包含上下文信息
      const contextInfo = this.buildContextInfo(context);
      const systemPrompt = `${INTENT_RECOGNITION_SYSTEM_PROMPT}\n\n当前上下文：${contextInfo}`;

      // 构建消息历史
      const messages = [
        { role: 'system' as const, content: systemPrompt },
        { role: 'user' as const, content: input }
      ];

      // 创建带超时的 Promise
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('LLM 意图识别超时')), this.llmTimeout);
      });

      // 调用 LLM
      const aiModelManager = getAIModelManager();
      
      const llmResult = await Promise.race([
        aiModelManager.chat(this.llmModelName, messages, {
          temperature: 0.3, // 使用较低的温度以获得更稳定的意图识别结果
          max_tokens: 1024,
        }),
        timeoutPromise
      ]) as string;

      const processingTime = Date.now() - startTime;

      // 解析 LLM 返回的 JSON
      const parsedResult = this.parseLLMIntentResponse(llmResult);

      // 为每个意图补充实体提取结果
      for (const intent of parsedResult.intents) {
        const extractedEntities = await this.extractEntities(input, context);
        // 合并 LLM 提取的实体和规则提取的实体
        intent.entities = this.mergeEntities(intent.entities, extractedEntities);
      }

      return {
        intents: parsedResult.intents,
        rawResponse: llmResult,
        processingTime,
      };
    } catch (error) {
      const processingTime = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : String(error);

      return {
        intents: [{
          type: 'unknown',
          entities: [],
          confidence: 0.1,
        }],
        rawResponse: undefined,
        processingTime,
        error: errorMessage,
      };
    }
  }

  /**
   * 解析 LLM 返回的意图识别结果
   * 
   * @param llmResponse LLM 返回的文本
   * @returns 解析后的意图结果
   */
  private parseLLMIntentResponse(llmResponse: string): { intents: IntentResult[] } {
    try {
      // 尝试从响应中提取 JSON（可能包含 markdown 代码块）
      let jsonStr = llmResponse.trim();

      // 移除 markdown 代码块标记
      const codeBlockMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      if (codeBlockMatch) {
        jsonStr = codeBlockMatch[1].trim();
      }

      // 解析 JSON
      const parsed = JSON.parse(jsonStr);

      // 验证结果格式
      if (parsed.intents && Array.isArray(parsed.intents)) {
        const intents: IntentResult[] = parsed.intents.map((intent: Record<string, unknown>) => ({
          type: this.validateIntentType(intent.type as string),
          entities: this.validateEntities(intent.entities as Array<Record<string, unknown>>),
          confidence: this.clampConfidence(intent.confidence as number),
        }));

        return { intents };
      }

      // 如果不是预期的格式，尝试兼容解析
      return this.fallbackParseIntentResponse(parsed);
    } catch {
      // JSON 解析失败，返回 unknown 意图
      return {
        intents: [{
          type: 'unknown',
          entities: [],
          confidence: 0.1,
        }],
      };
    }
  }

  /**
   * 验证意图类型是否有效
   */
  private validateIntentType(type: string): IntentType {
    const validTypes: Set<string> = new Set([
      ...Object.values(TASK_INTENTS),
      ...Object.values(CALENDAR_INTENTS),
      ...Object.values(REMINDER_INTENTS),
      ...Object.values(DIARY_INTENTS),
      ...Object.values(FINANCE_INTENTS),
      ...Object.values(HEALTH_INTENTS),
      ...Object.values(GENERAL_INTENTS),
      'unknown',
    ]);

    // 也兼容旧版的意图类型名称
    const legacyMapping: Record<string, IntentType> = {
      'create_task': TASK_INTENTS.TASK_CREATE,
      'list_tasks': TASK_INTENTS.TASK_QUERY,
      'update_task': TASK_INTENTS.TASK_UPDATE,
      'delete_task': TASK_INTENTS.TASK_DELETE,
      'set_reminder': REMINDER_INTENTS.REMINDER_SET,
      'list_reminders': REMINDER_INTENTS.REMINDER_QUERY,
      'cancel_reminder': REMINDER_INTENTS.REMINDER_CANCEL,
      'record_emotion': DIARY_INTENTS.EMOTION_RECORD,
      'analyze_emotion': DIARY_INTENTS.EMOTION_QUERY,
      'start_pomodoro': TASK_INTENTS.TASK_CREATE,
      'pause_pomodoro': TASK_INTENTS.TASK_UPDATE,
      'check_pomodoro': TASK_INTENTS.TASK_QUERY,
      'greeting': GENERAL_INTENTS.GREETING,
      'question': GENERAL_INTENTS.QUESTION,
      'help_request': GENERAL_INTENTS.HELP_REQUEST,
    };

    if (validTypes.has(type)) {
      return type as IntentType;
    }

    // 尝试映射旧版名称
    if (legacyMapping[type]) {
      return legacyMapping[type];
    }

    return 'unknown';
  }

  /**
   * 验证实体数组
   */
  private validateEntities(entities: Array<Record<string, unknown>>): Entity[] {
    if (!Array.isArray(entities)) {
      return [];
    }

    return entities
      .filter((entity): entity is Record<string, string> => {
        return typeof entity.type === 'string' && typeof entity.value === 'string';
      })
      .map((entity): Entity => {
        const baseEntity = {
          type: entity.type as Entity['type'],
          value: entity.value,
          raw: entity.raw as string || entity.value,
        };

        // 为时间实体添加 parsed 字段
        if (entity.type === 'time') {
          const parsedDate = this.parseDateString(entity.value as string);
          if (parsedDate) {
            return { ...baseEntity, parsed: parsedDate } as TimeEntity;
          }
        }

        // 为优先级实体标准化值
        if (entity.type === 'priority') {
          const priorityValue = this.normalizePriority(entity.value as string);
          return { ...baseEntity, value: priorityValue } as PriorityEntity;
        }

        return baseEntity as Entity;
      });
  }

  /**
   * 兼容解析非标准格式的意图响应
   */
  private fallbackParseIntentResponse(parsed: Record<string, unknown>): { intents: IntentResult[] } {
    // 尝试从各种可能的格式中提取意图
    if (parsed.intent || parsed.type) {
      const intentType = (parsed.intent || parsed.type) as string;
      return {
        intents: [{
          type: this.validateIntentType(intentType),
          entities: this.validateEntities((parsed.entities || []) as Array<Record<string, unknown>>),
          confidence: this.clampConfidence(parsed.confidence as number || 0.5),
        }],
      };
    }

    return {
      intents: [{
        type: 'unknown',
        entities: [],
        confidence: 0.1,
      }],
    };
  }

  /**
   * 构建上下文信息字符串
   */
  private buildContextInfo(context: IntentContext): string {
    const parts: string[] = [];

    if (context.currentTime) {
      parts.push(`当前时间：${context.currentTime}`);
    } else {
      parts.push(`当前时间：${new Date().toISOString()}`);
    }

    if (context.currentLocation) {
      parts.push(`当前位置：${context.currentLocation}`);
    }

    if (context.userData) {
      parts.push(`用户数据：${JSON.stringify(context.userData)}`);
    }

    if (context.conversationHistory && context.conversationHistory.length > 0) {
      const recentHistory = context.conversationHistory.slice(-3);
      parts.push(`最近对话：${recentHistory.join(' | ')}`);
    }

    return parts.join('\n');
  }

  /**
   * 合并 LLM 提取的实体和规则提取的实体
   */
  private mergeEntities(llmEntities: Entity[], ruleEntities: Entity[]): Entity[] {
    // 使用 LLM 实体作为基础，补充规则实体中缺少的类型
    const mergedMap = new Map<string, Entity>();

    // 先添加 LLM 实体
    for (const entity of llmEntities) {
      mergedMap.set(`${entity.type}:${entity.raw}`, entity);
    }

    // 补充规则实体中缺少的类型
    for (const entity of ruleEntities) {
      const key = `${entity.type}:${entity.raw}`;
      if (!mergedMap.has(key)) {
        // 检查是否已有相同类型的实体
        const existingType = Array.from(mergedMap.values()).find(e => e.type === entity.type);
        if (!existingType) {
          mergedMap.set(key, entity);
        }
      }
    }

    return Array.from(mergedMap.values());
  }

  /**
   * 标准化优先级值
   */
  private normalizePriority(value: string): PriorityEntity['value'] {
    const normalized = value.toLowerCase();
    if (normalized.includes('紧急') || normalized === 'urgent') return 'urgent';
    if (normalized.includes('高') || normalized.includes('重要') || normalized === 'high') return 'high';
    if (normalized.includes('中') || normalized.includes('普通') || normalized === 'medium') return 'medium';
    if (normalized.includes('低') || normalized.includes('不重要') || normalized === 'low') return 'low';
    return 'medium';
  }

  /**
   * 解析日期字符串
   */
  private parseDateString(dateStr: string): Date | undefined {
    // 尝试解析 ISO 格式日期
    if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
      return new Date(dateStr);
    }

    // 尝试解析常见日期格式
    const parsed = new Date(dateStr);
    if (!isNaN(parsed.getTime())) {
      return parsed;
    }

    return undefined;
  }

  /**
   * 将置信度限制在 0-1 范围内
   */
  private clampConfidence(confidence: number): number {
    if (typeof confidence !== 'number' || isNaN(confidence)) {
      return 0.5;
    }
    return Math.max(0, Math.min(1, confidence));
  }

  // ============================================
  // 实体提取方法
  // ============================================

  /**
   * 从文本中提取实体（规则驱动）
   * 
   * 支持提取时间、优先级、任务描述、联系人、地点等实体。
   * 
   * @param text 输入文本
   * @param context 上下文信息
   * @returns 提取的实体列表
   */
  async extractEntities(
    text: string,
    context: IntentContext = {}
  ): Promise<Entity[]> {
    const entities: Entity[] = [];

    // 使用规则提取器提取实体
    for (const [entityType, extractor] of Array.from(this.entityExtractors.entries())) {
      for (const pattern of extractor.patterns) {
        // 使用 matchAll 获取所有匹配
        const regex = new RegExp(pattern.regex.source, pattern.regex.flags.includes('g') ? pattern.regex.flags : pattern.regex.flags + 'g');
        const matches = Array.from(text.matchAll(regex));

        for (const match of matches) {
          try {
            const extracted = pattern.extractor(match);
            
            // 将提取结果转换为 Entity 类型
            if (extracted.type === 'time') {
              entities.push({
                type: 'time',
                value: typeof extracted.value === 'string' ? extracted.value : JSON.stringify(extracted.value),
                raw: extracted.raw,
              } as TimeEntity);
            } else if (extracted.type === 'priority') {
              entities.push({
                type: 'priority',
                value: extracted.value as PriorityEntity['value'],
                raw: extracted.raw,
              } as PriorityEntity);
            } else if (extracted.type === 'emotion_type') {
              entities.push({
                type: 'emotion_type',
                value: extracted.value as string,
                raw: extracted.raw,
              } as EmotionEntity);
            } else {
              // 通用实体
              entities.push({
                type: extracted.type as Entity['type'],
                value: typeof extracted.value === 'string' ? extracted.value : JSON.stringify(extracted.value),
                raw: extracted.raw,
              } as Entity);
            }
          } catch (error) {
            console.warn(`实体提取失败: ${entityType}`, error);
          }
        }
      }
    }

    // 提取任务描述（非结构化文本中的主要动作/对象）
    const taskDescription = this.extractTaskDescription(text);
    if (taskDescription) {
      entities.push({
        type: 'task_description',
        value: taskDescription,
        raw: taskDescription,
      });
    }

    // 提取联系人（简单的人名模式）
    const contacts = this.extractContacts(text);
    entities.push(...contacts);

    // 去重和排序
    const uniqueEntities = this.deduplicateEntities(entities);
    return uniqueEntities.sort((a, b) => a.type.localeCompare(b.type));
  }

  /**
   * 从文本中提取任务描述
   */
  private extractTaskDescription(text: string): string | null {
    // 移除意图关键词，剩余部分作为任务描述
    const intentKeywords = [
      '创建', '添加', '新建', '安排', '计划', '设置', '提醒',
      '任务', '工作', '事项', '活动',
      '查看', '查询', '显示', '列出', '获取',
      '更新', '修改', '编辑', '更改', '完成', '标记',
      '删除', '移除', '取消', '清除',
    ];

    let cleanedText = text;
    for (const keyword of intentKeywords) {
      cleanedText = cleanedText.replace(new RegExp(keyword, 'g'), '');
    }

    // 清理多余空格
    cleanedText = cleanedText.trim().replace(/\s+/g, ' ');

    // 如果清理后还有内容，且长度合适，则作为任务描述
    if (cleanedText.length > 2 && cleanedText.length < 100) {
      return cleanedText;
    }

    return null;
  }

  /**
   * 从文本中提取联系人名称
   */
  private extractContacts(text: string): ContactEntity[] {
    const contacts: ContactEntity[] = [];

    // 简单的人名模式（中文姓名 2-4 个字）
    const namePattern = /(?:联系|通知|告诉|提醒|和|与|给)([\u4e00-\u9fa5]{2,4})/g;
    let match;

    while ((match = namePattern.exec(text)) !== null) {
      contacts.push({
        type: 'contact',
        value: match[1],
        raw: match[0],
      });
    }

    return contacts;
  }

  /**
   * 实体去重
   */
  private deduplicateEntities(entities: Entity[]): Entity[] {
    const seen = new Set<string>();
    return entities.filter(entity => {
      const key = `${entity.type}:${entity.value}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }

  // ============================================
  // 多意图解析
  // ============================================

  /**
   * 解析一条输入中的多个意图
   * 
   * 例如："明天开会，记得准备报告，晚上健身"
   * 会返回：[calendarIntent, taskIntent, healthIntent]
   * 
   * @param input 用户输入文本
   * @param context 上下文信息
   * @returns 多意图解析结果
   */
  async parseMultiIntent(
    input: string,
    context: IntentContext = {}
  ): Promise<LLMIntentResult> {
    const startTime = Date.now();

    // 首先尝试使用 LLM 进行多意图解析
    try {
      // 构建专门针对多意图的提示词
      const systemPrompt = `${INTENT_RECOGNITION_SYSTEM_PROMPT}

注意：用户的输入可能包含多个独立的意图，请识别并返回所有意图。
请使用中文逗号（，）、分号（；）、"和"、"然后"、"记得"等分隔词来识别不同的意图段落。`;

      const messages = [
        { role: 'system' as const, content: systemPrompt },
        { role: 'user' as const, content: input }
      ];

      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('多意图解析超时')), this.llmTimeout);
      });

      const aiModelManager = getAIModelManager();
      const llmResult = await Promise.race([
        aiModelManager.chat(this.llmModelName, messages, {
          temperature: 0.3,
          max_tokens: 2048, // 多意图需要更大的输出空间
        }),
        timeoutPromise
      ]) as string;

      const processingTime = Date.now() - startTime;
      const parsedResult = this.parseLLMIntentResponse(llmResult);

      // 为每个意图补充实体提取
      for (const intent of parsedResult.intents) {
        const extractedEntities = await this.extractEntities(input, context);
        intent.entities = this.mergeEntities(intent.entities, extractedEntities);
      }

      return {
        intents: parsedResult.intents,
        rawResponse: llmResult,
        processingTime,
      };
    } catch (error) {
      // LLM 失败时使用规则方法分割输入并识别
      return this.fallbackMultiIntentParse(input, context, startTime);
    }
  }

  /**
   * 多意图解析的 fallback 方法（规则驱动）
   */
  private async fallbackMultiIntentParse(
    input: string,
    context: IntentContext,
    startTime: number
  ): Promise<LLMIntentResult> {
    // 使用分隔符分割输入
    const separators = /[,;，；和然后记得还有并且以及]/;
    const segments = input.split(separators).filter(s => s.trim().length > 0);

    if (segments.length <= 1) {
      // 只有一个片段，使用普通意图识别
      const result = await this.llmRecognizeIntent(input, context);
      return result;
    }

    // 对每个片段进行意图识别
    const allIntents: IntentResult[] = [];

    for (const segment of segments) {
      const trimmedSegment = segment.trim();
      if (trimmedSegment.length < 2) continue;

      // 使用规则识别每个片段的意图
      const segmentResult = this.ruleBasedIntentRecognition(trimmedSegment, context);
      if (segmentResult.primary && segmentResult.primary.intent !== 'unknown') {
        const entities = await this.extractEntities(trimmedSegment, context);
        allIntents.push({
          type: segmentResult.primary.intent as IntentType,
          entities,
          confidence: segmentResult.primary.confidence,
          rawText: trimmedSegment,
        });
      }
    }

    const processingTime = Date.now() - startTime;

    return {
      intents: allIntents.length > 0 ? allIntents : [{
        type: 'unknown',
        entities: [],
        confidence: 0.1,
      }],
      processingTime,
    };
  }

  // ============================================
  // Fallback 方法：LLM + 正则混合识别
  // ============================================

  /**
   * 带 Fallback 的意图识别
   * 
   * 优先使用 LLM 识别，LLM 失败或超时时使用正则 fallback。
   * 
   * @param input 用户输入文本
   * @param context 上下文信息
   * @param options 处理选项
   * @returns 意图识别结果
   */
  async recognizeIntentWithFallback(
    input: string,
    context: IntentContext = {},
    options: ProcessOptions = {}
  ): Promise<LLMIntentResult> {
    const {
      useLLM = true,
      fallbackToRegex = true,
    } = options;

    let llmResult: LLMIntentResult | null = null;

    // 优先使用 LLM 识别
    if (useLLM) {
      llmResult = await this.llmRecognizeIntent(input, context);

      // 检查 LLM 结果是否有效
      if (llmResult.intents.length > 0 &&
          llmResult.intents[0].type !== 'unknown' &&
          llmResult.intents[0].confidence >= this.confidenceThreshold &&
          !llmResult.error) {
        return llmResult;
      }
    }

    // LLM 失败或未启用时，使用正则 fallback
    if (fallbackToRegex) {
      const regexResult = await this.ruleBasedIntentRecognition(input, context);
      
      if (regexResult.primary && regexResult.primary.intent !== 'unknown') {
        const entities = await this.extractEntities(input, context);
        
        return {
          intents: [{
            type: regexResult.primary.intent as IntentType,
            entities,
            confidence: regexResult.primary.confidence,
          }],
          rawResponse: `[Fallback: 正则匹配] ${regexResult.primary.intent}`,
          processingTime: llmResult?.processingTime || 0,
        };
      }
    }

    // 所有方法都失败时返回 unknown
    return {
      intents: [{
        type: 'unknown',
        entities: [],
        confidence: 0.1,
      }],
      rawResponse: llmResult?.rawResponse || '[所有方法均失败]',
      processingTime: llmResult?.processingTime || 0,
    };
  }

  // ============================================
  // 原有方法（保持向后兼容）
  // ============================================

  /**
   * 处理意图（保持原有公共方法签名）
   * 
   * @param text 用户输入文本
   * @param context 上下文信息
   * @param options 处理选项
   * @returns 意图识别结果
   */
  async processIntent(
    text: string,
    context: IntentContext = {},
    options: ProcessOptions = {}
  ): Promise<{
    intent: string;
    confidence: number;
    entities: Entity[];
    context: Record<string, unknown>;
    alternatives: Array<{ intent: string; confidence: number }>;
    processingTime: number;
    timestamp: string;
  }> {
    try {
      // 检查缓存
      const cacheKey = this.generateCacheKey(text, context);
      if (this.intentCache.has(cacheKey)) {
        return this.intentCache.get(cacheKey)!;
      }

      const startTime = Date.now();

      // 使用 LLM + 正则混合识别（默认启用 LLM）
      const useLLM = options.useLLM !== false; // 默认启用 LLM
      
      let fusedResult: {
        intent: string;
        confidence: number;
        alternatives: Array<{ intent: string; confidence: number }>;
      };

      if (useLLM) {
        // 使用 LLM 识别
        const llmResult = await this.recognizeIntentWithFallback(text, context, options);
        
        // 取置信度最高的意图作为主要意图
        const sortedIntents = [...llmResult.intents].sort((a, b) => b.confidence - a.confidence);
        fusedResult = {
          intent: sortedIntents[0]?.type || 'unknown',
          confidence: sortedIntents[0]?.confidence || 0.1,
          alternatives: sortedIntents.slice(1).map(i => ({
            intent: i.type,
            confidence: i.confidence,
          })),
        };
      } else {
        // 仅使用传统方法
        const results = await Promise.all([
          this.ruleBasedIntentRecognition(text, context),
          this.modelBasedIntentRecognition(text, context),
          this.embeddingBasedIntentRecognition(text, context)
        ]);

        fusedResult = this.fuseIntentResults(results);
      }

      // 提取实体
      const entities = await this.extractEntities(text, context);

      // 分析上下文
      const contextAnalysis = await this.analyzeContext(text, context, entities);

      // 生成最终意图结果
      const intentResult = {
        intent: fusedResult.intent,
        confidence: fusedResult.confidence,
        entities: entities,
        context: contextAnalysis,
        alternatives: fusedResult.alternatives,
        processingTime: Date.now() - startTime,
        timestamp: new Date().toISOString()
      };

      // 缓存结果
      this.updateCache(cacheKey, intentResult);

      this.emit('intentProcessed', intentResult);
      return intentResult;

    } catch (error) {
      this.emit('intentProcessingFailed', { text, error });
      throw error;
    }
  }

  /**
   * 基于规则的意图识别（保持原有实现）
   */
  ruleBasedIntentRecognition(
    text: string,
    context: IntentContext
  ): {
    method: string;
    primary: { intent: string; confidence: number };
    alternatives: Array<{ intent: string; confidence: number }>;
  } {
    const results: Array<{
      intent: string;
      confidence: number;
      category: string;
      matchedPattern: string;
      entities: string[];
    }> = [];

    for (const [category, categoryData] of Array.from(this.intentPatterns.entries())) {
      for (const pattern of categoryData.patterns) {
        const match = text.match(pattern.regex);
        if (match) {
          results.push({
            intent: pattern.intent,
            confidence: pattern.confidence,
            category: category,
            matchedPattern: pattern.regex.source,
            entities: pattern.entities
          });
        }
      }
    }

    // 按置信度排序
    results.sort((a, b) => b.confidence - a.confidence);

    return {
      method: 'rule_based',
      primary: results[0] || { intent: 'unknown', confidence: 0.1 },
      alternatives: results.slice(1, 3).map(r => ({ intent: r.intent, confidence: r.confidence }))
    };
  }

  /**
   * 基于模型的意图识别（保持原有实现）
   */
  async modelBasedIntentRecognition(
    text: string,
    context: IntentContext
  ): Promise<{
    method: string;
    primary: { intent: string; confidence: number; scores: Record<string, number> };
    alternatives: Array<{ intent: string; confidence: number }>;
  }> {
    const keywords: Record<string, string[]> = {
      'task': ['任务', '工作', '事项', 'todo', '完成'],
      'reminder': ['提醒', '闹钟', '通知', '记得', '别忘了'],
      'emotion': ['情绪', '心情', '感受', '感觉', '状态'],
      'pomodoro': ['番茄', '专注', '计时', '休息'],
      'analytics': ['分析', '统计', '报告', '数据', '图表'],
      'settings': ['设置', '配置', '选项', '调整']
    };

    let bestIntent = 'unknown';
    let bestScore = 0;
    const scores: Record<string, number> = {};

    for (const [intent, words] of Object.entries(keywords)) {
      let score = 0;
      for (const word of words) {
        if (text.includes(word)) {
          score += 0.3;
        }
      }
      scores[intent] = score;
      if (score > bestScore) {
        bestScore = score;
        bestIntent = intent;
      }
    }

    return {
      method: 'model_based',
      primary: {
        intent: bestIntent,
        confidence: Math.min(bestScore + 0.4, 1.0),
        scores: scores
      },
      alternatives: Object.entries(scores)
        .filter(([intent, score]) => intent !== bestIntent && score > 0)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 2)
        .map(([intent, score]) => ({ intent, confidence: score + 0.2 }))
    };
  }

  /**
   * 基于 embedding 的意图识别（保持原有实现）
   */
  async embeddingBasedIntentRecognition(
    text: string,
    context: IntentContext
  ): Promise<{
    method: string;
    primary: { intent: string; confidence: number; similarities: Record<string, number> };
    alternatives: Array<{ intent: string; confidence: number }>;
  }> {
    const intentEmbeddings: Record<string, string[]> = {
      'create_task': ['创建新任务', '添加工作任务', '安排计划', '制定目标'],
      'list_tasks': ['查看任务列表', '显示待办事项', '我的工作', '任务进度'],
      'set_reminder': ['设置提醒', '添加闹钟', '定时通知', '记得提醒'],
      'record_emotion': ['记录心情', '更新情绪', '今天感觉', '情绪状态'],
      'start_pomodoro': ['开始专注', '启动番茄钟', '进入专注模式', '开始计时']
    };

    let bestIntent = 'unknown';
    let bestSimilarity = 0;
    const similarities: Record<string, number> = {};

    for (const [intent, samples] of Object.entries(intentEmbeddings)) {
      let maxSimilarity = 0;
      for (const sample of samples) {
        const similarity = this.calculateSimilarity(text, sample);
        maxSimilarity = Math.max(maxSimilarity, similarity);
      }
      similarities[intent] = maxSimilarity;
      if (maxSimilarity > bestSimilarity) {
        bestSimilarity = maxSimilarity;
        bestIntent = intent;
      }
    }

    return {
      method: 'embedding_based',
      primary: {
        intent: bestIntent,
        confidence: bestSimilarity,
        similarities: similarities
      },
      alternatives: Object.entries(similarities)
        .filter(([intent, similarity]) => intent !== bestIntent && similarity > 0.3)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 2)
        .map(([intent, similarity]) => ({ intent, confidence: similarity }))
    };
  }

  /**
   * 计算文本相似度（保持原有实现）
   */
  calculateSimilarity(text1: string, text2: string): number {
    const words1 = text1.toLowerCase().split(/\s+/);
    const words2 = text2.toLowerCase().split(/\s+/);

    const intersection = words1.filter(word => words2.includes(word));
    const union = Array.from(new Set([...words1, ...words2]));

    return intersection.length / union.length;
  }

  /**
   * 融合多个方法的结果（保持原有实现）
   */
  fuseIntentResults(results: Array<{
    method: string;
    primary: { intent: string; confidence: number };
    alternatives?: Array<{ intent: string; confidence: number }>;
  }>): {
    intent: string;
    confidence: number;
    alternatives: Array<{ intent: string; confidence: number }>;
  } {
    const allIntents = new Map<string, number[]>();

    for (const result of results) {
      if (result.primary && result.primary.intent !== 'unknown') {
        const intent = result.primary.intent;
        const confidence = result.primary.confidence;

        if (!allIntents.has(intent)) {
          allIntents.set(intent, []);
        }
        allIntents.get(intent)!.push(confidence);
      }
    }

    // 计算融合置信度
    const fusedResults: Array<{
      intent: string;
      confidence: number;
      methodCount: number;
      avgConfidence: number;
    }> = [];

    for (const [intent, confidences] of Array.from(allIntents.entries())) {
      const avgConfidence = confidences.reduce((a, b) => a + b, 0) / confidences.length;
      const weightedConfidence = avgConfidence * (1 + confidences.length * 0.1);

      fusedResults.push({
        intent,
        confidence: Math.min(weightedConfidence, 1.0),
        methodCount: confidences.length,
        avgConfidence
      });
    }

    fusedResults.sort((a, b) => b.confidence - a.confidence);

    const primary = fusedResults[0] || { intent: 'unknown', confidence: 0.1 };
    const alternatives = fusedResults.slice(1).map(r => ({
      intent: r.intent,
      confidence: r.confidence,
    }));

    return {
      intent: primary.confidence >= this.confidenceThreshold ? primary.intent : 'unknown',
      confidence: primary.confidence,
      alternatives: alternatives
    };
  }

  /**
   * 分析上下文（保持原有实现）
   */
  async analyzeContext(
    text: string,
    context: IntentContext,
    entities: Entity[]
  ): Promise<Record<string, unknown>> {
    const contextAnalysis: Record<string, unknown> = {
      conversation: {},
      user_state: {},
      temporal: {},
      sentiment: {}
    };

    // 分析对话上下文
    if (context.conversationHistory && context.conversationHistory.length > 0) {
      const conversationAnalyzer = this.contextAnalyzers.get('conversation');
      if (conversationAnalyzer) {
        contextAnalysis.conversation = conversationAnalyzer.analyze(
          context.conversationHistory,
          { text }
        );
      }
    }

    // 分析用户状态
    if (context.userData) {
      const userStateAnalyzer = this.contextAnalyzers.get('user_state');
      if (userStateAnalyzer) {
        contextAnalysis.user_state = userStateAnalyzer.analyze(
          context.conversationHistory || [],
          context.userData
        );
      }
    }

    // 时间上下文分析
    contextAnalysis.temporal = this.analyzeTemporalContext(text, entities);

    // 情感分析
    contextAnalysis.sentiment = this.analyzeSentiment(text);

    return contextAnalysis;
  }

  /**
   * 分析时间上下文（保持原有实现）
   */
  analyzeTemporalContext(text: string, entities: Entity[]): Record<string, unknown> {
    const temporalEntities = entities.filter(e => e.type === 'time');

    return {
      hasTimeReference: temporalEntities.length > 0,
      timeEntities: temporalEntities,
      isScheduled: temporalEntities.some(e => true), // 简化判断
      isDurationBased: temporalEntities.some(e => typeof e.value === 'string' && e.value.includes('amount'))
    };
  }

  /**
   * 分析情感（保持原有实现）
   */
  analyzeSentiment(text: string): { score: number; label: string; confidence: number } {
    const positiveWords = ['好', '棒', '优秀', '开心', '满意', '喜欢', '不错', '很好'];
    const negativeWords = ['坏', '差', '糟糕', '难过', '失望', '讨厌', '不好', '很差'];

    const words = text.toLowerCase().split(/\s+/);

    let positiveScore = 0;
    let negativeScore = 0;

    for (const word of words) {
      if (positiveWords.some(pw => word.includes(pw))) {
        positiveScore++;
      }
      if (negativeWords.some(nw => word.includes(nw))) {
        negativeScore++;
      }
    }

    const totalSentimentWords = positiveScore + negativeScore;
    if (totalSentimentWords === 0) {
      return { score: 0, label: 'neutral', confidence: 0.5 };
    }

    const sentimentScore = (positiveScore - negativeScore) / totalSentimentWords;

    let label: string, confidence: number;
    if (sentimentScore > 0.3) {
      label = 'positive';
      confidence = sentimentScore;
    } else if (sentimentScore < -0.3) {
      label = 'negative';
      confidence = Math.abs(sentimentScore);
    } else {
      label = 'neutral';
      confidence = 1 - Math.abs(sentimentScore);
    }

    return { score: sentimentScore, label, confidence };
  }

  /**
   * 提取主题（保持原有实现）
   */
  extractTopic(messages: string[]): string {
    const recentMessages = messages.slice(-3);
    const allText = recentMessages.join(' ');

    const keywords = ['任务', '提醒', '情绪', '番茄钟', '分析', '设置'];
    const foundKeywords = keywords.filter(keyword => allText.includes(keyword));

    return foundKeywords.length > 0 ? foundKeywords[0] : 'general';
  }

  /**
   * 分析紧急程度（保持原有实现）
   */
  analyzeUrgency(text: string): string {
    const urgentWords = ['紧急', '马上', '立即', '尽快', '现在', '立刻', 'urgent', 'asap'];
    const hasUrgentWords = urgentWords.some(word => text.includes(word));

    return hasUrgentWords ? 'high' : 'normal';
  }

  /**
   * 分析用户状态（保持原有实现）
   */
  analyzeUserState(messages: string[]): Record<string, unknown> {
    const recentMessages = messages.slice(-5);
    const allText = recentMessages.join(' ');

    return {
      engagement: this.calculateEngagement(recentMessages),
      confusion: this.detectConfusion(allText),
      satisfaction: this.assessSatisfaction(allText)
    };
  }

  /**
   * 计算参与度（保持原有实现）
   */
  calculateEngagement(messages: string[]): string {
    if (messages.length === 0) return 'low';

    const recentLength = messages.slice(-3).join(' ').length;
    if (recentLength > 100) return 'high';
    if (recentLength > 50) return 'medium';
    return 'low';
  }

  /**
   * 检测困惑（保持原有实现）
   */
  detectConfusion(text: string): boolean {
    const confusionWords = ['不懂', '不明白', '困惑', '疑问', '?', '？', '什么'];
    return confusionWords.some(word => text.includes(word));
  }

  /**
   * 评估满意度（保持原有实现）
   */
  assessSatisfaction(text: string): string {
    const satisfactionWords = ['谢谢', '感谢', '好', '棒', '有用', 'helpful', 'good'];
    const dissatisfactionWords = ['不好', '没用', '差', '糟糕', 'bad', 'useless'];

    const satisfactionCount = satisfactionWords.filter(word => text.includes(word)).length;
    const dissatisfactionCount = dissatisfactionWords.filter(word => text.includes(word)).length;

    if (satisfactionCount > dissatisfactionCount) return 'satisfied';
    if (dissatisfactionCount > satisfactionCount) return 'dissatisfied';
    return 'neutral';
  }

  /**
   * 评估压力水平（保持原有实现）
   */
  assessStressLevel(messages: string[]): string {
    const stressWords = ['压力', '焦虑', '紧张', '担心', '烦恼', 'stress', 'anxious'];
    const recentText = messages.slice(-3).join(' ');
    const stressCount = stressWords.filter(word => recentText.includes(word)).length;

    if (stressCount >= 3) return 'high';
    if (stressCount >= 1) return 'medium';
    return 'low';
  }

  /**
   * 评估生产力（保持原有实现）
   */
  assessProductivity(messages: string[]): string {
    const productiveWords = ['完成', '搞定', '进度', 'productive', 'done', 'finished'];
    const recentText = messages.slice(-3).join(' ');
    const productiveCount = productiveWords.filter(word => recentText.includes(word)).length;

    if (productiveCount >= 2) return 'high';
    if (productiveCount >= 1) return 'medium';
    return 'low';
  }

  /**
   * 评估情绪状态（保持原有实现）
   */
  assessEmotionalState(messages: string[]): string {
    const positiveWords = ['开心', '高兴', '满意', 'positive', 'happy', 'good'];
    const negativeWords = ['难过', '沮丧', '失望', 'negative', 'sad', 'bad'];

    const recentText = messages.slice(-3).join(' ');
    const positiveCount = positiveWords.filter(word => recentText.includes(word)).length;
    const negativeCount = negativeWords.filter(word => recentText.includes(word)).length;

    if (positiveCount > negativeCount) return 'positive';
    if (negativeCount > positiveCount) return 'negative';
    return 'neutral';
  }

  /**
   * 评估专注度（保持原有实现）
   */
  assessFocusLevel(messages: string[]): string {
    const focusWords = ['专注', '集中', '专心', 'focus', 'concentrate'];
    const distractionWords = ['分心', '走神', '打扰', 'distracted', 'interrupted'];

    const recentText = messages.slice(-3).join(' ');
    const focusCount = focusWords.filter(word => recentText.includes(word)).length;
    const distractionCount = distractionWords.filter(word => recentText.includes(word)).length;

    if (focusCount > distractionCount) return 'high';
    if (distractionCount > focusCount) return 'low';
    return 'medium';
  }

  /**
   * 生成缓存键（保持原有实现）
   */
  generateCacheKey(text: string, context: IntentContext): string {
    const contextStr = JSON.stringify(context);
    return `${text}:${this.hash(contextStr)}`;
  }

  /**
   * 更新缓存（保持原有实现）
   */
  updateCache(
    key: string,
    value: {
      intent: string;
      confidence: number;
      entities: Entity[];
      context: Record<string, unknown>;
      alternatives: Array<{ intent: string; confidence: number }>;
      processingTime: number;
      timestamp: string;
    }
  ): void {
    if (this.intentCache.size >= this.maxCacheSize) {
      const firstKey = this.intentCache.keys().next().value;
      if (firstKey) {
        this.intentCache.delete(firstKey);
      }
    }

    this.intentCache.set(key, value);
  }

  /**
   * 哈希函数（保持原有实现）
   */
  hash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(36);
  }

  /**
   * 获取意图模式（保持原有实现）
   */
  getIntentPatterns(): Array<{
    category: string;
    patterns: Array<{
      intent: string;
      confidence: number;
      entities: string[];
    }>;
  }> {
    return Array.from(this.intentPatterns.entries()).map(([category, data]) => ({
      category,
      patterns: data.patterns.map(p => ({
        intent: p.intent,
        confidence: p.confidence,
        entities: p.entities
      }))
    }));
  }

  /**
   * 添加意图模式（保持原有实现）
   */
  addIntentPattern(
    category: string,
    pattern: {
      regex: RegExp;
      intent: string;
      confidence: number;
      entities: string[];
    }
  ): void {
    if (!this.intentPatterns.has(category)) {
      this.intentPatterns.set(category, { patterns: [] });
    }

    this.intentPatterns.get(category)!.patterns.push(pattern);
    this.emit('intentPatternAdded', { category, pattern });
  }

  /**
   * 移除意图模式（保持原有实现）
   */
  removeIntentPattern(category: string, intent: string): void {
    if (this.intentPatterns.has(category)) {
      const patterns = this.intentPatterns.get(category)!.patterns;
      const index = patterns.findIndex(p => p.intent === intent);
      if (index !== -1) {
        patterns.splice(index, 1);
        this.emit('intentPatternRemoved', { category, intent });
      }
    }
  }

  /**
   * 获取统计信息（保持原有实现）
   */
  getStats(): Record<string, unknown> {
    return {
      totalPatterns: Array.from(this.intentPatterns.values()).reduce(
        (sum, category) => sum + category.patterns.length, 0
      ),
      totalEntityExtractors: this.entityExtractors.size,
      totalContextAnalyzers: this.contextAnalyzers.size,
      cacheSize: this.intentCache.size,
      cacheHitRate: this.calculateCacheHitRate()
    };
  }

  /**
   * 计算缓存命中率（保持原有实现）
   */
  calculateCacheHitRate(): number {
    return this.intentCache.size > 0 ? 0.8 : 0;
  }

  /**
   * 销毁实例（保持原有实现）
   */
  destroy(): void {
    this.intentCache.clear();
    this.removeAllListeners();
  }

  // ============================================
  // 配置方法
  // ============================================

  /**
   * 设置 LLM 超时时间
   */
  setLLMTimeout(timeout: number): void {
    this.llmTimeout = timeout;
  }

  /**
   * 设置使用的 LLM 模型
   */
  setLLMModel(modelName: string): void {
    this.llmModelName = modelName;
  }

  /**
   * 设置置信度阈值
   */
  setConfidenceThreshold(threshold: number): void {
    this.confidenceThreshold = Math.max(0, Math.min(1, threshold));
  }
}
