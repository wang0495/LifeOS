import React, { useState, useEffect, useRef } from 'react';
import './AIDebugWindow.css';

interface DebugEntry {
  id: string;
  timestamp: Date;
  type: 'request' | 'response' | 'error';
  data: unknown;
  endpoint?: string;
  method?: string;
  status?: number;
}

// 扩展Window接口以包含我们的调试函数
declare global {
  interface Window {
    logAIDebug?: (type: 'request' | 'response' | 'error', data: unknown, endpoint?: string, method?: string, status?: number) => void;
  }
}

const AIDebugWindow: React.FC = () => {
  const [debugLogs, setDebugLogs] = useState<DebugEntry[]>([]);
  const [isVisible, setIsVisible] = useState(false); // 默认隐藏
  const [filter, setFilter] = useState<'all' | 'request' | 'response' | 'error'>('all');
  
  // 拖动相关状态
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const windowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 将logAIDebug函数添加到window对象
    window.logAIDebug = (type: 'request' | 'response' | 'error', data: unknown, endpoint?: string, method?: string, status?: number) => {
      const newEntry: DebugEntry = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        timestamp: new Date(),
        type,
        data,
        endpoint,
        method,
        status
      };
      
      setDebugLogs(prev => [newEntry, ...prev]);
    };
    
    return () => {
      // 清理window对象上的函数
      delete window.logAIDebug;
    };
  }, []);

  const clearLogs = () => {
    setDebugLogs([]);
  };

  const exportLogs = () => {
    const dataStr = JSON.stringify(debugLogs, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `ai-debug-logs-${new Date().toISOString().slice(0,10)}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  // 拖动开始
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({
      x: e.clientX - position.x,
      y: e.clientY - position.y
    });
  };

  // 拖动中
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      
      // 添加事件冒泡阻止，避免影响其他组件
      e.stopPropagation();
      
      const newX = e.clientX - dragStart.x;
      const newY = e.clientY - dragStart.y;
      
      // 限制窗口在视口内
      const maxX = window.innerWidth - (windowRef.current?.offsetWidth || 800);
      const maxY = window.innerHeight - (windowRef.current?.offsetHeight || 300);
      
      setPosition({
        x: Math.max(0, Math.min(newX, maxX)),
        y: Math.max(0, Math.min(newY, maxY))
      });
    };

    const handleMouseUp = (e: MouseEvent) => {
      e.stopPropagation();
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove, { passive: true });
      document.addEventListener('mouseup', handleMouseUp, { passive: true });
      
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, dragStart]);

  const filteredLogs = filter === 'all' 
    ? debugLogs 
    : debugLogs.filter(log => log.type === filter);

  return (
    <div 
      ref={windowRef}
      className={`ai-debug-window ${isVisible ? 'visible' : 'hidden'} ${isDragging ? 'dragging' : ''}`}
      style={{
        transform: `translate(${position.x}px, ${position.y}px)`
      }}
    >
      <div 
        className="debug-header"
        onMouseDown={handleMouseDown}
        style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
      >
        <h3>AI 调试窗口</h3>
        <div className="debug-controls">
          <select 
            value={filter} 
            onChange={(e) => setFilter(e.target.value as any)}
            className="filter-select"
            onMouseDown={(e) => e.stopPropagation()} // 防止拖动事件冒泡到select
          >
            <option value="all">全部</option>
            <option value="request">请求</option>
            <option value="response">响应</option>
            <option value="error">错误</option>
          </select>
          <button 
            onClick={clearLogs} 
            className="debug-button clear"
            onMouseDown={(e) => e.stopPropagation()} // 防止拖动事件冒泡到button
          >
            清除
          </button>
          <button 
            onClick={exportLogs} 
            className="debug-button export"
            onMouseDown={(e) => e.stopPropagation()} // 防止拖动事件冒泡到button
          >
            导出
          </button>
          <button 
            onClick={() => setIsVisible(!isVisible)} 
            className="debug-button toggle"
            onMouseDown={(e) => e.stopPropagation()} // 防止拖动事件冒泡到button
          >
            {isVisible ? '隐藏' : '显示'}
          </button>
        </div>
      </div>
      
      {isVisible && (
        <div className="debug-content">
          <div className="debug-stats">
            总计: {debugLogs.length} | 
            请求: {debugLogs.filter(l => l.type === 'request').length} | 
            响应: {debugLogs.filter(l => l.type === 'response').length} | 
            错误: {debugLogs.filter(l => l.type === 'error').length}
          </div>
          
          <div className="debug-logs">
            {filteredLogs.length === 0 ? (
              <div className="no-logs">暂无调试信息</div>
            ) : (
              filteredLogs.map(log => (
                <div key={log.id} className={`debug-entry ${log.type}`}>
                  <div className="entry-header">
                    <span className="entry-type">{log.type.toUpperCase()}</span>
                    <span className="entry-time">{log.timestamp.toLocaleTimeString()}</span>
                    {log.endpoint && <span className="entry-endpoint">{log.endpoint}</span>}
                    {log.method && <span className="entry-method">{log.method}</span>}
                    {log.status && <span className="entry-status">{log.status}</span>}
                  </div>
                  <div className="entry-content">
                    <pre>{JSON.stringify(log.data, null, 2)}</pre>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AIDebugWindow;