import mitt from 'mitt';
import { HookEngine, HookInput, HookContext, HookEventType } from '../../../../core/hooks';

// 事件类型定义
export interface EventData {
  [key: string]: any;
}

export interface EventListener {
  (data: EventData): void;
}

/**
 * 统一事件总线管理系统
 * 基于mitt实现，提供事件的发布、订阅和取消订阅功能
 * 同时集成了 HookEngine，支持事件触发时自动执行注册的 Hook
 */
export class EventBus {
  private emitter = mitt<Record<string, EventData>>();
  private isInitialized = false;

  /**
   * 初始化事件总线
   */
  public initialize(): void {
    if (this.isInitialized) {
      return;
    }
    this.isInitialized = true;
    console.log('🔌 EventBus initialized');
  }

  /**
   * 订阅事件
   * @param event 事件名称
   * @param listener 事件监听器
   * @returns 取消订阅函数
   */
  public on(event: string, listener: EventListener): () => void {
    this.emitter.on(event, listener as any);
    return () => this.emitter.off(event, listener as any);
  }

  /**
   * 订阅事件，只触发一次
   * @param event 事件名称
   * @param listener 事件监听器
   * @returns 取消订阅函数
   */
  public once(event: string, listener: EventListener): () => void {
    this.emitter.once(event, listener as any);
    return () => this.emitter.off(event, listener as any);
  }

  /**
   * 取消订阅事件
   * @param event 事件名称
   * @param listener 事件监听器
   */
  public off(event: string, listener: EventListener): void {
    this.emitter.off(event, listener as any);
  }

  /**
   * 根据订阅ID取消订阅（ mitt不支持此功能，此处保留接口兼容 ）
   * @param subscriptionId 订阅ID
   */
  public offById(subscriptionId: string): void {
    // mitt不支持按ID取消订阅，此处仅保留接口兼容
    console.warn('offById is not supported in mitt-based EventBus');
  }

  /**
   * 发布事件
   * 同时触发 EventBus 和 HookEngine（如果事件匹配 Hook 事件类型）
   * @param event 事件名称
   * @param data 事件数据
   */
  public emit(event: string, data: EventData): void {
    // 先执行 mitt 的事件发布
    this.emitter.emit(event, data);

    // 异步触发 HookEngine（fire-and-forget 模式，不阻塞主流程）
    // 只有当事件是有效的 Hook 事件类型时才执行
    this.triggerHooks(event as HookEventType, data).catch((error) => {
      // 捕获 Hook 执行错误，但不影响主流程
      console.error('[EventBus] Hook 执行出错:', error);
    });
  }

  /**
   * 异步触发 Hook 执行
   * 用于事件触发时自动执行注册的 Hook
   *
   * @param event - 事件类型
   * @param data - 事件数据
   * @returns Promise<void>
   */
  private async triggerHooks(event: HookEventType, data: EventData): Promise<void> {
    try {
      // 构建 Hook 输入数据
      const hookInput: HookInput = {
        event: event,
        timestamp: Date.now(),
        sessionId: data.sessionId,
        userId: data.userId,
        toolName: data.toolName,
        toolInput: data.toolInput,
        toolResult: data.toolResult,
        storageKey: data.storageKey,
        data: data.data,
        aiPrompt: data.aiPrompt,
        aiResponse: data.aiResponse,
        metadata: {
          ...data.metadata,
          source: 'EventBus'
        }
      };

      // 构建 Hook 执行上下文
      const hookContext: HookContext = {
        sessionId: data.sessionId || '',
        userId: data.userId,
        workingDir: data.metadata?.workingDir,
        envVars: data.metadata?.envVars
      };

      // 获取 HookEngine 实例并执行 Hook
      const hookEngine = HookEngine.getInstance();
      const results = await hookEngine.executeHooks(event, hookInput, hookContext);

      // 记录 Hook 执行结果（调试用）
      if (results.length > 0) {
        console.log(`[EventBus] 事件 "${event}" 触发了 ${results.length} 个 Hook`);
        for (const result of results) {
          if (!result.success) {
            console.warn(`[EventBus] Hook[${result.id}] 执行失败:`, result.error);
          }
        }
      }
    } catch (error) {
      // 错误已在调用处处理，此处仅确保异常不会外泄
      console.error('[EventBus] triggerHooks 异常:', error);
    }
  }

  /**
   * 获取所有注册的事件名称
   * @returns 事件名称数组
   */
  public getEvents(): string[] {
    // mitt不直接支持获取所有事件名称，此处返回空数组
    return [];
  }

  /**
   * 获取指定事件的监听器数量
   * @param event 事件名称
   * @returns 监听器数量
   */
  public getListenerCount(event: string): number {
    // mitt不支持获取监听器数量，此处返回0
    return 0;
  }

  /**
   * 清除指定事件的所有监听器
   * @param event 事件名称
   */
  public clearListeners(event: string): void {
    // mitt不直接支持清除指定事件的所有监听器，需要重新创建emitter
    this.emitter = mitt<Record<string, EventData>>();
  }

  /**
   * 清除所有事件的监听器
   */
  public clearAllListeners(): void {
    this.emitter = mitt<Record<string, EventData>>();
  }

  /**
   * 销毁事件总线
   */
  public destroy(): void {
    this.clearAllListeners();
    this.isInitialized = false;
    console.log('🔌 EventBus destroyed');
  }
}

// 导出单例实例
export const eventBus = new EventBus();
