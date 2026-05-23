import React from 'react';
import { Group, Rect, Text } from 'react-konva';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';

interface KTagProps {
  x: number;
  y: number;
  text: string;
  color?: string;
  variant?: 'solid' | 'outline';
}

export const KTag: React.FC<KTagProps> = ({
  x,
  y,
  text,
  color = colors.accent,
  variant = 'solid',
}) => {
  const padding = { x: 8, y: 4 };
  const fontSize = typography.fontSize.xs;
  const height = fontSize + padding.y * 2;
  // Estimate text width
  const textWidth = text.length * fontSize * 0.6;
  const width = textWidth + padding.x * 2;

  return (
    <Group x={x} y={y}>
      <Rect
        width={width}
        height={height}
        fill={variant === 'solid' ? color : 'transparent'}
        cornerRadius={4}
        stroke={variant === 'outline' ? color : 'transparent'}
        strokeWidth={1}
        opacity={variant === 'solid' ? 0.2 : 1}
      />
      <Text
        x={padding.x}
        y={padding.y}
        text={text}
        fontSize={fontSize}
        fontFamily={typography.fontFamily}
        fill={variant === 'solid' ? color : color}
      />
    </Group>
  );
};

export default KTag;
