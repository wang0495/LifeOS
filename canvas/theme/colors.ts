// LifeOS Theme - iOS / Instagram inspired light gradient aesthetic
export const colors = {
  // Background gradient stops
  gradientStart: '#E8D5F5',
  gradientMid: '#F5D5CE',
  gradientEnd: '#D5E8F5',
  bgCanvas: '#F0E6F6',

  // Frosted glass
  glassBg: 'rgba(255, 255, 255, 0.65)',
  glassBorder: 'rgba(255, 255, 255, 0.3)',
  glassShadow: 'rgba(0, 0, 0, 0.08)',

  // Chat bubbles
  bubbleAI: 'rgba(255, 255, 255, 0.85)',
  bubbleUser: 'rgba(120, 90, 200, 0.15)',

  // Text
  textPrimary: '#1a1a2e',
  textSecondary: '#6b6b8a',
  textMuted: '#9a9ab0',
  textAccent: '#7c5cbf',
  textOnAccent: '#ffffff',

  // Accent
  accent: '#7c5cbf',
  accentLight: '#a78bfa',
  accentBg: 'rgba(124, 92, 191, 0.1)',

  // Status pills
  pillBlue: '#3b82f6',
  pillOrange: '#f59e0b',
  pillGreen: '#22c55e',
  pillRed: '#ef4444',
  pillPurple: '#8b5cf6',

  // Module panel
  panelBg: 'rgba(255, 255, 255, 0.72)',
  panelBorder: 'rgba(255, 255, 255, 0.4)',

  // Inputs
  inputBg: 'rgba(255, 255, 255, 0.6)',
  inputBorder: 'rgba(0, 0, 0, 0.06)',
  inputFocus: '#7c5cbf',

  divider: 'rgba(0, 0, 0, 0.06)',
  shadowSm: 'rgba(0, 0, 0, 0.05)',
  shadowMd: 'rgba(0, 0, 0, 0.08)',
  shadowLg: 'rgba(0, 0, 0, 0.12)',
} as const;

export type ColorKey = keyof typeof colors;
