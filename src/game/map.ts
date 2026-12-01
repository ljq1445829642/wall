import { BattlefieldRule, ExpeditionMap, MapNode, MapNodeType } from './types';

export interface ExpeditionRegion {
  id: number;
  name: string;
  subtitle: string;
  accent: string;
  rowStart: number;
  rowEnd: number;
}

export const EXPEDITION_REGIONS: ExpeditionRegion[] = [
  { id: 0, name: '灰烬外城', subtitle: '断壁烽燧', accent: '#c99345', rowStart: 0, rowEnd: 1 },
  { id: 1, name: '幽影回廊', subtitle: '迷雾石廊', accent: '#6d9cc9', rowStart: 2, rowEnd: 3 },
  { id: 2, name: '熔核圣殿', subtitle: '炽焰祭坛', accent: '#d96b4f', rowStart: 4, rowEnd: 5 },
  { id: 3, name: '渊墟王座', subtitle: '太初终焉', accent: '#a878d9', rowStart: 6, rowEnd: 7 },
];

export function getRegionForRow(row: number): ExpeditionRegion {
  return (
    EXPEDITION_REGIONS.find((reg) => row >= reg.rowStart && row <= reg.rowEnd) ??
    EXPEDITION_REGIONS[0]
  );
}

interface EncounterFlavor {
  title: string;
  subtitle: string;
  hazardTag: string;
}

const STANDARD_FLAVORS: EncounterFlavor[] = [
  { title: '风化哨塔', subtitle: '石像鬼 · 常规阵', hazardTag: '标准破阵' },
  { title: '幽影石廊', subtitle: '幽影狼骑 · 浮石阵', hazardTag: '标准破阵' },
  { title: '熔岩裂谷', subtitle: '炎爆核 · 石像鬼', hazardTag: '标准破阵' },
  { title: '青铜双壁', subtitle: '重甲阵 · 巫妖碑', hazardTag: '标准破阵' },
];

const SIEGE_FLAVORS: EncounterFlavor[] = [
  { title: '崩塌闸门', subtitle: '石阵下压 · 触线即死', hazardTag: '绝境压境' },
  { title: '重石倾泻', subtitle: '石阵下压 · 碎 16 块', hazardTag: '绝境压境' },
];

const TETRIS_FLAVORS: EncounterFlavor[] = [
  { title: '天降魔方', subtitle: '七色方块 · 全消退敌', hazardTag: '方块降临' },
  { title: '星落积木', subtitle: '方块下压 · 全消 4 组', hazardTag: '方块降临' },
];

const ELITE_FLAVORS: EncounterFlavor[] = [
  { title: '黑曜双子堡', subtitle: '双石像鬼 · 必得遗物', hazardTag: '精英守卫' },
  { title: '天谴祭坛', subtitle: '双巫妖碑 · 必得遗物', hazardTag: '精英守卫' },
];

function rollCombatRule(row: number, rand: () => number): BattlefieldRule {
  const r = rand();
  if (row === 0) {
    // Row 0 mixes all 3 battlefield types cleanly so every run feels immediately dynamic
    if (r < 0.42) return 'standard';
    if (r < 0.72) return 'siege';
    return 'tetris';
  }
  if (r < 0.46) return 'standard';
  if (r < 0.74) return 'siege';
  return 'tetris';
}

function createNodeMeta(
  row: number,
  type: MapNodeType,
  combatRule: BattlefieldRule | undefined,
  seed: number
): Pick<MapNode, 'title' | 'subtitle' | 'hazardTag'> {
  if (type === 'boss') {
    return {
      title: '渊墟巨像',
      subtitle: '终极领主',
      hazardTag: '领主战',
    };
  }
  if (type === 'elite') {
    if (combatRule === 'siege') {
      return { title: '精英压境', subtitle: '重石压线 · 必得遗物', hazardTag: '精英压境' };
    }
    if (combatRule === 'tetris') {
      return { title: '魔方禁卫', subtitle: '高压方块 · 必得遗物', hazardTag: '精英方块' };
    }
    return ELITE_FLAVORS[seed % ELITE_FLAVORS.length];
  }
  if (type === 'event') {
    return {
      title: '遗迹奇遇',
      subtitle: '未知机缘',
      hazardTag: '奇遇',
    };
  }
  if (type === 'campfire') {
    return {
      title: '星火营地',
      subtitle: '回血 · 淬锋 · 净化',
      hazardTag: '休整',
    };
  }
  if (type === 'shop') {
    return {
      title: '秘宝黑市',
      subtitle: '购置遗物与秘术',
      hazardTag: '黑市',
    };
  }

  if (combatRule === 'siege') {
    return SIEGE_FLAVORS[(row + seed) % SIEGE_FLAVORS.length];
  }
  if (combatRule === 'tetris') {
    return TETRIS_FLAVORS[(row + seed) % TETRIS_FLAVORS.length];
  }
  return STANDARD_FLAVORS[(row + seed) % STANDARD_FLAVORS.length];
}

/**
 * Generates an 8-row branching Expedition Map where combat encounters randomly
 * roll among Standard Bastion, Crushing Siege, and Tetromino Cascade as one cohesive game.
 */
export function generateExpeditionMap(act = 1, rand: () => number = Math.random): ExpeditionMap {
  const rowBlueprints: MapNodeType[][] = [
    ['combat', 'combat', 'combat'],
    ['combat', 'event', 'combat'],
    ['elite', 'combat', 'event'],
    ['campfire', 'shop', 'combat'],
    ['combat', 'elite', 'event'],
    ['shop', 'event', 'elite'],
    ['campfire', 'campfire'],
    ['boss'],
  ];

  for (let r = 1; r <= 5; r++) {
    const arr = [...rowBlueprints[r]];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    rowBlueprints[r] = arr;
  }

  const nodes: MapNode[] = [];
  const rowNodes: MapNode[][] = [];

  for (let r = 0; r < rowBlueprints.length; r++) {
    const types = rowBlueprints[r];
    const currentRow: MapNode[] = [];

    // Ensure Row 0 offers variety across the 3 starting paths without repeating identical rules on all 3
    const row0Rules: BattlefieldRule[] = ['standard', 'siege', 'tetris'];
    if (r === 0) {
      for (let i = row0Rules.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [row0Rules[i], row0Rules[j]] = [row0Rules[j], row0Rules[i]];
      }
    }

    for (let c = 0; c < types.length; c++) {
      const type = types[c];
      const seed = Math.floor(rand() * 1000) + r * 31 + c * 7;
      const combatRule: BattlefieldRule | undefined =
        type === 'combat' || type === 'elite'
          ? r === 0
            ? row0Rules[c % row0Rules.length]
            : rollCombatRule(r, rand)
          : undefined;
      const meta = createNodeMeta(r, type, combatRule, seed);
      const region = getRegionForRow(r);
      const node: MapNode = {
        id: `n-${r}-${c}`,
        row: r,
        col: c,
        regionId: region.id,
        regionName: region.name,
        type,
        combatRule,
        ...meta,
        encounterSeed: seed,
        nextIds: [],
        visited: false,
      };
      currentRow.push(node);
      nodes.push(node);
    }
    rowNodes.push(currentRow);
  }

  for (let r = 0; r < rowNodes.length - 1; r++) {
    const curr = rowNodes[r];
    const next = rowNodes[r + 1];

    if (next.length === 1) {
      for (const n of curr) n.nextIds.push(next[0].id);
      continue;
    }

    if (curr.length === 3 && next.length === 2) {
      curr[0].nextIds.push(next[0].id);
      curr[1].nextIds.push(next[0].id, next[1].id);
      curr[2].nextIds.push(next[1].id);
      continue;
    }

    if (curr.length === 3 && next.length === 3) {
      curr[0].nextIds.push(next[0].id, next[1].id);
      curr[1].nextIds.push(next[0].id, next[1].id, next[2].id);
      curr[2].nextIds.push(next[1].id, next[2].id);
      if (rand() < 0.5) curr[1].nextIds.splice(0, 1);
      else curr[1].nextIds.splice(2, 1);
    }
  }

  return {
    act,
    rows: rowBlueprints.length,
    nodes,
    currentNodeId: null,
    completedNodeIds: [],
  };
}

export function getReachableNodeIds(map: ExpeditionMap): string[] {
  if (!map.currentNodeId) {
    return map.nodes.filter((n) => n.row === 0).map((n) => n.id);
  }
  const curr = map.nodes.find((n) => n.id === map.currentNodeId);
  return curr ? curr.nextIds : [];
}

export function getNodeById(map: ExpeditionMap | null, nodeId: string | null): MapNode | undefined {
  if (!map || !nodeId) return undefined;
  return map.nodes.find((n) => n.id === nodeId);
}
