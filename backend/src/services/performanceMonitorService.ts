interface RequestMetrics {
  timestamp: number;
  method: string;
  path: string;
  statusCode: number;
  responseTime: number;
  userAgent?: string;
  ip?: string;
}

interface PerformanceMetrics {
  timestamp: number;
  requests: {
    total: number;
    byMethod: Record<string, number>;
    byStatus: Record<string, number>;
    byPath: Record<string, number>;
  };
  responseTimes: {
    average: number;
    p50: number;
    p95: number;
    p99: number;
    max: number;
  };
  errors: {
    total: number;
    rate: number;
    byType: Record<string, number>;
  };
  throughput: {
    requestsPerMinute: number;
    bytesPerSecond: number;
  };
}

class PerformanceMonitorService {
  private requestHistory: RequestMetrics[] = [];
  private maxHistorySize = 1000;
  private errorCount = 0;
  private totalRequests = 0;
  private startTime = Date.now();

  recordRequest(metrics: RequestMetrics): void {
    this.requestHistory.push(metrics);
    this.totalRequests++;
    
    if (metrics.statusCode >= 400) {
      this.errorCount++;
    }

    // 保持历史记录大小
    if (this.requestHistory.length > this.maxHistorySize) {
      this.requestHistory.shift();
    }
  }

  getPerformanceMetrics(): PerformanceMetrics {
    const now = Date.now();
    const timeWindow = 5 * 60 * 1000; // 5分钟窗口
    const recentRequests = this.requestHistory.filter(
      req => now - req.timestamp <= timeWindow
    );

    // 请求统计
    const byMethod: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    const byPath: Record<string, number> = {};
    
    recentRequests.forEach(req => {
      byMethod[req.method] = (byMethod[req.method] || 0) + 1;
      byStatus[req.statusCode.toString()] = (byStatus[req.statusCode.toString()] || 0) + 1;
      byPath[req.path] = (byPath[req.path] || 0) + 1;
    });

    // 响应时间统计
    const responseTimes = recentRequests.map(req => req.responseTime).sort((a, b) => a - b);
    const responseTimeMetrics = this.calculateResponseTimeMetrics(responseTimes);

    // 错误统计
    const errorRequests = recentRequests.filter(req => req.statusCode >= 400);
    const errorRate = recentRequests.length > 0 ? errorRequests.length / recentRequests.length : 0;

    // 吞吐量统计
    const timeElapsed = Math.max(1, (now - this.startTime) / 1000); // 秒
    const requestsPerMinute = (this.totalRequests / timeElapsed) * 60;

    return {
      timestamp: now,
      requests: {
        total: recentRequests.length,
        byMethod,
        byStatus,
        byPath
      },
      responseTimes: responseTimeMetrics,
      errors: {
        total: errorRequests.length,
        rate: errorRate,
        byType: this.categorizeErrors(errorRequests)
      },
      throughput: {
        requestsPerMinute: Math.round(requestsPerMinute),
        bytesPerSecond: 0 // 需要额外的字节计数
      }
    };
  }

  private calculateResponseTimeMetrics(times: number[]): PerformanceMetrics['responseTimes'] {
    if (times.length === 0) {
      return {
        average: 0,
        p50: 0,
        p95: 0,
        p99: 0,
        max: 0
      };
    }

    const average = times.reduce((sum, time) => sum + time, 0) / times.length;
    const p50 = this.calculatePercentile(times, 50);
    const p95 = this.calculatePercentile(times, 95);
    const p99 = this.calculatePercentile(times, 99);
    const max = Math.max(...times);

    return {
      average: Math.round(average),
      p50: Math.round(p50),
      p95: Math.round(p95),
      p99: Math.round(p99),
      max: Math.round(max)
    };
  }

  private calculatePercentile(times: number[], percentile: number): number {
    const index = Math.ceil((percentile / 100) * times.length) - 1;
    return times[Math.max(0, index)];
  }

  private categorizeErrors(errorRequests: RequestMetrics[]): Record<string, number> {
    const byType: Record<string, number> = {};
    
    errorRequests.forEach(req => {
      let errorType = '其他错误';
      
      if (req.statusCode >= 500) {
        errorType = '服务器错误 (5xx)';
      } else if (req.statusCode === 404) {
        errorType = '未找到 (404)';
      } else if (req.statusCode === 401 || req.statusCode === 403) {
        errorType = '认证错误 (4xx)';
      } else if (req.statusCode >= 400) {
        errorType = '客户端错误 (4xx)';
      }
      
      byType[errorType] = (byType[errorType] || 0) + 1;
    });

    return byType;
  }

  getRequestHistory(): RequestMetrics[] {
    return [...this.requestHistory];
  }

  clearHistory(): void {
    this.requestHistory = [];
    this.errorCount = 0;
    this.totalRequests = 0;
    this.startTime = Date.now();
  }

  getHealthStatus(): 'healthy' | 'degraded' | 'unhealthy' {
    const metrics = this.getPerformanceMetrics();
    const errorRate = metrics.errors.rate;
    const avgResponseTime = metrics.responseTimes.average;

    if (errorRate > 0.1 || avgResponseTime > 5000) {
      return 'unhealthy';
    } else if (errorRate > 0.05 || avgResponseTime > 2000) {
      return 'degraded';
    } else {
      return 'healthy';
    }
  }
}

export const performanceMonitorService = new PerformanceMonitorService();