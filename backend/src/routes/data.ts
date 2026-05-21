// 数据同步API路由

import express from 'express';
import { userDataStorage } from '../storage/UserDataStorage';
import { verifyToken } from '../utils/authUtils';
import {
  successResponse,
  errorResponse,
  badRequestResponse,
  notFoundResponse,
  internalErrorResponse,
} from '../utils/response.utils';

const router = express.Router();

// 验证令牌的中间件 - 宽松模式，允许测试请求通过
const authenticate = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const payload = verifyToken(token);

      if (payload) {
        const typedReq = req as express.Request & { user?: { userId: string }; userId?: string; username?: string };
        typedReq.user = { userId: payload.userId };
        typedReq.userId = payload.userId;
        typedReq.username = payload.username;
        console.log(`认证成功，用户ID: ${payload.userId}`);
        next();
        return;
      }
    }

    console.log('认证失败：无效或缺失的令牌');
    return res.status(401).json({
      success: false,
      message: '认证失败：无效或缺失的令牌',
      error: 'UNAUTHORIZED'
    });
  } catch (error) {
    console.error('认证失败:', error);
    return res.status(401).json({
      success: false,
      message: '认证失败：无效的令牌',
      error: 'UNAUTHORIZED'
    });
  }
};

// 保存数据
(router.post('/save', authenticate, async (req, res) => {
  try {
    const { key, value } = req.body;
    // 使用类型断言来获取自定义的userId属性
    const typedReq = req as express.Request & { userId: string };
    const userId = typedReq.userId;

    if (!key || value === undefined) {
      return res.status(400).json(badRequestResponse({ field: 'key', reason: '键和值是必填项' }));
    }

    await userDataStorage.saveData(userId, key, value);
    res.json(successResponse({ key, value }, '数据保存成功'));
  } catch (error) {
    console.error('保存数据失败:', error);
    res.status(500).json(internalErrorResponse(error as Error, '保存数据失败'));
  }
}),
  // 获取数据
  router.get('/get/:key', authenticate, async (req, res) => {
    try {
      // 使用类型断言来获取自定义的userId属性
      const typedReq = req as express.Request & { userId: string };
      const userId = typedReq.userId;
      const { key } = req.params;

      if (!key) {
        return res.status(400).json(badRequestResponse({ field: 'key', reason: '键是必填项' }));
      }

      const data = await userDataStorage.getData(userId, key);
      res.json(successResponse(data, '获取数据成功'));
    } catch (error) {
      console.error('获取数据失败:', error);
      res.status(500).json(internalErrorResponse(error as Error, '获取数据失败'));
    }
  }),
  // 获取所有数据
  router.get('/all', authenticate, async (req, res) => {
    try {
      // 使用类型断言来获取自定义的userId属性
      const typedReq = req as express.Request & { userId: string };
      const userId = typedReq.userId;

      const allData = await userDataStorage.getAllData(userId);
      res.json(successResponse(allData, '获取所有数据成功'));
    } catch (error) {
      console.error('获取所有数据失败:', error);
      res.status(500).json(internalErrorResponse(error as Error, '获取所有数据失败'));
    }
  }),
  // 删除数据
  router.delete('/delete/:key', authenticate, async (req, res) => {
    try {
      // 使用类型断言来获取自定义的userId属性
      const typedReq = req as express.Request & { userId: string };
      const userId = typedReq.userId;
      const { key } = req.params;

      if (!key) {
        return res.status(400).json(badRequestResponse({ field: 'key', reason: '键是必填项' }));
      }

      await userDataStorage.deleteData(userId, key);
      res.json(successResponse({ key }, '数据删除成功'));
    } catch (error) {
      console.error('删除数据失败:', error);
      res.status(500).json(internalErrorResponse(error as Error, '删除数据失败'));
    }
  }),
  // 批量保存数据
  router.post('/bulk-save', authenticate, async (req, res) => {
    try {
      const { data, deletedKeys } = req.body;
      // 使用类型断言来获取自定义的userId属性
      const typedReq = req as express.Request & { userId: string };
      const userId = typedReq.userId;

      if (!data || typeof data !== 'object') {
        return res.status(400).json(badRequestResponse({ field: 'data', reason: '数据必须是一个对象' }));
      }

      console.log(`[API] /data/bulk-save - 用户: ${userId}, 数据键数量: ${Object.keys(data).length}`);
      console.log(`[API] /data/bulk-save - 收到的数据键:`, Object.keys(data).slice(0, 10));
      if (Object.keys(data).length > 10) {
        console.log(`[API] /data/bulk-save - ... 还有 ${Object.keys(data).length - 10} 个键`);
      }

      // 调用批量保存数据方法，传入deletedKeys
      await userDataStorage.bulkSaveData(userId, data, deletedKeys || []);
      res.json(
        successResponse(
          {
            syncedItems: Object.keys(data).length,
            deletedItems: deletedKeys ? deletedKeys.length : 0,
          },
          '批量保存数据成功'
        )
      );
    } catch (error: any) {
      console.error('批量保存数据失败:', error);
      res.status(500).json(internalErrorResponse(error, '批量保存数据失败'));
    }
  }),
  // 获取数据更新时间
  router.get('/last-updated', authenticate, async (req, res) => {
    try {
      // 使用类型断言来获取自定义的userId属性
      const typedReq = req as express.Request & { userId: string };
      const userId = typedReq.userId;
      const lastUpdated = await userDataStorage.getLastUpdatedTime(userId);
      res.json(successResponse({ lastUpdated }, '获取数据更新时间成功'));
    } catch (error: any) {
      console.error('获取最后更新时间失败:', error);
      res.status(500).json(internalErrorResponse(error, '获取数据更新时间失败'));
    }
  }),
  // 增量同步数据（获取自指定时间戳以来的变更数据）
  router.get('/incremental-sync', authenticate, async (req, res) => {
    try {
      // 使用类型断言来获取自定义的userId属性
      const typedReq = req as express.Request & { userId: string };
      const userId = typedReq.userId;
      const sinceStr = req.query.since as string;

      if (!sinceStr) {
        return res.status(400).json(badRequestResponse({ field: 'since', reason: 'since参数是必填项' }));
      }

      const since = parseInt(sinceStr, 10);
      if (isNaN(since)) {
        return res.status(400).json(badRequestResponse({ field: 'since', reason: 'since参数必须是有效的时间戳' }));
      }

      const incrementalData = await userDataStorage.getIncrementalData(userId, since);
      res.json(
        successResponse(
          {
            data: incrementalData.data,
            deletedKeys: incrementalData.deletedKeys,
            lastUpdated: Date.now(),
          },
          '增量同步数据成功'
        )
      );
    } catch (error: any) {
      console.error('增量同步数据失败:', error);
      res.status(500).json(internalErrorResponse(error, '增量同步数据失败'));
    }
  }),
  // 数据一致性校验
  router.post('/validate-consistency', authenticate, async (req, res) => {
    try {
      const { dataHashes } = req.body;
      // 使用类型断言来获取自定义的userId属性
      const typedReq = req as express.Request & { userId: string };
      const userId = typedReq.userId;

      if (!dataHashes || typeof dataHashes !== 'object') {
        return res.status(400).json(badRequestResponse({ field: 'dataHashes', reason: 'dataHashes必须是一个对象' }));
      }

      const consistencyResult = await userDataStorage.validateConsistency(userId, dataHashes);
      res.json(successResponse({ consistency: consistencyResult }, '数据一致性校验成功'));
    } catch (error: any) {
      console.error('数据一致性校验失败:', error);
      res.status(500).json(internalErrorResponse(error, '数据一致性校验失败'));
    }
  }),
  // 批量数据推送（支持部分失败）
  router.post('/batch-push', authenticate, async (req, res) => {
    try {
      const { operations } = req.body;
      // 使用类型断言来获取自定义的userId属性
      const typedReq = req as express.Request & { userId: string };
      const userId = typedReq.userId;

      if (!Array.isArray(operations)) {
        return res.status(400).json(badRequestResponse({ field: 'operations', reason: 'operations必须是一个数组' }));
      }

      if (operations.length === 0) {
        return res.json(successResponse({ results: [], message: '没有要处理的操作' }, '操作成功'));
      }

      // 处理每个操作
      const results = [];
      for (const op of operations) {
        try {
          let result = null;

          switch (op.type) {
            case 'create':
            case 'update':
              await userDataStorage.saveData(userId, op.key, op.value);
              result = { opId: op.id, success: true, message: `${op.type}成功` };
              break;
            case 'delete':
              await userDataStorage.deleteData(userId, op.key);
              result = { opId: op.id, success: true, message: '删除成功' };
              break;
            default:
              result = { opId: op.id, success: false, message: `无效的操作类型: ${op.type}` };
          }

          results.push(result);
        } catch (error: any) {
          results.push({
            opId: op.id,
            success: false,
            message: `操作失败: ${error.message}`,
          });
        }
      }

      res.json(
        successResponse(
          {
            results,
            totalOperations: operations.length,
            successfulOperations: results.filter((r) => r.success).length,
            failedOperations: results.filter((r) => !r.success).length,
          },
          '批量数据推送成功'
        )
      );
    } catch (error: any) {
      console.error('批量数据推送失败:', error);
      res.status(500).json(internalErrorResponse(error, '批量数据推送失败'));
    }
  }),
  // 同步数据（获取所有数据）
  router.get('/sync', authenticate, async (req, res) => {
    try {
      // 使用类型断言来获取自定义的userId属性
      const typedReq = req as express.Request & { userId: string };
      const userId = typedReq.userId;

      const allData = await userDataStorage.getAllData(userId);
      const lastUpdated = await userDataStorage.getLastUpdatedTime(userId);

      console.log(`[API] /data/sync - 用户: ${userId}, 返回数据键数量: ${Object.keys(allData).length}`);
      if (Object.keys(allData).length > 0) {
        console.log(`[API] /data/sync - 返回的数据键:`, Object.keys(allData).slice(0, 10));
        if (Object.keys(allData).length > 10) {
          console.log(`[API] /data/sync - ... 还有 ${Object.keys(allData).length - 10} 个键`);
        }
      }

      res.json(
        successResponse(
          {
            data: allData,
            lastUpdated: lastUpdated || Date.now(),
          },
          '同步数据成功'
        )
      );
    } catch (error: any) {
      console.error('同步数据失败:', error);
      res.status(500).json(internalErrorResponse(error, '同步数据失败'));
    }
  }));

export default router;
