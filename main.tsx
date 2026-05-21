import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { applyTheme } from './theme'
import { initializeDataManager } from './core/data/init'

// 应用全局CSS变量
applyTheme()

// 初始化数据管理器
initializeDataManager().catch(error => {
  console.error('数据管理器初始化失败:', error);
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
