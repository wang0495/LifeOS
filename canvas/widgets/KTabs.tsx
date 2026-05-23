import React, { useState, useCallback } from 'react';
import { Group, Rect, Text } from 'react-konva';
import Konva from 'konva';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';

interface KTabsProps {
  x: number;
  y: number;
  width: number;
  tabs: string[];
  activeIndex: number;
  onChange?: (index: number) => void;
}

export const KTabs: React.FC<KTabsProps> = ({
  x,
  y,
  width,
  tabs,
  activeIndex,
  onChange,
}) => {
  const tabWidth = width / tabs.length;
  const height = 28;

  return (
    <Group x={x} y={y}>
      {/* Tab background */}
      <Rect
        width={width}
        height={height}
        fill={colors.bgInput}
        cornerRadius={6}
      />

      {/* Active indicator */}
      <Rect
        x={activeIndex * tabWidth + 2}
        y={2}
        width={tabWidth - 4}
        height={height - 4}
        fill={colors.bgNode}
        cornerRadius={4}
      />

      {/* Tab labels */}
      {tabs.map((tab, i) => (
        <Text
          key={i}
          x={i * tabWidth}
          y={(height - typography.fontSize.xs) / 2}
          width={tabWidth}
          text={tab}
          fontSize={typography.fontSize.xs}
          fontFamily={typography.fontFamily}
          fill={i === activeIndex ? colors.textPrimary : colors.textMuted}
          align="center"
          onClick={() => onChange?.(i)}
        />
      ))}
    </Group>
  );
};

export default KTabs;
