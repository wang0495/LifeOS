/**
 * EmotionReminderWorkflow.ts - 情绪提醒工作流
 *
 * 通过 AI 判断用户情绪状态，当检测到情绪低落且有未完成任务时，
 * 自动发送鼓励提醒并重新排序任务，优先展示轻松的任务。
 *
 * 触发方式：AI 判断触发（定期评估情绪状态）
 * 条件：情绪分数 < 阈值 且有 pending 状态的任务
 * 动作：
 *   1. 获取用户当前情绪数据
 *   2. 查询待完成任务
 *   3. 调用 AI 生成鼓励消息
 *   4. 重新排序任务（优先轻松任务）
 *   5. 展示提醒通知
 */

import {
  Workflow,
  Action,
  Condition,
  TriggerType,
  ActionType,
  WorkflowExecutionContext,
  ActionExecutionResult,
  AITrigger
} from '../WorkflowEngine';
import { eventBus } from '../../EventBus';

// ============================================================================
// 类型定义
// ============================================================================

/**
 * 情绪记录数据结构（基于 EmotionContext 中的 EmotionRecord）
 */
interface EmotionRecord {
  id: string;
  emotion: string;
  intensity: number;
  score?: number;
  notes?: string;
  createdAt: string;
  [key: string]: unknown;
}

/**
 * 任务数据结构
 */
interface TaskData {
  id: string;
  title: string;
  description?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: string;
  category: string;
  dueDate: string | null;
  estimatedTime: number | null;
  tags?: string[];
  createdAt: string;
  [key: string]: unknown;
}

// ============================================================================
// 配置常量
// ============================================================================

/** 情绪低落阈值（低于此值认为情绪低落） */
const EMOTION_LOW_THRESHOLD = 40;

/** AI 评估间隔（10 分钟） */
const AI_EVALUATION_INTERVAL = 10 * 60 * 1000;

// ============================================================================
// 数据查询辅助函数
// ============================================================================

/**
 * 获取用户最近的情绪记录
 *
 * @returns 最近的情绪记录列表
 */
async function getRecentEmotionRecords(): Promise<EmotionRecord[]> {
  try {
    const { getLocalStorageItem } = await import('../../../services/storageService');
    const records = getLocalStorageItem<EmotionRecord[]>('sop-emotion-records', []);

    // 按时间排序，返回最近的记录
    const sortedRecords = records
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 10);

    return sortedRecords;
  } catch (error) {
    console.error('[EmotionReminderWorkflow] 获取情绪记录失败:', error);
    return [];
  }
}

/**
 * 计算平均情绪分数
 *
 * @param records - 情绪记录列表
 * @returns 平均情绪分数（0-100）
 */
function calculateAverageEmotionScore(records: EmotionRecord[]): number {
  if (records.length === 0) {
    return 50; // 默认中等分数
  }

  let totalScore = 0;
  let count = 0;

  for (const record of records) {
    // 尝试从不同字段获取情绪分数
    let score: number | undefined;

    if (typeof record.score === 'number') {
      score = record.score;
    } else if (typeof record.intensity === 'number') {
      // 将强度转换为分数（假设 0-10 的强度，转换为 0-100 的分数）
      score = Math.min(100, record.intensity * 10);
    }

    // 根据情绪类型调整分数
    if (record.emotion) {
      const negativeEmotions = ['悲伤', '愤怒', '焦虑', '恐惧', '沮丧', '失落', '难过', '疲倦'];
      const positiveEmotions = ['开心', '兴奋', '满足', '平静', '愉悦', '感恩', '自豪'];

      if (negativeEmotions.includes(record.emotion)) {
        score = score !== undefined ? Math.min(score, 40) : 30;
      } else if (positiveEmotions.includes(record.emotion)) {
        score = score !== undefined ? Math.max(score, 70) : 80;
      }
    }

    if (score !== undefined) {
      totalScore += score;
      count++;
    }
  }

  return count > 0 ? totalScore / count : 50;
}

/**
 * 查询所有待完成任务
 *
 * @returns 待完成任务列表
 */
async function getPendingTasks(): Promise<TaskData[]> {
  try {
    const { UnifiedDataService } = await import('../../unified/UnifiedDataService');
    const unifiedDataService = UnifiedDataService.getInstance();

    const tasks = unifiedDataService.getTasks();
    return tasks
      .filter(task => task.status === 'pending' || task.status === 'in_progress')
      .map(task => ({
        id: task.id,
        title: task.title,
        description: task.description,
        priority: task.priority,
        status: task.status,
        category: task.category,
        dueDate: task.dueDate,
        estimatedTime: task.estimatedTime,
        tags: task.tags,
        createdAt: task.createdAt
      }));
  } catch (error) {
    console.error('[EmotionReminderWorkflow] 查询待完成任务失败:', error);
    return [];
  }
}

// ============================================================================
// 工作流组件
// ============================================================================

/**
 * 条件：情绪分数低于阈值且有未完成任务
 */
function createEmotionAndTaskCondition(): Condition {
  return {
    name: '情绪低落且有待完成任务',
    type: 'emotion_below_threshold',
    check: async () => {
      try {
        const records = await getRecentEmotionRecords();
        const avgScore = calculateAverageEmotionScore(records);
        const pendingTasks = await getPendingTasks();

        const isLowEmotion = avgScore < EMOTION_LOW_THRESHOLD;
        const hasPendingTasks = pendingTasks.length > 0;

        console.log(
          `[EmotionReminderWorkflow] 条件检查: ` +
            `情绪分数=${avgScore.toFixed(1)} (阈值=${EMOTION_LOW_THRESHOLD}), ` +
            `待完成任务=${pendingTasks.length}个`
        );

        return isLowEmotion && hasPendingTasks;
      } catch (error) {
        console.error('[EmotionReminderWorkflow] 条件检查失败:', error);
        return false;
      }
    }
  };
}

/**
 * 动作 1：获取用户当前情绪数据
 */
function createGetEmotionAction(): Action {
  return {
    id: 'get_emotion',
    type: ActionType.ToolCall,
    description: '获取用户当前情绪数据',
    execute: async (): Promise<ActionExecutionResult> => {
      try {
        const records = await getRecentEmotionRecords();
        const avgScore = calculateAverageEmotionScore(records);

        // 获取最近的情绪类型
        const latestEmotion = records.length > 0 ? records[0].emotion : '未知';

        return {
          success: true,
          data: {
            type: 'emotion',
            averageScore: avgScore,
            latestEmotion,
            recordCount: records.length,
            recentRecords: records.slice(0, 5).map(r => ({
              emotion: r.emotion,
              intensity: r.intensity,
              score: r.score,
              createdAt: r.createdAt
            }))
          }
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error)
        };
      }
    }
  };
}

/**
 * 动作 2：查询待完成任务
 */
function createGetPendingTasksAction(): Action {
  return {
    id: 'get_pending_tasks',
    type: ActionType.ToolCall,
    description: '查询待完成任务列表',
    dependsOn: ['get_emotion'],
    execute: async (): Promise<ActionExecutionResult> => {
      try {
        const pendingTasks = await getPendingTasks();

        return {
          success: true,
          data: {
            type: 'pending_tasks',
            count: pendingTasks.length,
            tasks: pendingTasks
          }
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error)
        };
      }
    }
  };
}

/**
 * 动作 3：调用 AI 生成鼓励消息
 */
function createGenerateEncouragementAction(): Action {
  return {
    id: 'generate_encouragement',
    type: ActionType.AICall,
    description: '调用 AI 生成个性化鼓励消息',
    dependsOn: ['get_emotion', 'get_pending_tasks'],
    execute: async (context: WorkflowExecutionContext): Promise<ActionExecutionResult> => {
      try {
        const emotionResult = context.previousResults.get('get_emotion');
        const tasksResult = context.previousResults.get('get_pending_tasks');

        const emotionData = (emotionResult?.data as { averageScore?: number; latestEmotion?: string }) || {};
        const tasksData = (tasksResult?.data as { tasks?: TaskData[] }) || {};

        const tasks = tasksData.tasks || [];
        const taskListStr = tasks
          .slice(0, 5)
          .map(
            (t, i) =>
              `${i + 1}. ${t.title} (优先级: ${t.priority}${t.dueDate ? `, 截止: ${t.dueDate}` : ''})`
          )
          .join('\n');

        const prompt = `
你是一位温暖、贴心的情绪陪伴助手。用户当前情绪低落，需要你的鼓励和支持。

## 用户情绪状态
- 当前情绪：${emotionData.latestEmotion || '低落'}
- 情绪分数：${(emotionData.averageScore ?? 0).toFixed(1)} / 100（分数越低情绪越差）

## 待完成任务（${tasks.length} 个）
${taskListStr || '暂无任务'}

## 要求
请用温暖、真诚的语气回复用户，包含以下部分：

1. 💝 情绪关怀：表达对用户情绪的理解和关心
2. 🌟 正面鼓励：给予积极的鼓励和力量
3. 📋 任务建议：针对待完成任务，给出轻松可行的建议（优先推荐简单的任务开始）
4. 💡 小贴士：一条简单的情绪调节建议（如深呼吸、短暂休息等）

请直接回复用户，语气要真诚、温暖，不要太长。
`;

        // 动态导入 AI 服务
        const { callQwenModel } = await import('../../../services/AIService');
        const response = await callQwenModel(prompt, 'emotion-companion');

        return {
          success: true,
          data: { type: 'encouragement', content: response }
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error)
        };
      }
    }
  };
}

/**
 * 动作 4：重新排序任务（优先轻松任务）
 */
function createReorderTasksAction(): Action {
  return {
    id: 'reorder_tasks',
    type: ActionType.ToolCall,
    description: '根据情绪状态重新排序任务，优先展示轻松任务',
    dependsOn: ['get_pending_tasks'],
    execute: async (context: WorkflowExecutionContext): Promise<ActionExecutionResult> => {
      try {
        const tasksResult = context.previousResults.get('get_pending_tasks');
        if (!tasksResult?.success) {
          return {
            success: false,
            error: '未能获取任务列表'
          };
        }

        const tasksData = tasksResult.data as { tasks?: TaskData[] };
        const tasks = tasksData.tasks || [];

        // 定义任务轻松程度评分（分数越高越轻松）
        function getEaseScore(task: TaskData): number {
          let score = 50;

          // 预估时间越短越轻松
          if (task.estimatedTime) {
            if (task.estimatedTime <= 15) {
              score += 30; // 15 分钟以内非常轻松
            } else if (task.estimatedTime <= 30) {
              score += 20;
            } else if (task.estimatedTime <= 60) {
              score += 10;
            } else {
              score -= 10; // 超过 1 小时不太轻松
            }
          }

          // 优先级越低越轻松（反向）
          const priorityScore: Record<string, number> = {
            low: 20,
            medium: 10,
            high: -5,
            urgent: -20
          };
          score += priorityScore[task.priority] ?? 0;

          // 有截止日期的任务更紧迫，不太轻松
          if (task.dueDate) {
            const dueDate = new Date(task.dueDate);
            const now = new Date();
            const daysUntilDue = (dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);

            if (daysUntilDue > 7) {
              score += 10; // 一周后的任务不紧迫
            } else if (daysUntilDue <= 0) {
              score -= 20; // 已过期的任务紧迫
            }
          }

          return score;
        }

        // 按轻松程度排序
        const sortedTasks = [...tasks].sort((a, b) => getEaseScore(b) - getEaseScore(a));

        // 获取轻松的任务列表（用于展示）
        const easyTasks = sortedTasks
          .filter(t => getEaseScore(t) >= 60)
          .slice(0, 3)
          .map(t => ({
            id: t.id,
            title: t.title,
            easeScore: getEaseScore(t)
          }));

        return {
          success: true,
          data: {
            type: 'reordered_tasks',
            sortedTaskIds: sortedTasks.map(t => t.id),
            recommendedEasyTasks: easyTasks,
            totalTasks: sortedTasks.length
          }
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error)
        };
      }
    }
  };
}

/**
 * 动作 5：展示提醒通知
 */
function createShowEncouragementNotificationAction(): Action {
  return {
    id: 'show_encouragement',
    type: ActionType.Notification,
    description: '向用户展示鼓励消息和任务建议',
    dependsOn: ['generate_encouragement', 'reorder_tasks'],
    execute: async (context: WorkflowExecutionContext): Promise<ActionExecutionResult> => {
      try {
        const encouragementResult = context.previousResults.get('generate_encouragement');
        const reorderResult = context.previousResults.get('reorder_tasks');
        const emotionResult = context.previousResults.get('get_emotion');

        // 提取鼓励消息
        let encouragementContent = '别担心，一切都会好起来的！💪';
        if (encouragementResult?.success && encouragementResult.data) {
          const data = encouragementResult.data as { content?: string };
          encouragementContent = data.content || encouragementContent;

          // 尝试解析 JSON 响应
          try {
            const parsed = JSON.parse(encouragementContent);
            encouragementContent = parsed.content || parsed.message || encouragementContent;
          } catch {
            // 如果不是 JSON 格式，直接使用原文
          }
        }

        // 提取轻松任务建议
        let easyTaskSuggestion = '';
        if (reorderResult?.success && reorderResult.data) {
          const data = reorderResult.data as { recommendedEasyTasks?: Array<{ title: string }> };
          const easyTasks = data.recommendedEasyTasks || [];
          if (easyTasks.length > 0) {
            easyTaskSuggestion =
              '\n\n🌟 推荐先从这些轻松的任务开始：\n' +
              easyTasks.map((t, i) => `${i + 1}. ${t.title}`).join('\n');
          }
        }

        // 提取情绪信息
        const emotionScore = (emotionResult?.data as { averageScore?: number })?.averageScore;
        const scoreDisplay = emotionScore ? ` (情绪分数: ${emotionScore.toFixed(1)}/100)` : '';

        const title = `💝 贴心提醒${scoreDisplay}`;
        const content = encouragementContent + easyTaskSuggestion;

        // 发布通知事件
        eventBus.emit('workflow:notification', {
          workflowId: context.workflowId,
          type: 'emotion_encouragement',
          title,
          content,
          summary: {
            emotionScore,
            recommendedTaskCount:
              (reorderResult?.data as { recommendedEasyTasks?: unknown[] })?.recommendedEasyTasks?.length || 0,
            timestamp: new Date().toISOString()
          },
          timestamp: new Date().toISOString()
        });

        return {
          success: true,
          data: {
            type: 'notification_sent',
            title,
            content,
            emotionScore
          }
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error)
        };
      }
    }
  };
}

// ============================================================================
// 工作流工厂函数
// ============================================================================

/**
 * 创建情绪提醒工作流实例
 *
 * @returns 情绪提醒工作流定义
 */
export function createEmotionReminderWorkflow(): Workflow {
  // 构建 AI 触发器配置
  const aiTrigger: AITrigger = {
    type: TriggerType.AI,
    evaluationInterval: AI_EVALUATION_INTERVAL, // 每 10 分钟评估一次
    evaluationPrompt:
      '评估用户当前情绪状态：检查最近的情绪记录，判断用户是否处于情绪低落状态（情绪分数 < 阈值），同时检查是否有待完成的任务。',
    threshold: EMOTION_LOW_THRESHOLD
  };

  return {
    id: 'emotion-reminder',
    name: '情绪提醒',
    description:
      '定期评估用户情绪状态，当情绪低落且有未完成任务时，自动发送鼓励消息并推荐轻松任务',
    trigger: aiTrigger,
    conditions: [createEmotionAndTaskCondition()],
    actions: [
      createGetEmotionAction(),
      createGetPendingTasksAction(),
      createGenerateEncouragementAction(),
      createReorderTasksAction(),
      createShowEncouragementNotificationAction()
    ],
    enabled: true,
    createdAt: new Date(),
    executionCount: 0,
    failureCount: 0
  };
}
