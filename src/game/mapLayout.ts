import { EXPEDITION_REGIONS, ExpeditionRegion } from './map';
import { MapNode } from './types';

export const MAP_VIEW_WIDTH = 800;
export const MAP_VIEW_HEIGHT = 580;

export interface NodeCanvasCoord {
  x: number;
  y: number;
  xPct: number;
  yPct: number;
}

export interface RegionBandLayout {
  region: ExpeditionRegion;
  topPct: number;
  heightPct: number;
  centerYPct: number;
  dividerAfterY: number | null;
}

const ROW_BASE_Y: number[] = [524, 460, 396, 332, 268, 204, 140, 74];
const REGION_DIVIDERS_Y: number[] = [428, 300, 172];

function pseudoNoise(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1; // [-1, 1]
}

export function computeExpeditionNodeCoords(
  nodes: MapNode[],
  rows: number
): Map<string, NodeCanvasCoord> {
  const coords = new Map<string, NodeCanvasCoord>();
  const rowGroups = new Map<number, MapNode[]>();

  for (const node of nodes) {
    const list = rowGroups.get(node.row) ?? [];
    list.push(node);
    rowGroups.set(node.row, list);
  }

  for (const [row, list] of rowGroups.entries()) {
    list.sort((a, b) => a.col - b.col);
    const count = list.length;
    const baseY =
      ROW_BASE_Y[row] ??
      524 - (row / Math.max(1, rows - 1)) * (524 - 74);

    // Keep left [0..160] spacious for hand-inked region stamps
    const baseXs =
      count === 1
        ? [470]
        : count === 2
          ? [340, 600]
          : [232, 468, 704];

    const placedXs: number[] = [];

    for (let i = 0; i < count; i++) {
      const node = list[i];
      const baseX = baseXs[i] ?? 470;
      const isBoss = node.type === 'boss' || row === rows - 1;

      const jitterX = isBoss ? 0 : pseudoNoise(node.encounterSeed + row * 19 + i * 37) * 26;
      const jitterY = isBoss ? 0 : pseudoNoise(node.encounterSeed * 3 + row * 41 + i * 13) * 6;

      let x = Math.max(198, Math.min(734, baseX + jitterX));
      if (placedXs.length > 0) {
        const prevX = placedXs[placedXs.length - 1];
        if (x - prevX < 138) {
          x = Math.min(734, prevX + 138);
        }
      }
      placedXs.push(x);

      const y = Math.max(54, Math.min(540, baseY + jitterY));
      coords.set(node.id, {
        x,
        y,
        xPct: (x / MAP_VIEW_WIDTH) * 100,
        yPct: (y / MAP_VIEW_HEIGHT) * 100,
      });
    }
  }

  return coords;
}

export function computeRouteCurvePath(
  from: NodeCanvasCoord,
  to: NodeCanvasCoord,
  seed: number
): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const midX = (from.x + to.x) * 0.5;
  const midY = (from.y + to.y) * 0.5;
  const swayDir = dx > 15 ? -1 : dx < -15 ? 1 : pseudoNoise(seed) >= 0 ? 1 : -1;
  const swayMag = 14 + Math.abs(pseudoNoise(seed * 2.1)) * 12;
  const ctrlX = midX + swayDir * swayMag;
  const ctrlY = midY - dy * 0.04;
  return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}

export function getRegionBandLayouts(): RegionBandLayout[] {
  // Ordered top -> bottom for visual rendering (渊墟王座 -> 熔核圣殿 -> 幽影回廊 -> 灰烬外城)
  const bounds: Array<{ regionId: number; topY: number; bottomY: number; dividerAfterY: number | null }> = [
    { regionId: 3, topY: 0, bottomY: REGION_DIVIDERS_Y[2], dividerAfterY: REGION_DIVIDERS_Y[2] },
    { regionId: 2, topY: REGION_DIVIDERS_Y[2], bottomY: REGION_DIVIDERS_Y[1], dividerAfterY: REGION_DIVIDERS_Y[1] },
    { regionId: 1, topY: REGION_DIVIDERS_Y[1], bottomY: REGION_DIVIDERS_Y[0], dividerAfterY: REGION_DIVIDERS_Y[0] },
    { regionId: 0, topY: REGION_DIVIDERS_Y[0], bottomY: MAP_VIEW_HEIGHT, dividerAfterY: null },
  ];

  return bounds.map((b) => {
    const region = EXPEDITION_REGIONS.find((r) => r.id === b.regionId) ?? EXPEDITION_REGIONS[0];
    const topPct = (b.topY / MAP_VIEW_HEIGHT) * 100;
    const heightPct = ((b.bottomY - b.topY) / MAP_VIEW_HEIGHT) * 100;
    return {
      region,
      topPct,
      heightPct,
      centerYPct: topPct + heightPct * 0.5,
      dividerAfterY: b.dividerAfterY,
    };
  });
}
