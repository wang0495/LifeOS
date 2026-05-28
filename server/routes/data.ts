// 数据同步API路由

import express from 'express';
import { userDataStorage } from '../storage/UserDataStorage';
import { requireAuth } from '../middleware/auth';
import { notifyDataChange, notifyMessageRead } from '../ws/broadcastService';

const router = express.Router();

// 保存数据
router.post('/save', requireAuth, async (req, res) => {
  try {
    const userId = req.userId!;
    const { key, value } = req.body;

    if (!key || value === undefined) {
      return res.status(400).json({ error: '键和值是必填项' });
    }

    await userDataStorage.saveData(userId, key, value);

    // 广播数据变更通知给同用户的其他端
    notifyDataChange(userId, { type: 'update', keys: [key], timestamp: Date.now() });

    // 消息已读状态实时同步
    if (key === 'socialMessages' && Array.isArray(value)) {
      const readIds = value.filter((m: any) => m.read && m.id).map((m: any) => m.id);
      if (readIds.length > 0) {
        notifyMessageRead(userId, { messageIds: readIds, readAt: Date.now() });
      }
    }

    res.json({ message: '数据保存成功', timestamp: Date.now() });
  } catch (error) {
    console.error('保存数据失败:', error);
    res.status(500).json({ error: '保存数据失败，请稍后重试' });
  }
});

// 获取数据
router.get('/get/:key', requireAuth, async (req, res) => {
  try {
    const userId = req.userId!;
    const { key } = req.params;

    if (!key) {
      return res.status(400).json({ error: '键是必填项', success: false });
    }

    const data = await userDataStorage.getData(userId, key);
    res.json({ success: true, data, timestamp: Date.now() });
  } catch (error) {
    console.error('获取数据失败:', error);
    res.status(500).json({ error: '获取数据失败，请稍后重试', success: false });
  }
});

// 获取所有数据
router.get('/all', requireAuth, async (req, res) => {
  try {
    const userId = req.userId!;
    const allData = await userDataStorage.getAllData(userId);
    res.json({ success: true, data: allData, timestamp: Date.now() });
  } catch (error) {
    console.error('获取所有数据失败:', error);
    res.status(500).json({ error: '获取所有数据失败，请稍后重试', success: false });
  }
});

// 删除数据
router.delete('/delete/:key', requireAuth, async (req, res) => {
  try {
    const userId = req.userId!;
    const { key } = req.params;

    if (!key) {
      return res.status(400).json({ error: '键是必填项' });
    }

    await userDataStorage.deleteData(userId, key);

    // 广播数据删除通知
    notifyDataChange(userId, { type: 'delete', keys: [key], timestamp: Date.now() });

    res.json({ message: '数据删除成功', timestamp: Date.now() });
  } catch (error) {
    console.error('删除数据失败:', error);
    res.status(500).json({ error: '删除数据失败，请稍后重试' });
  }
});

// 批量保存数据
router.post('/bulk-save', requireAuth, async (req, res) => {
  try {
    const userId = req.userId!;
    const { data, deletedKeys } = req.body;

    if (!data || typeof data !== 'object') {
      return res.status(400).json({ error: '数据必须是一个对象' });
    }

    await userDataStorage.bulkSaveData(userId, data, deletedKeys || []);

    // 广播批量变更通知
    notifyDataChange(userId, {
      type: 'bulk',
      keys: Object.keys(data),
      deletedKeys: deletedKeys || [],
      timestamp: Date.now(),
    });

    res.json({
      message: '批量保存数据成功',
      timestamp: Date.now(),
      syncedItems: Object.keys(data).length,
      deletedItems: deletedKeys ? deletedKeys.length : 0
    });
  } catch (error: any) {
    console.error('批量保存数据失败:', error);
    res.status(500).json({
      error: '批量保存数据失败',
      message: error.message || '请稍后重试',
      timestamp: Date.now(),
    });
  }
});

// 获取数据更新时间
router.get('/last-updated', requireAuth, async (req, res) => {
  try {
    const userId = req.userId!;
    const lastUpdated = await userDataStorage.getLastUpdatedTime(userId);
    res.json({ lastUpdated, timestamp: Date.now() });
  } catch (error: any) {
    console.error('获取最后更新时间失败:', error);
    res.status(500).json({ error: '获取最后更新时间失败', message: error.message, timestamp: Date.now() });
  }
});

// 增量同步数据
router.get('/incremental-sync', requireAuth, async (req, res) => {
  try {
    const userId = req.userId!;
    const sinceStr = req.query.since as string;

    if (!sinceStr) {
      return res.status(400).json({ error: 'since参数是必填项' });
    }

    const since = parseInt(sinceStr, 10);
    if (isNaN(since)) {
      return res.status(400).json({ error: 'since参数必须是有效的时间戳' });
    }

    const incrementalData = await userDataStorage.getIncrementalData(userId, since);
    res.json({
      success: true,
      data: incrementalData.data,
      deletedKeys: incrementalData.deletedKeys,
      timestamp: Date.now(),
      lastUpdated: Date.now()
    });
  } catch (error: any) {
    console.error('增量同步数据失败:', error);
    res.status(500).json({ error: '增量同步数据失败', message: error.message, timestamp: Date.now() });
  }
});

// 数据一致性校验
router.post('/validate-consistency', requireAuth, async (req, res) => {
  try {
    const userId = req.userId!;
    const { dataHashes } = req.body;

    if (!dataHashes || typeof dataHashes !== 'object') {
      return res.status(400).json({ error: 'dataHashes必须是一个对象' });
    }

    const consistencyResult = await userDataStorage.validateConsistency(userId, dataHashes);
    res.json({ success: true, consistency: consistencyResult, timestamp: Date.now() });
  } catch (error: any) {
    console.error('数据一致性校验失败:', error);
    res.status(500).json({ error: '数据一致性校验失败', message: error.message, timestamp: Date.now() });
  }
});

// 批量数据推送（支持部分失败）
router.post('/batch-push', requireAuth, async (req, res) => {
  try {
    const userId = req.userId!;
    const { operations } = req.body;

    if (!Array.isArray(operations)) {
      return res.status(400).json({ error: 'operations必须是一个数组' });
    }

    if (operations.length === 0) {
      return res.json({ success: true, results: [], message: '没有要处理的操作' });
    }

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
        results.push({ opId: op.id, success: false, message: `操作失败: ${error.message}` });
      }
    }

    // 广播批量推送通知
    const changedKeys = operations
      .filter((op: any) => op.key && (op.type === 'create' || op.type === 'update'))
      .map((op: any) => op.key);
    const delKeys = operations
      .filter((op: any) => op.key && op.type === 'delete')
      .map((op: any) => op.key);
    if (changedKeys.length > 0 || delKeys.length > 0) {
      notifyDataChange(userId, {
        type: 'bulk',
        keys: changedKeys,
        deletedKeys: delKeys,
        timestamp: Date.now(),
      });
    }

    res.json({
      success: true,
      results,
      timestamp: Date.now(),
      totalOperations: operations.length,
      successfulOperations: results.filter(r => r.success).length,
      failedOperations: results.filter(r => !r.success).length
    });
  } catch (error: any) {
    console.error('批量数据推送失败:', error);
    res.status(500).json({ error: '批量数据推送失败', message: error.message, timestamp: Date.now() });
  }
});

// 同步数据（获取所有数据）
router.get('/sync', requireAuth, async (req, res) => {
  try {
    const userId = req.userId!;
    const allData = await userDataStorage.getAllData(userId);
    const lastUpdated = await userDataStorage.getLastUpdatedTime(userId);

    res.json({
      success: true,
      data: allData,
      timestamp: Date.now(),
      lastUpdated: lastUpdated || Date.now()
    });
  } catch (error: any) {
    console.error('同步数据失败:', error);
    res.status(500).json({ error: '同步数据失败', message: error.message, timestamp: Date.now() });
  }
});

export default router;
