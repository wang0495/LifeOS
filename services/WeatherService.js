/**
 * 天气服务
 * 提供天气信息获取和处理功能
 */

export class WeatherService {
  constructor() {
    this.currentWeather = null;
    this.weatherForecast = [];
    this.lastUpdate = null;
    this.updateInterval = 30 * 60 * 1000; // 30分钟更新一次
    this.apiKey = null;
    this.location = null;
    this.isInitialized = false;
  }

  async initialize() {
    try {
      // 获取用户位置
      await this.getCurrentLocation();
      
      // 设置默认天气数据
      this.setMockWeatherData();
      
      this.isInitialized = true;
      console.log('[WeatherService] 初始化完成');
    } catch (error) {
      console.error('[WeatherService] 初始化失败:', error);
      throw error;
    }
  }

  async getCurrentLocation() {
    // 在实际应用中，这里应该获取用户的真实位置
    // 这里使用模拟数据
    this.location = {
      latitude: 39.9042,
      longitude: 116.4074,
      city: '北京',
      country: '中国'
    };
  }

  setMockWeatherData() {
    const now = new Date();
    this.currentWeather = {
      temperature: 22,
      humidity: 65,
      pressure: 1013,
      windSpeed: 5,
      windDirection: '东北',
      visibility: 10,
      uvIndex: 5,
      condition: '多云',
      icon: 'partly-cloudy',
      lastUpdate: now.toISOString()
    };

    // 生成未来5天的天气预报
    this.weatherForecast = [];
    for (let i = 1; i <= 5; i++) {
      const date = new Date(now);
      date.setDate(date.getDate() + i);
      
      this.weatherForecast.push({
        date: date.toISOString(),
        high: 25 + Math.floor(Math.random() * 5),
        low: 15 + Math.floor(Math.random() * 5),
        humidity: 60 + Math.floor(Math.random() * 20),
        condition: ['晴', '多云', '阴', '小雨'][Math.floor(Math.random() * 4)],
        precipitation: Math.random() * 10
      });
    }

    this.lastUpdate = now;
  }

  async updateWeather() {
    try {
      // 在实际应用中，这里应该调用天气API
      // 这里使用模拟数据
      this.setMockWeatherData();
      console.log('[WeatherService] 天气数据已更新');
      return this.currentWeather;
    } catch (error) {
      console.error('[WeatherService] 更新天气数据失败:', error);
      throw error;
    }
  }

  getCurrentWeather() {
    return this.currentWeather;
  }

  getWeatherForecast(days = 5) {
    return this.weatherForecast.slice(0, days);
  }

  getWeatherAlerts() {
    // 检查是否有天气警报
    const alerts = [];
    
    if (this.currentWeather.temperature > 35) {
      alerts.push({
        type: 'high-temperature',
        title: '高温预警',
        description: '今日气温较高，请注意防暑降温',
        severity: 'warning'
      });
    }
    
    if (this.currentWeather.temperature < -5) {
      alerts.push({
        type: 'low-temperature',
        title: '低温预警',
        description: '今日气温较低，请注意保暖',
        severity: 'warning'
      });
    }
    
    if (this.currentWeather.windSpeed > 15) {
      alerts.push({
        type: 'strong-wind',
        title: '大风预警',
        description: '今日风力较大，请注意出行安全',
        severity: 'warning'
      });
    }
    
    return alerts;
  }

  getWeatherRecommendations() {
    const recommendations = [];
    const { temperature, condition, humidity } = this.currentWeather;
    
    // 温度相关建议
    if (temperature > 30) {
      recommendations.push({
        type: 'clothing',
        title: '穿衣建议',
        description: '天气炎热，建议穿轻薄透气的衣物'
      });
      
      recommendations.push({
        type: 'health',
        title: '健康建议',
        description: '注意防暑降温，多喝水，避免长时间户外活动'
      });
    } else if (temperature < 10) {
      recommendations.push({
        type: 'clothing',
        title: '穿衣建议',
        description: '天气较冷，建议穿保暖衣物'
      });
      
      recommendations.push({
        type: 'health',
        title: '健康建议',
        description: '注意保暖，适当增加运动量'
      });
    }
    
    // 天气状况相关建议
    if (condition === '雨' || condition === '小雨') {
      recommendations.push({
        type: 'travel',
        title: '出行建议',
        description: '有降雨，请携带雨具，注意交通安全'
      });
    }
    
    // 湿度相关建议
    if (humidity > 80) {
      recommendations.push({
        type: 'health',
        title: '健康建议',
        description: '湿度较高，注意通风换气，防止霉菌滋生'
      });
    } else if (humidity < 30) {
      recommendations.push({
        type: 'health',
        title: '健康建议',
        description: '湿度较低，注意补水，使用加湿器增加室内湿度'
      });
    }
    
    return recommendations;
  }

  isGoodWeatherFor(activity) {
    const { temperature, condition, windSpeed } = this.currentWeather;
    
    switch (activity) {
      case 'outdoor-exercise':
        return temperature >= 10 && temperature <= 25 && 
               condition !== '雨' && condition !== '小雨' && 
               windSpeed < 10;
               
      case 'picnic':
        return temperature >= 15 && temperature <= 28 && 
               (condition === '晴' || condition === '多云') && 
               windSpeed < 8;
               
      case 'shopping':
        return true; // 购物不受天气影响
               
      case 'sightseeing':
        return temperature >= 5 && temperature <= 30 && 
               condition !== '雨' && condition !== '小雨';
               
      default:
        return true;
    }
  }

  /**
   * 销毁天气服务
   */
  destroy() {
    // 清理数据
    this.currentWeather = null;
    this.weatherForecast = [];
    this.lastUpdate = null;
    this.apiKey = null;
    this.location = null;
    this.isInitialized = false;
    
    console.log('[WeatherService] 天气服务已销毁');
  }
}