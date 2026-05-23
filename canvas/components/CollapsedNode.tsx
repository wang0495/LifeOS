import React from 'react';
import { Group, Rect, Text, Line, Circle } from 'react-konva';
import Konva from 'konva';
import { NodeId, NODE_DEFINITIONS } from '../store/nodeTypes';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';

interface CollapsedNodeProps {
  nodeId: NodeId;
  x: number;
  y: number;
  width: number;
  height: number;
  def: (typeof NODE_DEFINITIONS)[NodeId];
  isSelected: boolean;
  onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDblClick: () => void;
  onClick: () => void;
}

/** Generate a deterministic summary based on node type */
function getNodeSummary(nodeId: NodeId): { line1: string; line2: string; progress: number } {
  const summaries: Record<NodeId, { line1: string; line2: string; progress: number }> = {
    ai: { line1: '灵犀在线', line2: '随时待命', progress: 1 },
    tasks: { line1: '3 项待办', line2: '今日已完成 5 项', progress: 0.62 },
    calendar: { line1: '2 个日程', line2: '下一个: 14:00 会议', progress: 0.3 },
    emotions: { line1: '😊 平静', line2: '本周情绪稳定', progress: 0.8 },
    pomodoro: { line1: '4 个番茄', line2: '今日专注 2h', progress: 0.5 },
    habits: { line1: '5/7 打卡', line2: '连续 7 天', progress: 0.71 },
    diary: { line1: '最近: 昨天', line2: '本周写了 3 篇', progress: 0.43 },
    finance: { line1: '本月 ¥1,200', line2: '今日 ¥35', progress: 0.4 },
    social: { line1: '12 位联系人', line2: '3 位待维护', progress: 0.75 },
    fitness: { line1: '今日: 慢跑', line2: '本周运动 4 次', progress: 0.57 },
    reading: { line1: '在读 2 本', line2: '今日 30 分钟', progress: 0.35 },
    creative: { line1: '8 条灵感', line2: '2 个项目', progress: 0.6 },
    lifemap: { line1: '3 个目标', line2: '最近里程碑: 上周', progress: 0.45 },
    futureletter: { line1: '2 封待开启', line2: '最近一封: 下月', progress: 0.2 },
    learning: { line1: '5 个任务', line2: '本周完成 3 个', progress: 0.6 },
    course: { line1: '今日 2 节课', line2: '本周 8 节', progress: 0.25 },
    happy: { line1: '今日 3 件', line2: '累计 47 件', progress: 0.7 },
    recipe: { line1: '收藏 12 个', line2: '最近: 番茄炒蛋', progress: 0.5 },
    inbox: { line1: '5 条速记', line2: '今日新增 2 条', progress: 0.4 },
    wishlist: { line1: '4 个心愿', line2: '预算 ¥800', progress: 0.3 },
    settings: { line1: '系统设置', line2: '数据管理', progress: 0 },
    work: { line1: '3 项工作', line2: '今日已完成 1 项', progress: 0.33 },
  };
  return summaries[nodeId];
}

export const CollapsedNode: React.FC<CollapsedNodeProps> = ({
  nodeId,
  x,
  y,
  width,
  height,
  def,
  isSelected,
  onDragEnd,
  onDblClick,
  onClick,
}) => {
  const headerHeight = 36;
  const padding = 12;
  const summary = getNodeSummary(nodeId);
  const cornerR = 12;

  return (
    <Group
      x={x}
      y={y}
      draggable
      onDragEnd={onDragEnd}
      onDblClick={onDblClick}
      onClick={onClick}
    >
      {/* Glow effect behind card when selected */}
      {isSelected && (
        <Rect
          width={width + 8}
          height={height + 8}
          x={-4}
          y={-4}
          fill="transparent"
          cornerRadius={cornerR + 4}
          shadowColor={def.color}
          shadowBlur={20}
          shadowOpacity={0.4}
          listening={false}
        />
      )}

      {/* Main card with gradient-like effect (two rects) */}
      <Rect
        width={width}
        height={height}
        fill="#0f0f24"
        cornerRadius={cornerR}
        listening={false}
      />
      <Rect
        width={width}
        height={height}
        fill={colors.bgNode}
        cornerRadius={cornerR}
        stroke={isSelected ? def.color : 'rgba(255,255,255,0.06)'}
        strokeWidth={isSelected ? 1.5 : 1}
        listening={false}
      />

      {/* Colored left accent bar */}
      <Rect
        width={3}
        height={height - 20}
        x={1}
        y={10}
        cornerRadius={1.5}
        fill={def.color}
        listening={false}
      />

      {/* Header: icon + title */}
      <Text
        x={padding + 4}
        y={8}
        text={def.icon}
        fontSize={18}
      />
      <Text
        x={padding + 28}
        y={10}
        text={def.label}
        fontSize={typography.fontSize.base}
        fontFamily={typography.fontFamily}
        fill={colors.textPrimary}
      />

      {/* Subtle separator */}
      <Line
        points={[padding, headerHeight, width - padding, headerHeight]}
        stroke="rgba(255,255,255,0.05)"
        strokeWidth={1}
        listening={false}
      />

      {/* Summary line 1 */}
      <Text
        x={padding + 4}
        y={headerHeight + 10}
        text={summary.line1}
        fontSize={typography.fontSize.sm}
        fontFamily={typography.fontFamily}
        fill={colors.textPrimary}
        opacity={0.9}
      />

      {/* Summary line 2 */}
      <Text
        x={padding + 4}
        y={headerHeight + 28}
        text={summary.line2}
        fontSize={typography.fontSize.xs}
        fontFamily={typography.fontFamily}
        fill={colors.textSecondary}
      />

      {/* Progress bar */}
      {summary.progress > 0 && (
        <>
          <Rect
            x={padding + 4}
            y={height - 18}
            width={width - padding * 2 - 8}
            height={3}
            cornerRadius={1.5}
            fill="rgba(255,255,255,0.06)"
            listening={false}
          />
          <Rect
            x={padding + 4}
            y={height - 18}
            width={(width - padding * 2 - 8) * summary.progress}
            height={3}
            cornerRadius={1.5}
            fill={def.color}
            opacity={0.8}
            listening={false}
          />
        </>
      )}
    </Group>
  );
};

export default CollapsedNode;
