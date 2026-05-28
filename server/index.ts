// 服务器入口文件

// 加载 .env 环境变量（必须在其他 import 之前）
import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import { PORT, CORS_CONFIG, API_PREFIX, DATABASE_CONFIG } from './config';
import authRoutes from './routes/auth';
import dataRoutes from './routes/data';
import logsRoutes from './routes/logs';
import websearchRoutes from './routes/websearch';
import aiRoutes from './routes/ai';
import apiLogger from './middleware/apiLogger.js';
import { AceBaseServer } from 'acebase-server';

// 创建数据目录
import fs from 'fs';
import path from 'path';

const dataDir = './data';
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

import http from 'http';
import { createSyncSocketServer } from './ws/syncSocketServer';
import { initBroadcast } from './ws/broadcastService';

// 创建Express应用
const app = express();

// 配置中间件
app.use(cors(CORS_CONFIG));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(apiLogger);

// 配置路由
app.use(`${API_PREFIX}/auth`, authRoutes);
app.use(`${API_PREFIX}/data`, dataRoutes);
app.use(`${API_PREFIX}/logs`, logsRoutes);
app.use(`${API_PREFIX}/websearch`, websearchRoutes);
app.use(`${API_PREFIX}/ai`, aiRoutes);

// IP 定位 — 服务端请求，无 CORS 限制
app.get(`${API_PREFIX}/location`, async (req, res) => {
  try {
    // 从请求中提取真实客户端 IP
    const forwarded = req.headers['x-forwarded-for'];
    let ip = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : req.socket.remoteAddress || '';
    if (!ip || ip === '::1' || ip === '127.0.0.1' || ip === '::ffff:127.0.0.1') {
      ip = '';
    }

    // 方案1: 高德 IP 定位 REST API（对中国 IP 最准确）
    const amapKey = process.env.AMAP_KEY;
    if (!amapKey) throw new Error('AMAP_KEY 未配置');
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const amapUrl = `https://restapi.amap.com/v3/ip${ip ? `?ip=${ip}&` : '?'}key=${amapKey}`;
      const amapRes = await fetch(amapUrl, { signal: controller.signal });
      clearTimeout(timer);
      const amapData = await amapRes.json();

      if (amapData.status === '1' && amapData.city) {
        // 高德返回 rectangle: "左下经度,左下纬度;右上经度,右上纬度"
        const rect = amapData.rectangle;
        let lat: number, lon: number;
        if (rect) {
          const parts = rect.split(';');
          const [lon1, lat1] = parts[0].split(',').map(Number);
          const [lon2, lat2] = parts[1].split(',').map(Number);
          lon = (lon1 + lon2) / 2;
          lat = (lat1 + lat2) / 2;
        } else {
          lat = 28.23; lon = 112.94;
        }
        res.json({ city: amapData.city, province: amapData.province, lat, lon });
        return;
      }
    } catch (e: any) {
      console.warn('[Location API] 高德定位失败:', e.message);
    }

    // 方案2: ip-api.com 兜底
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const url = ip
      ? `http://ip-api.com/json/${ip}?lang=zh-CN&fields=status,country,regionName,city,lat,lon`
      : `http://ip-api.com/json/?lang=zh-CN&fields=status,country,regionName,city,lat,lon`;
    const apiRes = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!apiRes.ok) throw new Error(`ip-api 返回 ${apiRes.status}`);
    const data = await apiRes.json();
    if (data.status !== 'success') throw new Error('ip-api 查询失败: ' + JSON.stringify(data));
    res.json({ city: data.city, province: data.regionName, lat: data.lat, lon: data.lon });
  } catch (err: any) {
    console.warn('[Location API] 定位失败:', err.message);
    res.json({ city: '长沙', province: '湖南', lat: 28.23, lon: 112.94 });
  }
});

// 健康检查路由
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// 启动AceBase服务器（用于云同步）
let acebaseServer: AceBaseServer | null = null;
if (DATABASE_CONFIG.sync) {
  try {
    console.log('🚀 正在启动AceBase服务器...');
    
    // 创建AceBase存储目录
    const acebaseDir = path.dirname(DATABASE_CONFIG.acebase.storagePath);
    if (!fs.existsSync(acebaseDir)) {
      fs.mkdirSync(acebaseDir, { recursive: true });
    }
    
    // 初始化AceBaseServer，使用配置中的参数
    acebaseServer = new AceBaseServer('sop_db', {
      host: '0.0.0.0',
      port: DATABASE_CONFIG.acebase.port,
      path: DATABASE_CONFIG.acebase.storagePath.replace('.db', ''), // 移除.db后缀
      logLevel: DATABASE_CONFIG.acebase.logLevel as any
    });
    
    acebaseServer.on('ready', () => {
      console.log(`✅ AceBase服务器已启动，监听端口 ${DATABASE_CONFIG.acebase.port}`);
      console.log(`🔗 AceBase WebSocket地址: ws://localhost:${DATABASE_CONFIG.acebase.port}`);
      console.log(`🌐 AceBase HTTP地址: http://localhost:${DATABASE_CONFIG.acebase.port}`);
    });
    
    acebaseServer.on('error', (error) => {
      console.error('❌ AceBase服务器启动失败:', error);
    });
  } catch (error) {
    console.error('❌ AceBase服务器初始化失败:', error);
  }
}

// 导出应用和 WS 初始化函数（供 start-backend.ts 使用）
export { app };

export function createHTTPServerWithWS() {
  const httpServer = http.createServer(app);
  const io = createSyncSocketServer(httpServer);
  initBroadcast(io);
  return { httpServer, io };
}
