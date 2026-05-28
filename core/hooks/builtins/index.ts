/**
 * builtins/index.ts - 内置 Hook 模块导出
 *
 * 功能说明：
 * 提供内置 Hook 的注册函数和辅助工具
 *
 * 内置 Hook 包括：
 * 1. AutoHabitTracker - 任务完成自动更新习惯打卡
 * 2. AutoDiaryRecorder - AI回答自动记录日记
 * 3. DataBackupGuard - 数据删除前自动备份
 *
 * @module core/hooks/builtins
 */

// 导出各个内置 Hook 的注册函数
export { registerAutoHabitTrackerHook } from './AutoHabitTracker';
export { registerAutoDiaryRecorderHook } from './AutoDiaryRecorder';
export { registerDataBackupGuardHook } from './DataBackupGuard';

// 导出辅助函数（用于备份管理）
export {
  getBackupById,
  getBackupsByStorageKey,
  restoreFromBackup,
  deleteBackup,
  getBackupStats
} from './DataBackupGuard';

// 内部 import 用于 registerAllBuiltinHooks
import { registerAutoHabitTrackerHook } from './AutoHabitTracker';
import { registerAutoDiaryRecorderHook } from './AutoDiaryRecorder';
import { registerDataBackupGuardHook } from './DataBackupGuard';

/**
 * 注册所有内置 Hook
 *
 * 在应用初始化时调用此函数，可以一次性注册所有内置 Hook。
 * 这些 Hook 会在相应的事件触发时自动执行。
 *
 * @example
 * // 在应用入口处调用
 * import { registerAllBuiltinHooks } from './builtins';
 *
 * // 注册所有内置 Hook
 * registerAllBuiltinHooks();
 *
 * // 或者单独注册某个 Hook
 * import { registerAutoHabitTrackerHook } from './builtins';
 * registerAutoHabitTrackerHook();
 */
export function registerAllBuiltinHooks(): void {
  // 按顺序注册各个内置 Hook
  registerAutoHabitTrackerHook();
  registerAutoDiaryRecorderHook();
  registerDataBackupGuardHook();

  console.log('[builtins] 所有内置 Hook 注册完成');
}
