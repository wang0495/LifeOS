/**
 * 服务注册中心
 * 提供统一的服务注册与获取接口，解耦模块间的直接依赖
 */
class ServiceRegistry {
  constructor() {
    this.services = new Map();
    this.singletons = new Map();
  }

  /**
   * 注册服务
   * @param {string} name - 服务名称
   * @param {Function|Object} service - 服务实例或工厂函数
   * @param {Object} options - 配置选项
   */
  register(name, service, options = {}) {
    const { singleton = false, dependencies = [] } = options;
    
    if (this.services.has(name)) {
      console.warn(`服务 ${name} 已存在，将被覆盖`);
    }

    this.services.set(name, {
      factory: typeof service === 'function' ? service : () => service,
      singleton,
      dependencies,
      initialized: false
    });

    console.log(`服务 ${name} 注册成功`);
  }

  /**
   * 获取服务
   * @param {string} name - 服务名称
   * @returns {Object} 服务实例
   */
  get(name) {
    const serviceConfig = this.services.get(name);
    
    if (!serviceConfig) {
      throw new Error(`服务 ${name} 未注册`);
    }

    if (serviceConfig.singleton) {
      if (!this.singletons.has(name)) {
        const instance = this.createServiceInstance(serviceConfig);
        this.singletons.set(name, instance);
      }
      return this.singletons.get(name);
    }

    return this.createServiceInstance(serviceConfig);
  }

  /**
   * 创建服务实例
   * @param {Object} serviceConfig - 服务配置
   * @returns {Object} 服务实例
   */
  createServiceInstance(serviceConfig) {
    try {
      // 解析依赖
      const dependencies = serviceConfig.dependencies.map(dep => this.get(dep));
      
      // 创建实例
      const instance = serviceConfig.factory(...dependencies);
      serviceConfig.initialized = true;
      
      return instance;
    } catch (error) {
      console.error(`创建服务实例失败:`, error);
      throw error;
    }
  }

  /**
   * 检查服务是否已注册
   * @param {string} name - 服务名称
   * @returns {boolean}
   */
  has(name) {
    return this.services.has(name);
  }

  /**
   * 注销服务
   * @param {string} name - 服务名称
   */
  unregister(name) {
    this.services.delete(name);
    this.singletons.delete(name);
    console.log(`服务 ${name} 已注销`);
  }

  /**
   * 获取所有已注册的服务名称
   * @returns {string[]}
   */
  getServiceNames() {
    return Array.from(this.services.keys());
  }

  /**
   * 获取服务状态
   * @returns {Object}
   */
  getStatus() {
    const status = {};
    this.services.forEach((config, name) => {
      status[name] = {
        registered: true,
        initialized: config.initialized,
        singleton: config.singleton,
        dependencies: config.dependencies
      };
    });
    return status;
  }

  /**
   * 初始化所有服务
   */
  async initializeAll() {
    const serviceNames = this.getServiceNames();
    
    for (const name of serviceNames) {
      try {
        if (this.services.get(name).singleton) {
          this.get(name); // 触发单例创建
        }
        console.log(`服务 ${name} 初始化成功`);
      } catch (error) {
        console.error(`服务 ${name} 初始化失败:`, error);
      }
    }
  }

  /**
   * 清理所有服务
   */
  cleanup() {
    this.singletons.forEach((instance, name) => {
      if (instance.cleanup && typeof instance.cleanup === 'function') {
        try {
          instance.cleanup();
        } catch (error) {
          console.error(`清理服务 ${name} 失败:`, error);
        }
      }
    });
    
    this.services.clear();
    this.singletons.clear();
    console.log('所有服务已清理');
  }
}

// 创建全局服务注册中心实例
const serviceRegistry = new ServiceRegistry();

// 导出实例和类
export { ServiceRegistry, serviceRegistry };

// 为了方便使用，也提供默认导出
export default serviceRegistry;