/**
 * 配置管理器
 * 基于zod实现配置验证，支持配置获取、更新、监听和导入导出
 */
import { z, ZodSchema } from 'zod';

class ConfigManager {
  private configs: Map<string, Record<string, any>>;
  private listeners: Map<string, Array<(newConfig: Record<string, any>, oldConfig: Record<string, any>) => void>>;
  private defaults: Map<string, Record<string, any>>;
  private validators: Map<string, ZodSchema>;

  constructor() {
    this.configs = new Map();
    this.listeners = new Map();
    this.defaults = new Map();
    this.validators = new Map();
  }

  /**
   * 设置默认配置
   * @param module - 模块名称
   * @param defaults - 默认配置
   * @param validator - zod验证schema
   */
  setDefaults<T extends Record<string, any>>(
    module: string,
    defaults: T,
    validator?: ZodSchema<T>
  ): void {
    this.defaults.set(module, { ...defaults });

    if (validator) {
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
   * @param module - 模块名称
   * @param key - 配置键（可选）
   * @param defaultValue - 默认值（可选）
   * @returns 配置值
   */
  get<T = any>(module: string, key?: string | null, defaultValue?: T): T {
    const moduleConfig = this.configs.get(module);

    if (!moduleConfig) {
      if (key === null || key === undefined) {
        return (this.defaults.get(module) || {}) as T;
      }
      return defaultValue as T;
    }

    if (key === null || key === undefined) {
      return moduleConfig as T;
    }

    return (moduleConfig[key] !== undefined ? moduleConfig[key] : defaultValue) as T;
  }

  /**
   * 设置配置
   * @param module - 模块名称
   * @param key - 配置键或完整配置对象
   * @param value - 配置值
   */
  set(module: string, key: string | Record<string, any>, value?: any): void {
    let newConfig: Record<string, any>;

    if (typeof key === 'object' && value === undefined) {
      // 设置整个模块配置
      newConfig = { ...key };
    } else {
      // 设置单个配置项
      const currentConfig = this.configs.get(module) || {};
      newConfig = { ...currentConfig, [key as string]: value };
    }

    // 验证配置
    const validator = this.validators.get(module);
    if (validator) {
      try {
        // 使用zod验证配置
        validator.parse(newConfig);
      } catch (error) {
        if (error instanceof z.ZodError) {
          const errorMessages = error.errors.map(err => err.message).join(', ');
          throw new Error(`模块 ${module} 配置验证失败: ${errorMessages}`);
        }
        throw new Error(`模块 ${module} 配置验证失败: ${error instanceof Error ? error.message : '未知错误'}`);
      }
    }

    const oldConfig = this.configs.get(module) || {};
    this.configs.set(module, newConfig);

    // 触发配置变更事件
    this.emitChange(module, newConfig, oldConfig);

    console.log(`[ConfigManager] 模块 ${module} 配置已更新`);
  }

  /**
   * 监听配置变更
   * @param module - 模块名称
   * @param listener - 监听器函数
   * @returns 取消监听函数
   */
  onChange(
    module: string,
    listener: (newConfig: Record<string, any>, oldConfig: Record<string, any>) => void
  ): () => void {
    if (!this.listeners.has(module)) {
      this.listeners.set(module, []);
    }

    const listeners = this.listeners.get(module)!;
    listeners.push(listener);

    // 返回取消监听函数
    return () => {
      const index = listeners.indexOf(listener);
      if (index !== -1) {
        listeners.splice(index, 1);
      }
    };
  }

  /**
   * 触发配置变更事件
   * @param module - 模块名称
   * @param newConfig - 新配置
   * @param oldConfig - 旧配置
   */
  private emitChange(module: string, newConfig: Record<string, any>, oldConfig: Record<string, any>): void {
    const listeners = this.listeners.get(module);
    if (listeners) {
      listeners.forEach((listener) => {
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
   * @param module - 模块名称
   */
  reset(module: string): void {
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
   * @returns 配置对象
   */
  export(): Record<string, Record<string, any>> {
    const exportData: Record<string, Record<string, any>> = {};
    this.configs.forEach((config, module) => {
      exportData[module] = { ...config };
    });
    return exportData;
  }

  /**
   * 导入配置
   * @param data - 配置数据
   */
  import(data: Record<string, Record<string, any>>): void {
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
   * @returns 模块名称数组
   */
  getModuleNames(): string[] {
    return Array.from(this.configs.keys());
  }

  /**
   * 检查模块是否存在
   * @param module - 模块名称
   * @returns 是否存在
   */
  hasModule(module: string): boolean {
    return this.configs.has(module);
  }

  /**
   * 获取配置摘要
   * @returns 配置摘要
   */
  getSummary(): Record<string, { keys: string[]; hasDefaults: boolean; hasValidator: boolean }> {
    const summary: Record<string, { keys: string[]; hasDefaults: boolean; hasValidator: boolean }> = {};
    this.configs.forEach((config, module) => {
      summary[module] = {
        keys: Object.keys(config),
        hasDefaults: this.defaults.has(module),
        hasValidator: this.validators.has(module),
      };
    });
    return summary;
  }

  /**
   * 清理资源
   */
  cleanup(): void {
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
