import React, { useState, useCallback, useRef } from 'react';
import { Group, Rect, Text } from 'react-konva';
import Konva from 'konva';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';

interface KCheckboxProps {
  x: number;
  y: number;
  checked: boolean;
  label?: string;
  onChange?: (checked: boolean) => void;
}

export const KCheckbox: React.FC<KCheckboxProps> = ({
  x,
  y,
  checked,
  label,
  onChange,
}) => {
  const size = 16;

  return (
    <Group
      x={x}
      y={y}
      onClick={() => onChange?.(!checked)}
    >
      {/* Checkbox box */}
      <Rect
        width={size}
        height={size}
        fill={checked ? colors.accent : 'transparent'}
        cornerRadius={3}
        stroke={checked ? colors.accent : colors.border}
        strokeWidth={1.5}
      />

      {/* Checkmark */}
      {checked && (
        <Text
          x={2}
          y={0}
          text="✓"
          fontSize={13}
          fill="#ffffff"
          fontFamily={typography.fontFamily}
        />
      )}

      {/* Label */}
      {label && (
        <Text
          x={size + 6}
          y={(size - typography.fontSize.sm) / 2}
          text={label}
          fontSize={typography.fontSize.sm}
          fontFamily={typography.fontFamily}
          fill={colors.textPrimary}
        />
      )}
    </Group>
  );
};

export default KCheckbox;
