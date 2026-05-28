// 认证API路由

import express from 'express';
import { userStorage } from '../storage/UserStorage';
import { generateToken, hashPassword, verifyPasswordWithMigration } from '../utils/authUtils';
import { requireAuth } from '../middleware/auth';

const router = express.Router();

// 注册路由
router.post('/register', async (req, res) => {
  try {
    const { username, password, email } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: '用户名和密码是必填项' });
    }

    const existingUser = await userStorage.findUserByUsername(username);
    if (existingUser) {
      return res.status(400).json({ error: '用户名已存在' });
    }

    const passwordHash = await hashPassword(password);

    const user = await userStorage.createUser({
      username,
      passwordHash,
      email,
      roles: ['user'],
    });

    const token = generateToken(user.id, user.username, user.roles);

    res.status(201).json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        roles: user.roles,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      token,
    });
  } catch (error) {
    console.error('注册失败:', error);
    res.status(500).json({ error: '注册失败，请稍后重试' });
  }
});

// 登录路由（支持旧密码透明迁移到 bcrypt）
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: '用户名和密码是必填项' });
    }

    const user = await userStorage.findUserByUsername(username);
    if (!user) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }

    // 支持旧 PBKDF2 密码透明迁移
    const { valid, needsRehash } = await verifyPasswordWithMigration(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }

    // 旧密码需要重新哈希为 bcrypt
    if (needsRehash) {
      const bcryptHash = await hashPassword(password);
      await userStorage.updateUser(user.id, { passwordHash: bcryptHash });
      console.log(`用户 ${user.username} 密码已迁移到 bcrypt`);
    }

    const token = generateToken(user.id, user.username, user.roles);

    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        roles: user.roles,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      token,
    });
  } catch (error) {
    console.error('登录失败:', error);
    res.status(500).json({ error: '登录失败，请稍后重试' });
  }
});

// 获取当前用户信息
router.get('/me', requireAuth, async (req, res) => {
  try {
    const userId = req.userId!;

    const user = await userStorage.findUserById(userId);
    if (!user) {
      return res.status(404).json({ error: '用户不存在' });
    }

    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        roles: user.roles,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });
  } catch (error) {
    console.error('获取用户信息失败:', error);
    res.status(500).json({ error: '获取用户信息失败，请稍后重试' });
  }
});

// 修改密码
router.put('/password', requireAuth, async (req, res) => {
  try {
    const userId = req.userId!;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: '当前密码和新密码是必填项' });
    }

    const user = await userStorage.findUserById(userId);
    if (!user) {
      return res.status(404).json({ error: '用户不存在' });
    }

    const { valid } = await verifyPasswordWithMigration(currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: '当前密码错误' });
    }

    const newPasswordHash = await hashPassword(newPassword);
    await userStorage.updateUser(user.id, { passwordHash: newPasswordHash });

    res.json({ message: '密码修改成功' });
  } catch (error) {
    console.error('修改密码失败:', error);
    res.status(500).json({ error: '修改密码失败，请稍后重试' });
  }
});

export default router;
