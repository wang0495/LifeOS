import React, { useState, useCallback, useEffect, createPortal } from 'react';
import { Group, Rect, Text } from 'react-konva';
import { Html } from 'react-konva-utils';
import Konva from 'konva';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';

interface KInputProps {
  x: number;
  y: number;
  width: number;
  height?: number;
  value: string;
  placeholder?: string;
  fontSize?: number;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  /** If true, the HTML input is always visible (for frequent input) */
  alwaysHtml?: boolean;
}

export const KInput: React.FC<KInputProps> = ({
  x,
  y,
  width,
  height = 32,
  value,
  placeholder = '',
  fontSize = typography.fontSize.sm,
  onChange,
  onSubmit,
  alwaysHtml = false,
}) => {
  const [isEditing, setIsEditing] = useState(alwaysHtml);

  const handleFocus = useCallback(() => {
    setIsEditing(true);
  }, []);

  const handleBlur = useCallback(() => {
    if (!alwaysHtml) setIsEditing(false);
  }, [alwaysHtml]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' && onSubmit) {
        onSubmit(value);
      }
      if (e.key === 'Escape') {
        setIsEditing(false);
      }
    },
    [onSubmit, value]
  );

  return (
    <Group x={x} y={y}>
      {/* Background rect */}
      <Rect
        width={width}
        height={height}
        fill={colors.bgInput}
        cornerRadius={6}
        stroke={isEditing ? colors.borderFocus : colors.border}
        strokeWidth={1}
        onClick={handleFocus}
      />

      {isEditing ? (
        <Html
          divProps={{
            style: {
              position: 'absolute',
              top: 0,
              left: 0,
              width: `${width}px`,
              height: `${height}px`,
              pointerEvents: 'auto',
            },
          }}
        >
          <input
            autoFocus
            value={value}
            placeholder={placeholder}
            onChange={(e) => onChange?.(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            style={{
              width: '100%',
              height: '100%',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: colors.textPrimary,
              fontSize: `${fontSize}px`,
              fontFamily: typography.fontFamily,
              padding: `0 ${spacing.sm}px`,
              borderRadius: 6,
              boxSizing: 'border-box',
            }}
          />
        </Html>
      ) : (
        <Text
          x={spacing.sm}
          y={(height - fontSize) / 2}
          width={width - spacing.sm * 2}
          text={value || placeholder}
          fontSize={fontSize}
          fontFamily={typography.fontFamily}
          fill={value ? colors.textPrimary : colors.textMuted}
        />
      )}
    </Group>
  );
};

export default KInput;
