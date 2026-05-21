// API日志中间件

import { Request, Response, NextFunction } from 'express';
import morgan from 'morgan';
import logger from './winstonLogger';

// Morgan日志格式
morgan.token('body', (req: any) => {
  // 过滤敏感信息
  const filteredBody = { ...req.body };
  const sensitiveFields = ['password', 'token', 'authorization', 'secret', 'key', 'credentials'];

  for (const field of sensitiveFields) {
    if (filteredBody[field]) {
      filteredBody[field] = '***';
    }
  }

  // 截断大请求体
  const bodyStr = JSON.stringify(filteredBody);
  if (bodyStr.length > 1024 * 5) {
    // 5KB
    return JSON.stringify({ ...filteredBody, truncated: true });
  }

  return bodyStr;
});

// 自定义日志格式
const morganFormat = ':method :url :status :response-time ms - :res[content-length] :body';

// 创建API日志中间件
const apiLogger = morgan(morganFormat, {
  stream: {
    write: (message) => {
      const logMessage = message.trim();
      logger.info(logMessage);
    },
  },
});

// 增强型日志中间件，添加更多上下文信息
const enhancedApiLogger = (req: Request, res: Response, next: NextFunction) => {
  // 记录请求开始时间
  const startTime = Date.now();

  // 处理请求
  next();

  // 记录请求结束信息
  const endTime = Date.now();
  const duration = endTime - startTime;

  // 记录详细日志
  logger.info('API请求', {
    method: req.method,
    path: req.path,
    statusCode: res.statusCode,
    duration: duration,
    ip: req.ip,
    userAgent: req.get('user-agent'),
    query: req.query,
    body: req.body,
    userId: (req as any).userId || 'anonymous',
  });
};

export { apiLogger, enhancedApiLogger };
