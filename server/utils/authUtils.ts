// 认证工具函数 — 使用 jsonwebtoken + bcryptjs

import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { JWT_CONFIG } from '../config';

// 生成UUID的辅助函数
const generateUUID = (): string => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 10);
};

// 哈希密码（bcrypt 自动生成随机 salt）
const hashPassword = async (password: string): Promise<string> => {
  return bcrypt.hash(password, 10);
};

// 验证密码
const verifyPassword = async (password: string, hash: string): Promise<boolean> => {
  return bcrypt.compare(password, hash);
};

// 旧的 PBKDF2 验证（用于密码迁移过渡期）
const verifyLegacyPassword = async (password: string, hash: string): Promise<boolean> => {
  try {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const salt = encoder.encode('your-salt-here');

    const keyMaterial = await crypto.subtle.importKey(
      'raw', salt, { name: 'PBKDF2' }, false, ['deriveBits', 'deriveKey']
    );

    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      keyMaterial,
      { name: 'HMAC', hash: 'SHA-256', length: 256 },
      false,
      ['sign', 'verify']
    );

    const signature = await crypto.subtle.sign('HMAC', key, data);
    const computedHash = Array.from(new Uint8Array(signature))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');

    return computedHash === hash;
  } catch {
    return false;
  }
};

// 先尝试 bcrypt，失败后尝试旧 PBKDF2（密码迁移用）
const verifyPasswordWithMigration = async (
  password: string, hash: string
): Promise<{ valid: boolean; needsRehash: boolean }> => {
  // 先尝试 bcrypt
  if (await bcrypt.compare(password, hash)) {
    return { valid: true, needsRehash: false };
  }
  // 再尝试旧 PBKDF2
  if (await verifyLegacyPassword(password, hash)) {
    return { valid: true, needsRehash: true };
  }
  return { valid: false, needsRehash: false };
};

// 生成JWT令牌
const generateToken = (userId: string, username: string, roles: string[] = []): string => {
  return jwt.sign(
    { userId, username, roles },
    JWT_CONFIG.secret,
    { expiresIn: '30d' }
  );
};

// 验证JWT令牌
const verifyToken = (token: string): { userId: string; username: string; roles: string[] } | null => {
  try {
    return jwt.verify(token, JWT_CONFIG.secret) as { userId: string; username: string; roles: string[] };
  } catch {
    return null;
  }
};

export {
  generateUUID,
  hashPassword,
  verifyPassword,
  verifyPasswordWithMigration,
  generateToken,
  verifyToken
};
