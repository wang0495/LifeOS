import React from 'react';
import { useCanvasStore } from '../store/canvasStore';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

export const ZoomControls: React.FC = () => {
  const { viewport, setViewport, canvasWidth, canvasHeight, resetLayout } = useCanvasStore();

  const zoomIn = () => {
    const newScale = Math.min(3, viewport.scale * 1.2);
    // Zoom toward center of screen
    const cx = canvasWidth / 2;
    const cy = canvasHeight / 2;
    const newX = cx - (cx - viewport.x) * (newScale / viewport.scale);
    const newY = cy - (cy - viewport.y) * (newScale / viewport.scale);
    setViewport(newX, newY, newScale);
  };

  const zoomOut = () => {
    const newScale = Math.max(0.05, viewport.scale / 1.2);
    const cx = canvasWidth / 2;
    const cy = canvasHeight / 2;
    const newX = cx - (cx - viewport.x) * (newScale / viewport.scale);
    const newY = cy - (cy - viewport.y) * (newScale / viewport.scale);
    setViewport(newX, newY, newScale);
  };

  const fitAll = () => {
    setViewport(canvasWidth / 2, canvasHeight / 2, 0.3);
  };

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 20,
        left: 20,
        display: 'flex',
        gap: 6,
        alignItems: 'center',
        zIndex: 100,
      }}
    >
      <ZoomButton onClick={zoomOut} label="−" />
      <span
        style={{
          color: colors.textSecondary,
          fontSize: typography.fontSize.sm,
          fontFamily: typography.fontFamily,
          minWidth: 40,
          textAlign: 'center',
          userSelect: 'none',
        }}
      >
        {Math.round(viewport.scale * 100)}%
      </span>
      <ZoomButton onClick={zoomIn} label="+" />
      <ZoomButton onClick={fitAll} label="⊡" title="总览" />
      <ZoomButton onClick={resetLayout} label="↺" title="重置布局" />
    </div>
  );
};

const ZoomButton: React.FC<{ onClick: () => void; label: string; title?: string }> = ({
  onClick,
  label,
  title,
}) => (
  <button
    onClick={onClick}
    title={title}
    style={{
      width: 32,
      height: 32,
      border: `1px solid ${colors.border}`,
      borderRadius: 6,
      background: colors.bgNode,
      color: colors.textPrimary,
      fontSize: 16,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: typography.fontFamily,
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.background = colors.bgNodeHover;
      e.currentTarget.style.borderColor = colors.borderHover;
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.background = colors.bgNode;
      e.currentTarget.style.borderColor = colors.border;
    }}
  >
    {label}
  </button>
);

export default ZoomControls;
