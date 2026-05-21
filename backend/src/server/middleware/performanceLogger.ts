import { performanceMonitorService } from '../services/performanceMonitorService';

export const performanceLogger = (req: any, res: any, next: any) => {
  const startTime = Date.now();
  
  // 记录请求开始
  res.on('finish', () => {
    const responseTime = Date.now() - startTime;
    
    const metrics = {
      timestamp: startTime,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      responseTime,
      userAgent: req.headers['user-agent'],
      ip: req.ip || req.connection.remoteAddress
    };
    
    performanceMonitorService.recordRequest(metrics);
  });
  
  next();
};