/**
 * 浏览器兼容的事件发射器实现
 * 替代 Node.js 的 events.EventEmitter
 */
export class EventEmitter {
  constructor() {
    this.events = {};
  }

  /**
   * 添加事件监听器
   */
  on(event, listener) {
    if (!this.events[event]) {
      this.events[event] = [];
    }
    this.events[event].push(listener);
    return this;
  }

  /**
   * 添加一次性事件监听器
   */
  once(event, listener) {
    const onceWrapper = (...args) => {
      this.off(event, onceWrapper);
      listener.apply(this, args);
    };
    this.on(event, onceWrapper);
    return this;
  }

  /**
   * 移除事件监听器
   */
  off(event, listenerToRemove) {
    if (!this.events[event]) return this;
    
    if (!listenerToRemove) {
      // 如果没有指定监听器，移除所有监听器
      delete this.events[event];
    } else {
      this.events[event] = this.events[event].filter(
        listener => listener !== listenerToRemove
      );
    }
    return this;
  }

  /**
   * 触发事件
   */
  emit(event, ...args) {
    if (!this.events[event]) return false;
    
    this.events[event].forEach(listener => {
      listener.apply(this, args);
    });
    return true;
  }

  /**
   * 获取事件监听器数量
   */
  listenerCount(event) {
    return this.events[event] ? this.events[event].length : 0;
  }

  /**
   * 获取所有事件名称
   */
  eventNames() {
    return Object.keys(this.events);
  }

  /**
   * 获取事件的所有监听器
   */
  listeners(event) {
    return this.events[event] ? [...this.events[event]] : [];
  }

  /**
   * 在所有监听器前添加监听器
   */
  prependListener(event, listener) {
    if (!this.events[event]) {
      this.events[event] = [];
    }
    this.events[event].unshift(listener);
    return this;
  }

  /**
   * 在所有监听器前添加一次性监听器
   */
  prependOnceListener(event, listener) {
    const onceWrapper = (...args) => {
      this.off(event, onceWrapper);
      listener.apply(this, args);
    };
    this.prependListener(event, onceWrapper);
    return this;
  }

  /**
   * 移除所有事件监听器
   */
  removeAllListeners(event) {
    if (event) {
      delete this.events[event];
    } else {
      this.events = {};
    }
    return this;
  }

  /**
   * 获取最大监听器数量
   */
  getMaxListeners() {
    return this._maxListeners || 10;
  }

  /**
   * 设置最大监听器数量
   */
  setMaxListeners(n) {
    this._maxListeners = n;
    return this;
  }
}

export default EventEmitter;