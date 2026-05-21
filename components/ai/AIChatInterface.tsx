/**
 * AIChatInterface.tsx - SOP 项目 AI 对话界面组件
 *
 * 功能概览：
 * - 基于 Chakra UI v3 构建的聊天界面
 * - 支持从 SOPAgentEngine.submitUserInput() 接收 AsyncGenerator<AgentEvent> 流式响应
 * - 实时 token 流展示（打字机效果）
 * - 工具执行状态可视化（执行中、成功、失败）
 * - 多轮对话上下文保持
 * - 自动滚动、Enter 发送、Shift+Enter 换行、清空对话、复制消息等交互功能
 *
 * 使用示例：
 * ```tsx
 * <AIChatInterface
 *   agentEngine={agentEngine}
 *   userId="user1"
 *   sessionId="session-abc"
 *   onMessageSend={(message) => console.log('Sent:', message)}
 *   onError={(error) => console.error('Error:', error)}
 * />
 * ```
 */

import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  type ReactNode,
} from 'react';
import {
  Box,
  Flex,
  Text,
  Textarea,
  Button,
  Badge,
  Spinner,
  IconButton,
  Separator,
  useClipboard,
  chakra,
} from '@chakra-ui/react';
import {
  Send,
  Trash2,
  Copy,
  Check,
  Loader2,
  Wrench,
  ChevronDown,
  ChevronUp,
  Bot,
  User,
  MessageSquare,
  XCircle,
} from 'lucide-react';

// 从 SOPAgentLoop 导入 Agent 事件类型
import type {
  AgentEvent,
  TerminalState,
} from '../../core/ai/SOPAgentLoop';

// SOPAgentEngine 类型（用于 props 定义）
// 这里使用接口而非具体类，避免循环导入
interface AgentEngineLike {
  submitUserInput: (input: string) => AsyncGenerator<AgentEvent, TerminalState, void>;
  cancel?: () => void;
}

// ============================================================================
// 一、消息类型定义
// ============================================================================

/** 工具执行状态 */
type ToolExecutionStatus = 'running' | 'success' | 'error';

/** 用户输入消息 */
export interface UserMessage {
  id: string;
  role: 'user';
  content: string;
  timestamp: Date;
}

/** AI 回复消息（支持流式） */
export interface AssistantMessage {
  id: string;
  role: 'assistant';
  content: string;
  timestamp: Date;
  isStreaming: boolean;
}

/** 工具执行结果消息 */
export interface ToolMessage {
  id: string;
  role: 'tool';
  toolName: string;
  toolCallId: string;
  status: ToolExecutionStatus;
  input?: Record<string, unknown>;
  data?: unknown;
  error?: string;
  timestamp: Date;
  isExpanded?: boolean;
}

/** 系统通知消息 */
export interface SystemMessage {
  id: string;
  role: 'system';
  content: string;
  timestamp: Date;
}

/** 联合消息类型 */
export type ChatMessage =
  | UserMessage
  | AssistantMessage
  | ToolMessage
  | SystemMessage;

// ============================================================================
// 二、组件 Props 定义
// ============================================================================

export interface AIChatInterfaceProps {
  /** Agent 引擎实例 */
  agentEngine: AgentEngineLike;
  /** 用户 ID */
  userId: string;
  /** 会话 ID */
  sessionId: string;
  /** 消息发送回调 */
  onMessageSend?: (message: UserMessage) => void;
  /** 错误回调 */
  onError?: (error: Error) => void;
  /** 自定义最小高度 */
  minHeight?: string | number;
}

// ============================================================================
// 三、工具函数
// ============================================================================

/**
 * 生成唯一消息 ID
 */
function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * 格式化时间戳为本地时间字符串
 */
function formatTimestamp(date: Date): string {
  return date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/**
 * 安全地将未知数据转换为可展示的字符串
 */
function formatToolData(data: unknown): string {
  if (data === null || data === undefined) return '无数据';
  if (typeof data === 'string') return data;
  if (typeof data === 'number' || typeof data === 'boolean')
    return String(data);
  try {
    return JSON.stringify(data, null, 2);
  } catch {
    return String(data);
  }
}

// ============================================================================
// 四、子组件
// ============================================================================

/**
 * 简单头像组件（兼容 Chakra UI v3 命名空间 API）
 */
function SimpleAvatar({
  bg,
  size,
  children,
}: {
  bg?: string;
  size?: string;
  children: ReactNode;
}) {
  const sizeMap: Record<string, string> = {
    xs: '24px',
    sm: '32px',
    md: '40px',
    lg: '48px',
  };
  const dimension = size ? sizeMap[size] || size : '40px';

  return (
    <Box
      w={dimension}
      h={dimension}
      borderRadius="full"
      bg={bg ?? 'gray.300'}
      display="flex"
      alignItems="center"
      justifyContent="center"
      flexShrink={0}
      color="white"
    >
      {children}
    </Box>
  );
}

/**
 * 简易折叠面板（替代 Chakra UI v2 的 Collapse）
 * 使用 CSS max-height 过渡实现展开/折叠动画
 */
function SimpleCollapse({
  in: isOpen,
  animateOpacity = true,
  children,
}: {
  in: boolean;
  animateOpacity?: boolean;
  children: ReactNode;
}) {
  return (
    <Box
      overflow="hidden"
      transition="max-height 0.3s ease-in-out, opacity 0.3s ease-in-out"
      maxH={isOpen ? '500px' : '0'}
      opacity={isOpen || !animateOpacity ? 1 : 0}
    >
      {children}
    </Box>
  );
}

/**
 * 简易 Tooltip（使用原生 title 属性实现）
 * 后续可替换为 Chakra UI v3 Tooltip.Root 组合组件
 */
function SimpleTooltip({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <Box as="span" title={label}>
      {children}
    </Box>
  );
}

/**
 * 用户消息气泡组件
 */
const UserMessageBubble: React.FC<{ message: UserMessage }> = ({
  message,
}) => {
  const { onCopy, hasCopied } = useClipboard(message.content);

  return (
    <Flex justify="flex-end" mb={4} _group={{}}>
      <Box maxW="70%" position="relative" className="group">
        <Flex alignItems="flex-start" gap={2} flexDirection="row-reverse">
          <SimpleAvatar bg="blue.500" size="sm">
            <User size={16} />
          </SimpleAvatar>
          <Box>
            <Box
              bg="blue.500"
              color="white"
              px={4}
              py={2.5}
              borderRadius="xl"
              roundedTopRight="sm"
              boxShadow="sm"
            >
              <Text
                fontSize="sm"
                whiteSpace="pre-wrap"
                wordBreak="break-word"
              >
                {message.content}
              </Text>
            </Box>
            <Flex
              justify="flex-end"
              alignItems="center"
              gap={2}
              mt={1}
              mr={1}
            >
              <Text fontSize="xs" color="gray.400">
                {formatTimestamp(message.timestamp)}
              </Text>
              <SimpleTooltip label={hasCopied ? '已复制' : '复制'}>
                <IconButton
                  aria-label="复制消息"
                  size="xs"
                  variant="ghost"
                  icon={hasCopied ? <Check size={12} /> : <Copy size={12} />}
                  onClick={onCopy}
                  minW={6}
                  h={6}
                />
              </SimpleTooltip>
            </Flex>
          </Box>
        </Flex>
      </Box>
    </Flex>
  );
};

/**
 * AI 助手消息气泡组件（支持流式打字机效果）
 */
const AssistantMessageBubble: React.FC<{ message: AssistantMessage }> = ({
  message,
}) => {
  const { onCopy, hasCopied } = useClipboard(message.content);

  return (
    <Flex mb={4}>
      <Box maxW="80%" position="relative">
        <Flex alignItems="flex-start" gap={2}>
          <SimpleAvatar bg="purple.500" size="sm">
            <Bot size={16} />
          </SimpleAvatar>
          <Box>
            <Box
              bg="white"
              borderWidth={1}
              borderColor="gray.200"
              px={4}
              py={2.5}
              borderRadius="xl"
              roundedTopLeft="sm"
              boxShadow="sm"
              position="relative"
            >
              <Text
                fontSize="sm"
                whiteSpace="pre-wrap"
                wordBreak="break-word"
                lineHeight={1.7}
                color="gray.800"
              >
                {message.content}
                {/* 流式状态闪烁光标 */}
                {message.isStreaming && (
                  <chakra.span
                    display="inline-block"
                    w={2}
                    h={4}
                    bg="purple.500"
                    ml={1}
                    sx={{
                      animation: 'cursor-blink 1s infinite',
                      '@keyframes cursor-blink': {
                        '0%, 100%': { opacity: 1 },
                        '50%': { opacity: 0 },
                      },
                    }}
                  />
                )}
              </Text>
            </Box>
            <Flex alignItems="center" gap={2} mt={1} ml={1}>
              {message.isStreaming && (
                <Badge size="sm" colorPalette="purple" variant="surface">
                  <Spinner size="xs" mr={1} />
                  生成中
                </Badge>
              )}
              <Text fontSize="xs" color="gray.400">
                {formatTimestamp(message.timestamp)}
              </Text>
              {!message.isStreaming && (
                <SimpleTooltip label={hasCopied ? '已复制' : '复制'}>
                  <IconButton
                    aria-label="复制消息"
                    size="xs"
                    variant="ghost"
                    icon={
                      hasCopied ? <Check size={12} /> : <Copy size={12} />
                    }
                    onClick={onCopy}
                    minW={6}
                    h={6}
                  />
                </SimpleTooltip>
              )}
            </Flex>
          </Box>
        </Flex>
      </Box>
    </Flex>
  );
};

/**
 * 工具执行状态可视化组件
 *
 * 根据状态展示不同颜色、图标和展开/折叠面板
 */
const ToolMessageCard: React.FC<{ message: ToolMessage }> = ({ message }) => {
  const [isExpanded, setIsExpanded] = useState(message.isExpanded ?? false);

  const statusConfig: Record<
    ToolExecutionStatus,
    {
      label: string;
      colorPalette: string;
      bg: string;
      borderColor: string;
    }
  > = {
    running: {
      label: '执行中',
      colorPalette: 'blue',
      bg: 'blue.50',
      borderColor: 'blue.200',
    },
    success: {
      label: '成功',
      colorPalette: 'green',
      bg: 'green.50',
      borderColor: 'green.200',
    },
    error: {
      label: '失败',
      colorPalette: 'red',
      bg: 'red.50',
      borderColor: 'red.200',
    },
  };

  const config = statusConfig[message.status];

  // 运行中状态时，Loader2 图标旋转动画
  const statusIcon =
    message.status === 'running' ? (
      <Box
        as="span"
        display="inline-flex"
        color="blue.600"
        sx={{
          animation: 'spin 1s linear infinite',
          '@keyframes spin': {
            '0%': { transform: 'rotate(0deg)' },
            '100%': { transform: 'rotate(360deg)' },
          },
        }}
      >
        <Loader2 size={14} />
      </Box>
    ) : message.status === 'success' ? (
      <Box as="span" display="inline-flex" color="green.600">
        <Check size={14} />
      </Box>
    ) : (
      <Box as="span" display="inline-flex" color="red.600">
        <XCircle size={14} />
      </Box>
    );

  const hasInput = message.input && Object.keys(message.input).length > 0;
  const hasResult = message.data !== undefined || message.error;

  return (
    <Flex mb={3} px={4}>
      <Box w="100%" maxW="85%">
        <Flex alignItems="flex-start" gap={2}>
          <SimpleAvatar bg="gray.200" size="xs">
            <Wrench size={12} />
          </SimpleAvatar>
          <Box flex={1}>
            {/* 工具状态卡片 */}
            <Box
              bg={config.bg}
              borderWidth={1}
              borderColor={config.borderColor}
              borderRadius="md"
              px={3}
              py={2}
            >
              <Flex alignItems="center" gap={2} wrap="wrap">
                {statusIcon}
                <Badge
                  size="sm"
                  colorPalette={config.colorPalette as 'blue' | 'green' | 'red'}
                  variant="surface"
                >
                  {message.toolName}
                </Badge>
                <Badge
                  size="sm"
                  colorPalette={config.colorPalette as 'blue' | 'green' | 'red'}
                  variant="subtle"
                >
                  {config.label}
                </Badge>
                <Text fontSize="xs" color="gray.400" ml="auto">
                  {formatTimestamp(message.timestamp)}
                </Text>
              </Flex>

              {/* 工具输入参数（折叠面板） */}
              {hasInput && (
                <Box mt={2}>
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={() => setIsExpanded(!isExpanded)}
                    rightIcon={
                      isExpanded ? (
                        <ChevronUp size={12} />
                      ) : (
                        <ChevronDown size={12} />
                      )
                    }
                    color="gray.500"
                    px={1}
                    h={6}
                  >
                    输入参数
                  </Button>
                  <SimpleCollapse in={isExpanded} animateOpacity>
                    <Box
                      mt={1}
                      bg="white"
                      borderRadius="sm"
                      p={2}
                      fontSize="xs"
                      fontFamily="mono"
                      color="gray.600"
                      maxH={40}
                      overflowY="auto"
                      whiteSpace="pre-wrap"
                      wordBreak="break-word"
                      borderWidth={1}
                      borderColor="gray.100"
                    >
                      {formatToolData(message.input)}
                    </Box>
                  </SimpleCollapse>
                </Box>
              )}
            </Box>

            {/* 工具执行结果/错误详情（折叠面板） */}
            {hasResult && (
              <Box mt={1}>
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => setIsExpanded(!isExpanded)}
                  rightIcon={
                    isExpanded ? (
                      <ChevronUp size={12} />
                    ) : (
                      <ChevronDown size={12} />
                    )
                  }
                  color="gray.500"
                  px={1}
                  h={6}
                >
                  {message.error ? '错误详情' : '执行结果'}
                </Button>
                <SimpleCollapse in={isExpanded} animateOpacity>
                  <Box
                    mt={1}
                    bg={message.error ? 'red.50' : 'white'}
                    borderRadius="sm"
                    p={2}
                    fontSize="xs"
                    fontFamily="mono"
                    color={message.error ? 'red.600' : 'gray.600'}
                    maxH={40}
                    overflowY="auto"
                    whiteSpace="pre-wrap"
                    wordBreak="break-word"
                    borderWidth={1}
                    borderColor={message.error ? 'red.100' : 'gray.100'}
                  >
                    {message.error
                      ? message.error
                      : formatToolData(message.data)}
                  </Box>
                </SimpleCollapse>
              </Box>
            )}
          </Box>
        </Flex>
      </Box>
    </Flex>
  );
};

/**
 * 系统消息组件
 */
const SystemMessageCard: React.FC<{ message: SystemMessage }> = ({
  message,
}) => {
  return (
    <Flex justify="center" mb={3}>
      <Box
        bg="gray.50"
        borderWidth={1}
        borderColor="gray.200"
        borderRadius="full"
        px={3}
        py={1}
      >
        <Flex alignItems="center" gap={1.5}>
          <MessageSquare size={10} />
          <Text fontSize="xs" color="gray.500">
            {message.content}
          </Text>
        </Flex>
      </Box>
    </Flex>
  );
};

/**
 * 消息渲染调度组件：根据消息类型分发给对应子组件
 */
const MessageRenderer: React.FC<{ message: ChatMessage }> = ({ message }) => {
  switch (message.role) {
    case 'user':
      return <UserMessageBubble message={message} />;
    case 'assistant':
      return <AssistantMessageBubble message={message} />;
    case 'tool':
      return <ToolMessageCard message={message} />;
    case 'system':
      return <SystemMessageCard message={message} />;
    default:
      return null;
  }
};

// ============================================================================
// 五、主组件：AIChatInterface
// ============================================================================

/**
 * AI 对话界面主组件
 *
 * 负责：
 * - 维护消息列表状态
 * - 处理用户输入和发送
 * - 消费 AgentEvent 流式事件
 * - 管理工具执行状态
 * - 实现自动滚动、清空、复制等交互
 */
export const AIChatInterface: React.FC<AIChatInterfaceProps> = ({
  agentEngine,
  userId,
  sessionId,
  onMessageSend,
  onError,
  minHeight = '500px',
}) => {
  // 消息列表状态
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  // 用户输入状态
  const [inputValue, setInputValue] = useState('');

  // AI 是否正在处理中
  const [isProcessing, setIsProcessing] = useState(false);

  // 当前流式消息的 ID（用于实时更新同一条消息）
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(
    null,
  );

  // 活跃工具调用 Map（toolCallId -> message ID）
  const [activeToolCalls, setActiveToolCalls] = useState<Map<string, string>>(
    new Map(),
  );

  // 消息列表容器引用（用于自动滚动）
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // 自动滚动到底部
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  /**
   * 添加一条新消息
   */
  const addMessage = useCallback((message: ChatMessage) => {
    setMessages((prev) => [...prev, message]);
  }, []);

  /**
   * 更新已存在的消息（用于流式追加内容）
   */
  const updateMessage = useCallback(
    (messageId: string, updater: (msg: ChatMessage) => ChatMessage) => {
      setMessages((prev) =>
        prev.map((msg) => (msg.id === messageId ? updater(msg) : msg)),
      );
    },
    [],
  );

  /**
   * 更新工具消息状态
   */
  const updateToolMessage = useCallback(
    (toolCallId: string, updates: Partial<ToolMessage>) => {
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.role === 'tool' && msg.toolCallId === toolCallId) {
            return { ...msg, ...updates } as ToolMessage;
          }
          return msg;
        }),
      );
    },
    [],
  );

  /**
   * 处理用户发送消息
   *
   * 流程：
   * 1. 校验输入
   * 2. 创建用户消息并添加到列表
   * 3. 调用 agentEngine.submitUserInput() 获取流式事件
   * 4. 消费事件并实时更新 UI
   */
  const handleSendMessage = useCallback(async () => {
    const trimmedInput = inputValue.trim();
    if (!trimmedInput || isProcessing) return;

    // 清空输入框
    setInputValue('');

    // 创建用户消息
    const userMessage: UserMessage = {
      id: generateMessageId(),
      role: 'user',
      content: trimmedInput,
      timestamp: new Date(),
    };

    addMessage(userMessage);
    setIsProcessing(true);

    // 回调通知
    onMessageSend?.(userMessage);

    try {
      // 调用 Agent 引擎获取流式事件
      const eventGenerator = agentEngine.submitUserInput(trimmedInput);

      // 用于累积 AI 文本回复内容
      let assistantContent = '';
      let currentAssistantId: string | null = null;

      // 记录本次请求新建的 toolCallId 集合
      const thisRoundToolCalls = new Set<string>();

      // 迭代消费事件
      for await (const event of eventGenerator) {
        switch (event.type) {
          case 'token': {
            // 流式 token：追加到当前助手消息
            assistantContent += event.content;

            // 如果还没有助手消息 ID，创建一条
            if (!currentAssistantId) {
              currentAssistantId = generateMessageId();
              setStreamingMessageId(currentAssistantId);
              addMessage({
                id: currentAssistantId,
                role: 'assistant',
                content: assistantContent,
                timestamp: new Date(),
                isStreaming: true,
              });
            } else {
              // 更新已存在消息的内容
              updateMessage(currentAssistantId, (msg) => {
                if (msg.role === 'assistant') {
                  return { ...msg, content: assistantContent };
                }
                return msg;
              });
            }
            break;
          }

          case 'tool_start': {
            // 工具开始执行
            const toolMsgId = generateMessageId();
            thisRoundToolCalls.add(event.toolCallId);

            const toolMessage: ToolMessage = {
              id: toolMsgId,
              role: 'tool',
              toolName: event.toolName,
              toolCallId: event.toolCallId,
              status: 'running',
              input: event.input,
              timestamp: new Date(),
            };

            addMessage(toolMessage);

            // 注册活跃工具调用
            setActiveToolCalls((prev) => {
              const next = new Map(prev);
              next.set(event.toolCallId, toolMsgId);
              return next;
            });
            break;
          }

          case 'tool_result': {
            // 工具执行完成
            updateToolMessage(event.toolCallId, {
              status: event.success ? 'success' : 'error',
              data: event.data,
              error: event.error,
            });

            // 移除活跃工具调用
            setActiveToolCalls((prev) => {
              const next = new Map(prev);
              next.delete(event.toolCallId);
              return next;
            });
            break;
          }

          case 'system_init': {
            // 系统初始化通知
            addMessage({
              id: generateMessageId(),
              role: 'system',
              content: event.info,
              timestamp: new Date(),
            });
            break;
          }

          case 'compression': {
            // 上下文压缩通知
            addMessage({
              id: generateMessageId(),
              role: 'system',
              content: `上下文已压缩（策略: ${event.strategy}，释放 ${event.tokensFreed} tokens）`,
              timestamp: new Date(),
            });
            break;
          }

          case 'error': {
            // 错误事件
            addMessage({
              id: generateMessageId(),
              role: 'system',
              content: event.recoverable
                ? `[可恢复错误] ${event.message}`
                : `[错误] ${event.message}`,
              timestamp: new Date(),
            });
            break;
          }

          case 'complete': {
            // 完成事件：标记助手消息为非流式
            if (currentAssistantId) {
              updateMessage(currentAssistantId, (msg) => {
                if (msg.role === 'assistant') {
                  return { ...msg, isStreaming: false };
                }
                return msg;
              });
              setStreamingMessageId(null);
            }

            // 如果 AI 只调用了工具没有文本回复，添加一条完成提示
            if (!assistantContent && event.finalMessage) {
              addMessage({
                id: generateMessageId(),
                role: 'assistant',
                content: event.finalMessage,
                timestamp: new Date(),
                isStreaming: false,
              });
            }

            // 清除所有活跃的当前轮次工具调用
            setActiveToolCalls((prev) => {
              const next = new Map(prev);
              thisRoundToolCalls.forEach((id) => next.delete(id));
              return next;
            });
            break;
          }

          default: {
            // 类型穷举校验
            const _exhaustiveCheck: never = event;
            console.warn('未知 AgentEvent 类型:', _exhaustiveCheck);
          }
        }
      }
    } catch (error) {
      // 捕获异常
      const errorMessage =
        error instanceof Error ? error : new Error(String(error));
      onError?.(errorMessage);

      addMessage({
        id: generateMessageId(),
        role: 'system',
        content: `对话异常: ${errorMessage.message}`,
        timestamp: new Date(),
      });
    } finally {
      setIsProcessing(false);
      setStreamingMessageId(null);
      // 清空活跃工具调用
      setActiveToolCalls(new Map());
    }
  }, [
    inputValue,
    isProcessing,
    agentEngine,
    onMessageSend,
    onError,
    addMessage,
    updateMessage,
    updateToolMessage,
  ]);

  /**
   * 处理输入框键盘事件
   * - Enter: 发送消息
   * - Shift+Enter: 换行
   */
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
      }
    },
    [handleSendMessage],
  );

  /**
   * 清空所有对话消息
   */
  const handleClearChat = useCallback(() => {
    setMessages([]);
    setStreamingMessageId(null);
    setActiveToolCalls(new Map());
  }, []);

  /**
   * 取消当前对话
   */
  const handleCancel = useCallback(() => {
    agentEngine.cancel?.();
    setIsProcessing(false);
    setStreamingMessageId(null);
    setActiveToolCalls(new Map());

    // 将流式消息标记为已结束
    if (streamingMessageId) {
      updateMessage(streamingMessageId, (msg) => {
        if (msg.role === 'assistant' && msg.isStreaming) {
          return { ...msg, isStreaming: false };
        }
        return msg;
      });
    }
  }, [agentEngine, streamingMessageId, updateMessage]);

  // ============================================================================
  // 渲染
  // ============================================================================

  return (
    <Box
      borderWidth={1}
      borderColor="gray.200"
      borderRadius="xl"
      bg="white"
      display="flex"
      flexDirection="column"
      overflow="hidden"
      boxShadow="md"
      minH={minHeight}
    >
      {/* ---- 顶部：标题和状态栏 ---- */}
      <Box
        bgGradient="linear(to-r, blue.500, purple.500)"
        px={4}
        py={3}
        color="white"
      >
        <Flex alignItems="center" justify="space-between">
          <Flex gap={3} alignItems="center">
            <SimpleAvatar bg="whiteAlpha.300" size="sm">
              <Bot size={18} />
            </SimpleAvatar>
            <Box>
              <Text fontSize="md" fontWeight="semibold">
                AI 智能助手
              </Text>
              <Text fontSize="xs" opacity={0.8}>
                用户: {userId} | 会话: {sessionId}
              </Text>
            </Box>
          </Flex>

          <Flex gap={2} alignItems="center">
            {/* 处理状态指示 */}
            {isProcessing ? (
              <Badge colorPalette="yellow" variant="surface">
                <Spinner size="xs" mr={1} />
                处理中
              </Badge>
            ) : (
              <Badge colorPalette="green" variant="surface">
                就绪
              </Badge>
            )}

            {/* 清空按钮 */}
            <SimpleTooltip label="清空对话">
              <IconButton
                aria-label="清空对话"
                size="sm"
                variant="ghost"
                color="white"
                _hover={{ bg: 'whiteAlpha.200' }}
                icon={<Trash2 size={16} />}
                onClick={handleClearChat}
                disabled={messages.length === 0}
              />
            </SimpleTooltip>
          </Flex>
        </Flex>
      </Box>

      <Separator />

      {/* ---- 中间：消息列表区域（可滚动） ---- */}
      <Box
        flex={1}
        overflowY="auto"
        p={4}
        bg="gray.50"
        css={{
          '&::-webkit-scrollbar': { width: '6px' },
          '&::-webkit-scrollbar-track': { background: 'transparent' },
          '&::-webkit-scrollbar-thumb': {
            background: 'var(--chakra-colors-gray-300)',
            borderRadius: 'full',
          },
        }}
      >
        {messages.length === 0 ? (
          /* 空状态 */
          <Flex
            direction="column"
            alignItems="center"
            justifyContent="center"
            h="100%"
            minH="200px"
            color="gray.400"
            gap={3}
          >
            <Bot size={48} strokeWidth={1} />
            <Text fontSize="lg" fontWeight="medium" color="gray.500">
              开始与 AI 对话
            </Text>
            <Text fontSize="sm" textAlign="center">
              输入您的问题或请求，AI 助手将为您提供帮助
            </Text>
          </Flex>
        ) : (
          <>
            {messages.map((message) => (
              <MessageRenderer key={message.id} message={message} />
            ))}
            {/* 锚点元素，用于自动滚动定位 */}
            <div ref={messagesEndRef} />
          </>
        )}
      </Box>

      <Separator />

      {/* ---- 底部：输入框和发送按钮 ---- */}
      <Box p={4} bg="white">
        {/* 输入区域 */}
        <Flex gap={3} alignItems="flex-end">
          <Textarea
            ref={textareaRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入消息... (Enter 发送, Shift+Enter 换行)"
            resize="none"
            rows={2}
            maxH="120px"
            flex={1}
            disabled={isProcessing}
            bg="gray.50"
            borderColor="gray.200"
            _focus={{
              borderColor: 'blue.400',
              boxShadow: '0 0 0 1px var(--chakra-colors-blue-400)',
            }}
            fontSize="sm"
          />

          {/* 发送按钮 / 取消按钮 */}
          {isProcessing ? (
            <Button
              colorPalette="red"
              onClick={handleCancel}
              size="md"
              minW="80px"
            >
              取消
            </Button>
          ) : (
            <Button
              colorPalette="blue"
              onClick={handleSendMessage}
              disabled={!inputValue.trim() || isProcessing}
              size="md"
              minW="80px"
            >
              <Send size={16} />
              发送
            </Button>
          )}
        </Flex>

        {/* 底部操作栏 */}
        <Flex justify="space-between" alignItems="center" mt={2}>
          <Text fontSize="xs" color="gray.400">
            {messages.length} 条消息
            {activeToolCalls.size > 0 &&
              ` | ${activeToolCalls.size} 个工具执行中`}
          </Text>

          {isProcessing && (
            <Flex gap={1} alignItems="center">
              <Spinner size="xs" color="blue.500" />
              <Text fontSize="xs" color="blue.500">
                AI 正在思考...
              </Text>
            </Flex>
          )}
        </Flex>
      </Box>
    </Box>
  );
};

export default AIChatInterface;
