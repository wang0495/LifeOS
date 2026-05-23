import React from 'react';
import { Group, Rect, Text } from 'react-konva';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';

interface KCardProps {
  x: number;
  y: number;
  width: number;
  height: number;
  title?: string;
  subtitle?: string;
  accentColor?: string;
  children?: React.ReactNode;
  onClick?: () => void;
}

export const KCard: React.FC<KCardProps> = ({
  x,
  y,
  width,
  height,
  title,
  subtitle,
  accentColor = colors.accent,
  children,
  onClick,
}) => {
  return (
    <Group x={x} y={y} onClick={onClick}>
      {/* Card background */}
      <Rect
        width={width}
        height={height}
        fill={colors.bgNode}
        cornerRadius={8}
        stroke={colors.border}
        strokeWidth={1}
      />

      {/* Top accent line */}
      <Rect
        width={width}
        height={3}
        cornerRadius={[8, 8, 0, 0]}
        fill={accentColor}
      />

      {/* Title */}
      {title && (
        <Text
          x={spacing.md}
          y={spacing.md + 4}
          width={width - spacing.md * 2}
          text={title}
          fontSize={typography.fontSize.base}
          fontFamily={typography.fontFamily}
          fill={colors.textPrimary}
          fontWeight={typography.fontWeight.bold}
        />
      )}

      {/* Subtitle */}
      {subtitle && (
        <Text
          x={spacing.md}
          y={spacing.md + 4 + (title ? 22 : 0)}
          width={width - spacing.md * 2}
          text={subtitle}
          fontSize={typography.fontSize.xs}
          fontFamily={typography.fontFamily}
          fill={colors.textSecondary}
        />
      )}

      {/* Children (additional content) */}
      {children}
    </Group>
  );
};

export default KCard;
