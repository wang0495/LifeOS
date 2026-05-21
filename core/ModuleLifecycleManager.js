/**
 * 模块生命周期管理器
 * 管理模块的初始化、激活和销毁
 */
class ModuleLifecycleManager {
  constructor() {
    this.modules = new Map();
    this.lifecycleHooks = {
      beforeInit: [],
      afterInit: [],
      beforeActivate: [],
      afterActivate: [],
      beforeDeactivate: [],
      afterDeactivate: [],
      beforeDestroy: [],
      afterDestroy: []
    };
  }

  /**
   * 注册模块
   * @param {string} name - 模块名称
   * @param {Object} module - 模块实例
   */
  register(name, module) {
    if (this.modules.has(name)) {
      console.warn(`模块 ${name} 已存在，将被覆盖`);
    }

    this.modules.set(name, {
      instance: module,
      status: 'registered',
      metadata: {
        name,
        registeredAt: new Date(),
        initializedAt: null,
        activatedAt: null,
        deactivatedAt: null,
        destroyedAt: null
      }
    });

    console.log(`[ModuleLifecycleManager] 模块 ${name} 已注册`);
  }

  /**
   * 初始化模块
   * @param {string} name - 模块名称
   */
  async initialize(name) {
    const moduleInfo = this.modules.get(name);
    
    if (!moduleInfo) {
      throw new Error(`模块 ${name} 未注册`);
    }

    if (moduleInfo.status !== 'registered') {
      throw new Error(`模块 ${name} 状态为 ${moduleInfo.status}，无法初始化`);
    }

    try {
      // 执行初始化前钩子
      await this.executeHooks('beforeInit', { name, module: moduleInfo.instance });

      // 初始化模块
      if (moduleInfo.instance.initialize && typeof moduleInfo.instance.initialize === 'function') {
        await moduleInfo.instance.initialize();
      }

      moduleInfo.status = 'initialized';
      moduleInfo.metadata.initializedAt = new Date();

      // 执行初始化后钩子
      await this.executeHooks('afterInit', { name, module: moduleInfo.instance });

      console.log(`[ModuleLifecycleManager] 模块 ${name} 初始化成功`);
      return true;
    } catch (error) {
      console.error(`[ModuleLifecycleManager] 模块 ${name} 初始化失败:`, error);
      throw error;
    }
  }

  /**
   * 激活模块
   * @param {string} name - 模块名称
   */
  async activate(name) {
    const moduleInfo = this.modules.get(name);
    
    if (!moduleInfo) {
      throw new Error(`模块 ${name} 未注册`);
    }

    if (moduleInfo.status !== 'initialized' && moduleInfo.status !== 'deactivated') {
      throw new Error(`模块 ${name} 状态为 ${moduleInfo.status}，无法激活`);
    }

    try {
      // 执行激活前钩子
      await this.executeHooks('beforeActivate', { name, module: moduleInfo.instance });

      // 激活模块
      if (moduleInfo.instance.activate && typeof moduleInfo.instance.activate === 'function') {
        await moduleInfo.instance.activate();
      }

      moduleInfo.status = 'activated';
      moduleInfo.metadata.activatedAt = new Date();
      moduleInfo.metadata.deactivatedAt = null;

      // 执行激活后钩子
      await this.executeHooks('afterActivate', { name, module: moduleInfo.instance });

      console.log(`[ModuleLifecycleManager] 模块 ${name} 激活成功`);
      return true;
    } catch (error) {
      console.error(`[ModuleLifecycleManager] 模块 ${name} 激活失败:`, error);
      throw error;
    }
  }

  /**
   * 停用模块
   * @param {string} name - 模块名称
   */
  async deactivate(name) {
    const moduleInfo = this.modules.get(name);
    
    if (!moduleInfo) {
      throw new Error(`模块 ${name} 未注册`);
    }

    if (moduleInfo.status !== 'activated') {
      throw new Error(`模块 ${name} 状态为 ${moduleInfo.status}，无法停用`);
    }

    try {
      // 执行停用前钩子
      await this.executeHooks('beforeDeactivate', { name, module: moduleInfo.instance });

      // 停用模块
      if (moduleInfo.instance.deactivate && typeof moduleInfo.instance.deactivate === 'function') {
        await moduleInfo.instance.deactivate();
      }

      moduleInfo.status = 'deactivated';
      moduleInfo.metadata.deactivatedAt = new Date();

      // 执行停用后钩子
      await this.executeHooks('afterDeactivate', { name, module: moduleInfo.instance });

      console.log(`[ModuleLifecycleManager] 模块 ${name} 停用成功`);
      return true;
    } catch (error) {
      console.error(`[ModuleLifecycleManager] 模块 ${name} 停用失败:`, error);
      throw error;
    }
  }

  /**
   * 销毁模块
   * @param {string} name - 模块名称
   */
  async destroy(name) {
    const moduleInfo = this.modules.get(name);
    
    if (!moduleInfo) {
      throw new Error(`模块 ${name} 未注册`);
    }

    try {
      // 如果模块处于激活状态，先停用
      if (moduleInfo.status === 'activated') {
        await this.deactivate(name);
      }

      // 执行销毁前钩子
      await this.executeHooks('beforeDestroy', { name, module: moduleInfo.instance });

      // 销毁模块
      if (moduleInfo.instance.destroy && typeof moduleInfo.instance.destroy === 'function') {
        await moduleInfo.instance.destroy();
      }

      moduleInfo.status = 'destroyed';
      moduleInfo.metadata.destroyedAt = new Date();

      // 执行销毁后钩子
      await this.executeHooks('afterDestroy', { name, module: moduleInfo.instance });

      // 从注册表中移除
      this.modules.delete(name);

      console.log(`[ModuleLifecycleManager] 模块 ${name} 销毁成功`);
      return true;
    } catch (error) {
      console.error(`[ModuleLifecycleManager] 模块 ${name} 销毁失败:`, error);
      throw error;
    }
  }

  /**
   * 添加生命周期钩子
   * @param {string} hook - 钩子名称
   * @param {Function} handler - 处理函数
   */
  addHook(hook, handler) {
    if (this.lifecycleHooks[hook]) {
      this.lifecycleHooks[hook].push(handler);
    } else {
      throw new Error(`未知的生命周期钩子: ${hook}`);
    }
  }

  /**
   * 移除生命周期钩子
   * @param {string} hook - 钩子名称
   * @param {Function} handler - 处理函数
   */
  removeHook(hook, handler) {
    if (this.lifecycleHooks[hook]) {
      const index = this.lifecycleHooks[hook].indexOf(handler);
      if (index !== -1) {
        this.lifecycleHooks[hook].splice(index, 1);
      }
    }
  }

  /**
   * 执行生命周期钩子
   * @param {string} hook - 钩子名称
   * @param {Object} context - 上下文对象
   */
  async executeHooks(hook, context) {
    const handlers = this.lifecycleHooks[hook] || [];
    
    for (const handler of handlers) {
      try {
        await handler(context);
      } catch (error) {
        console.error(`[ModuleLifecycleManager] 生命周期钩子 ${hook} 执行失败:`, error);
      }
    }
  }

  /**
   * 获取模块状态
   * @param {string} name - 模块名称
   * @returns {string}
   */
  getStatus(name) {
    const moduleInfo = this.modules.get(name);
    return moduleInfo ? moduleInfo.status : 'not_found';
  }

  /**
   * 获取模块信息
   * @param {string} name - 模块名称
   * @returns {Object}
   */
  getModuleInfo(name) {
    const moduleInfo = this.modules.get(name);
    return moduleInfo ? { ...moduleInfo } : null;
  }

  /**
   * 获取所有模块状态
   * @returns {Object}
   */
  getAllStatus() {
    const status = {};
    this.modules.forEach((moduleInfo, name) => {
      status[name] = {
        status: moduleInfo.status,
        metadata: { ...moduleInfo.metadata }
      };
    });
    return status;
  }

  /**
   * 批量初始化模块
   * @param {string[]} names - 模块名称数组
   */
  async initializeAll(names = null) {
    const modulesToInit = names || Array.from(this.modules.keys());
    
    for (const name of modulesToInit) {
      try {
        await this.initialize(name);
      } catch (error) {
        console.error(`[ModuleLifecycleManager] 批量初始化失败 - 模块 ${name}:`, error);
      }
    }
  }

  /**
   * 批量激活模块
   * @param {string[]} names - 模块名称数组
   */
  async activateAll(names = null) {
    const modulesToActivate = names || Array.from(this.modules.keys());
    
    for (const name of modulesToActivate) {
      try {
        await this.activate(name);
      } catch (error) {
        console.error(`[ModuleLifecycleManager] 批量激活失败 - 模块 ${name}:`, error);
      }
    }
  }

  /**
   * 清理所有模块
   */
  async cleanup() {
    const moduleNames = Array.from(this.modules.keys());
    
    for (const name of moduleNames) {
      try {
        await this.destroy(name);
      } catch (error) {
        console.error(`[ModuleLifecycleManager] 清理模块 ${name} 失败:`, error);
      }
    }

    // 清理生命周期钩子
    Object.keys(this.lifecycleHooks).forEach(hook => {
      this.lifecycleHooks[hook] = [];
    });

    console.log('[ModuleLifecycleManager] 所有模块已清理');
  }
}

// 创建全局模块生命周期管理器实例
const moduleLifecycleManager = new ModuleLifecycleManager();

// 导出实例和类
export { ModuleLifecycleManager, moduleLifecycleManager };

// 为了方便使用，也提供默认导出
export default moduleLifecycleManager;