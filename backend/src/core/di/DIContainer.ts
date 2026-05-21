import 'reflect-metadata';
import { container, inject, injectable, singleton } from 'tsyringe';

/**
 * 基于tsyringe的依赖注入容器
 * 直接导出tsyringe的功能，保持向后兼容性
 */

// 直接导出tsyringe的容器和装饰器
export { container, inject, injectable, singleton };

// 为了保持向后兼容性，创建一个简单的包装器
class DIContainer {
  /**
   * 注册服务
   * @param {string|Symbol|Function} token - 服务标识符
   * @param {Function|Object} implementation - 服务实现
   * @param {Object} options - 配置选项
   */
  static register(token: any, implementation: any, options: { singleton?: boolean } = {}) {
    const { singleton: isSingleton = false } = options;

    if (typeof implementation === 'function') {
      if (isSingleton) {
        container.registerSingleton(token, implementation);
      } else {
        container.register(token, { useClass: implementation });
      }
    } else {
      // 注册实例
      container.registerInstance(token, implementation);
    }

    console.log(`服务 ${String(token)} 注册成功`);
  }

  /**
   * 获取服务实例
   * @param {string|Symbol|Function} token - 服务标识符
   * @returns {Object} 服务实例
   */
  static get<T>(token: any): T {
    return container.resolve<T>(token);
  }

  /**
   * 检查服务是否已注册
   * @param {string|Symbol|Function} token - 服务标识符
   * @returns {boolean} 是否已注册
   */
  static has(token: any): boolean {
    // tsyringe没有直接的has方法，这里使用try-catch来判断
    try {
      container.resolve(token);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 注册常量值
   * @param {string|Symbol} token - 服务标识符
   * @param {any} value - 常量值
   */
  static registerValue(token: any, value: any) {
    container.registerInstance(token, value);
  }

  /**
   * 注册工厂函数
   * @param {string|Symbol|Function} token - 服务标识符
   * @param {Function} factory - 工厂函数
   */
  static registerFactory(token: any, factory: Function) {
    container.register(token, { useFactory: factory });
  }

  /**
   * 清除所有注册
   */
  static reset() {
    // tsyringe没有直接的reset方法，这里创建一个新容器
    (container as any)._reset();
    console.log('所有服务已清理');
  }

  /**
   * 获取容器实例
   * @returns {Container} tsyringe容器实例
   */
  static getContainer() {
    return container;
  }
}

// 导出默认容器实例，保持向后兼容性
export const diContainer = DIContainer;
