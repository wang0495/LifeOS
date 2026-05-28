import { create } from 'zustand';
import { fetchCurrentWeather, WeatherData } from '../services/WeatherService';
import { getSavedLocation, toQWeatherLocation, setCityByName, LocationInfo } from '../services/LocationService';

interface WeatherState {
  weather: WeatherData | null;
  loading: boolean;
  error: string | null;
  /** 和风天气 location 参数（经度,纬度） */
  location: string;
  /** 显示的城市名 */
  cityName: string;
  /** 位置是否已初始化 */
  located: boolean;

  fetchWeather: () => Promise<void>;
  detectAndFetch: () => Promise<void>;
  setLocation: (location: string, cityName?: string) => void;
}

function loadInitialLocation(): { location: string; cityName: string } {
  const info = getSavedLocation();
  return { location: toQWeatherLocation(info), cityName: info.cityName };
}

const initial = loadInitialLocation();

export const useWeatherStore = create<WeatherState>()((set, get) => ({
  weather: null,
  loading: false,
  error: null,
  location: initial.location,
  cityName: initial.cityName,
  located: true, // 手动模式下始终为 true

  detectAndFetch: async () => {
    // 手动模式：直接用保存的位置拉天气
    if (get().located && get().weather) return;
    await get().fetchWeather();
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
    if (cityName) {
      const info = setCityByName(cityName);
      set({ location: toQWeatherLocation(info), cityName: info.cityName, located: true });
    } else {
      set({ location, located: true });
    }
    get().fetchWeather();
  },
}));
