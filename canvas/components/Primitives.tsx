/**
 * Primitives.tsx — LifeOS 子页面 UI 原语
 * 扁平、透明、紧凑，适配毛玻璃 Modal 内部
 */
import React, { useState } from 'react';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

const ff = { fontFamily: typography.fontFamily };

// ─── Row（替代 GlassCard，扁平行） ────────────────────────

export const Row: React.FC<{
  children: React.ReactNode;
  onClick?: () => void;
  style?: React.CSSProperties;
}> = ({ children, onClick, style }) => (
  <div
    onClick={onClick}
    onMouseEnter={onClick ? e => { e.currentTarget.style.background = `${colors.accent}06`; } : undefined}
    onMouseLeave={onClick ? e => { e.currentTarget.style.background = 'transparent'; } : undefined}
    style={{
      display: 'flex', alignItems: 'center', gap: 12,
      padding: '10px 0',
      borderBottom: `1px solid ${colors.divider}`,
      cursor: onClick ? 'pointer' : undefined,
      transition: 'background 0.12s',
      ...style,
    }}
  >
    {children}
  </div>
);

// ─── Tag（极小标签，最多一个/条目） ────────────────────────

export const Tag: React.FC<{ label: string; color?: string }> = ({ label, color = colors.accent }) => (
  <span style={{
    padding: '2px 8px', borderRadius: 10,
    background: `${color}14`, color,
    fontSize: 11, ...ff, fontWeight: 500,
    whiteSpace: 'nowrap', flexShrink: 0,
  }}>{label}</span>
);

// ─── Btn（紧凑按钮） ──────────────────────────────────────

export const Btn: React.FC<{
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  onClick?: (e?: React.MouseEvent) => void;
  style?: React.CSSProperties;
}> = ({ children, variant = 'primary', size = 'md', onClick, style }) => {
  const base: React.CSSProperties = {
    border: 'none', borderRadius: 8, cursor: 'pointer',
    ...ff, fontWeight: 500,
    fontSize: size === 'sm' ? 12 : 13,
    padding: size === 'sm' ? '3px 10px' : '5px 14px',
    transition: 'opacity 0.12s',
    whiteSpace: 'nowrap',
    ...style,
  };
  const v: Record<string, React.CSSProperties> = {
    primary: { background: colors.accent, color: '#fff' },
    secondary: { background: colors.inputBg, color: colors.textPrimary, border: `1px solid ${colors.inputBorder}` },
    ghost: { background: 'transparent', color: colors.textSecondary },
    danger: { background: 'transparent', color: colors.pillRed, fontSize: 12 },
  };
  return <button onClick={onClick as any} style={{ ...base, ...v[variant] }}>{children}</button>;
};

// ─── Input（文本输入） ────────────────────────────────────

export const Input: React.FC<{
  value: string | number;
  onChange: (v: string) => void;
  placeholder?: string;
  style?: React.CSSProperties;
  type?: 'text' | 'number';
  multiline?: boolean;
}> = ({ value, onChange, placeholder, style, type = 'text', multiline }) => {
  const strVal = String(value ?? '');
  const base: React.CSSProperties = {
    padding: '5px 10px', borderRadius: 8,
    border: `1px solid ${colors.inputBorder}`,
    background: colors.inputBg,
    ...ff, fontSize: 13,
    color: colors.textPrimary, outline: 'none',
    width: '100%',
    boxSizing: 'border-box',
    ...style,
  };
  if (multiline) {
    return <textarea value={strVal} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={3} style={{ ...base, resize: 'vertical' }} />;
  }
  return <input type={type} value={strVal} onChange={e => onChange(e.target.value)} placeholder={placeholder} style={base} />;
};

// ─── Select（样式化下拉） ──────────────────────────────────

export const Select: React.FC<{
  value: string;
  onChange: (v: string) => void;
  options: readonly { value: string; label: string }[];
  style?: React.CSSProperties;
}> = ({ value, onChange, options, style }) => (
  <select
    value={value}
    onChange={e => onChange(e.target.value)}
    style={{
      padding: '5px 10px', borderRadius: 8,
      border: `1px solid ${colors.inputBorder}`,
      background: colors.inputBg,
      ...ff, fontSize: 13,
      color: colors.textPrimary, outline: 'none',
      cursor: 'pointer',
      ...style,
    }}
  >
    {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
  </select>
);

// ─── Progress（极简进度条） ────────────────────────────────

export const Progress: React.FC<{ value: number; color?: string; style?: React.CSSProperties }> = ({ value, color = colors.accent, style }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, ...style }}>
    <div style={{ flex: 1, height: 4, borderRadius: 2, background: 'rgba(0,0,0,0.04)', overflow: 'hidden' }}>
      <div style={{ height: '100%', borderRadius: 2, background: color, width: `${Math.min(100, Math.max(0, value))}%`, transition: 'width 0.3s' }} />
    </div>
    <span style={{ fontSize: 11, color: colors.textMuted, ...ff, minWidth: 28 }}>{value}%</span>
  </div>
);

// ─── Stat（统计数字） ──────────────────────────────────────

export const Stat: React.FC<{ value: string | number; label: string; color?: string }> = ({ value, label, color = colors.textPrimary }) => (
  <div style={{ textAlign: 'center', minWidth: 60 }}>
    <div style={{ fontSize: 18, fontWeight: 700, color, ...ff }}>{value}</div>
    <div style={{ fontSize: 11, color: colors.textMuted, ...ff }}>{label}</div>
  </div>
);

// ─── Tabs（标签切换） ──────────────────────────────────────

export const Tabs: React.FC<{
  items: readonly { key: string; label: string }[];
  active: string;
  onChange: (key: string) => void;
}> = ({ items, active, onChange }) => (
  <div style={{ display: 'flex', gap: 4, marginBottom: 12 }}>
    {items.map(({ key, label }) => (
      <span
        key={key}
        onClick={() => onChange(key)}
        style={{
          padding: '4px 12px', borderRadius: 14, cursor: 'pointer',
          fontSize: 12, ...ff,
          background: active === key ? `${colors.accent}12` : 'transparent',
          color: active === key ? colors.accent : colors.textMuted,
          fontWeight: active === key ? 500 : 400,
          transition: 'all 0.12s',
        }}
      >{label}</span>
    ))}
  </div>
);

// ─── Check（圆形勾选） ────────────────────────────────────

export const Check: React.FC<{ checked: boolean; onClick: () => void }> = ({ checked, onClick }) => (
  <div
    onClick={onClick}
    style={{
      width: 22, height: 22, borderRadius: 11, flexShrink: 0,
      border: `2px solid ${checked ? colors.pillGreen : colors.inputBorder}`,
      background: checked ? colors.pillGreen : 'transparent',
      cursor: 'pointer',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: '#fff', fontSize: 12, fontWeight: 'bold',
      transition: 'all 0.15s',
    }}
  >{checked ? '✓' : ''}</div>
);

// ─── Empty（空状态） ──────────────────────────────────────

export const Empty: React.FC<{ text: string }> = ({ text }) => (
  <div style={{
    textAlign: 'center', padding: '32px 0',
    color: colors.textMuted, fontSize: 13, ...ff,
  }}>{text}</div>
);

// ─── FormBox（表单区，无卡片、无背景） ─────────────────────

export const FormBox: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{
    paddingBottom: 12, marginBottom: 8,
    borderBottom: `1px solid ${colors.divider}`,
  }}>{children}</div>
);

// ─── Overlay（弹窗遮罩，用于编辑等） ──────────────────────

export const Overlay: React.FC<{ onClose: () => void; children: React.ReactNode }> = ({ onClose, children }) => (
  <div
    onClick={onClose}
    style={{
      position: 'fixed', inset: 0, zIndex: 300,
      background: 'rgba(0,0,0,0.25)',
      backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}
  >
    <div
      onClick={e => e.stopPropagation()}
      style={{
        width: 420, maxHeight: '75vh',
        background: 'rgba(255,255,255,0.92)',
        backdropFilter: 'blur(20px)',
        borderRadius: 16, padding: 20,
        boxShadow: `0 8px 40px ${colors.shadowLg}`,
        display: 'flex', flexDirection: 'column',
      }}
    >
      {children}
    </div>
  </div>
);
