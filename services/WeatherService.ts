/**
 * 天气服务 - 和风天气 (QWeather) API 客户端
 *
 * 免费版: 1000次/天，30分钟缓存足够
 * API 文档: https://dev.qweather.com/docs/api/
 */

export interface WeatherData {
  /** 天气状况文字，如"晴"、"阵雨" */
  condition: string;
  /** 天气图标代码 */
  icon: string;
  /** 温度（摄氏度） */
  temperature: number;
  /** 体感温度 */
  feelsLike: number;
  /** 湿度百分比 */
  humidity: number;
  /** 风向文字，如"东南风" */
  windDirection: string;
  /** 风力等级 */
  windScale: string;
  /** 降水概率（0-100），部分 API 返回 */
  precip?: number;
  /** 天气相关建议（AI生成或规则匹配） */
  suggestion: string;
  /** 数据获取时间 */
  updatedAt: number;
}

// 规则匹配：天气 → 建议
function generateSuggestion(condition: string, temp: number, wind: string): string {
  const rainKeywords = ['雨', '阵雨', '雷阵雨', '暴雨', '小雨', '中雨', '大雨'];
  const snowKeywords = ['雪', '小雪', '大雪', '暴雪'];
  const hotThreshold = 35;
  const coldThreshold = 5;

  if (rainKeywords.some(k => condition.includes(k))) {
    return '外面在下雨，记得带伞 ☔';
  }
  if (snowKeywords.some(k => condition.includes(k))) {
    return '外面在下雪，注意保暖和路滑 ❄️';
  }
  if (temp >= hotThreshold) {
    return '今天很热，注意防暑，多喝水 🌡️';
  }
  if (temp <= coldThreshold) {
    return '今天很冷，多穿点 🧣';
  }
  if (wind.includes('7') || wind.includes('8') || wind.includes('9')) {
    return '外面风很大，注意安全 💨';
  }
  return '';
}

// 缓存
let cachedWeather: WeatherData | null = null;
let cachedLocation: string = '';
let cacheExpiry = 0;
const CACHE_TTL = 30 * 60 * 1000; // 30分钟

// 默认城市（长沙）
const DEFAULT_LOCATION = '101250101'; // 和风天气城市ID: 长沙

/**
 * 获取当前天气
 * @param location 和风天气城市ID，默认长沙
 */
export async function fetchCurrentWeather(location: string = DEFAULT_LOCATION): Promise<WeatherData> {
  // 缓存命中（同一城市才用缓存）
  if (cachedWeather && Date.now() < cacheExpiry && cachedLocation === location) {
    return cachedWeather;
  }

  const apiKey = import.meta.env.VITE_QWEATHER_KEY;
  const apiHost = import.meta.env.VITE_QWEATHER_HOST || 'nu6yw2nhap.re.qweatherapi.com';

  // 没有 API key 时返回模拟数据（开发模式）
  if (!apiKey) {
    console.warn('[WeatherService] 未配置 VITE_QWEATHER_KEY，使用模拟天气数据');
    return getMockWeather();
  }

  // 新版和风天气：自定义 Host + Header 认证
  const url = `https://${apiHost}/v7/weather/now?location=${location}&lang=zh`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'X-QW-Api-Key': apiKey,
      },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error(`天气 API 返回 ${res.status}`);
    }

    const json = await res.json();

    if (json.code !== '200') {
      throw new Error(`天气 API 错误码: ${json.code}`);
    }

    const now = json.now;
    const weather: WeatherData = {
      condition: now.text,
      icon: now.icon,
      temperature: parseInt(now.temp, 10),
      feelsLike: parseInt(now.feelsLike, 10),
      humidity: parseInt(now.humidity, 10),
      windDirection: now.windDir,
      windScale: now.windScale,
      suggestion: generateSuggestion(now.text, parseInt(now.temp, 10), now.windScale),
      updatedAt: Date.now(),
    };

    // 更新缓存
    cachedLocation = location;
    cachedWeather = weather;
    cacheExpiry = Date.now() + CACHE_TTL;

    return weather;
  } finally {
    clearTimeout(timeout);
  }
}

/** 开发模式模拟数据 */
function getMockWeather(): WeatherData {
  const conditions = [
    { condition: '晴', temp: 26, humidity: 45, wind: '东南风', scale: '2级' },
    { condition: '多云', temp: 22, humidity: 60, wind: '北风', scale: '3级' },
    { condition: '小雨', temp: 18, humidity: 85, wind: '东风', scale: '2级' },
  ];
  const pick = conditions[Math.floor(Math.random() * conditions.length)];

  const weather: WeatherData = {
    condition: pick.condition,
    icon: pick.condition === '晴' ? '100' : pick.condition === '多云' ? '101' : '300',
    temperature: pick.temp,
    feelsLike: pick.temp - 1,
    humidity: pick.humidity,
    windDirection: pick.wind,
    windScale: pick.scale,
    suggestion: generateSuggestion(pick.condition, pick.temp, pick.scale),
    updatedAt: Date.now(),
  };

  cachedWeather = weather;
  cacheExpiry = Date.now() + CACHE_TTL;

  return weather;
}
