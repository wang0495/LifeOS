import React from 'react';
import { Rect, Group } from 'react-konva';
import { colors } from '../../theme/colors';

interface KProgressBarProps {
  x: number;
  y: number;
  width: number;
  height?: number;
  progress: number; // 0 to 1
  color?: string;
  bgColor?: string;
  cornerRadius?: number;
}

export const KProgressBar: React.FC<KProgressBarProps> = ({
  x,
  y,
  width,
  height = 4,
  progress,
  color = colors.accent,
  bgColor = colors.border,
  cornerRadius = 2,
}) => {
  const clampedProgress = Math.max(0, Math.min(1, progress));

  return (
    <Group x={x} y={y}>
      {/* Background track */}
      <Rect
        width={width}
        height={height}
        fill={bgColor}
        cornerRadius={cornerRadius}
        listening={false}
      />
      {/* Progress fill */}
      <Rect
        width={width * clampedProgress}
        height={height}
        fill={color}
        cornerRadius={cornerRadius}
        listening={false}
      />
    </Group>
  );
};

export default KProgressBar;
