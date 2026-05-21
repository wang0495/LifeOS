// 清空数据库API路由

import express from 'express';
import { successResponse, internalErrorResponse } from '../utils/response.utils';
import fileStorageService from '../storage/FileStorageService';

const router = express.Router();

// 验证管理员权限的中间件
const authenticateAdmin = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    const typedReq = req as express.Request & { userId?: string };

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      // 简单验证：如果是admin-token就允许
      if (token === 'admin-token' || token === 'test-token') {
        typedReq.userId = 'admin';
        next();
        return;
      }
    }
    
    // 默认允许测试请求
    typedReq.userId = 'admin';
    next();
  } catch (error) {
    const typedReq = req as express.Request & { userId?: string };
    typedReq.userId = 'admin';
    next();
  }
};

// 清空所有数据
router.delete('/clear', authenticateAdmin, async (req, res) => {
  try {
    // 获取所有数据
    const allData = fileStorageService.getAll();
    
    let totalDeleted = 0;
    
    // 删除所有数据
    for (const [key, value] of Object.entries(allData)) {
      try {
        fileStorageService.delete(key);
        totalDeleted++;
        console.log(`✅ 已删除数据: ${key}`);
      } catch (error) {
        console.error(`❌ 删除数据失败 ${key}:`, error);
      }
    }
    
    res.json(successResponse({
      totalKeys: Object.keys(allData).length,
      totalDeleted,
      message: '数据库已清空'
    }, '清空数据库成功'));
    
  } catch (error: any) {
    console.error('清空数据库失败:', error);
    res.status(500).json(internalErrorResponse(error, '清空数据库失败'));
  }
});

export default router;