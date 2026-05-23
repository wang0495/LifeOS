import { create } from 'zustand';
import { NodeId, NODE_DEFINITIONS } from './nodeTypes';
import { shapes } from '../theme';

export interface NodePosition {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CanvasState {
  // Node positions and sizes
  nodes: Record<NodeId, NodePosition>;
  // Which node is currently expanded (null = all collapsed)
  expandedNodeId: NodeId | null;
  // Which node is selected
  selectedNodeId: NodeId | null;
  // Viewport
  viewport: {
    x: number;
    y: number;
    scale: number;
  };
  // Canvas dimensions
  canvasWidth: number;
  canvasHeight: number;

  // Actions
  moveNode: (id: NodeId, x: number, y: number) => void;
  expandNode: (id: NodeId) => void;
  collapseNode: () => void;
  selectNode: (id: NodeId | null) => void;
  setViewport: (x: number, y: number, scale: number) => void;
  setCanvasSize: (width: number, height: number) => void;
  resetLayout: () => void;
  focusNode: (id: NodeId) => void;
}

/** Calculate initial radial positions for all nodes */
function calculateDefaultPositions(): Record<NodeId, NodePosition> {
  const positions: Partial<Record<NodeId, NodePosition>> = {};
  const ringRadii = [0, 500, 850, 1250]; // px from center for each ring

  for (const [id, def] of Object.entries(NODE_DEFINITIONS)) {
    const radius = ringRadii[def.ring];
    const angleRad = (def.angle * Math.PI) / 180;
    const x = Math.cos(angleRad) * radius;
    const y = Math.sin(angleRad) * radius;

    positions[id as NodeId] = {
      x,
      y,
      width: def.collapsedWidth,
      height: def.collapsedHeight,
    };
  }

  return positions as Record<NodeId, NodePosition>;
}

const DEFAULT_POSITIONS = calculateDefaultPositions();

const LAYOUT_VERSION = 2;

/** Load saved positions from localStorage */
function loadSavedPositions(): Record<NodeId, NodePosition> | null {
  try {
    const version = localStorage.getItem('lifeos-canvas-version');
    if (version !== String(LAYOUT_VERSION)) {
      // Layout version mismatch - clear old data
      localStorage.removeItem('lifeos-canvas-layout');
      return null;
    }
    const saved = localStorage.getItem('lifeos-canvas-layout');
    if (saved) {
      return JSON.parse(saved);
    }
  } catch {
    // ignore
  }
  return null;
}

/** Save positions to localStorage */
function savePositions(nodes: Record<NodeId, NodePosition>) {
  try {
    localStorage.setItem('lifeos-canvas-layout', JSON.stringify(nodes));
    localStorage.setItem('lifeos-canvas-version', String(LAYOUT_VERSION));
  } catch {
    // ignore
  }
}

export const useCanvasStore = create<CanvasState>((set, get) => ({
  nodes: loadSavedPositions() || DEFAULT_POSITIONS,
  expandedNodeId: null,
  selectedNodeId: null,
  viewport: { x: 0, y: 0, scale: 0.45 },
  canvasWidth: typeof window !== 'undefined' ? window.innerWidth : 1920,
  canvasHeight: typeof window !== 'undefined' ? window.innerHeight : 1080,

  moveNode: (id, x, y) =>
    set((state) => {
      const nodes = {
        ...state.nodes,
        [id]: { ...state.nodes[id], x, y },
      };
      savePositions(nodes);
      return { nodes };
    }),

  expandNode: (id) => {
    const state = get();
    const def = NODE_DEFINITIONS[id];
    const node = state.nodes[id];

    // Resize to expanded dimensions
    const nodes = {
      ...state.nodes,
      [id]: {
        ...node,
        width: id === 'ai' ? shapes.node.aiExpanded.width : def.expandedWidth,
        height: id === 'ai' ? shapes.node.aiExpanded.height : def.expandedHeight,
      },
    };
    savePositions(nodes);

    set({
      expandedNodeId: id,
      selectedNodeId: id,
      nodes,
    });
  },

  collapseNode: () =>
    set((state) => {
      if (!state.expandedNodeId) return state;

      const id = state.expandedNodeId;
      const def = NODE_DEFINITIONS[id];
      const node = state.nodes[id];

      // Resize back to collapsed dimensions
      const nodes = {
        ...state.nodes,
        [id]: {
          ...node,
          width: def.collapsedWidth,
          height: def.collapsedHeight,
        },
      };
      savePositions(nodes);

      return {
        expandedNodeId: null,
        nodes,
      };
    }),

  selectNode: (id) => set({ selectedNodeId: id }),

  setViewport: (x, y, scale) => set({ viewport: { x, y, scale } }),

  setCanvasSize: (width, height) => set({ canvasWidth: width, canvasHeight: height }),

  resetLayout: () => {
    localStorage.removeItem('lifeos-canvas-layout');
    set({
      nodes: { ...DEFAULT_POSITIONS },
      expandedNodeId: null,
      selectedNodeId: null,
      viewport: { x: 0, y: 0, scale: 0.45 },
    });
  },

  focusNode: (id) => {
    const state = get();
    const node = state.nodes[id];
    if (!node) return;

    // Center viewport on the node
    const scale = 1.0;
    const x = state.canvasWidth / 2 - node.x - node.width / 2;
    const y = state.canvasHeight / 2 - node.y - node.height / 2;

    set({ viewport: { x, y, scale } });
  },
}));
