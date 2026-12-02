import { EXPEDITION_REGIONS, ExpeditionRegion } from './map';
import { MapNode } from './types';

export const MAP_VIEW_WIDTH = 920;
export const MAP_VIEW_HEIGHT = 760;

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

const ROW_BASE_Y: number[] = [686, 594, 502, 410, 318, 226, 136, 62];
const REGION_DIVIDERS_Y: number[] = [548, 364, 180];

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
      686 - (row / Math.max(1, rows - 1)) * (686 - 62);

    // Keep left [0..175] clear for region stamps and right margin clear for parchment artwork
    const baseXs =
      count === 1
        ? [510]
        : count === 2
          ? [365, 655]
          : [255, 510, 765];

    const placedXs: number[] = [];

    for (let i = 0; i < count; i++) {
      const node = list[i];
      const baseX = baseXs[i] ?? 510;
      const isBoss = node.type === 'boss' || row === rows - 1;

      const jitterX = isBoss ? 0 : pseudoNoise(node.encounterSeed + row * 19 + i * 37) * 24;
      const jitterY = isBoss ? 0 : pseudoNoise(node.encounterSeed * 3 + row * 41 + i * 13) * 7;

      let x = Math.max(210, Math.min(820, baseX + jitterX));
      if (placedXs.length > 0) {
        const prevX = placedXs[placedXs.length - 1];
        if (x - prevX < 175) {
          x = Math.min(820, prevX + 175);
        }
      }
      placedXs.push(x);

      const y = Math.max(52, Math.min(706, baseY + jitterY));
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
  const swayMag = 12 + Math.abs(pseudoNoise(seed * 2.1)) * 10;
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
