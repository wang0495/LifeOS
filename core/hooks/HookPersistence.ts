/**
 * HookPersistence.ts - Hook 配置持久化模块
 *
 * 功能说明：
 * - 将 Hook 配置保存到 LocalStorage
 * - 从 LocalStorage 加载 Hook 配置
 * - 验证 Hook 配置的 Schema 完整性
 * - 支持导出/导入 JSON 格式配置
 * - 支持清除所有 Hook 配置
 *
 * @module core/hooks
 */

import { HookEngine } from './HookEngine';
import { HooksConfig, HookDefinition } from './types';
import { getLocalStorageItem, setLocalStorageItem, removeLocalStorageItem } from '../../services/storageService';

/** LocalStorage 存储键名 */
const HOOKS_CONFIG_KEY = 'sop:hooks:config';

/**
 * HookPersistence 类 - Hook 配置持久化管理器
 *
 * 设计原则：
 * 1. 静态方法设计 - 无需实例化，直接通过类名调用
 * 2. 错误隔离 - 所有操作都包含错误处理，不会抛出异常
 * 3. Schema 验证 - 导入配置前进行完整性验证
 * 4. 与 HookEngine 紧耦合 - 通过 HookEngine 的导入/导出接口操作
 */
export class HookPersistence {

  // ============================================================================
  // 一、保存与加载操作
  // ============================================================================

  /**
   * 保存 Hook 配置到 LocalStorage
   *
   * 将当前 HookEngine 实例中的所有 Hook 配置序列化后存储到浏览器的 LocalStorage 中
   *
   * @returns Promise<void> - 保存操作完成（无论成功或失败）
   *
   * @example
   * ```typescript
   * await HookPersistence.saveHooksConfig();
   * ```
   */
  public static async saveHooksConfig(): Promise<void> {
    const engine = HookEngine.getInstance();
    const config = engine.exportConfig();

    try {
      // 检查是否在浏览器环境
      if (typeof localStorage !== 'undefined') {
        setLocalStorageItem(HOOKS_CONFIG_KEY, config);
      }
    } catch (error) {
      console.error('[HookPersistence] 保存 Hook 配置失败:', error);
    }
  }

  /**
   * 从 LocalStorage 加载 Hook 配置
   *
   * 从浏览器的 LocalStorage 中读取之前保存的 Hook 配置，并恢复到 HookEngine 实例
   *
   * @returns Promise<void> - 加载操作完成
   *
   * @example
   * ```typescript
   * await HookPersistence.loadHooksConfig();
   * ```
   */
  public static async loadHooksConfig(): Promise<void> {
    try {
      // 检查是否在浏览器环境
      if (typeof localStorage !== 'undefined') {
        const config = getLocalStorageItem<HooksConfig | null>(HOOKS_CONFIG_KEY, null);
        if (config) {
          const engine = HookEngine.getInstance();
          engine.importConfig(config);
        }
      }
    } catch (error) {
      console.error('[HookPersistence] 加载 Hook 配置失败:', error);
    }
  }

  // ============================================================================
  // 二、Schema 验证
  // ============================================================================

  /**
   * 验证 Hook 配置的 Schema 完整性
   *
   * 检查配置对象是否符合预期的数据结构，包括：
   * - 配置必须是对象类型
   * - 每个事件对应的值必须是数组
   * - 每个匹配器必须包含 hooks 数组
   * - 每个 Hook 必须有 id 和 config.type 字段
   *
   * @param config - 要验证的配置对象（任意类型）
   * @returns 验证结果对象，包含 valid 布尔值和 errors 错误信息数组
   *
   * @example
   * ```typescript
   * const result = HookPersistence.validateHookConfig(someConfig);
   * if (!result.valid) {
   *   console.error('配置错误:', result.errors);
   * }
   * ```
   */
  public static validateHookConfig(config: any): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // 基础类型检查
    if (!config || typeof config !== 'object') {
      errors.push('配置必须是对象');
      return { valid: false, errors };
    }

    // 遍历配置中的每个事件
    for (const [event, matchers] of Object.entries(config)) {
      // 事件对应的值必须是数组
      if (!Array.isArray(matchers)) {
        errors.push(`事件 ${event} 的匹配器必须是数组`);
        continue;
      }

      // 遍历每个匹配器
      for (const matcher of matchers) {
        // 匹配器必须包含 hooks 数组
        if (!matcher.hooks || !Array.isArray(matcher.hooks)) {
          errors.push(`事件 ${event} 的匹配器缺少 hooks 数组`);
          continue;
        }

        // 遍历每个 Hook 定义
        for (const hook of matcher.hooks) {
          // 每个 Hook 必须有 id 字段
          if (!hook.id) {
            errors.push('Hook 必须有 id 字段');
          }

          // 每个 Hook 必须有 config.type 字段
          if (!hook.config || !hook.config.type) {
            const hookId = hook.id || '未知';
            errors.push(`Hook ${hookId} 必须有 config.type 字段`);
          }
        }
      }
    }

    return { valid: errors.length === 0, errors };
  }

  // ============================================================================
  // 三、清除操作
  // ============================================================================

  /**
   * 清除所有 Hook 配置
   *
   * 执行以下操作：
   * 1. 从 LocalStorage 中删除保存的配置
   * 2. 重置 HookEngine 实例中的所有 Hook
   *
   * @returns Promise<void> - 清除操作完成
   *
   * @example
   * ```typescript
   * await HookPersistence.clearHooksConfig();
   * ```
   */
  public static async clearHooksConfig(): Promise<void> {
    try {
      // 检查是否在浏览器环境
      if (typeof localStorage !== 'undefined') {
        removeLocalStorageItem(HOOKS_CONFIG_KEY);
      }

      // 清除 HookEngine 中的所有 Hook
      const engine = HookEngine.getInstance();
      engine.clearAll();
    } catch (error) {
      console.error('[HookPersistence] 清除 Hook 配置失败:', error);
    }
  }

  // ============================================================================
  // 四、导出/导入 JSON
  // ============================================================================

  /**
   * 导出 Hook 配置为 JSON 字符串
   *
   * 将当前 HookEngine 实例中的所有 Hook 配置导出为格式化的 JSON 字符串
   *
   * @returns JSON 格式的配置文件字符串
   *
   * @example
   * ```typescript
   * const json = HookPersistence.exportToJSON();
   * console.log(json);
   * ```
   */
  public static exportToJSON(): string {
    const engine = HookEngine.getInstance();
    return JSON.stringify(engine.exportConfig(), null, 2);
  }

  /**
   * 从 JSON 字符串导入 Hook 配置
   *
   * 解析 JSON 字符串，进行 Schema 验证，如果验证通过则导入到 HookEngine 实例
   *
   * @param json - JSON 格式的配置文件字符串
   * @returns 导入结果对象，包含 success 布尔值和可选的 error 错误信息
   *
   * @example
   * ```typescript
   * const result = await HookPersistence.importFromJSON(jsonString);
   * if (!result.success) {
   *   console.error('导入失败:', result.error);
   * }
   * ```
   */
  public static async importFromJSON(json: string): Promise<{ success: boolean; error?: string }> {
    try {
      // 解析 JSON
      const config = JSON.parse(json);

      // 验证 Schema
      const validation = this.validateHookConfig(config);
      if (!validation.valid) {
        return { success: false, error: validation.errors.join('; ') };
      }

      // 导入配置到 HookEngine
      const engine = HookEngine.getInstance();
      engine.importConfig(config);

      // 保存到 LocalStorage
      await this.saveHooksConfig();

      return { success: true };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return { success: false, error: `JSON 解析失败: ${errorMessage}` };
    }
  }
}
