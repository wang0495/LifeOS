import React, { useState, useEffect } from 'react';
import { getData, saveData, getLocalStorageItem, setLocalStorageItem } from '../../services/storageService';

// AI设置类型定义
interface AISettingsType {
  globalAIEnabled: boolean;
  moduleSettings: {
    smartReminders: boolean;
    dataAnalytics: boolean;
    aiAssistant: boolean;
    calendarInsights: boolean;
    emotionAnalysis: boolean;
  };
}

// 默认AI设置
const defaultAISettings: AISettingsType = {
  globalAIEnabled: true,
  moduleSettings: {
    smartReminders: true,
    dataAnalytics: true,
    aiAssistant: true,
    calendarInsights: true,
    emotionAnalysis: true
  }
};

// AI设置上下文类型
interface AISettingsContextType {
  aiSettings: AISettingsType;
  updateAISettings: (settings: Partial<AISettingsType>) => void;
  isModuleAIEnabled: (moduleName: keyof AISettingsType['moduleSettings']) => boolean;
}

// 创建AI设置上下文（如果需要）
// export const AISettingsContext = React.createContext<AISettingsContextType | undefined>(undefined);

const AISettings: React.FC = () => {
  const [aiSettings, setAiSettings] = useState<AISettingsType>(defaultAISettings);

  // 从localStorage加载设置
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const savedSettings = await getData<AISettingsType>('ai_settings', defaultAISettings);
        setAiSettings(savedSettings);
      } catch (error) {
        console.error('加载AI设置失败:', error);
      }
    };

    loadSettings();
  }, []);

  // 保存设置到localStorage
  const saveSettings = async (settings: AISettingsType) => {
    try {
      await saveData('ai_settings', settings);
    } catch (error) {
      console.error('保存AI设置失败:', error);
    }
  };

  // 更新AI设置
  const updateAISettings = (newSettings: Partial<AISettingsType>) => {
    const updatedSettings = { ...aiSettings, ...newSettings };
    setAiSettings(updatedSettings);
    saveSettings(updatedSettings);
  };

  // 更新全局AI开关
  const handleGlobalAIToggle = () => {
    const newEnabledState = !aiSettings.globalAIEnabled;
    updateAISettings({
      globalAIEnabled: newEnabledState,
      // 当全局开关关闭时，禁用所有模块AI；当全局开关开启时，保持现有模块设置
      moduleSettings: newEnabledState ? aiSettings.moduleSettings : {
        smartReminders: false,
        dataAnalytics: false,
        aiAssistant: false,
        calendarInsights: false,
        emotionAnalysis: false
      }
    });
  };

  // 更新模块级AI开关
  const handleModuleAIToggle = (moduleName: keyof AISettingsType['moduleSettings']) => {
    updateAISettings({
      moduleSettings: {
        ...aiSettings.moduleSettings,
        [moduleName]: !aiSettings.moduleSettings[moduleName]
      }
    });
  };

  return (
    <div className="ai-settings-container">
      <h2 className="settings-title">AI功能设置</h2>
      
      {/* 全局AI开关 */}
      <div className="settings-section">
        <div className="setting-item">
          <div className="setting-label">
            <h3>全局AI功能</h3>
            <p>控制所有AI功能的开关</p>
          </div>
          <div className="setting-control">
            <label className="toggle-switch">
              <input 
                type="checkbox" 
                checked={aiSettings.globalAIEnabled} 
                onChange={handleGlobalAIToggle}
              />
              <span className="toggle-slider"></span>
            </label>
          </div>
        </div>
      </div>
      
      {/* 模块级AI开关 */}
      <div className="settings-section">
        <h3>模块AI功能</h3>
        <p>控制各个模块的AI功能开关</p>
        
        <div className="module-settings-grid">
          <div className="setting-item">
            <div className="setting-label">
              <h4>智能提醒</h4>
              <p>控制智能提醒的AI生成功能</p>
            </div>
            <div className="setting-control">
              <label className="toggle-switch">
                <input 
                  type="checkbox" 
                  checked={aiSettings.moduleSettings.smartReminders} 
                  onChange={() => handleModuleAIToggle('smartReminders')}
                  disabled={!aiSettings.globalAIEnabled}
                />
                <span className="toggle-slider"></span>
              </label>
            </div>
          </div>
          
          <div className="setting-item">
            <div className="setting-label">
              <h4>数据分析</h4>
              <p>控制数据分析的AI功能</p>
            </div>
            <div className="setting-control">
              <label className="toggle-switch">
                <input 
                  type="checkbox" 
                  checked={aiSettings.moduleSettings.dataAnalytics} 
                  onChange={() => handleModuleAIToggle('dataAnalytics')}
                  disabled={!aiSettings.globalAIEnabled}
                />
                <span className="toggle-slider"></span>
              </label>
            </div>
          </div>
          
          <div className="setting-item">
            <div className="setting-label">
              <h4>AI助手</h4>
              <p>控制AI助手的功能</p>
            </div>
            <div className="setting-control">
              <label className="toggle-switch">
                <input 
                  type="checkbox" 
                  checked={aiSettings.moduleSettings.aiAssistant} 
                  onChange={() => handleModuleAIToggle('aiAssistant')}
                  disabled={!aiSettings.globalAIEnabled}
                />
                <span className="toggle-slider"></span>
              </label>
            </div>
          </div>
          
          <div className="setting-item">
            <div className="setting-label">
              <h4>日历洞察</h4>
              <p>控制日历的AI洞察功能</p>
            </div>
            <div className="setting-control">
              <label className="toggle-switch">
                <input 
                  type="checkbox" 
                  checked={aiSettings.moduleSettings.calendarInsights} 
                  onChange={() => handleModuleAIToggle('calendarInsights')}
                  disabled={!aiSettings.globalAIEnabled}
                />
                <span className="toggle-slider"></span>
              </label>
            </div>
          </div>
          
          <div className="setting-item">
            <div className="setting-label">
              <h4>情绪分析</h4>
              <p>控制情绪分析的AI功能</p>
            </div>
            <div className="setting-control">
              <label className="toggle-switch">
                <input 
                  type="checkbox" 
                  checked={aiSettings.moduleSettings.emotionAnalysis} 
                  onChange={() => handleModuleAIToggle('emotionAnalysis')}
                  disabled={!aiSettings.globalAIEnabled}
                />
                <span className="toggle-slider"></span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// 导出工具函数
// 检查模块AI是否启用
export const isModuleAIEnabled = (moduleName: keyof AISettingsType['moduleSettings']): boolean => {
  try {
    const settings: AISettingsType = getLocalStorageItem('ai_settings', defaultAISettings);
    return settings.globalAIEnabled && settings.moduleSettings[moduleName];
  } catch (error) {
    console.error('检查模块AI设置失败:', error);
    return true;
  }
};

// 获取当前AI设置
export const getAISettings = (): AISettingsType => {
  try {
    return getLocalStorageItem('ai_settings', defaultAISettings);
  } catch (error) {
    console.error('获取AI设置失败:', error);
    return defaultAISettings;
  }
};

// 更新AI设置
export const updateAISettings = (settings: Partial<AISettingsType>): void => {
  const currentSettings = getAISettings();
  const updatedSettings = { ...currentSettings, ...settings };
  try {
    setLocalStorageItem('ai_settings', updatedSettings);
  } catch (error) {
    console.error('更新AI设置失败:', error);
  }
};

export default AISettings;
