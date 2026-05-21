// 数据库连接和初始化

import { Low } from 'lowdb';
import { JSONFile } from 'lowdb/node';
import { DATABASE_CONFIG } from '../config';
import { AceBase } from 'acebase';

// 创建数据目录
import * as fs from 'fs';
import * as path from 'path';

const dataDir = path.dirname(DATABASE_CONFIG.path);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// 数据库模式
interface DatabaseSchema {
  users: Array<{
    id: string;
    username: string;
    passwordHash: string;
    email?: string;
    createdAt: number;
    updatedAt: number;
    roles: string[];
  }>;
  user_data: Array<{
    id: string;
    userId: string;
    key: string;
    value: string;
    updatedAt: number;
    deleted: boolean;
  }>;
}

// 默认数据库数据
const defaultData: DatabaseSchema = {
  users: [],
  user_data: [],
};

// 数据库连接 - 支持lowdb和AceBase
let db: Low<DatabaseSchema> | AceBase | null = null;
let isAceBase = false;

// 初始化数据库
async function initDatabase() {
  if (db) {
    return db;
  }

  // 优先使用AceBase（云同步模式）
  if (DATABASE_CONFIG.sync) {
    try {
      console.log('📦 初始化AceBase数据库...');
      // 使用AceBase替代lowdb
      db = new AceBase('sop_db', {
        storage: {
          path: DATABASE_CONFIG.acebase.storagePath
        },
        logLevel: 'error'
      });
      
      // 等待AceBase数据库准备就绪
      await new Promise(resolve => (db! as AceBase).ready(() => resolve(null)));
      
      isAceBase = true;
      console.log('✅ AceBase数据库初始化完成');
      
      // 确保初始数据结构存在
      await ensureDatabaseStructure();
      
      return db;
    } catch (error) {
      console.error('❌ AceBase初始化失败，回退到lowdb:', error);
    }
  }

  // 回退到lowdb
  console.log('📦 初始化lowdb数据库...');
  const adapter = new JSONFile<DatabaseSchema>(DATABASE_CONFIG.path);
  const lowDb = new Low(adapter, defaultData);
  await lowDb.read();

  // 确保数据结构完整
  if (!lowDb.data.users) {
    lowDb.data.users = [];
  }
  if (!lowDb.data.user_data) {
    lowDb.data.user_data = [];
  }

  db = lowDb;
  console.log('✅ lowdb数据库初始化完成');
  return db;
}

// 确保AceBase数据库结构存在
async function ensureDatabaseStructure() {
  if (!isAceBase || !db) {
    return;
  }
  
  // 检查并创建users和user_data节点（如果不存在）
  const aceDb = db as AceBase;
  const usersRef = aceDb.ref('users');
  const userDataRef = aceDb.ref('user_data');
  
  const usersSnap = await usersRef.get();
  if (!usersSnap.exists()) {
    await usersRef.set([]);
  }
  
  const userDataSnap = await userDataRef.get();
  if (!userDataSnap.exists()) {
    await userDataRef.set([]);
  }
}

// 获取数据库连接
export async function getDatabase() {
  if (!db) {
    await initDatabase();
  }
  return db!;
}

// 保存数据库更改
export async function saveDatabase() {
  if (db) {
    if (isAceBase) {
      // AceBase自动处理保存，无需显式调用
      return;
    }
    const lowDb = db as Low<DatabaseSchema>;
    await lowDb.write();
  }
}

// 关闭数据库连接
export async function closeDatabase() {
  if (db) {
    await saveDatabase();
    if (isAceBase) {
      // AceBase不需要显式关闭
    }
  }
}

// 检查是否使用AceBase
export function isUsingAceBase() {
  return isAceBase;
}

// 获取AceBase实例（如果使用AceBase）
export function getAceBaseInstance() {
  if (isAceBase) {
    return db as AceBase;
  }
  return null;
}
