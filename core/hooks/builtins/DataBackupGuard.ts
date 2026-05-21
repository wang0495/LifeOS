/**
 * DataBackupGuard.ts - 数据删除前自动备份
 *
 * 功能说明：
 * - 监听 PreDataDelete 事件
 * - 在数据被删除之前，自动创建备份
 * - 对于重要数据，返回阻塞状态，要求用户确认后才能删除
 * - 支持自定义备份规则和重要数据标记
 *
 * 使用场景：
 * - 防止误删重要数据
 * - 数据删除前自动备份，支持恢复
 * - 重要数据删除需要用户二次确认
 *
 * @module core/hooks/builtins
 */

import { HookEngine } from '../HookEngine';
import { HookInput, HookContext, HookResult } from '../types';
import { getData, saveData } from '../../../services/storageService';

/**
 * 备份记录的数据结构
 */
interface BackupRecord {
  /** 备份 ID */
  id: string;
  /** 原始数据的存储键 */
  storageKey: string;
  /** 备份的数据内容 */
  data: any;
  /** 备份时间戳 */
  backupTime: number;
  /** 备份类型：'auto'（自动）| 'manual'（手动） */
  backupType: 'auto' | 'manual';
  /** 数据大小（字节） */
  dataSize: number;
  /** 关联的事件类型 */
  relatedEvent?: string;
  /** 用户备注 */
  notes?: string;
  /** 过期时间（毫秒），0 表示永不过期 */
  expiresAt: number;
}

/**
 * 数据备份配置
 */
interface BackupConfig {
  /** 是否启用自动备份 */
  enabled: boolean;
  /** 备份保留天数 */
  retentionDays: number;
  /** 重要数据键的前缀列表（这些数据删除时需要确认） */
  importantKeyPrefixes: string[];
  /** 需要备份的数据键前缀列表（空表示备份所有） */
  backupKeyPrefixes: string[];
  /** 是否在备份后自动清理过期备份 */
  autoCleanup: boolean;
}

/**
 * 重要数据标记配置
 */
interface ImportantDataMark {
  /** 存储键模式（支持通配符 *） */
  pattern: string;
  /** 重要级别：'high' | 'medium' | 'low' */
  importance: 'high' | 'medium' | 'low';
  /** 描述 */
  description: string;
}

/**
 * 从用户配置中获取备份设置
 *
 * @returns 备份配置
 */
async function getBackupConfig(): Promise<BackupConfig> {
  try {
    const userConfig = await getData<{ backup?: BackupConfig } | null>('userHookConfig', null);

    // 默认配置
    const defaultConfig: BackupConfig = {
      enabled: true,
      retentionDays: 30,
      importantKeyPrefixes: [
        'habits',           // 习惯数据
        'diaryEntries',    // 日记数据
        'emotionRecords',   // 情绪记录
        'tasks',            // 任务数据
        'courses',          // 课程数据
        'financial',        // 财务数据
        'user-',            // 用户数据
      ],
      backupKeyPrefixes: [],  // 空表示备份所有
      autoCleanup: true
    };

    if (userConfig?.backup) {
      return { ...defaultConfig, ...userConfig.backup };
    }

    return defaultConfig;
  } catch (error) {
    console.error('[DataBackupGuard] 获取备份配置失败:', error);
    return {
      enabled: true,
      retentionDays: 30,
      importantKeyPrefixes: ['habits', 'diaryEntries', 'emotionRecords', 'tasks'],
      backupKeyPrefixes: [],
      autoCleanup: true
    };
  }
}

/**
 * 获取重要数据标记列表
 *
 * @returns 重要数据标记配置数组
 */
async function getImportantDataMarks(): Promise<ImportantDataMark[]> {
  try {
    const userConfig = await getData<{ importantDataMarks?: ImportantDataMark[] } | null>('userHookConfig', null);
    return userConfig?.importantDataMarks || [];
  } catch (error) {
    console.error('[DataBackupGuard] 获取重要数据标记失败:', error);
    return [];
  }
}

/**
 * 生成唯一备份 ID
 *
 * @returns 备份 ID
 */
function generateBackupId(): string {
  return `backup_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 计算数据大小（字节）
 *
 * @param data - 任意数据
 * @returns 数据大小
 */
function calculateDataSize(data: any): number {
  try {
    return new Blob([JSON.stringify(data)]).size;
  } catch {
    return 0;
  }
}

/**
 * 检查数据是否需要备份
 *
 * @param storageKey - 存储键
 * @param config - 备份配置
 * @returns 是否需要备份
 */
function shouldBackup(storageKey: string, config: BackupConfig): boolean {
  // 如果备份功能未启用，不备份
  if (!config.enabled) {
    return false;
  }

  // 如果没有指定特定前缀，则备份所有
  if (config.backupKeyPrefixes.length === 0) {
    return true;
  }

  // 检查是否匹配备份前缀
  return config.backupKeyPrefixes.some(prefix => storageKey.startsWith(prefix));
}

/**
 * 检查数据是否为重要数据
 *
 * @param storageKey - 存储键
 * @param config - 备份配置
 * @param customMarks - 自定义重要数据标记
 * @returns 是否为重要数据，以及重要级别
 */
function isImportantData(
  storageKey: string,
  config: BackupConfig,
  customMarks: ImportantDataMark[]
): { important: boolean; level: 'high' | 'medium' | 'low' } {
  // 检查自定义重要数据标记
  for (const mark of customMarks) {
    // 支持简单的通配符匹配
    const pattern = mark.pattern.replace(/\*/g, '.*');
    const regex = new RegExp(`^${pattern}$`);
    if (regex.test(storageKey)) {
      return { important: true, level: mark.importance };
    }
  }

  // 检查配置中的重要数据前缀
  for (const prefix of config.importantKeyPrefixes) {
    if (storageKey.startsWith(prefix)) {
      return { important: true, level: 'medium' };
    }
  }

  return { important: false, level: 'low' };
}

/**
 * 执行数据备份
 *
 * @param storageKey - 存储键
 * @param data - 要备份的数据
 * @param relatedEvent - 关联的事件类型
 * @returns 备份记录
 */
async function backupData(
  storageKey: string,
  data: any,
  relatedEvent?: string
): Promise<BackupRecord> {
  // 获取备份配置
  const config = await getBackupConfig();

  // 计算过期时间
  const expiresAt = config.retentionDays > 0
    ? Date.now() + config.retentionDays * 24 * 60 * 60 * 1000
    : 0;  // 永不过期

  // 创建备份记录
  const backupRecord: BackupRecord = {
    id: generateBackupId(),
    storageKey,
    data,
    backupTime: Date.now(),
    backupType: 'auto',
    dataSize: calculateDataSize(data),
    relatedEvent,
    expiresAt
  };

  // 获取现有备份列表
  const backups = await getData<BackupRecord[]>('dataBackups', []);

  // 添加新备份
  backups.push(backupRecord);

  // 保存备份列表
  await saveData('dataBackups', backups);

  console.log(`[DataBackupGuard] 已备份数据 "${storageKey}"，备份ID：${backupRecord.id}`);

  return backupRecord;
}

/**
 * 清理过期备份
 *
 * @returns 被清理的备份数量
 */
async function cleanupExpiredBackups(): Promise<number> {
  const backups = await getData<BackupRecord[]>('dataBackups', []);
  const now = Date.now();

  // 过滤出未过期的备份
  const validBackups = backups.filter(backup => {
    // 永不过期的备份保留
    if (backup.expiresAt === 0) {
      return true;
    }
    // 删除已过期的备份
    return backup.expiresAt > now;
  });

  const cleanedCount = backups.length - validBackups.length;

  if (cleanedCount > 0) {
    await saveData('dataBackups', validBackups);
    console.log(`[DataBackupGuard] 已清理 ${cleanedCount} 个过期备份`);
  }

  return cleanedCount;
}

/**
 * 数据删除前自动备份处理函数
 *
 * @param input - Hook 输入数据
 * @param context - Hook 执行上下文
 * @returns Hook 执行结果
 */
async function handleDataBackupGuard(
  input: HookInput,
  context: HookContext
): Promise<HookResult> {
  const startTime = Date.now();

  try {
    // 1. 获取配置
    const config = await getBackupConfig();
    const customMarks = await getImportantDataMarks();

    // 2. 从 input 中提取删除操作的信息
    const storageKey = input.storageKey || '';
    const data = input.data;

    // 如果没有存储键或数据，无法处理
    if (!storageKey) {
      return {
        id: 'data-backup-guard',
        success: true,
        output: null,
        executionTime: Date.now() - startTime
      };
    }

    // 3. 检查是否需要备份
    if (!shouldBackup(storageKey, config)) {
      return {
        id: 'data-backup-guard',
        success: true,
        output: { backedUp: false, reason: 'not_configured_for_backup' },
        executionTime: Date.now() - startTime
      };
    }

    // 4. 执行数据备份
    const backupRecord = await backupData(storageKey, data, input.event);

    // 5. 自动清理过期备份（如果启用）
    if (config.autoCleanup) {
      // 异步执行，不阻塞主流程
      cleanupExpiredBackups().catch(err => {
        console.error('[DataBackupGuard] 清理过期备份失败:', err);
      });
    }

    // 6. 检查是否为重要数据
    const { important, level } = isImportantData(storageKey, config, customMarks);

    // 7. 如果是重要数据，返回阻塞状态
    if (important) {
      return {
        id: 'data-backup-guard',
        success: false,  // 标记为失败以触发阻塞
        blocked: true,
        blockingReason: `即将删除重要数据 "${storageKey}"（重要级别：${level}），系统已自动创建备份 ${backupRecord.id}。如需恢复数据，请联系管理员。`,
        output: {
          backupId: backupRecord.id,
          backupTime: backupRecord.backupTime,
          dataSize: backupRecord.dataSize,
          importance: level,
          expiresAt: backupRecord.expiresAt
        },
        executionTime: Date.now() - startTime
      };
    }

    // 非重要数据，正常执行删除（但已备份）
    return {
      id: 'data-backup-guard',
      success: true,
      output: {
        backedUp: true,
        backupId: backupRecord.id,
        backupTime: backupRecord.backupTime,
        dataSize: backupRecord.dataSize
      },
      executionTime: Date.now() - startTime
    };
  } catch (error) {
    console.error('[DataBackupGuard] 数据备份守护失败:', error);

    return {
      id: 'data-backup-guard',
      success: false,
      error: error instanceof Error ? error.message : String(error),
      executionTime: Date.now() - startTime
    };
  }
}

/**
 * 注册数据删除前自动备份的 Hook
 *
 * 调用此函数将注册一个监听 PreDataDelete 事件的回调 Hook。
 * 在数据被删除之前，系统会自动创建备份。
 * 对于重要数据，Hook 会返回阻塞状态，需要用户确认后才能删除。
 *
 * @example
 * // 在应用初始化时调用
 * import { registerDataBackupGuardHook } from './builtins/DataBackupGuard';
 * registerDataBackupGuardHook();
 */
export function registerDataBackupGuardHook(): void {
  const engine = HookEngine.getInstance();

  // 注册回调 Hook，监听 PreDataDelete 事件
  // 使用 '*' 作为 matcher，匹配所有删除操作
  engine.registerCallbackHook(
    'PreDataDelete',  // 事件类型：数据删除前
    '*',             // 匹配器：匹配所有
    handleDataBackupGuard
  );

  console.log('[DataBackupGuard] 数据删除前自动备份 Hook 已注册');
}

// ============================================================================
// 辅助函数：用于管理和恢复备份
// ============================================================================

/**
 * 根据备份 ID 获取备份记录
 *
 * @param backupId - 备份 ID
 * @returns 备份记录，如果不存在则返回 null
 */
export async function getBackupById(backupId: string): Promise<BackupRecord | null> {
  const backups = await getData<BackupRecord[]>('dataBackups', []);
  return backups.find(b => b.id === backupId) || null;
}

/**
 * 根据存储键获取所有相关备份
 *
 * @param storageKey - 存储键
 * @returns 备份记录数组
 */
export async function getBackupsByStorageKey(storageKey: string): Promise<BackupRecord[]> {
  const backups = await getData<BackupRecord[]>('dataBackups', []);
  return backups.filter(b => b.storageKey === storageKey);
}

/**
 * 从备份恢复数据
 *
 * @param backupId - 备份 ID
 * @returns 是否恢复成功
 */
export async function restoreFromBackup(backupId: string): Promise<boolean> {
  try {
    const backup = await getBackupById(backupId);

    if (!backup) {
      console.error(`[DataBackupGuard] 备份 ${backupId} 不存在`);
      return false;
    }

    // 恢复数据到原始存储键
    await saveData(backup.storageKey, backup.data);

    console.log(`[DataBackupGuard] 已从备份 ${backupId} 恢复数据到 "${backup.storageKey}"`);
    return true;
  } catch (error) {
    console.error('[DataBackupGuard] 恢复备份失败:', error);
    return false;
  }
}

/**
 * 删除指定的备份
 *
 * @param backupId - 备份 ID
 * @returns 是否删除成功
 */
export async function deleteBackup(backupId: string): Promise<boolean> {
  try {
    const backups = await getData<BackupRecord[]>('dataBackups', []);
    const filteredBackups = backups.filter(b => b.id !== backupId);

    if (filteredBackups.length === backups.length) {
      return false;  // 没有找到要删除的备份
    }

    await saveData('dataBackups', filteredBackups);
    console.log(`[DataBackupGuard] 已删除备份 ${backupId}`);
    return true;
  } catch (error) {
    console.error('[DataBackupGuard] 删除备份失败:', error);
    return false;
  }
}

/**
 * 获取备份统计信息
 *
 * @returns 备份统计
 */
export async function getBackupStats(): Promise<{
  totalBackups: number;
  totalSize: number;
  oldestBackup: number | null;
  newestBackup: number | null;
  byStorageKey: Record<string, number>;
}> {
  const backups = await getData<BackupRecord[]>('dataBackups', []);

  const stats = {
    totalBackups: backups.length,
    totalSize: backups.reduce((sum, b) => sum + b.dataSize, 0),
    oldestBackup: backups.length > 0 ? Math.min(...backups.map(b => b.backupTime)) : null,
    newestBackup: backups.length > 0 ? Math.max(...backups.map(b => b.backupTime)) : null,
    byStorageKey: {} as Record<string, number>
  };

  // 按存储键统计
  for (const backup of backups) {
    stats.byStorageKey[backup.storageKey] = (stats.byStorageKey[backup.storageKey] || 0) + 1;
  }

  return stats;
}

// 默认导出注册函数
export default registerDataBackupGuardHook;
