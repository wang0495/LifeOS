/**
 * 位置服务 — 纯手动输入模式
 *
 * 城市由用户在 StatusBar 手动输入，结果持久化到 localStorage
 * 不再自动检测位置
 */

export interface LocationInfo {
  cityName: string;
  province: string;
  lat: number;
  lon: number;
}

const STORAGE_KEY = 'lifeos-location';

const FALLBACK: LocationInfo = { cityName: '长沙', province: '湖南', lat: 28.23, lon: 112.94 };

/** 城市名 -> 坐标映射（StatusBar 也在用这个） */
export const CITY_COORDS: Record<string, { lat: number; lon: number }> = {
  '北京': { lat: 39.90, lon: 116.41 }, '上海': { lat: 31.23, lon: 121.47 },
  '广州': { lat: 23.13, lon: 113.26 }, '深圳': { lat: 22.54, lon: 114.06 },
  '珠海': { lat: 22.27, lon: 113.58 }, '东莞': { lat: 23.04, lon: 113.75 },
  '佛山': { lat: 23.02, lon: 113.12 }, '中山': { lat: 22.52, lon: 113.39 },
  '惠州': { lat: 23.11, lon: 114.42 }, '汕头': { lat: 23.35, lon: 116.68 },
  '杭州': { lat: 30.27, lon: 120.15 }, '宁波': { lat: 29.87, lon: 121.55 },
  '南京': { lat: 32.06, lon: 118.80 }, '苏州': { lat: 31.30, lon: 120.62 },
  '无锡': { lat: 31.49, lon: 120.31 }, '合肥': { lat: 31.82, lon: 117.23 },
  '成都': { lat: 30.57, lon: 104.07 }, '重庆': { lat: 29.56, lon: 106.55 },
  '武汉': { lat: 30.59, lon: 114.31 }, '长沙': { lat: 28.23, lon: 112.94 },
  '郑州': { lat: 34.75, lon: 113.65 }, '西安': { lat: 34.26, lon: 108.94 },
  '天津': { lat: 39.13, lon: 117.20 }, '沈阳': { lat: 41.80, lon: 123.43 },
  '哈尔滨': { lat: 45.75, lon: 126.65 }, '大连': { lat: 38.91, lon: 121.60 },
  '济南': { lat: 36.65, lon: 116.98 }, '青岛': { lat: 36.07, lon: 120.38 },
  '厦门': { lat: 24.48, lon: 118.09 }, '福州': { lat: 26.07, lon: 119.30 },
  '昆明': { lat: 25.04, lon: 102.68 }, '贵阳': { lat: 26.65, lon: 106.63 },
  '南宁': { lat: 22.82, lon: 108.37 }, '海口': { lat: 20.04, lon: 110.35 },
  '南昌': { lat: 28.68, lon: 115.86 }, '太原': { lat: 37.87, lon: 112.55 },
  '石家庄': { lat: 38.04, lon: 114.51 }, '兰州': { lat: 36.06, lon: 103.83 },
  '乌鲁木齐': { lat: 43.83, lon: 87.62 }, '拉萨': { lat: 29.65, lon: 91.13 },
};

/** 从 localStorage 读取用户上次设置的位置 */
export function getSavedLocation(): LocationInfo {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data: LocationInfo = JSON.parse(raw);
      if (data.cityName && data.lat && data.lon) return data;
    }
  } catch { /* ignore */ }
  return FALLBACK;
}

/** 保存用户设置的位置 */
export function saveLocation(info: LocationInfo): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(info));
}

/** 根据城市名查找坐标并保存 */
export function setCityByName(name: string): LocationInfo {
  const cleaned = name.replace(/市$/, '');
  const coords = CITY_COORDS[cleaned] || CITY_COORDS[Object.keys(CITY_COORDS).find(k => cleaned.includes(k)) || ''];
  const info: LocationInfo = coords
    ? { cityName: cleaned, province: '', lat: coords.lat, lon: coords.lon }
    : { cityName: cleaned, province: '', lat: FALLBACK.lat, lon: FALLBACK.lon };
  saveLocation(info);
  return info;
}

/** 格式化为和风天气 API 的 location 参数：经度,纬度 */
export function toQWeatherLocation(info: LocationInfo): string {
  return `${info.lon},${info.lat}`;
}

/** 兼容旧接口 — 现在直接从 localStorage 读取，不再自动检测 */
export async function detectLocation(): Promise<LocationInfo> {
  return getSavedLocation();
}
