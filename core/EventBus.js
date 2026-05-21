/**
 * 事件总线
 * 实现模块间的解耦通信
 */
class EventBus {
  constructor() {
    this.events = new Map();
    this.onceEvents = new Map();
    this.wildcardHandlers = new Map();
  }

  /**
   * 订阅事件
   * @param {string} event - 事件名称
   * @param {Function} handler - 事件处理函数
   * @param {Object} options - 配置选项
   */
  on(event, handler, options = {}) {
    const { priority = 0, once = false } = options;
    
    if (!this.events.has(event)) {
      this.events.set(event, []);
    }

    const handlers = this.events.get(event);
    const handlerObj = { handler, priority, once, id: Date.now() + Math.random() };
    
    // 按优先级排序插入
    const insertIndex = handlers.findIndex(h => h.priority < priority);
    if (insertIndex === -1) {
      handlers.push(handlerObj);
    } else {
      handlers.splice(insertIndex, 0, handlerObj);
    }

    // 返回取消订阅函数
    return () => this.off(event, handler);
  }

  /**
   * 一次性订阅事件
   * @param {string} event - 事件名称
   * @param {Function} handler - 事件处理函数
   */
  once(event, handler) {
    return this.on(event, handler, { once: true });
  }

  /**
   * 取消订阅事件
   * @param {string} event - 事件名称
   * @param {Function} handler - 事件处理函数
   */
  off(event, handler) {
    if (this.events.has(event)) {
      const handlers = this.events.get(event);
      const index = handlers.findIndex(h => h.handler === handler);
      if (index !== -1) {
        handlers.splice(index, 1);
      }
      
      if (handlers.length === 0) {
        this.events.delete(event);
      }
    }
  }

  /**
   * 发布事件
   * @param {string} event - 事件名称
   * @param {...any} args - 事件参数
   */
  emit(event, ...args) {
    console.log(`[EventBus] 发布事件: ${event}`, args);
    
    // 处理通配符事件
    this.wildcardHandlers.forEach((handlers, pattern) => {
      if (this.matchWildcard(event, pattern)) {
        handlers.forEach(handlerObj => {
          try {
            handlerObj.handler(event, ...args);
            if (handlerObj.once) {
              this.removeWildcardHandler(pattern, handlerObj.handler);
            }
          } catch (error) {
            console.error(`[EventBus] 通配符事件处理失败: ${pattern}`, error);
          }
        });
      }
    });

    // 处理普通事件
    if (this.events.has(event)) {
      const handlers = [...this.events.get(event)]; // 复制数组避免修改
      const toRemove = [];

      handlers.forEach(handlerObj => {
        try {
          handlerObj.handler(...args);
          if (handlerObj.once) {
            toRemove.push(handlerObj);
          }
        } catch (error) {
          console.error(`[EventBus] 事件处理失败: ${event}`, error);
        }
      });

      // 移除一次性处理函数
      toRemove.forEach(handlerObj => {
        const handlers = this.events.get(event);
        const index = handlers.findIndex(h => h.id === handlerObj.id);
        if (index !== -1) {
          handlers.splice(index, 1);
        }
      });

      if (handlers.length === 0) {
        this.events.delete(event);
      }
    }
  }

  /**
   * 订阅通配符事件
   * @param {string} pattern - 通配符模式
   * @param {Function} handler - 事件处理函数
   */
  onWildcard(pattern, handler) {
    if (!this.wildcardHandlers.has(pattern)) {
      this.wildcardHandlers.set(pattern, []);
    }
    
    const handlers = this.wildcardHandlers.get(pattern);
    const handlerObj = { handler, id: Date.now() + Math.random() };
    handlers.push(handlerObj);

    return () => this.removeWildcardHandler(pattern, handler);
  }

  /**
   * 移除通配符处理函数
   * @param {string} pattern - 通配符模式
   * @param {Function} handler - 事件处理函数
   */
  removeWildcardHandler(pattern, handler) {
    if (this.wildcardHandlers.has(pattern)) {
      const handlers = this.wildcardHandlers.get(pattern);
      const index = handlers.findIndex(h => h.handler === handler);
      if (index !== -1) {
        handlers.splice(index, 1);
      }
      
      if (handlers.length === 0) {
        this.wildcardHandlers.delete(pattern);
      }
    }
  }

  /**
   * 匹配通配符模式
   * @param {string} event - 事件名称
   * @param {string} pattern - 通配符模式
   * @returns {boolean}
   */
  matchWildcard(event, pattern) {
    // 简单的通配符匹配：* 匹配任意字符
    const regex = new RegExp(pattern.replace(/\*/g, '.*'));
    return regex.test(event);
  }

  /**
   * 移除所有事件监听器
   * @param {string} event - 事件名称（可选）
   */
  removeAllListeners(event) {
    if (event) {
      this.events.delete(event);
    } else {
      this.events.clear();
      this.onceEvents.clear();
      this.wildcardHandlers.clear();
    }
  }

  /**
   * 获取事件监听器数量
   * @param {string} event - 事件名称（可选）
   * @returns {number}
   */
  listenerCount(event) {
    if (event) {
      return this.events.has(event) ? this.events.get(event).length : 0;
    }
    
    let count = 0;
    this.events.forEach(handlers => {
      count += handlers.length;
    });
    return count;
  }

  /**
   * 获取所有事件名称
   * @returns {string[]}
   */
  getEventNames() {
    return Array.from(this.events.keys());
  }

  /**
   * 清理资源
   */
  cleanup() {
    this.removeAllListeners();
    console.log('[EventBus] 事件总线已清理');
  }
}

// 创建全局事件总线实例
const eventBus = new EventBus();

// 导出实例和类
export { EventBus, eventBus };

// 为了方便使用，也提供默认导出
export default eventBus;