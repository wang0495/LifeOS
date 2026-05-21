/**
 * 数据迁移器
 * 负责处理应用程序版本升级时的数据迁移
 */

/**
 * 迁移记录接口
 */
export interface MigrationRecord {
  version: string;
  appliedAt: Date;
  success: boolean;
  details?: string;
}

/**
 * 迁移器配置接口
 */
export interface MigratorConfig {
  migrations: Array<{
    version: string;
    migrate: (data: any) => Promise<any>;
  }>;
  storageKey?: string;
}

/**
 * 数据迁移器类
 */
export class Migrator {
  private config: MigratorConfig;
  private appliedMigrations: Set<string> = new Set();

  /**
   * 创建迁移器实例
   * @param config 迁移器配置
   */
  constructor(config: MigratorConfig) {
    this.config = {
      storageKey: 'migrations',
      ...config,
    };
  }

  /**
   * 执行数据迁移
   * @param data 需要迁移的数据
   * @param currentVersion 当前应用版本
   * @returns 迁移后的数据
   */
  public async migrate(data: any, currentVersion: string): Promise<any> {
    let migratedData = { ...data };
    const migrationsToApply = this.config.migrations
      .filter(migration => !this.appliedMigrations.has(migration.version))
      .sort((a, b) => this.compareVersions(a.version, b.version));

    for (const migration of migrationsToApply) {
      try {
        migratedData = await migration.migrate(migratedData);
        this.appliedMigrations.add(migration.version);
        await this.saveMigrationRecord({
          version: migration.version,
          appliedAt: new Date(),
          success: true,
        });
      } catch (error) {
        console.error(`Migration to version ${migration.version} failed:`, error);
        await this.saveMigrationRecord({
          version: migration.version,
          appliedAt: new Date(),
          success: false,
          details: error instanceof Error ? error.message : 'Unknown error',
        });
        throw error;
      }
    }

    return migratedData;
  }

  /**
   * 保存迁移记录
   * @param record 迁移记录
   */
  private async saveMigrationRecord(record: MigrationRecord): Promise<void> {
    // 这里可以添加保存迁移记录的逻辑
    console.log('Migration record saved:', record);
  }

  /**
   * 比较版本号
   * @param versionA 版本号A
   * @param versionB 版本号B
   * @returns 比较结果
   */
  private compareVersions(versionA: string, versionB: string): number {
    const aParts = versionA.split('.').map(Number);
    const bParts = versionB.split('.').map(Number);

    for (let i = 0; i < Math.max(aParts.length, bParts.length); i++) {
      const a = aParts[i] || 0;
      const b = bParts[i] || 0;
      if (a > b) return 1;
      if (a < b) return -1;
    }

    return 0;
  }

  /**
   * 获取已应用的迁移版本
   * @returns 已应用的迁移版本集合
   */
  public getAppliedMigrations(): Set<string> {
    return new Set(this.appliedMigrations);
  }
}

// 导出默认迁移器实例
export const migrator = new Migrator({
  migrations: [],
});





