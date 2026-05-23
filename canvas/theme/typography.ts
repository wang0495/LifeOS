export const typography = {
  // Font sizes in pixels
  fontSize: {
    xs: 10,
    sm: 12,
    base: 14,
    lg: 16,
    xl: 18,
    '2xl': 22,
    '3xl': 28,
  },

  // Font weights
  fontWeight: {
    light: 'normal' as const,
    normal: 'normal' as const,
    medium: 'bold' as const,
    bold: 'bold' as const,
  },

  // Font family
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif',

  // Line heights
  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.8,
  },
} as const;
