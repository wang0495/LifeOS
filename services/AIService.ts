import { Recipe, RecipeIngredient, RecipeStep } from '../types';
import { AIModelManager } from '../core/ai/AIModelManager.js';

// AI Assistants Configuration
export const AI_ASSISTANTS = [
  {
    id: 'creative-partner',
    name: '创意伙伴',
    personality: '友好、富有创意，擅长头脑风暴和创意生成',
    expertise: ['创意写作', '设计思路', '内容策划', '灵感激发'],
    avatar: '🎨',
    status: 'active' as const,
    lastActive: new Date().toISOString()
  },
  {
    id: 'data-analyst',
    name: '数据分析员',
    personality: '严谨、逻辑清晰，擅长数据分析和洞察',
    expertise: ['数据解读', '趋势分析', '报告生成', '数据可视化'],
    avatar: '📊',
    status: 'active' as const,
    lastActive: new Date().toISOString()
  },
  {
    id: 'personal-assistant',
    name: '私人助理',
    personality: '高效、贴心，擅长日程管理和任务组织',
    expertise: ['日程安排', '任务管理', '提醒设置', '信息整理'],
    avatar: '🤖',
    status: 'active' as const,
    lastActive: new Date().toISOString()
  }
];

// Conversation History Types
export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  context?: {
    type: string;
    data?: any;
  };
}

export interface ConversationHistory {
  id: string;
  title: string;
  messages: ConversationMessage[];
  assistantId: string;
  createdAt: string;
  updatedAt: string;
  tags?: string[];
}

// 定义部分食谱接口，包含用户必须输入的必要数据
export interface PartialRecipe {
  name: string;
  ingredients: RecipeIngredient[];
  category?: Recipe['category'];
  cuisine?: Recipe['cuisine'];
}

// 定义AI补全后的数据接口
export interface CompletedRecipe {
  cookingTime: number;
  difficulty: Recipe['difficulty'];
  servings: number;
  nutrition: Recipe['nutrition'];
  tags: string[];
  steps: RecipeStep[];
  rating: number;
}

// 定义AI补全服务接口
export interface AIRecipeCompletionService {
  /**
   * 根据部分食谱数据补全完整食谱信息
   * @param partialRecipe 部分食谱数据
   * @returns 补全后的完整食谱数据
   */
  completeRecipe(partialRecipe: PartialRecipe): Promise<CompletedRecipe>;
}

// 实现模拟AI补全服务
export class MockAIRecipeCompletionService implements AIRecipeCompletionService {
  async completeRecipe(partialRecipe: PartialRecipe): Promise<CompletedRecipe> {
    // 模拟AI处理延迟
    await new Promise(resolve => setTimeout(resolve, 800));

    // 基于食材数量简单推断烹饪时间
    const baseCookingTime = 15;
    const additionalTimePerIngredient = 5;
    const cookingTime = baseCookingTime + (partialRecipe.ingredients.length - 1) * additionalTimePerIngredient;

    // 基于烹饪时间推断难度
    let difficulty: Recipe['difficulty'] = 'easy';
    if (cookingTime > 45) {
      difficulty = 'hard';
    } else if (cookingTime > 25) {
      difficulty = 'medium';
    }

    // 基于食材推断营养信息（模拟）
    const nutrition = {
      calories: 200 + Math.floor(Math.random() * 300),
      protein: 10 + Math.floor(Math.random() * 20),
      carbs: 30 + Math.floor(Math.random() * 40),
      fat: 5 + Math.floor(Math.random() * 20),
      fiber: Math.floor(Math.random() * 10),
      sugar: Math.floor(Math.random() * 20),
      sodium: 100 + Math.floor(Math.random() * 400)
    };

    // 生成模拟标签
    const tags: string[] = [];
    if (partialRecipe.category) {
      tags.push(partialRecipe.category);
    }
    if (partialRecipe.cuisine) {
      tags.push(partialRecipe.cuisine);
    }
    tags.push(difficulty);
    
    // 添加一些基于食材的模拟标签
    const ingredientNames = partialRecipe.ingredients.map(ing => ing.name.toLowerCase());
    if (ingredientNames.some(name => name.includes('鸡') || name.includes('chicken'))) {
      tags.push('鸡肉');
    }
    if (ingredientNames.some(name => name.includes('牛') || name.includes('beef'))) {
      tags.push('牛肉');
    }
    if (ingredientNames.some(name => name.includes('蔬菜') || name.includes('vegetable'))) {
      tags.push('蔬菜');
    }
    if (ingredientNames.some(name => name.includes('米饭') || name.includes('rice'))) {
      tags.push('主食');
    }
    if (cookingTime < 20) {
      tags.push('快手菜');
    }

    // 生成模拟烹饪步骤
    const steps: RecipeStep[] = [];
    steps.push({
      id: crypto.randomUUID(),
      description: `准备所有食材：${partialRecipe.ingredients.map(ing => `${ing.quantity}${ing.unit} ${ing.name}`).join('、')}`,
      order: 1
    });
    
    // 根据食材数量生成随机步骤
    const stepCount = Math.max(2, Math.min(5, partialRecipe.ingredients.length));
    for (let i = 1; i < stepCount; i++) {
      steps.push({
        id: crypto.randomUUID(),
        description: `烹饪步骤 ${i + 1}：根据食谱要求进行烹饪操作`,
        order: i + 1
      });
    }
    
    steps.push({
      id: crypto.randomUUID(),
      description: '完成烹饪，享用美食！',
      order: steps.length + 1
    });

    return {
      cookingTime,
      difficulty,
      servings: Math.max(1, Math.floor(Math.random() * 4) + 1),
      nutrition,
      tags: [...new Set(tags)], // 去重
      steps,
      rating: Math.floor(Math.random() * 3) + 3 // 3-5星
    };
  }
}

// 导出默认的AI服务实例
export const aiRecipeCompletionService: AIRecipeCompletionService = new MockAIRecipeCompletionService();

// 导入DataContextManager
import { DataContextManager } from '../core/ai/DataContextManager';

// 导入EventEmitter
import { EventEmitter } from '../utils/EventEmitter.js';

// 核心AI Model Call Function
export async function callQwenModel(prompt: string, assistantId: string, context?: any): Promise<string> {
  // 根据用户要求，所有AI调用都使用指定的GLM-4.1V模型
  const modelName = 'openai/GLM-4.1V-9B-Thinking';
  
  // 获取上下文管理器实例
  const dataContextManager = DataContextManager.getInstance();
  
  // 获取完整上下文
  const fullContext = await dataContextManager.getContext('general', context);
  
  // 创建AIModelManager实例
  const modelManager = new AIModelManager();
  
  try {
    // 初始化模型管理器
    await modelManager.initialize();
    
    // 调用AI模型生成响应
    const aiResponse = await modelManager.generate(modelName, prompt, {
      temperature: 0.7,
      max_tokens: 2048,
      context: fullContext // 传递完整上下文
    });
    
    return aiResponse;
  } catch (error) {
    console.error(`[AIService] 真实AI调用失败，回退到模拟响应:`, error);
    
    // 真实AI调用失败时，回退到模拟响应
    // 模拟AI处理延迟
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // 根据不同的助手类型生成不同风格的响应
    const assistant = AI_ASSISTANTS.find(a => a.id === assistantId) || AI_ASSISTANTS[0];
    
    // 定义提醒类型和优先级的可能性
    const reminderTypes = ['insight', 'suggestion', 'warning', 'encouragement'];
    const priorities = ['high', 'medium', 'low'];
    
    // 随机选择提醒类型和优先级
    const randomType = reminderTypes[Math.floor(Math.random() * reminderTypes.length)];
    const randomPriority = priorities[Math.floor(Math.random() * priorities.length)];
    
    // 从prompt中提取关键信息，生成更个性化的响应
    // 解析prompt，提取页面类型和数据
    const pageTypeMatch = prompt.match(/用户的(\w+)数据/);
    const pageType = pageTypeMatch ? pageTypeMatch[1] : '未知页面';
    
    // 基于页面类型和助手类型生成更个性化的响应
    let title = '';
    let content = '';
    let reminderType = randomType;
    let priority = randomPriority;
    const actionable = true;
    let actions: string[] = [];
    
    // 基于不同的助手类型生成不同风格的个性化响应
    switch (assistantId) {
      case 'creative-partner':
        title = `${assistant.avatar} 创意灵感`;
        content = `根据您的${pageType}数据，我发现了一些有趣的创意点！\n\n✨ **创意洞察**：\n- 从您的数据中，我看到了独特的模式和可能性\n- 您可以尝试将不同元素组合，创造出全新的体验\n- 不妨从一个小的创意实验开始，看看会发生什么\n\n💡 **我的建议**：\n- 花5分钟进行头脑风暴，记录下所有想法\n- 选择一个最吸引您的创意，尝试实施\n- 记得分享您的创意成果，让更多人受益\n\n希望这些想法能激发您的创造力！`;
        reminderType = 'insight';
        actions = ['查看创意灵感', '保存创意', '分享创意'];
        break;
        
      case 'data-analyst':
        title = `${assistant.avatar} 数据分析`;
        content = `基于您的${pageType}数据，我进行了深入分析：\n\n📊 **关键发现**：\n- 数据显示了明显的趋势和模式\n- 我注意到一些值得关注的变化点\n- 这些发现可以帮助您做出更明智的决策\n\n📈 **数据洞察**：\n- 从数据来看，您在某些方面表现出色\n- 同时也有一些可以改进的空间\n- 建议您重点关注那些带来最大价值的区域\n\n希望这些分析能帮助您更好地理解数据！`;
        reminderType = 'insight';
        priority = randomPriority === 'low' ? 'medium' : randomPriority;
        actions = ['查看详细报告', '导出数据', '调整分析参数'];
        break;
        
      case 'personal-assistant':
        title = `${assistant.avatar} 贴心提醒`;
        content = `根据您的${pageType}数据，我为您准备了一些实用的提醒：\n\n✅ **当前需要关注**：\n- 我注意到您有一些重要事项需要处理\n- 建议您优先安排那些时间敏感的任务\n- 记得留出一些休息时间，保持良好状态\n\n⏰ **下一步建议**：\n- 查看您的待办事项清单\n- 设置一个提醒，确保不会忘记重要事情\n- 考虑调整您的日程安排，提高效率\n\n我会一直陪伴您，帮助您管理好每一天！`;
        reminderType = 'suggestion';
        actions = ['查看任务详情', '设置提醒', '调整计划'];
        break;
        
      case 'productivity-coach':
        title = `${assistant.avatar} 生产力提升`;
        content = `分析了您的${pageType}数据后，我有一些针对性的建议：\n\n📋 **当前状态分析**：\n- 从您的数据中，我了解到您的工作习惯和模式\n- 您在某些方面已经做得很好\n- 还有一些小的调整可以带来显著的提升\n\n💡 **个性化建议**：\n- 尝试调整您的工作节奏，找到最适合您的方式\n- 重点关注那些能带来最大成果的任务\n- 记得定期休息，保持精力充沛\n\n希望这些建议能帮助您更高效地工作！`;
        actions = ['查看生产力报告', '调整工作习惯', '设置目标'];
        break;
        
      case 'emotion-companion':
        title = `${assistant.avatar} 情绪支持`;
        content = `根据您的${pageType}数据，我想和您聊聊情绪相关的话题：\n\n😊 **情绪分析**：\n- 从您的数据中，我感受到了您的情绪变化\n- 您的情绪状态对您的生活有重要影响\n- 关注情绪健康是非常重要的\n\n💝 **建议与支持**：\n- 尝试记录您的情绪变化，更好地了解自己\n- 寻找适合您的情绪调节方式\n- 记得照顾好自己，给自己一些关爱\n\n希望您能保持良好的情绪状态，享受生活的每一刻！`;
        reminderType = randomType === 'encouragement' ? 'encouragement' : 'insight';
        actions = ['记录当前情绪', '查看情绪趋势', '获取情绪调节建议'];
        break;
        
      default:
        title = `${assistant.avatar} 智能提醒`;
        content = `基于您的${pageType}数据，我为您准备了一些有用的信息：\n\n📌 **重要提示**：\n- 我从您的数据中发现了一些值得关注的内容\n- 这些信息可以帮助您更好地了解当前状态\n- 希望能对您有所启发\n\n💡 **建议**：\n- 花点时间查看您的数据\n- 考虑如何利用这些信息改进您的生活\n- 如有需要，随时向我寻求帮助\n\n祝您一切顺利！`;
        actions = ['查看详情', '获取更多信息', '关闭提醒'];
    }
    
    // 构建JSON响应，确保包含个性化内容
    const responseContent = JSON.stringify({
      type: reminderType,
      title: title,
      content: content,
      priority: priority,
      actionable: actionable,
      actions: actions,
      context: fullContext // 包含完整上下文
    });
    
    return responseContent;
  }
}

// Ollama Related Functions
export async function checkOllamaAvailability(): Promise<boolean> {
  try {
    // 使用 AbortController 实现超时控制
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);
    
    // 真实检查Ollama可用性
    const response = await fetch('http://localhost:11434/api/tags', {
      method: 'GET',
      signal: controller.signal // 使用AbortController信号
    });
    
    clearTimeout(timeoutId); // 清除超时定时器
    return response.ok;
  } catch (error) {
    console.error('检查Ollama可用性失败:', error);
    return false;
  }
}

export async function getAvailableModels(): Promise<string[]> {
  try {
    // 使用 AbortController 实现超时控制
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);
    
    // 真实获取可用模型
    const response = await fetch('http://localhost:11434/api/tags', {
      method: 'GET',
      signal: controller.signal // 使用AbortController信号
    });
    
    clearTimeout(timeoutId); // 清除超时定时器
    
    if (response.ok) {
      const data = await response.json();
      return data.models.map((model: any) => model.name);
    } else {
      console.error('获取可用模型失败，状态码:', response.status);
      return [];
    }
  } catch (error) {
    console.error('获取可用模型失败:', error);
    return [];
  }
}

// Suggestions Generation
export function generateSuggestions(topic: string, count: number = 3): string[] {
  const baseSuggestions = [
    `关于${topic}的更多信息`,
    `${topic}的最佳实践`,
    `${topic}的常见问题`,
    `${topic}的最新趋势`,
    `${topic}的案例分析`,
    `${topic}的实用技巧`,
    `${topic}的未来发展`,
    `${topic}的专家观点`
  ];
  
  // 随机选择指定数量的建议
  return [...baseSuggestions]
    .sort(() => Math.random() - 0.5)
    .slice(0, count);
}

// 导入存储服务
import { getData, saveData, removeData, getAllData, removeLocalStorageItem } from './storageService';

// Conversation History Management
export async function saveConversationHistory(history: ConversationHistory): Promise<void> {
  const key = `conversation_${history.id}`;
  await saveData(key, history);
}

export async function getConversationHistory(conversationId: string): Promise<ConversationHistory | null> {
  const key = `conversation_${conversationId}`;
  return await getData<ConversationHistory | null>(key, null);
}

export async function deleteConversationHistory(conversationId: string): Promise<void> {
  const key = `conversation_${conversationId}`;
  await removeData(key);
}

export async function clearConversationHistory(): Promise<void> {
  // 使用getAllData获取所有对话历史，然后逐个删除
  const allData = await getAllData();
  for (const key in allData) {
    if (key.startsWith('conversation_')) {
      await removeData(key);
    }
  }
}

export async function getAllConversationHistories(): Promise<ConversationHistory[]> {
  const allData = await getAllData();
  const histories: ConversationHistory[] = [];
  
  for (const key in allData) {
    if (key.startsWith('conversation_')) {
      const data = allData[key];
      if (data && typeof data === 'object') {
        histories.push(data as ConversationHistory);
      }
    }
  }
  
  return histories;
}

// Generate Conversation Title
export async function generateConversationTitle(messages: ConversationMessage[]): Promise<string> {
  // 模拟生成对话标题
  const userMessages = messages.filter(m => m.role === 'user');
  if (userMessages.length === 0) {
    return '新对话';
  }
  
  // 取第一个用户消息的前20个字符作为标题
  const firstMessage = userMessages[0].content;
  return firstMessage.length > 20 ? `${firstMessage.substring(0, 20)}...` : firstMessage;
}

