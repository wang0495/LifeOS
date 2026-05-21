// 认证路由模块 (ES Module)
import express from 'express';
import { userService } from './userService.js';

// 创建路由实例
const router = express.Router();

// JWT密钥（实际应用中应从环境变量获取）
const JWT_SECRET = 'your-secret-key-here';
const JWT_EXPIRY = 30 * 24 * 60 * 60 * 1000; // 30天

// 生成JWT令牌
const generateToken = (user) => {
  const payload = {
    userId: user.id,
    username: user.username,
    roles: user.roles,
    exp: Math.floor((Date.now() + JWT_EXPIRY) / 1000)
  };
  
  // 简单的JWT生成实现（实际应用中应使用专门的JWT库）
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64');
  const payloadStr = Buffer.from(JSON.stringify(payload)).toString('base64');
  
  // 使用简单的字符串哈希代替crypto.subtle.digestSync
  const toHash = `${header}.${payloadStr}.${JWT_SECRET}`;
  let hash = 0;
  for (let i = 0; i < toHash.length; i++) {
    const char = toHash.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  const signature = Buffer.from(
    Math.abs(hash).toString(16).padStart(32, '0')
  ).toString('base64');
  
  return `${header}.${payloadStr}.${signature}`;
};

// 验证JWT令牌
const verifyToken = (token) => {
  try {
    const [header, payloadStr, signature] = token.split('.');
    const payload = JSON.parse(Buffer.from(payloadStr, 'base64').toString());
    
    // 检查令牌是否过期
    if (payload.exp * 1000 < Date.now()) {
      return null;
    }
    
    // 验证签名（实际应用中应使用专门的JWT库）
    const toHash = `${header}.${payloadStr}.${JWT_SECRET}`;
    let hash = 0;
    for (let i = 0; i < toHash.length; i++) {
      const char = toHash.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    const expectedSignature = Buffer.from(
      Math.abs(hash).toString(16).padStart(32, '0')
    ).toString('base64');
    
    if (signature !== expectedSignature) {
      return null;
    }
    
    return payload;
  } catch (error) {
    console.error('令牌验证失败:', error);
    return null;
  }
};

// 认证中间件
const authMiddleware = (req, res, next) => {
  // 从Authorization头获取令牌
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: '未提供认证令牌' });
  }
  
  const [bearer, token] = authHeader.split(' ');
  if (bearer !== 'Bearer' || !token) {
    return res.status(401).json({ error: '无效的认证格式' });
  }
  
  // 验证令牌
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: '无效或过期的令牌' });
  }
  
  // 将用户信息添加到请求对象
  req.user = payload;
  next();
};

// 用户注册路由
router.post('/register', async (req, res) => {
  try {
    const { username, password, email } = req.body;
    
    // 验证请求数据
    if (!username || !password || !email) {
      return res.status(400).json({ error: '缺少必要的注册信息' });
    }
    
    // 创建用户
    const user = userService.createUser({ username, password, email });
    
    // 生成令牌
    const token = generateToken(user);
    
    // 返回用户信息和令牌
    return res.status(201).json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        roles: user.roles,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      },
      token
    });
  } catch (error) {
    console.error('注册失败:', error);
    return res.status(400).json({ error: error.message });
  }
});

// 用户登录路由
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    // 验证请求数据
    if (!username || !password) {
      return res.status(400).json({ error: '缺少用户名或密码' });
    }
    
    // 验证用户密码
    const user = userService.verifyPassword(username, password);
    if (!user) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }
    
    // 生成令牌
    const token = generateToken(user);
    
    // 返回用户信息和令牌
    return res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        roles: user.roles,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      },
      token
    });
  } catch (error) {
    console.error('登录失败:', error);
    return res.status(400).json({ error: error.message });
  }
});

// 获取当前用户信息路由
router.get('/me', authMiddleware, async (req, res) => {
  try {
    // 从请求对象获取用户ID
    const userId = req.user.userId;
    
    // 查找用户
    const user = userService.findUserById(userId);
    if (!user) {
      return res.status(404).json({ error: '用户不存在' });
    }
    
    // 返回用户信息
    return res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        roles: user.roles,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      }
    });
  } catch (error) {
    console.error('获取用户信息失败:', error);
    return res.status(500).json({ error: '服务器内部错误' });
  }
});

// 导出路由

export default router;
