/**
 * 配置管理器
 * 集中管理应用配置，支持配置获取、更新、监听和导入导出
 */
class ConfigManager {
  constructor() {
    this.configs = new Map();
    this.listeners = new Map();
    this.defaults = new Map();
    this.validators = new Map();
  }

  /**
   * 设置默认配置
   * @param {string} module - 模块名称
   * @param {Object} defaults - 默认配置
   * @param {Function} validator - 配置验证函数
   */
  setDefaults(module, defaults, validator = null) {
    this.defaults.set(module, { ...defaults });
    
    if (validator && typeof validator === 'function') {
      this.validators.set(module, validator);
    }

    // 如果模块配置不存在，则初始化
    if (!this.configs.has(module)) {
      this.configs.set(module, { ...defaults });
    }

    console.log(`[ConfigManager] 模块 ${module} 默认配置已设置`);
  }

  /**
   * 获取配置
   * @param {string} module - 模块名称
   * @param {string} key - 配置键（可选）
   * @param {*} defaultValue - 默认值（可选）
   * @returns {*}
   */
  get(module, key = null, defaultValue = undefined) {
    const moduleConfig = this.configs.get(module);
    
    if (!moduleConfig) {
      if (key === null) {
        return this.defaults.get(module) || {};
      }
      return defaultValue;
    }

    if (key === null) {
      return { ...moduleConfig };
    }

    return moduleConfig[key] !== undefined ? moduleConfig[key] : defaultValue;
  }

  /**
   * 设置配置
   * @param {string} module - 模块名称
   * @param {string|Object} key - 配置键或完整配置对象
   * @param {*} value - 配置值
   */
  set(module, key, value) {
    let newConfig;
    
    if (typeof key === 'object' && value === undefined) {
      // 设置整个模块配置
      newConfig = { ...key };
    } else {
      // 设置单个配置项
      const currentConfig = this.configs.get(module) || {};
      newConfig = { ...currentConfig, [key]: value };
    }

    // 验证配置
    const validator = this.validators.get(module);
    if (validator && !validator(newConfig)) {
      throw new Error(`模块 ${module} 配置验证失败`);
    }

    const oldConfig = this.configs.get(module) || {};
    this.configs.set(module, newConfig);

    // 触发配置变更事件
    this.emitChange(module, newConfig, oldConfig);

    console.log(`[ConfigManager] 模块 ${module} 配置已更新`);
  }

  /**
   * 监听配置变更
   * @param {string} module - 模块名称
   * @param {Function} listener - 监听器函数
   */
  onChange(module, listener) {
    if (!this.listeners.has(module)) {
      this.listeners.set(module, []);
    }

    this.listeners.get(module).push(listener);

    // 返回取消监听函数
    return () => {
      const listeners = this.listeners.get(module);
      if (listeners) {
        const index = listeners.indexOf(listener);
        if (index !== -1) {
          listeners.splice(index, 1);
        }
      }
    };
  }

  /**
   * 触发配置变更事件
   * @param {string} module - 模块名称
   * @param {Object} newConfig - 新配置
   * @param {Object} oldConfig - 旧配置
   */
  emitChange(module, newConfig, oldConfig) {
    const listeners = this.listeners.get(module);
    if (listeners) {
      listeners.forEach(listener => {
        try {
          listener(newConfig, oldConfig);
        } catch (error) {
          console.error(`[ConfigManager] 配置变更监听器执行失败:`, error);
        }
      });
    }
  }

  /**
   * 重置配置为默认值
   * @param {string} module - 模块名称
   */
  reset(module) {
    const defaults = this.defaults.get(module);
    if (defaults) {
      const oldConfig = this.configs.get(module) || {};
      this.configs.set(module, { ...defaults });
      this.emitChange(module, { ...defaults }, oldConfig);
      console.log(`[ConfigManager] 模块 ${module} 配置已重置为默认值`);
    }
  }

  /**
   * 导出配置
   * @returns {Object}
   */
  export() {
    const exportData = {};
    this.configs.forEach((config, module) => {
      exportData[module] = { ...config };
    });
    return exportData;
  }

  /**
   * 导入配置
   * @param {Object} data - 配置数据
   */
  import(data) {
    if (typeof data !== 'object' || data === null) {
      throw new Error('配置数据必须是对象');
    }

    Object.entries(data).forEach(([module, config]) => {
      if (typeof config === 'object' && config !== null) {
        this.set(module, config);
      }
    });

    console.log('[ConfigManager] 配置导入成功');
  }

  /**
   * 获取所有模块名称
   * @returns {string[]}
   */
  getModuleNames() {
    return Array.from(this.configs.keys());
  }

  /**
   * 检查模块是否存在
   * @param {string} module - 模块名称
   * @returns {boolean}
   */
  hasModule(module) {
    return this.configs.has(module);
  }

  /**
   * 获取配置摘要
   * @returns {Object}
   */
  getSummary() {
    const summary = {};
    this.configs.forEach((config, module) => {
      summary[module] = {
        keys: Object.keys(config),
        hasDefaults: this.defaults.has(module),
        hasValidator: this.validators.has(module)
      };
    });
    return summary;
  }

  /**
   * 清理资源
   */
  cleanup() {
    this.listeners.clear();
    this.configs.clear();
    this.defaults.clear();
    this.validators.clear();
    console.log('[ConfigManager] 配置管理器已清理');
  }
}

// 创建全局配置管理器实例
const configManager = new ConfigManager();

// 导出实例和类
export { ConfigManager, configManager };

// 为了方便使用，也提供默认导出
export default configManager;