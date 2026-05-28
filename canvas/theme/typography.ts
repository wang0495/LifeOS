export const typography = {
  // Font sizes in pixels
  fontSize: {
    xs: 11,
    sm: 13,
    base: 15,
    lg: 17,
    xl: 19,
    '2xl': 23,
    '3xl': 29,
  },

  // Font weights
  fontWeight: {
    light: '300' as const,
    normal: '400' as const,
    medium: '500' as const,
    bold: '600' as const,
  },

  // Font family — 加入手写感/圆润字体提升亲和力
  fontFamily: '"PingFang SC", "Microsoft YaHei UI", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans SC", sans-serif',

  // Line heights
  lineHeight: {
    tight: 1.3,
    normal: 1.6,
    relaxed: 1.85,
  },
} as const;
