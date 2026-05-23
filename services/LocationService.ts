/**
 * 位置检测服务
 *
 * 方案1: 高德 JS API CitySearch（浏览器端 IP 定位，国内最准）
 * 方案2: 后端 /api/location（高德 REST API + ip-api 兜底）
 * 方案3: 兜底长沙
 *
 * 结果缓存 24 小时到 localStorage
 */

export interface LocationInfo {
  cityName: string;
  province: string;
  lat: number;
  lon: number;
}

const STORAGE_KEY = 'lifeos-location';
const CACHE_MS = 24 * 60 * 60 * 1000; // 24 小时

const FALLBACK: LocationInfo = { cityName: '长沙', province: '湖南', lat: 28.23, lon: 112.94 };

interface CachedLocation extends LocationInfo {
  cachedAt: number;
}

function loadCache(): LocationInfo | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data: CachedLocation = JSON.parse(raw);
    if (Date.now() - data.cachedAt < CACHE_MS) {
      return { cityName: data.cityName, province: data.province, lat: data.lat, lon: data.lon };
    }
  } catch { /* ignore */ }
  return null;
}

function saveCache(info: LocationInfo): void {
  const data: CachedLocation = { ...info, cachedAt: Date.now() };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// ─── 高德 JS API ─────────────────────────────────────────

function loadAmapScript(): Promise<void> {
  const key = import.meta.env.VITE_AMAP_KEY;
  if (!key) return Promise.reject(new Error('无高德 key'));

  return new Promise((resolve, reject) => {
    if ((window as any).AMap) { resolve(); return; }

    const secret = import.meta.env.VITE_AMAP_SECRET;
    if (secret) {
      (window as any)._AMapSecurityConfig = { securityJsCode: secret };
    }

    const s = document.createElement('script');
    s.src = `https://webapi.amap.com/maps?v=2.0&key=${key}&plugin=AMap.CitySearch,AMap.Geolocation`;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('高德 JS 加载失败'));
    document.head.appendChild(s);
  });
}

/** 高德 CitySearch — 纯 IP 定位，不需要 GPS/WiFi 权限 */
function amapCitySearch(): Promise<LocationInfo> {
  return new Promise((resolve, reject) => {
    const AMap = (window as any).AMap;
    if (!AMap) { reject(new Error('AMap 未加载')); return; }

    const citySearch = new AMap.CitySearch();
    citySearch.getLocalCity((status: string, result: any) => {
      console.log('[LocationService] CitySearch 结果:', status, result?.info, result?.city);
      if (status === 'complete' && result.info === 'OK') {
        const bounds = result.bounds;
        let lat: number, lon: number;
        if (bounds) {
          // bounds 是矩形，取中心点
          const ne = bounds.getNorthEast();
          const sw = bounds.getSouthWest();
          lon = (ne.getLng() + sw.getLng()) / 2;
          lat = (ne.getLat() + sw.getLat()) / 2;
        } else {
          lat = 28.23; lon = 112.94;
        }
        resolve({
          cityName: result.city || '未知城市',
          province: result.province || '',
          lat, lon,
        });
      } else {
        reject(new Error('CitySearch 失败: ' + result?.info));
      }
    });
  });
}

// ─── 后端兜底 ────────────────────────────────────────────

async function backendLocate(): Promise<LocationInfo> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  const res = await fetch('http://localhost:3030/api/location', { signal: controller.signal });
  clearTimeout(timer);
  if (!res.ok) throw new Error(`后端返回 ${res.status}`);
  const data = await res.json();
  return { cityName: data.city, province: data.province, lat: data.lat, lon: data.lon };
}

// ─── 主入口 ──────────────────────────────────────────────

export async function detectLocation(): Promise<LocationInfo> {
  const cached = loadCache();
  if (cached) {
    console.log('[LocationService] 使用缓存:', cached.cityName);
    return cached;
  }

  // 方案1: 高德浏览器端定位
  try {
    await loadAmapScript();
    const info = await amapCitySearch();
    console.log('[LocationService] 高德定位成功:', info.cityName, `${info.lat},${info.lon}`);
    saveCache(info);
    return info;
  } catch (e: any) {
    console.warn('[LocationService] 高德定位失败:', e.message || e);
  }

  // 方案2: 后端 IP 定位
  try {
    const info = await backendLocate();
    console.log('[LocationService] 后端定位成功:', info.cityName);
    saveCache(info);
    return info;
  } catch (e: any) {
    console.warn('[LocationService] 后端定位失败:', e.message || e);
  }

  // 方案3: 兜底
  console.warn('[LocationService] 全部失败，使用默认（长沙）');
  saveCache(FALLBACK);
  return FALLBACK;
}

/** 格式化为和风天气 API 的 location 参数：经度,纬度 */
export function toQWeatherLocation(info: LocationInfo): string {
  return `${info.lon},${info.lat}`;
}
