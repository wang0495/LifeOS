import React from 'react';
import { Group, Rect, Text } from 'react-konva';
import Konva from 'konva';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';

interface KButtonProps {
  x: number;
  y: number;
  width?: number;
  height?: number;
  text: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  fontSize?: number;
  onClick?: (e: Konva.KonvaEventObject<MouseEvent>) => void;
}

export const KButton: React.FC<KButtonProps> = ({
  x,
  y,
  width = 80,
  height = 32,
  text,
  variant = 'secondary',
  fontSize = typography.fontSize.sm,
  onClick,
}) => {
  const bgColor = {
    primary: colors.accent,
    secondary: colors.bgHeader,
    ghost: 'transparent',
    danger: colors.textDanger,
  }[variant];

  const textColor = {
    primary: '#ffffff',
    secondary: colors.textPrimary,
    ghost: colors.textSecondary,
    danger: '#ffffff',
  }[variant];

  const borderColor = {
    primary: colors.accent,
    secondary: colors.border,
    ghost: 'transparent',
    danger: colors.textDanger,
  }[variant];

  return (
    <Group x={x} y={y} onClick={onClick}>
      <Rect
        width={width}
        height={height}
        fill={bgColor}
        cornerRadius={6}
        stroke={borderColor}
        strokeWidth={1}
      />
      <Text
        x={0}
        y={(height - fontSize) / 2}
        width={width}
        text={text}
        fontSize={fontSize}
        fontFamily={typography.fontFamily}
        fill={textColor}
        align="center"
      />
    </Group>
  );
};

export default KButton;
