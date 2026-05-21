// ============================================================================
// Hook 执行器 - 负责执行各种类型的 Hook
// ============================================================================

import { spawn, SpawnOptions } from 'child_process';
import { HookDefinition, HookInput, HookResult, HookContext } from './types';

// ============================================================================
// 类型定义
// ============================================================================

/**
 * 默认超时时间（毫秒）
 */
const DEFAULT_TIMEOUT_MS = 30000;

/**
 * 退出码含义映射
 */
const EXIT_CODE_MEANINGS: Record<number, string> = {
  0: '成功',
  1: '失败（error 字段）',
  2: '阻塞（blocked: true, blockingReason 字段）'
};

// ============================================================================
// 工具函数
// ============================================================================

/**
 * 解析 Hook 命令输出
 * @param stdout - 标准输出字符串
 * @returns 解析后的 JSON 对象
 */
export function parseHookOutput(stdout: string): any {
  if (!stdout || typeof stdout !== 'string') {
    return undefined;
  }

  const trimmed = stdout.trim();
  if (!trimmed) {
    return undefined;
  }

  try {
    return JSON.parse(trimmed);
  } catch (error) {
    // 如果不是 JSON，返回原始字符串
    return trimmed;
  }
}

/**
 * 格式化 Hook 输入为 JSON
 * @param input - Hook 输入对象
 * @returns 格式化后的对象（包含 event, input, env）
 */
export function formatHookInput(input: HookInput): {
  event: string;
  input: HookInput;
  env: Record<string, string>;
} {
  // 从 input.metadata 中提取环境变量
  const envVars = (input.metadata?.envVars as Record<string, string>) || {};

  return {
    event: input.event,
    input: input,
    env: envVars
  };
}

/**
 * 获取退出码含义
 * @param code - 退出码
 * @returns 退出码的中文含义
 */
export function getExitCodeMeaning(code: number): string {
  return EXIT_CODE_MEANINGS[code] || `未知退出码: ${code}`;
}

/**
 * 超时包装函数
 * @param promise - 原 Promise
 * @param timeoutMs - 超时时间（毫秒）
 * @param hookId - Hook ID（用于错误信息）
 * @returns 带超时的 Promise
 */
export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  hookId: string
): Promise<T> {
  return new Promise((resolve, reject) => {
    // 设置超时定时器
    const timer = setTimeout(() => {
      reject(new Error(`Hook[${hookId}] 执行超时 (${timeoutMs}ms)`));
    }, timeoutMs);

    // 监听 Promise 完成
    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

// ============================================================================
// CommandHook 执行器
// ============================================================================

/**
 * 判断是否为浏览器环境
 */
function isBrowserEnvironment(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

/**
 * 获取跨平台兼容的 shell 配置
 * @param shellType - 指定的 shell 类型
 * @returns shell 路径和参数配置
 */
function getShellConfig(shellType?: 'bash' | 'powershell' | 'cmd'): {
  shell: string;
  args: string[];
  isWindows: boolean;
} {
  const isWindows = process.platform === 'win32';

  if (!shellType) {
    // 根据平台选择默认 shell
    if (isWindows) {
      return {
        shell: 'powershell.exe',
        args: ['-NoProfile', '-Command'],
        isWindows: true
      };
    } else {
      return {
        shell: '/bin/bash',
        args: ['-c'],
        isWindows: false
      };
    }
  }

  switch (shellType) {
    case 'bash':
      return {
        shell: '/bin/bash',
        args: ['-c'],
        isWindows: false
      };
    case 'powershell':
      return {
        shell: 'powershell.exe',
        args: ['-NoProfile', '-Command'],
        isWindows: true
      };
    case 'cmd':
      return {
        shell: 'cmd.exe',
        args: ['/c'],
        isWindows: true
      };
    default:
      return {
        shell: isWindows ? 'powershell.exe' : '/bin/bash',
        args: isWindows ? ['-NoProfile', '-Command'] : ['-c'],
        isWindows
      };
  }
}

/**
 * 执行命令 Hook
 * @param hook - Hook 定义
 * @param input - Hook 输入
 * @returns Hook 执行结果
 *
 * 退出码语义：
 * - 0 = 成功
 * - 1 = 失败（error 字段）
 * - 2 = 阻塞（blocked: true, blockingReason 字段）
 */
export async function execCommandHook(
  hook: HookDefinition,
  input: HookInput
): Promise<HookResult> {
  const startTime = Date.now();
  const hookConfig = hook.config;

  // 类型检查（TypeScript 会在编译时确保，但运行时防御）
  if (hookConfig.type !== 'command') {
    throw new Error(`Hook[${hook.id}] 不是 Command 类型`);
  }

  // 浏览器环境不支持命令执行
  if (isBrowserEnvironment()) {
    return {
      id: hook.id,
      success: false,
      error: '浏览器环境不支持 Command Hook',
      executionTime: Date.now() - startTime
    };
  }

  const { command, shell, timeout = DEFAULT_TIMEOUT_MS } = hookConfig;

  // 获取 shell 配置
  const shellConfig = getShellConfig(shell);

  // 构造 spawn 选项
  const spawnOptions: SpawnOptions = {
    shell: false, // 不使用 shell 解析，使用我们指定的 shell
    windowsHide: true, // Windows 隐藏窗口
    env: {
      ...process.env,
      // 注入环境变量
      ...((input.metadata?.envVars as Record<string, string>) || {})
    }
  };

  // 如果有工作目录，添加到选项
  if (input.metadata?.workingDir) {
    spawnOptions.cwd = input.metadata.workingDir as string;
  }

  // 格式化输入数据
  const hookInputData = formatHookInput(input);
  const inputJson = JSON.stringify(hookInputData);

  return new Promise<HookResult>((resolve) => {
    let resolved = false;

    // 设置超时
    const timeoutId = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve({
          id: hook.id,
          success: false,
          error: `命令执行超时 (${timeout}ms)`,
          executionTime: Date.now() - startTime
        });
      }
    }, timeout);

    try {
      // 构建完整命令
      // PowerShell 需要特殊处理：使用 -Command 并传递 JSON
      let fullCommand: string;
      if (shellConfig.isWindows) {
        // Windows: 通过 stdin 传递 JSON
        fullCommand = inputJson;
      } else {
        // Unix: 通过 stdin 传递 JSON
        fullCommand = inputJson;
      }

      // 启动子进程
      const child = spawn(shellConfig.shell, [...shellConfig.args, command], spawnOptions);

      let stdout = '';
      let stderr = '';

      // 收集 stdout
      child.stdout?.on('data', (data) => {
        stdout += data.toString();
      });

      // 收集 stderr
      child.stderr?.on('data', (data) => {
        stderr += data.toString();
      });

      // 处理进程退出
      child.on('close', (code) => {
        if (resolved) return;
        clearTimeout(timeoutId);
        resolved = true;

        const exitCode = code ?? -1;
        const output = parseHookOutput(stdout);

        // 解析输出结果
        let success = false;
        let error: string | undefined;
        let blocked = false;
        let blockingReason: string | undefined;
        let resultOutput: any = output;

        switch (exitCode) {
          case 0:
            success = true;
            // 如果输出是对象，提取其中的字段
            if (output && typeof output === 'object') {
              if (output.ok === false) {
                success = false;
                error = output.error || '命令返回 ok: false';
              }
              if (output.blocked === true) {
                blocked = true;
                blockingReason = output.blockingReason || '命令返回 blocked: true';
              }
              // 如果有 output 字段，优先使用
              if (output.output !== undefined) {
                resultOutput = output.output;
              }
            }
            break;
          case 1:
            success = false;
            error = (output && typeof output === 'object' && output.error) || stderr || '命令执行失败';
            break;
          case 2:
            success = false;
            blocked = true;
            blockingReason = (output && typeof output === 'object' && output.blockingReason) || '命令返回阻塞信号';
            break;
          default:
            success = false;
            error = `命令异常退出，退出码: ${exitCode}`;
        }

        resolve({
          id: hook.id,
          success,
          output: resultOutput,
          error,
          blocked,
          blockingReason,
          executionTime: Date.now() - startTime
        });
      });

      // 处理进程错误
      child.on('error', (err) => {
        if (resolved) return;
        clearTimeout(timeoutId);
        resolved = true;

        resolve({
          id: hook.id,
          success: false,
          error: `命令执行错误: ${err.message}`,
          executionTime: Date.now() - startTime
        });
      });

      // 发送输入数据到 stdin
      child.stdin?.write(inputJson);
      child.stdin?.end();

    } catch (err) {
      if (resolved) return;
      clearTimeout(timeoutId);
      resolved = true;

      const error = err instanceof Error ? err.message : String(err);
      resolve({
        id: hook.id,
        success: false,
        error: `命令执行异常: ${error}`,
        executionTime: Date.now() - startTime
      });
    }
  });
}

// ============================================================================
// CallbackHook 执行器
// ============================================================================

/**
 * 执行回调 Hook
 * @param hook - Hook 定义
 * @param input - Hook 输入
 * @returns Hook 执行结果
 *
 * 特点：
 * - 直接调用 callback 函数，无序列化开销
 * - 支持快速路径（internal Hook）
 */
export async function execCallbackHook(
  hook: HookDefinition,
  input: HookInput
): Promise<HookResult> {
  const startTime = Date.now();
  const hookConfig = hook.config;

  // 类型检查
  if (hookConfig.type !== 'callback') {
    throw new Error(`Hook[${hook.id}] 不是 Callback 类型`);
  }

  const { callback, timeout = DEFAULT_TIMEOUT_MS, internal = false } = hookConfig;

  // 构建执行上下文（快速路径跳过部分字段）
  const context: HookContext = internal
    ? { sessionId: input.sessionId || '' }
    : {
        sessionId: input.sessionId || '',
        userId: input.userId,
        workingDir: input.metadata?.workingDir as string | undefined,
        envVars: input.metadata?.envVars as Record<string, string> | undefined
      };

  // 创建带超时的 Promise
  const executePromise = callback(input, context);

  return withTimeout(executePromise, timeout, hook.id)
    .then((result) => {
      // 确保结果包含必要字段
      return {
        id: hook.id,
        success: result.success !== false,
        output: result.output,
        error: result.error,
        blocked: result.blocked,
        blockingReason: result.blockingReason,
        executionTime: Date.now() - startTime
      };
    })
    .catch((error) => {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        id: hook.id,
        success: false,
        error: errorMessage,
        executionTime: Date.now() - startTime
      };
    });
}

// ============================================================================
// PromptHook 执行器（预留接口）
// ============================================================================

/**
 * 执行提示词 Hook
 * @param hook - Hook 定义
 * @param input - Hook 输入
 * @returns Hook 执行结果
 *
 * 功能：
 * - 调用 AIModelManager 进行单轮对话
 * - 验证 LLM 返回 {ok: boolean, reason?: string}
 * - 支持超时控制
 *
 * 注意：此为预留接口，实际使用需要注入 AIModelManager 实例
 */
export async function execPromptHook(
  hook: HookDefinition,
  input: HookInput
): Promise<HookResult> {
  const startTime = Date.now();
  const hookConfig = hook.config;

  // 类型检查
  if (hookConfig.type !== 'prompt') {
    throw new Error(`Hook[${hook.id}] 不是 Prompt 类型`);
  }

  const { prompt, model, timeout = DEFAULT_TIMEOUT_MS } = hookConfig;

  // 预留：需要从外部注入 AIModelManager
  // const aiManager = getAIModelManager();
  const aiManager = null;

  if (!aiManager) {
    return {
      id: hook.id,
      success: false,
      error: 'AIModelManager 未初始化，请先注入实例',
      executionTime: Date.now() - startTime
    };
  }

  // 构建提示词上下文
  const promptContext = `
当前事件: ${input.event}
时间戳: ${new Date(input.timestamp).toISOString()}

工具信息:
- 工具名称: ${input.toolName || 'N/A'}
- 工具输入: ${JSON.stringify(input.toolInput || {})}
- 工具结果: ${JSON.stringify(input.toolResult || {})}

用户信息:
- Session ID: ${input.sessionId || 'N/A'}
- User ID: ${input.userId || 'N/A'}

自定义数据:
${JSON.stringify(input.data || {})}

---
${prompt}
`.trim();

  // 创建带超时的对话 Promise
  const chatPromise = aiManager.chat({
    prompt: promptContext,
    model: model,
    temperature: 0
  });

  return withTimeout(chatPromise, timeout, hook.id)
    .then((response) => {
      // 验证返回格式
      let parsed: { ok: boolean; reason?: string };

      if (typeof response === 'string') {
        try {
          parsed = JSON.parse(response);
        } catch {
          return {
            id: hook.id,
            success: false,
            error: `LLM 返回格式无效（非 JSON）: ${response.substring(0, 100)}`,
            executionTime: Date.now() - startTime
          };
        }
      } else if (typeof response === 'object' && response !== null) {
        parsed = response as { ok: boolean; reason?: string };
      } else {
        return {
          id: hook.id,
          success: false,
          error: `LLM 返回类型无效: ${typeof response}`,
          executionTime: Date.now() - startTime
        };
      }

      // 验证必需字段
      if (typeof parsed.ok !== 'boolean') {
        return {
          id: hook.id,
          success: false,
          error: `LLM 返回缺少 ok 字段: ${JSON.stringify(parsed)}`,
          executionTime: Date.now() - startTime
        };
      }

      return {
        id: hook.id,
        success: parsed.ok,
        output: parsed,
        error: parsed.reason,
        blocked: !parsed.ok && !!parsed.reason,
        blockingReason: parsed.reason,
        executionTime: Date.now() - startTime
      };
    })
    .catch((error) => {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        id: hook.id,
        success: false,
        error: `LLM 调用失败: ${errorMessage}`,
        executionTime: Date.now() - startTime
      };
    });
}

// ============================================================================
// AgentHook 执行器（预留接口）
// ============================================================================

/**
 * 执行 Agent Hook
 * @param hook - Hook 定义
 * @param input - Hook 输入
 * @returns Hook 执行结果
 *
 * 功能：
 * - 调用 SOPAgentEngine 进行多轮 Agent Loop
 * - 强制结构化输出
 * - 支持超时控制
 *
 * 注意：此为预留接口，实际使用需要注入 SOPAgentEngine 实例
 */
export async function execAgentHook(
  hook: HookDefinition,
  input: HookInput
): Promise<HookResult> {
  const startTime = Date.now();
  const hookConfig = hook.config;

  // 类型检查
  if (hookConfig.type !== 'agent') {
    throw new Error(`Hook[${hook.id}] 不是 Agent 类型`);
  }

  const { prompt, model, timeout = DEFAULT_TIMEOUT_MS } = hookConfig;

  // 预留：需要从外部注入 SOPAgentEngine
  // const agentEngine = getSOPAgentEngine();
  const agentEngine = null;

  if (!agentEngine) {
    return {
      id: hook.id,
      success: false,
      error: 'SOPAgentEngine 未初始化，请先注入实例',
      executionTime: Date.now() - startTime
    };
  }

  // 构建 Agent 任务上下文
  const agentContext = {
    event: input.event,
    timestamp: input.timestamp,
    sessionId: input.sessionId,
    userId: input.userId,
    toolName: input.toolName,
    toolInput: input.toolInput,
    toolResult: input.toolResult,
    storageKey: input.storageKey,
    data: input.data,
    aiPrompt: input.aiPrompt,
    aiResponse: input.aiResponse,
    metadata: input.metadata
  };

  // 构建 Agent 任务
  const agentTask = {
    instruction: prompt,
    context: agentContext,
    model: model,
    // 强制结构化输出
    outputSchema: {
      ok: 'boolean',
      reason: 'string (optional)',
      action: 'string (optional)',
      data: 'any (optional)'
    }
  };

  // 创建带超时的 Agent 执行 Promise
  const agentPromise = agentEngine.execute(agentTask);

  return withTimeout(agentPromise, timeout, hook.id)
    .then((result) => {
      // 验证结构化输出
      if (!result || typeof result !== 'object') {
        return {
          id: hook.id,
          success: false,
          error: `Agent 返回格式无效: ${typeof result}`,
          executionTime: Date.now() - startTime
        };
      }

      const { ok, reason, action, data } = result as any;

      // 验证必需字段
      if (typeof ok !== 'boolean') {
        return {
          id: hook.id,
          success: false,
          error: `Agent 返回缺少 ok 字段: ${JSON.stringify(result)}`,
          executionTime: Date.now() - startTime
        };
      }

      return {
        id: hook.id,
        success: ok,
        output: { ok, reason, action, data },
        error: reason,
        blocked: !ok && !!reason,
        blockingReason: reason,
        executionTime: Date.now() - startTime
      };
    })
    .catch((error) => {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        id: hook.id,
        success: false,
        error: `Agent 执行失败: ${errorMessage}`,
        executionTime: Date.now() - startTime
      };
    });
}

// ============================================================================
// 统一执行入口
// ============================================================================

/**
 * 根据 Hook 类型分发执行
 * @param hook - Hook 定义
 * @param input - Hook 输入
 * @returns Hook 执行结果
 */
export async function execHook(
  hook: HookDefinition,
  input: HookInput
): Promise<HookResult> {
  // 检查 Hook 是否启用
  if (hook.enabled === false) {
    return {
      id: hook.id,
      success: true,
      output: undefined,
      executionTime: 0
    };
  }

  // 根据类型分发执行
  switch (hook.config.type) {
    case 'command':
      return execCommandHook(hook, input);
    case 'callback':
      return execCallbackHook(hook, input);
    case 'prompt':
      return execPromptHook(hook, input);
    case 'agent':
      return execAgentHook(hook, input);
    default:
      return {
        id: hook.id,
        success: false,
        error: `未知的 Hook 类型: ${(hook.config as any).type}`,
        executionTime: 0
      };
  }
}

// ============================================================================
// 导出所有执行器和工具函数
// ============================================================================

export {
  // 主执行器
  execCommandHook,
  execCallbackHook,
  execPromptHook,
  execAgentHook,
  execHook,

  // 工具函数
  parseHookOutput,
  formatHookInput,
  getExitCodeMeaning,
  withTimeout
};
