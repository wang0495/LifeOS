/**
 * ModuleModal.tsx — iOS 风格居中弹出面板
 * 替代 SlidePanel，毛玻璃遮罩 + 圆角卡片 + 动画
 */
import React, { useState, useEffect, useRef } from 'react';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

export interface ModuleDef {
  id: string;
  icon: string;
  label: string;
  load: () => Promise<{ default: React.ComponentType }>;
}

interface ModuleModalProps {
  moduleId: string | null;
  modules: ModuleDef[];
  onClose: () => void;
}

const ModuleModal: React.FC<ModuleModalProps> = ({ moduleId, modules, onClose }) => {
  const [PageComponent, setPageComponent] = useState<React.ComponentType | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const prevRef = useRef<string | null>(null);

  const moduleMap = useRef<Record<string, ModuleDef>>({});
  if (Object.keys(moduleMap.current).length !== modules.length) {
    moduleMap.current = Object.fromEntries(modules.map(m => [m.id, m]));
  }

  useEffect(() => {
    if (!moduleId) { setPageComponent(null); setLoadError(null); prevRef.current = null; return; }
    if (moduleId === prevRef.current && PageComponent) return;
    prevRef.current = moduleId;

    const mod = moduleMap.current[moduleId];
    if (!mod) { setLoadError(`未知模块: ${moduleId}`); return; }

    setPageComponent(null);
    setLoadError(null);
    mod.load()
      .then(loaded => setPageComponent(() => loaded.default))
      .catch(err => setLoadError(String(err)));
  }, [moduleId, modules]);

  // ESC 关闭
  useEffect(() => {
    if (!moduleId) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [moduleId, onClose]);

  if (!moduleId) return null;
  const mod = moduleMap.current[moduleId];

  return (
    <>
      {/* 遮罩 */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0, zIndex: 200,
          background: 'rgba(0,0,0,0.25)',
          backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
          animation: 'fadeIn 0.2s ease',
        }}
      />

      {/* Modal */}
      <div style={{
        position: 'fixed', zIndex: 201,
        top: '50%', left: '50%',
        transform: 'translate(-50%, -50%)',
        width: '92vw', maxWidth: 920,
        height: '82vh', maxHeight: 720,
        background: colors.panelBg,
        backdropFilter: 'blur(30px)', WebkitBackdropFilter: 'blur(30px)',
        borderRadius: 20,
        border: `1px solid ${colors.glassBorder}`,
        boxShadow: `0 24px 80px rgba(0,0,0,0.15), 0 4px 20px rgba(0,0,0,0.08)`,
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
        animation: 'modalSlideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
      }}>
        {/* Header */}
        <div style={{
          padding: '14px 20px',
          borderBottom: `1px solid ${colors.divider}`,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 20 }}>{mod?.icon}</span>
            <span style={{
              fontSize: 16, fontWeight: 600,
              fontFamily: typography.fontFamily,
              color: colors.textPrimary,
            }}>{mod?.label}</span>
          </div>
          <div
            onClick={onClose}
            style={{
              width: 30, height: 30, borderRadius: 15,
              background: 'rgba(0,0,0,0.05)',
              cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 16, color: colors.textSecondary,
              transition: 'background 0.15s',
            }}
            onMouseEnter={e => (e.currentTarget.style.background = 'rgba(0,0,0,0.1)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'rgba(0,0,0,0.05)')}
          >&times;</div>
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflow: 'auto' }}>
          {loadError && (
            <div style={{ padding: 40, color: colors.pillRed, fontSize: 14, fontFamily: typography.fontFamily }}>
              加载失败: {loadError}
            </div>
          )}
          {!PageComponent && !loadError && (
            <div style={{ padding: 40, color: colors.textMuted, fontSize: 14, fontFamily: typography.fontFamily, textAlign: 'center' }}>
              加载中...
            </div>
          )}
          {PageComponent && <PageComponent />}
        </div>
      </div>

      {/* 动画 CSS */}
      <style>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes modalSlideIn {
          from { transform: translate(-50%, -48%) scale(0.96); opacity: 0; }
          to { transform: translate(-50%, -50%) scale(1); opacity: 1; }
        }
      `}</style>
    </>
  );
};

export default ModuleModal;
