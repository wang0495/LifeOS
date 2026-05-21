import path from 'path';
import fs from 'fs';

let Database: any;

interface StorageData {
  [key: string]: any;
}

class FileStorageService {
  private db: any;
  private dbPath: string;
  private initialized: boolean = false;
  private initPromise: Promise<void> | null = null;

  constructor() {
    const dbDir = path.join(process.cwd(), 'data', 'file-storage');
    
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
    
    this.dbPath = path.join(dbDir, 'sop-storage.db');
    
    this.initPromise = this.initializeDatabase();
  }

  private async initializeDatabase(): Promise<void> {
    if (this.initialized) return;
    
    try {
      const DatabaseModule = await import('better-sqlite3');
      Database = DatabaseModule.default || DatabaseModule;
      this.db = new Database(this.dbPath, { readonly: false });
      
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS storage (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `);
      this.db.pragma('journal_mode = WAL');
      this.initialized = true;
      console.log('[FileStorage] SQLite数据库初始化成功');
    } catch (error) {
      console.error('[FileStorage] 数据库初始化失败:', error);
    }
  }

  private async ensureInitialized(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.initializeDatabase();
    }
    await this.initPromise;
  }

  public async set(key: string, value: any): Promise<void> {
    await this.ensureInitialized();
    try {
      const valueJson = JSON.stringify(value);
      const stmt = this.db.prepare('INSERT OR REPLACE INTO storage (key, value) VALUES (?, ?)');
      stmt.run(key, valueJson);
      this.db.pragma('wal_checkpoint(FULL)');
    } catch (error) {
      console.error('[FileStorage] 保存数据失败:', error);
    }
  }

  public async get(key: string): Promise<any> {
    await this.ensureInitialized();
    try {
      const row = this.db.prepare('SELECT value FROM storage WHERE key = ?').get(key);
      return row ? JSON.parse(row.value as string) : undefined;
    } catch (error) {
      console.error('[FileStorage] 获取数据失败:', error);
      return undefined;
    }
  }

  public async getAll(): Promise<StorageData> {
    await this.ensureInitialized();
    try {
      this.db.pragma('wal_checkpoint(FULL)');
      const rows = this.db.prepare('SELECT key, value FROM storage').all();
      const result: StorageData = {};
      for (const row of rows) {
        result[row.key as string] = JSON.parse(row.value as string);
      }
      return result;
    } catch (error) {
      console.error('[FileStorage] 获取所有数据失败:', error);
      return {};
    }
  }

  public async delete(key: string): Promise<void> {
    await this.ensureInitialized();
    try {
      this.db.prepare('DELETE FROM storage WHERE key = ?').run(key);
    } catch (error) {
      console.error('[FileStorage] 删除数据失败:', error);
    }
  }

  public async clear(): Promise<void> {
    await this.ensureInitialized();
    try {
      this.db.prepare('DELETE FROM storage').run();
    } catch (error) {
      console.error('[FileStorage] 清空数据失败:', error);
    }
  }

  public async has(key: string): Promise<boolean> {
    await this.ensureInitialized();
    try {
      const row = this.db.prepare('SELECT 1 FROM storage WHERE key = ?').get(key);
      return !!row;
    } catch (error) {
      console.error('[FileStorage] 检查数据存在失败:', error);
      return false;
    }
  }

  public async keys(): Promise<string[]> {
    await this.ensureInitialized();
    try {
      const rows = this.db.prepare('SELECT key FROM storage').all();
      return rows.map(row => row.key as string);
    } catch (error) {
      console.error('[FileStorage] 获取所有键失败:', error);
      return [];
    }
  }

  public async syncToDisk(): Promise<void> {
    await this.ensureInitialized();
    try {
      this.db.pragma('wal_checkpoint(TRUNCATE)');
    } catch (error) {
      console.warn('[FileStorage] WAL checkpoint failed:', error);
    }
  }

  public async close(): Promise<void> {
    await this.ensureInitialized();
    try {
      this.db.close();
      console.log('[FileStorage] 数据库连接已关闭');
    } catch (error) {
      console.error('[FileStorage] 关闭数据库失败:', error);
    }
  }
}

const fileStorageService = new FileStorageService();
export default fileStorageService;