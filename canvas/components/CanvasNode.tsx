import React, { useCallback, useRef } from 'react';
import { Group, Rect, Text } from 'react-konva';
import Konva from 'konva';
import { useCanvasStore } from '../store/canvasStore';
import { NODE_DEFINITIONS, NodeId } from '../store/nodeTypes';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { CollapsedNode } from './CollapsedNode';

interface CanvasNodeProps {
  nodeId: NodeId;
}

export const CanvasNode: React.FC<CanvasNodeProps> = ({ nodeId }) => {
  const groupRef = useRef<Konva.Group>(null);

  const { nodes, expandedNodeId, selectedNodeId, moveNode, expandNode, selectNode, focusNode } =
    useCanvasStore();

  const nodePos = nodes[nodeId];
  const def = NODE_DEFINITIONS[nodeId];
  const isExpanded = expandedNodeId === nodeId;
  const isSelected = selectedNodeId === nodeId;
  const isCollapsed = !isExpanded;

  // Drag handling
  const handleDragEnd = useCallback(
    (e: Konva.KonvaEventObject<DragEvent>) => {
      const node = e.target;
      moveNode(nodeId, node.x(), node.y());
    },
    [nodeId, moveNode]
  );

  // Double click to expand/collapse
  const handleDblClick = useCallback(() => {
    if (isExpanded) {
      useCanvasStore.getState().collapseNode();
    } else {
      expandNode(nodeId);
      focusNode(nodeId);
    }
  }, [isExpanded, nodeId, expandNode, focusNode]);

  // Single click to select
  const handleClick = useCallback(() => {
    selectNode(nodeId);
  }, [nodeId, selectNode]);

  // Render collapsed or expanded content
  if (isExpanded) {
    return (
      <ExpandedNodeContent
        nodeId={nodeId}
        x={nodePos.x}
        y={nodePos.y}
        width={nodePos.width}
        height={nodePos.height}
        def={def}
        isSelected={isSelected}
        onDragEnd={handleDragEnd}
        onDblClick={handleDblClick}
        onClick={handleClick}
        groupRef={groupRef}
      />
    );
  }

  return (
    <CollapsedNode
      nodeId={nodeId}
      x={nodePos.x}
      y={nodePos.y}
      width={def.collapsedWidth}
      height={def.collapsedHeight}
      def={def}
      isSelected={isSelected}
      onDragEnd={handleDragEnd}
      onDblClick={handleDblClick}
      onClick={handleClick}
    />
  );
};

/** Expanded node: large panel with header bar + content area */
interface ExpandedNodeContentProps {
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
  groupRef: React.RefObject<Konva.Group>;
}

const ExpandedNodeContent: React.FC<ExpandedNodeContentProps> = ({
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
  groupRef,
}) => {
  const headerHeight = 40;

  return (
    <Group
      ref={groupRef}
      x={x}
      y={y}
      draggable
      onDragEnd={onDragEnd}
      onDblClick={onDblClick}
      onClick={onClick}
    >
      {/* Shadow */}
      <Rect
        width={width}
        height={height}
        fill="black"
        opacity={0.3}
        cornerRadius={12}
        offsetX={4}
        offsetY={4}
        listening={false}
      />

      {/* Main panel */}
      <Rect
        width={width}
        height={height}
        fill={colors.bgNodeExpanded}
        cornerRadius={12}
        stroke={isSelected ? def.color : colors.border}
        strokeWidth={isSelected ? 2 : 1}
      />

      {/* Header bar */}
      <Rect
        width={width}
        height={headerHeight}
        fill={colors.bgHeader}
        cornerRadius={[12, 12, 0, 0]}
      />
      <Rect
        y={headerHeight - 1}
        width={width}
        height={1}
        fill={colors.border}
      />

      {/* Icon */}
      <Text
        x={spacing.md}
        y={(headerHeight - 20) / 2}
        text={def.icon}
        fontSize={18}
      />

      {/* Title */}
      <Text
        x={spacing.md + 28}
        y={(headerHeight - typography.fontSize.base) / 2}
        text={def.label}
        fontSize={typography.fontSize.base}
        fontFamily={typography.fontFamily}
        fill={colors.textPrimary}
        fontWeight={typography.fontWeight.bold}
      />

      {/* Collapse button */}
      <Text
        x={width - 70}
        y={(headerHeight - 14) / 2}
        text="折叠 [—]"
        fontSize={typography.fontSize.xs}
        fontFamily={typography.fontFamily}
        fill={colors.textMuted}
        onClick={(e) => {
          e.cancelBubble = true;
          useCanvasStore.getState().collapseNode();
        }}
      />

      {/* Content area placeholder */}
      <Text
        x={spacing.lg}
        y={headerHeight + spacing.xl}
        text={`[${def.label} 内容区域]`}
        fontSize={typography.fontSize.lg}
        fontFamily={typography.fontFamily}
        fill={colors.textMuted}
      />
      <Text
        x={spacing.lg}
        y={headerHeight + spacing.xl + 30}
        text="双击标题栏折叠 | 内容将在后续 Phase 中实现"
        fontSize={typography.fontSize.sm}
        fontFamily={typography.fontFamily}
        fill={colors.textMuted}
      />
    </Group>
  );
};

export default CanvasNode;
