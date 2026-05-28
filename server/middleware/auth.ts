// 共享认证中间件

import express from 'express';
import { verifyToken } from '../utils/authUtils';

// 扩展 Request 类型
declare global {
  namespace Express {
    interface Request {
      userId?: string;
      username?: string;
      userRoles?: string[];
    }
  }
}

// 严格认证 — 无 token 或 token 无效返回 401
export const requireAuth = (
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: '未登录，请先登录' });
      return;
    }

    const token = authHeader.substring(7);
    const payload = verifyToken(token);

    if (!payload) {
      res.status(401).json({ error: '登录已过期，请重新登录' });
      return;
    }

    req.userId = payload.userId;
    req.username = payload.username;
    req.userRoles = payload.roles;
    next();
  } catch (error) {
    console.error('认证失败:', error);
    res.status(401).json({ error: '认证失败' });
  }
};

// 可选认证 — 有 token 则解析，无 token 继续但不设 userId
export const optionalAuth = (
  req: express.Request,
  _res: express.Response,
  next: express.NextFunction
): void => {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const payload = verifyToken(token);

      if (payload) {
        req.userId = payload.userId;
        req.username = payload.username;
        req.userRoles = payload.roles;
      }
    }
  } catch {
    // 忽略错误，继续请求
  }
  next();
};
