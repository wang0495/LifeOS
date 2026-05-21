/**
 * 模块加载器
 * 动态模块加载器，支持模块的异步加载和生命周期管理
 */
class ModuleLoader {
  constructor() {
    this.loadedModules = new Map();
    this.loadingPromises = new Map();
    this.moduleCache = new Map();
    this.loadHooks = {
      beforeLoad: [],
      afterLoad: [],
      beforeUnload: [],
      afterUnload: []
    };
  }

  /**
   * 动态加载模块
   * @param {string} name - 模块名称
   * @param {Object} options - 加载选项
   * @returns {Promise<Object>} 模块实例
   */
  async load(name, options = {}) {
    const { 
      forceReload = false, 
      cache = true, 
      timeout = 30000,
      dependencies = []
    } = options;

    // 检查是否已加载且不需要强制重载
    if (this.loadedModules.has(name) && !forceReload) {
      console.log(`[ModuleLoader] 模块 ${name} 已加载，使用缓存`);
      return this.loadedModules.get(name);
    }

    // 检查是否正在加载
    if (this.loadingPromises.has(name)) {
      console.log(`[ModuleLoader] 模块 ${name} 正在加载中，返回现有Promise`);
      return this.loadingPromises.get(name);
    }

    // 创建加载Promise
    const loadPromise = this.doLoad(name, { cache, timeout, dependencies });
    this.loadingPromises.set(name, loadPromise);

    try {
      const module = await loadPromise;
      this.loadedModules.set(name, module);
      this.loadingPromises.delete(name);
      
      console.log(`[ModuleLoader] 模块 ${name} 加载成功`);
      return module;
    } catch (error) {
      this.loadingPromises.delete(name);
      console.error(`[ModuleLoader] 模块 ${name} 加载失败:`, error);
      throw error;
    }
  }

  /**
   * 执行模块加载
   * @param {string} name - 模块名称
   * @param {Object} options - 加载选项
   * @returns {Promise<Object>} 模块实例
   */
  async doLoad(name, options) {
    const { cache, timeout, dependencies } = options;

    try {
      // 执行加载前钩子
      await this.executeHooks('beforeLoad', { name, options });

      // 首先加载依赖模块
      const loadedDependencies = {};
      for (const dep of dependencies) {
        loadedDependencies[dep] = await this.load(dep);
      }

      // 检查缓存
      if (cache && this.moduleCache.has(name)) {
        return this.moduleCache.get(name);
      }

      // 动态导入模块
      const module = await this.importModule(name, { timeout });
      
      // 缓存模块
      if (cache) {
        this.moduleCache.set(name, module);
      }

      // 执行加载后钩子
      await this.executeHooks('afterLoad', { name, module, options });

      return module;
    } catch (error) {
      throw new Error(`加载模块 ${name} 失败: ${error.message}`);
    }
  }

  /**
   * 动态导入模块
   * @param {string} name - 模块名称或路径
   * @param {Object} options - 导入选项
   * @returns {Promise<Object>} 模块实例
   */
  async importModule(name, options) {
    const { timeout } = options;

    // 创建超时Promise
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error(`模块导入超时: ${name}`));
      }, timeout);
    });

    try {
      // 根据名称构建导入路径
      const importPath = this.resolveImportPath(name);
      
      // 并行执行导入和超时检查
      const modulePromise = import(importPath);
      const module = await Promise.race([modulePromise, timeoutPromise]);

      return module.default || module;
    } catch (error) {
      if (error.message.includes('timeout')) {
        throw error;
      }
      
      // 尝试备用导入路径
      try {
        const fallbackPath = this.resolveFallbackPath(name);
        const module = await import(fallbackPath);
        return module.default || module;
      } catch (fallbackError) {
        throw new Error(`无法导入模块 ${name}: ${error.message}`);
      }
    }
  }

  /**
   * 解析导入路径
   * @param {string} name - 模块名称
   * @returns {string} 导入路径
   */
  resolveImportPath(name) {
    // 如果已经是路径，直接返回
    if (name.startsWith('./') || name.startsWith('../') || name.startsWith('/')) {
      return name;
    }

    // 根据模块名称构建路径
    const modulePaths = [
      `../features/${name}/index.js`,
      `../features/${name}/main.js`,
      `../features/${name}/${name}.js`,
      `./${name}.js`,
      `./${name}/index.js`
    ];

    // 返回第一个有效的路径
    return modulePaths[0];
  }

  /**
   * 解析备用导入路径
   * @param {string} name - 模块名称
   * @returns {string} 备用导入路径
   */
  resolveFallbackPath(name) {
    const fallbackPaths = [
      `../features/${name}/index.ts`,
      `../features/${name}/main.ts`,
      `../features/${name}/${name}.ts`,
      `./${name}.ts`,
      `./${name}/index.ts`
    ];

    return fallbackPaths[0];
  }

  /**
   * 卸载模块
   * @param {string} name - 模块名称
   * @param {Object} options - 卸载选项
   */
  async unload(name, options = {}) {
    const { force = false } = options;

    if (!this.loadedModules.has(name)) {
      console.warn(`[ModuleLoader] 模块 ${name} 未加载`);
      return;
    }

    try {
      // 执行卸载前钩子
      await this.executeHooks('beforeUnload', { name, options });

      const module = this.loadedModules.get(name);

      // 如果模块有清理方法，调用它
      if (module.cleanup && typeof module.cleanup === 'function') {
        await module.cleanup();
      }

      // 从加载列表和缓存中移除
      this.loadedModules.delete(name);
      if (!force) {
        this.moduleCache.delete(name);
      }

      // 执行卸载后钩子
      await this.executeHooks('afterUnload', { name, options });

      console.log(`[ModuleLoader] 模块 ${name} 卸载成功`);
    } catch (error) {
      console.error(`[ModuleLoader] 模块 ${name} 卸载失败:`, error);
      throw error;
    }
  }

  /**
   * 检查模块是否已加载
   * @param {string} name - 模块名称
   * @returns {boolean}
   */
  isLoaded(name) {
    return this.loadedModules.has(name);
  }

  /**
   * 获取已加载的模块
   * @param {string} name - 模块名称
   * @returns {Object|null}
   */
  getLoadedModule(name) {
    return this.loadedModules.get(name) || null;
  }

  /**
   * 获取所有已加载的模块名称
   * @returns {string[]}
   */
  getLoadedModuleNames() {
    return Array.from(this.loadedModules.keys());
  }

  /**
   * 添加加载钩子
   * @param {string} type - 钩子类型
   * @param {Function} handler - 处理函数
   */
  addHook(type, handler) {
    if (this.loadHooks[type]) {
      this.loadHooks[type].push(handler);
    } else {
      throw new Error(`未知的钩子类型: ${type}`);
    }
  }

  /**
   * 移除加载钩子
   * @param {string} type - 钩子类型
   * @param {Function} handler - 处理函数
   */
  removeHook(type, handler) {
    if (this.loadHooks[type]) {
      const index = this.loadHooks[type].indexOf(handler);
      if (index !== -1) {
        this.loadHooks[type].splice(index, 1);
      }
    }
  }

  /**
   * 执行加载钩子
   * @param {string} type - 钩子类型
   * @param {Object} context - 上下文对象
   */
  async executeHooks(type, context) {
    const handlers = this.loadHooks[type] || [];
    
    for (const handler of handlers) {
      try {
        await handler(context);
      } catch (error) {
        console.error(`[ModuleLoader] 钩子 ${type} 执行失败:`, error);
      }
    }
  }

  /**
   * 预加载模块
   * @param {string[]} moduleNames - 模块名称数组
   */
  async preload(moduleNames) {
    const results = {};
    
    for (const name of moduleNames) {
      try {
        results[name] = await this.load(name);
      } catch (error) {
        console.error(`[ModuleLoader] 预加载模块 ${name} 失败:`, error);
        results[name] = null;
      }
    }

    return results;
  }

  /**
   * 清理模块缓存
   */
  clearCache() {
    this.moduleCache.clear();
    console.log('[ModuleLoader] 模块缓存已清理');
  }

  /**
   * 获取加载统计信息
   * @returns {Object}
   */
  getStats() {
    return {
      loadedCount: this.loadedModules.size,
      cachedCount: this.moduleCache.size,
      loadingCount: this.loadingPromises.size,
      loadedModules: this.getLoadedModuleNames()
    };
  }

  /**
   * 清理所有资源
   */
  async cleanup() {
    const moduleNames = this.getLoadedModuleNames();
    
    for (const name of moduleNames) {
      try {
        await this.unload(name, { force: true });
      } catch (error) {
        console.error(`[ModuleLoader] 清理模块 ${name} 失败:`, error);
      }
    }

    this.clearCache();
    
    // 清理钩子
    Object.keys(this.loadHooks).forEach(key => {
      this.loadHooks[key] = [];
    });

    console.log('[ModuleLoader] 模块加载器已清理');
  }
}

// 创建全局模块加载器实例
const moduleLoader = new ModuleLoader();

// 导出实例和类
export { ModuleLoader, moduleLoader };

// 为了方便使用，也提供默认导出
export default moduleLoader;