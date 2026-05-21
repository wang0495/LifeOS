import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { LocalDataService } from '@/services/localDataService';
import { getConversationHistory, getAllConversationHistories } from '@/services/AIService';
import { useAuth } from '../../auth/useAuth';
import { sessionManager } from '../../auth/SessionManager';
import { syncService, SyncStatus } from '../../services/syncService';

const Header: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const dataService = LocalDataService.getInstance();
  const { state: { user, isAuthenticated }, logout } = useAuth();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  
  // 服务器连接状态（connected, disconnected, connecting）
  const [serverStatus, setServerStatus] = useState<'connected' | 'disconnected' | 'connecting'>('connecting');
  // 同步状态（idle, syncing, success, error, conflict）
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  // 是否正在同步中
  const [isSyncing, setIsSyncing] = useState(false);
  // 同步统计信息
  const [syncStats, setSyncStats] = useState({
    totalSyncs: 0,
    successfulSyncs: 0,
    failedSyncs: 0,
    lastSyncTime: null as number | null,
    lastSyncResult: null
  });
  // 上次同步时间
  const [lastSyncTime, setLastSyncTime] = useState<string>('从未同步');
  // 同步菜单是否打开
  const [syncMenuOpen, setSyncMenuOpen] = useState(false);
  
  // 处理退出登录
  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  // 检查服务器连接
  const checkServerConnection = async () => {
    try {
      setServerStatus('connecting');
      // 使用环境变量配置的 API 基础 URL
      const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';
      const healthUrl = API_BASE_URL.replace(/\/api$/, '/health');
      console.log(`[服务器连接] 正在检查服务器连接: ${healthUrl}`);
      const response = await fetch(healthUrl);
      console.log(`[服务器连接] 健康检查响应状态: ${response.status}`);
      if (response.ok) {
        setServerStatus('connected');
        console.log(`[服务器连接] 服务器连接成功: ${healthUrl}`);
      } else {
        setServerStatus('disconnected');
        console.log(`[服务器连接] 服务器连接失败: ${response.status}`);
      }
    } catch (error) {
      setServerStatus('disconnected');
      console.error(`[服务器连接] 健康检查请求失败:`, error);
    }
  };

  // 执行双向同步
  const handleSyncData = async () => {
    try {
      setIsSyncing(true);
      setSyncStatus('syncing');
      await syncService.syncData();
      // 同步完成后，同步状态会通过监听自动更新
    } catch (error) {
      setSyncStatus('error');
      console.error('双向同步失败:', error);
      setIsSyncing(false);
    }
  };

  // 从服务器同步
  const handleSyncFromServer = async (isManual: boolean = false) => {
    try {
      setIsSyncing(true);
      setSyncStatus('syncing');
      await syncService.syncFromServer();
      // 同步完成后，同步状态会通过监听自动更新
      // 只有手动触发的同步才刷新页面，避免自动同步导致无限循环
      if (isManual) {
        window.location.reload();
      }
    } catch (error) {
      setSyncStatus('error');
      console.error('从服务器同步失败:', error);
      setIsSyncing(false);
    }
  };

  // 向服务器同步
  const handleSyncToServer = async () => {
    try {
      setIsSyncing(true);
      setSyncStatus('syncing');
      await syncService.syncToServer();
      // 同步完成后，同步状态会通过监听自动更新
    } catch (error) {
      setSyncStatus('error');
      console.error('向服务器同步失败:', error);
      setIsSyncing(false);
    }
  };

  // 更新同步统计信息
  const updateSyncStats = () => {
    const stats = syncService.getSyncStats();
    setSyncStats(stats);
    
    // 更新上次同步时间显示
    if (stats.lastSyncTime) {
      const date = new Date(stats.lastSyncTime);
      setLastSyncTime(date.toLocaleString());
    }
  };

  // 定期检查服务器连接
  useEffect(() => {
    checkServerConnection();
    const interval = setInterval(checkServerConnection, 30000); // 每30秒检查一次
    return () => clearInterval(interval);
  }, []);

  // 监听服务器状态变化
  useEffect(() => {
    // 如果服务器连接成功，自动同步一次数据
    if (serverStatus === 'connected') {
      handleSyncFromServer(false); // 自动同步，不刷新页面
    }
  }, [serverStatus]);

  // 监听同步状态变化
  useEffect(() => {
    // 定期检查同步状态（每秒）
    const checkSyncStatus = () => {
      const isSyncing = syncService.isSyncingData();
      const status = syncService.getSyncStatus();
      setIsSyncing(isSyncing);
      setSyncStatus(status);
      updateSyncStats();
    };

    // 初始检查
    checkSyncStatus();
    
    // 设置定时器定期检查
    const interval = setInterval(checkSyncStatus, 1000);
    
    // 清理定时器
    return () => clearInterval(interval);
  }, [syncStatus]);

  // 监听同步状态变化事件
  useEffect(() => {
    // 注册同步状态变化监听
    syncService.onSyncStatusChange((status, result) => {
      setSyncStatus(status);
      setIsSyncing(status === 'syncing');
      updateSyncStats();
      
      // 如果同步完成，重置isSyncing状态
      if (status === 'success' || status === 'error') {
        setIsSyncing(false);
      }
    });
    
    // 初始更新同步统计信息
    updateSyncStats();
  }, []);

  const getPageTitle = () => {
    const path = location.pathname;
    
    switch (path) {
      case '/dashboard':
        return '概览';
      case '/tasks':
        return '任务管理';
      case '/emotions':
        return '情绪监测';
      case '/pomodoro':
        return '番茄钟';
      case '/ai-assistant':
        return 'AI助手';
      case '/future-letter':
        return '给未来的一封信';
      case '/life-map':
        return '人生地图';
      case '/social':
        return '社交网络';
      default:
        return '概览';
    }
  };

  const isAdvancedFeature = () => {
    const path = location.pathname;
    return ['/future-letter', '/life-map', '/social'].includes(path);
  };

  const toggleTheme = () => {
    const html = document.documentElement;
    const currentTheme = html.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', newTheme);
  };

  useEffect(() => {
    const toggle = () => setPaletteOpen(prev => !prev);
    window.addEventListener('hotkey:commandPalette.toggle' as any, toggle as any);
    return () => window.removeEventListener('hotkey:commandPalette.toggle' as any, toggle as any);
  }, []);

  const runSearch = async (q: string) => {
    setQuery(q);
    if (!q.trim()) { setResults([]); return; }
    const [tasks, conversations] = await Promise.all([
      dataService.getTaskData(),
      getAllConversationHistories()
    ]);
    const kw = q.toLowerCase();
    const taskItems = (tasks.success ? tasks.data : []).filter((t: any) => `${t.title || ''}${t.description || ''}`.toLowerCase().includes(kw)).map((t: any) => ({ type: 'task', title: t.title || '未命名任务', data: t }));
    const convItems = conversations.filter(c => (c.title || '').toLowerCase().includes(kw) || c.messages?.some(m => (m.content || '').toLowerCase().includes(kw))).map((c: any) => ({ type: 'conversation', title: c.title || '未命名对话', data: c }));
    const pageItems = [
      { type: 'page', title: '仪表板', path: '/dashboard' },
      { type: 'page', title: '任务管理', path: '/tasks' },
      { type: 'page', title: '情绪监测', path: '/emotions' },
      { type: 'page', title: '番茄钟', path: '/pomodoro' },
      { type: 'page', title: 'AI助手', path: '/ai-assistant' }
    ].filter(p => p.title.toLowerCase().includes(kw));
    setResults([...pageItems, ...taskItems, ...convItems].slice(0, 20));
  };

  const openItem = (item: any) => {
    if (item.type === 'page') {
      navigate(item.path);
    }
    setPaletteOpen(false);
  };

  return (
    <div className="header">
      <div className="header-left">
        <h2>{getPageTitle()}</h2>
        {isAdvancedFeature() && (
          <span className="advanced-badge">高级功能</span>
        )}
      </div>

      <div className="header-right">
        <div className="system-indicator">
          <span className="indicator-dot active"></span>
          <span>智能系统运行中</span>
        </div>
        
        {/* 服务器连接状态和同步 */}
        <div className="sync-container">
          {/* 服务器连接状态 */}
          <div className={`server-status ${serverStatus}`}>
            <span className="status-dot"></span>
            <span className="status-text">
              {serverStatus === 'connected' ? '已连接' : 
               serverStatus === 'disconnected' ? '未连接' : '连接中'}
            </span>
          </div>
          
          {/* 同步状态和控制 */}
          <div className="sync-controls">
            {/* 同步状态指示器 */}
            <div className={`sync-status-indicator ${syncStatus}`} onClick={() => setSyncMenuOpen(!syncMenuOpen)} title="点击查看同步详情">
              <span className="status-dot"></span>
              <span className="status-text">
                {syncStatus === 'idle' ? '未同步' : 
                 syncStatus === 'syncing' ? '同步中' : 
                 syncStatus === 'success' ? '同步成功' : 
                 syncStatus === 'error' ? '同步错误' : 
                 syncStatus === 'conflict' ? '数据冲突' : '未知状态'}
              </span>
              <span className="caret">▼</span>
            </div>
            
            {/* 直接显示的同步按钮 */}
            <div className="direct-sync-buttons flex gap-2">
              <button
                className="px-3 py-1 bg-green-100 text-green-800 rounded hover:bg-green-200 transition-colors text-sm flex items-center"
                onClick={() => handleSyncFromServer(true)}
                disabled={isSyncing || serverStatus !== 'connected'}
                title="从服务器同步"
              >
                ⬇️ 从服务器同步
              </button>
              <button
                className="px-3 py-1 bg-purple-100 text-purple-800 rounded hover:bg-purple-200 transition-colors text-sm flex items-center"
                onClick={handleSyncToServer}
                disabled={isSyncing || serverStatus !== 'connected'}
                title="向服务器同步"
              >
                ⬆️ 向服务器同步
              </button>
            </div>
            
            {/* 同步菜单 - 保留统计信息和配置 */}
            {syncMenuOpen && (
              <div className="sync-menu absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-xl z-50">
                <div className="p-3 border-b">
                  <h4 className="font-medium">同步状态</h4>
                </div>
                <div className="p-3">
                  {/* 同步统计 */}
                  <div className="sync-stats space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>总同步次数:</span>
                      <span className="font-medium">{syncStats.totalSyncs}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>成功次数:</span>
                      <span className="text-green-600 font-medium">{syncStats.successfulSyncs}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>失败次数:</span>
                      <span className="text-red-600 font-medium">{syncStats.failedSyncs}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>上次同步:</span>
                      <span>{lastSyncTime}</span>
                    </div>
                  </div>
                </div>
                
                {/* 同步配置 */}
                <div className="p-3 border-t">
                  <h5 className="font-medium text-sm mb-2">自动同步设置</h5>
                  <div className="text-xs text-gray-600">
                    <p>• 每5分钟自动同步一次</p>
                    <p>• 数据变更时自动同步</p>
                    <p>• 登录时自动同步</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
        
        <button
          className="theme-toggle"
          onClick={toggleTheme}
        >
          🌓
        </button>
        
        {/* 用户菜单 */}
        <div className="relative">
          <button
            className="user-menu-button"
            onClick={() => setUserMenuOpen(!userMenuOpen)}
          >
            <span className="username">
              {user?.username || 
               (isAuthenticated ? 
                (() => {
                  try {
                    const session = sessionManager.getSession();
                    if (session) {
                      const tokenParts = session.token.split('.');
                      if (tokenParts.length === 3) {
                        const payload = JSON.parse(atob(tokenParts[1]));
                        return payload.username || '用户';
                      }
                    }
                    return '用户';
                  } catch (error) {
                    return '用户';
                  }
                })() : '未登录')
              }
            </span>
            <span className="caret">▼</span>
          </button>
          
          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-xl z-50">
              <div className="px-4 py-2 border-b">
                <p className="text-sm font-medium">
                  {user?.username || 
                   (isAuthenticated ? 
                    (() => {
                      try {
                        const session = sessionManager.getSession();
                        if (session) {
                          const tokenParts = session.token.split('.');
                          if (tokenParts.length === 3) {
                            const payload = JSON.parse(atob(tokenParts[1]));
                            return payload.username || '用户';
                          }
                        }
                        return '用户';
                      } catch (error) {
                        return '用户';
                      }
                    })() : '未登录')
                  }
                </p>
                {user?.email && (
                  <p className="text-xs text-gray-500">{user.email}</p>
                )}
              </div>
              <div className="py-1">
                <button
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                  onClick={handleLogout}
                >
                  退出登录
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {paletteOpen && (
        <div className="fixed inset-0 bg-black/30 z-50" onClick={() => setPaletteOpen(false)}>
          <div className="absolute left-1/2 top-24 -translate-x-1/2 w-full max-w-2xl bg-white rounded-lg shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="p-3 border-b">
              <input
                value={query}
                onChange={(e) => runSearch(e.target.value)}
                placeholder="搜索页面/任务/对话... (Ctrl+K)"
                className="w-full px-3 py-2 border rounded"
              />
            </div>
            <div className="max-h-72 overflow-y-auto">
              {results.map((r, idx) => (
                <div key={idx} className="px-4 py-2 hover:bg-gray-100 cursor-pointer" onClick={() => openItem(r)}>
                  <span className="text-xs text-gray-500 mr-2">{r.type}</span>
                  <span className="text-sm">{r.title}</span>
                </div>
              ))}
              {results.length === 0 && (
                <div className="px-4 py-6 text-sm text-gray-500">无结果</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Header;