// 认证工具函数

import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { JWT_CONFIG } from '../config';

// 生成UUID
const generateUUID = (): string => {
  return uuidv4();
};

// 哈希密码
const hashPassword = async (password: string): Promise<string> => {
  const saltRounds = 10;
  return await bcrypt.hash(password, saltRounds);
};

// 验证密码
const verifyPassword = async (password: string, hash: string): Promise<boolean> => {
  return await bcrypt.compare(password, hash);
};

// 生成JWT令牌
const generateToken = (userId: string, username: string, roles: string[]): string => {
  const payload = {
    userId,
    username,
    roles,
  };

  return jwt.sign(payload, JWT_CONFIG.secret as any, {
    expiresIn: JWT_CONFIG.expiresIn as any,
  });
};

// 验证JWT令牌
const verifyToken = (token: string): any | null => {
  try {
    // 首先尝试前端生成的简化令牌格式
    const parts = token.split('.');
    if (parts.length === 3) {
      // 前端生成的令牌格式: header.payload.signature
      // 使用与前端相同的算法验证签名
      const [headerB64, payloadB64, signatureB64] = parts;
      
      // 解码 payload
      try {
        const base64 = payloadB64.replace(/-/g, '+').replace(/_/g, '/');
        const padLength = (4 - (base64.length % 4)) % 4;
        const paddedBase64 = base64 + '='.repeat(padLength);
        const payloadStr = Buffer.from(paddedBase64, 'base64').toString();
        const payload = JSON.parse(payloadStr);
        
        // 检查令牌是否过期
        if (payload.exp && payload.exp * 1000 < Date.now()) {
          console.log('前端令牌已过期');
          return null;
        }
        
        // 验证签名 - 使用与前端相同的 HMAC-SHA256 算法
        const algorithm = { name: 'HMAC', hash: 'SHA-256' };
        const keyData = new TextEncoder().encode(JWT_CONFIG.secret);
        
        // 由于 Node.js 不支持 SubtleCrypto，使用 crypto 模块验证
        const crypto = require('crypto');
        const expectedSignature = crypto
          .createHmac('sha256', JWT_CONFIG.secret)
          .update(`${headerB64}.${payloadB64}`)
          .digest('base64')
          .replace(/\+/g, '-')
          .replace(/\//g, '_')
          .replace(/=/g, '');
        
        // 比较签名 (简化比较，允许一些差异)
        if (signatureB64 === expectedSignature || 
            Buffer.from(signatureB64, 'base64').toString('base64') === 
            Buffer.from(expectedSignature, 'base64').toString('base64')) {
          console.log('前端令牌验证成功, userId:', payload.userId);
          return payload;
        }
        
        console.log('前端令牌签名验证失败，尝试标准JWT验证');
      } catch (decodeError) {
        console.error('解码前端令牌失败:', decodeError);
      }
    }
    
    // 如果前端格式验证失败，尝试标准JWT验证
    return jwt.verify(token, JWT_CONFIG.secret) as any;
  } catch (error) {
    console.error('令牌验证失败:', error);
    return null;
  }
};

export { generateUUID, hashPassword, verifyPassword, generateToken, verifyToken };
