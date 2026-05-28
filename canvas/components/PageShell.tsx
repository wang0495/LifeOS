/**
 * PageShell.tsx — 极简页面容器
 * Modal header 已有标题+图标，这里只提供 subtitle 栏 + 滚动区
 */
import React from 'react';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

export interface PageShellProps {
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export const PageShell: React.FC<PageShellProps> = ({ subtitle, actions, children }) => (
  <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
    {(subtitle || actions) && (
      <div style={{
        padding: '6px 20px 8px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexShrink: 0,
      }}>
        <span style={{ fontSize: 12, color: colors.textMuted, fontFamily: typography.fontFamily }}>
          {subtitle}
        </span>
        {actions}
      </div>
    )}
    <div style={{ flex: 1, overflow: 'auto', padding: '0 20px 20px' }}>
      {children}
    </div>
  </div>
);

export default PageShell;
