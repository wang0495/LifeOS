export const shapes = {
  // Border radius
  radius: {
    sm: 4,
    md: 8,
    lg: 12,
    xl: 16,
    full: 9999,
  },

  // Shadow offsets (for Konva shadow*)
  shadow: {
    sm: { offsetX: 0, offsetY: 2, blur: 4, opacity: 0.3 },
    md: { offsetX: 0, offsetY: 4, blur: 12, opacity: 0.4 },
    lg: { offsetX: 0, offsetY: 8, blur: 24, opacity: 0.5 },
  },

  // Default node dimensions
  node: {
    collapsed: { width: 200, height: 140 },
    expanded: { width: 600, height: 450 },
    aiExpanded: { width: 500, height: 600 },
  },

  // Minimap
  minimap: { width: 200, height: 150 },
} as const;
