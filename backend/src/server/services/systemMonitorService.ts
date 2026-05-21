import os from 'os';
import fs from 'fs/promises';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

interface SystemMetrics {
  timestamp: number;
  cpu: {
    usage: number;
    loadAverage: number[];
    cores: number;
  };
  memory: {
    total: number;
    free: number;
    used: number;
    percentage: number;
  };
  disk: {
    total: number;
    free: number;
    used: number;
    percentage: number;
  };
  network: {
    interfaces: Record<string, any>;
  };
  processes: {
    total: number;
    nodeProcesses: number;
  };
}

class SystemMonitorService {
  private metricsHistory: SystemMetrics[] = [];
  private maxHistorySize = 100;

  async getSystemMetrics(): Promise<SystemMetrics> {
    const timestamp = Date.now();
    
    // CPU 信息
    const cpuUsage = await this.getCPUUsage();
    const loadAverage = os.loadavg();
    const cores = os.cpus().length;

    // 内存信息
    const totalMemory = os.totalmem();
    const freeMemory = os.freemem();
    const usedMemory = totalMemory - freeMemory;
    const memoryPercentage = Math.round((usedMemory / totalMemory) * 100);

    // 磁盘信息
    const diskInfo = await this.getDiskUsage();

    // 网络信息
    const networkInterfaces = os.networkInterfaces();

    // 进程信息
    const processInfo = await this.getProcessInfo();

    const metrics: SystemMetrics = {
      timestamp,
      cpu: {
        usage: cpuUsage,
        loadAverage,
        cores
      },
      memory: {
        total: Math.round(totalMemory / 1024 / 1024),
        free: Math.round(freeMemory / 1024 / 1024),
        used: Math.round(usedMemory / 1024 / 1024),
        percentage: memoryPercentage
      },
      disk: {
        total: Math.round(diskInfo.total / 1024 / 1024),
        free: Math.round(diskInfo.free / 1024 / 1024),
        used: Math.round(diskInfo.used / 1024 / 1024),
        percentage: diskInfo.percentage
      },
      network: {
        interfaces: networkInterfaces
      },
      processes: processInfo
    };

    // 保存到历史记录
    this.metricsHistory.push(metrics);
    if (this.metricsHistory.length > this.maxHistorySize) {
      this.metricsHistory.shift();
    }

    return metrics;
  }

  private async getCPUUsage(): Promise<number> {
    try {
      // 简单的CPU使用率计算
      const startUsage = process.cpuUsage();
      await new Promise(resolve => setTimeout(resolve, 100));
      const endUsage = process.cpuUsage();
      
      const userDiff = endUsage.user - startUsage.user;
      const systemDiff = endUsage.system - startUsage.system;
      const totalDiff = userDiff + systemDiff;
      
      // 100ms内最大可能的CPU时间（100ms * 1000μs）
      const maxPossible = 100 * 1000;
      return Math.min(100, (totalDiff / maxPossible) * 100);
    } catch (error) {
      return 0;
    }
  }

  private async getDiskUsage(): Promise<{ total: number; free: number; used: number; percentage: number }> {
    try {
      const path = process.cwd();
      const drive = path.substring(0, 2);
      
      if (process.platform === 'win32') {
        const { stdout } = await execAsync(`powershell -Command "Get-PSDrive ${drive.replace(':', '')} | Select-Object Used, Free"`);
        const usedMatch = stdout.match(/Used\s+(\d+)/);
        const freeMatch = stdout.match(/Free\s+(\d+)/);
        
        if (usedMatch && freeMatch) {
          const used = parseInt(usedMatch[1]);
          const free = parseInt(freeMatch[1]);
          const total = used + free;
          const percentage = total > 0 ? Math.round((used / total) * 100) : 0;
          
          return { total, free, used, percentage };
        }
      } else {
        const { stdout } = await execAsync(`df "${path}" | awk 'NR==2 {print $2,$3,$4}'`);
        const [totalStr, usedStr, freeStr] = stdout.split(/\s+/);
        const total = parseInt(totalStr) * 1024 || 0;
        const used = parseInt(usedStr) * 1024 || 0;
        const free = parseInt(freeStr) * 1024 || 0;
        const percentage = total > 0 ? Math.round((used / total) * 100) : 0;
        
        return { total, free, used, percentage };
      }
    } catch (error) {
      console.error('获取磁盘使用信息失败:', error);
    }
    
    return { total: 0, free: 0, used: 0, percentage: 0 };
  }

  private async getProcessInfo(): Promise<{ total: number; nodeProcesses: number }> {
    try {
      if (process.platform === 'win32') {
        const { stdout } = await execAsync('tasklist /fo csv /nh');
        const processes = stdout.split('\n').filter(line => line.trim());
        const nodeProcesses = processes.filter(line => line.includes('node.exe')).length;
        
        return {
          total: processes.length,
          nodeProcesses
        };
      } else {
        const { stdout } = await execAsync('ps -e | wc -l');
        const total = parseInt(stdout.trim()) - 1; // 减去标题行
        
        const { stdout: nodeStdout } = await execAsync('pgrep -c node');
        const nodeProcesses = parseInt(nodeStdout.trim()) || 0;
        
        return {
          total,
          nodeProcesses
        };
      }
    } catch (error) {
      console.error('获取进程信息失败:', error);
      return { total: 0, nodeProcesses: 0 };
    }
  }

  getMetricsHistory(): SystemMetrics[] {
    return [...this.metricsHistory];
  }

  clearHistory(): void {
    this.metricsHistory = [];
  }
}

export const systemMonitorService = new SystemMonitorService();