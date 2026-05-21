// AI聊天类型定义

export interface AIChatMessage {
  id: string;
  content: string;
  role: 'user' | 'assistant' | 'system';
  timestamp: Date;
  conversationId: string;
  metadata?: {
    model?: string;
    tokens?: number;
    duration?: number;
    [key: string]: any;
  };
}

export interface AIChatConversation {
  id: string;
  name: string;
  messages: AIChatMessage[];
  createdAt: Date;
  updatedAt: Date;
  metadata?: {
    model?: string;
    totalMessages?: number;
    totalTokens?: number;
    [key: string]: any;
  };
}

export interface AIModelConfig {
  id: string;
  name: string;
  provider: 'ollama' | 'openai' | 'claude' | 'gemini';
  model: string;
  apiKey?: string;
  baseUrl?: string;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  isActive: boolean;
  metadata?: {
    description?: string;
    capabilities?: string[];
    costPerToken?: number;
    [key: string]: any;
  };
}

export interface AIChatSettings {
  defaultModel: string;
  maxHistoryLength: number;
  enableContext: boolean;
  enableStreaming: boolean;
  enableFunctionCalling: boolean;
  systemPrompt?: string;
  temperature: number;
  maxTokens: number;
}

export interface AIChatAnalytics {
  totalConversations: number;
  totalMessages: number;
  averageMessagesPerConversation: number;
  mostActiveModel: string;
  totalTokensUsed: number;
  averageResponseTime: number;
  userSatisfaction: number;
  topIntents: Array<{
    intent: string;
    count: number;
    confidence: number;
  }>;
  messageTrend: Array<{
    date: string;
    messages: number;
    conversations: number;
  }>;
}