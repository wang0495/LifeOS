import { create } from 'zustand';
import { fetchCurrentWeather, WeatherData } from '../services/WeatherService';
import { detectLocation, toQWeatherLocation, LocationInfo } from '../services/LocationService';

interface WeatherState {
  weather: WeatherData | null;
  loading: boolean;
  error: string | null;
  /** 和风天气 location 参数（城市ID 或 经度,纬度） */
  location: string;
  /** 检测到的城市名 */
  cityName: string;
  /** 位置是否已检测 */
  located: boolean;

  fetchWeather: () => Promise<void>;
  detectAndFetch: () => Promise<void>;
  setLocation: (location: string, cityName?: string) => void;
}

export const useWeatherStore = create<WeatherState>()((set, get) => ({
  weather: null,
  loading: false,
  error: null,
  location: '112.94,28.23', // 默认长沙坐标（会被自动检测覆盖）
  cityName: '长沙',
  located: false,

  detectAndFetch: async () => {
    if (get().located) return;
    try {
      const info: LocationInfo = await detectLocation();
      const locStr = toQWeatherLocation(info);
      set({ location: locStr, cityName: info.cityName, located: true });
      // 检测完立即拉天气
      await get().fetchWeather();
    } catch {
      set({ located: true }); // 标记已尝试，避免反复检测
      await get().fetchWeather();
    }
  },

  fetchWeather: async () => {
    if (get().loading) return;
    set({ loading: true, error: null });
    try {
      const weather = await fetchCurrentWeather(get().location);
      set({ weather, loading: false });
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : '天气获取失败',
        loading: false,
      });
    }
  },

  setLocation: (location: string, cityName?: string) => {
    const updates: Partial<WeatherState> = { location, located: true };
    if (cityName) updates.cityName = cityName;
    set(updates);
    get().fetchWeather();
  },
}));
