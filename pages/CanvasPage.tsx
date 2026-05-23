import React, { useState, useEffect } from 'react';

/**
 * LifeOS 画布页面
 * 动态加载 Konva 组件，捕获运行时错误
 */
const CanvasPage: React.FC = () => {
  const [error, setError] = useState<string | null>(null);
  const [CanvasComponent, setCanvasComponent] = useState<React.ComponentType | null>(null);

  useEffect(() => {
    import('../canvas/components/InfiniteCanvas')
      .then((mod) => {
        setCanvasComponent(() => mod.default);
      })
      .catch((err) => {
        setError(String(err));
        console.error('[CanvasPage] Failed to load InfiniteCanvas:', err);
      });
  }, []);

  if (error) {
    return (
      <div style={{
        width: '100%', height: '100vh', background: '#0a0a1a',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#f87171', fontFamily: 'monospace', padding: 40,
      }}>
        <div>
          <h2>Canvas Load Error</h2>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>{error}</pre>
        </div>
      </div>
    );
  }

  if (!CanvasComponent) {
    return (
      <div style={{
        width: '100%', height: '100vh', background: '#0a0a1a',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#8888a8', fontFamily: 'sans-serif',
      }}>
        Loading canvas...
      </div>
    );
  }

  return <CanvasComponent />;
};

export default CanvasPage;
