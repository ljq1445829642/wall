import { ExpeditionMap, MapNode, MapNodeType } from './types';

interface EncounterFlavor {
  title: string;
  subtitle: string;
  hazardTag: string;
  tacticalTip: string;
}

const COMBAT_FLAVORS: EncounterFlavor[] = [
  {
    title: '风化哨塔前线',
    subtitle: '石像鬼魔炮 ×1 · 常规符文石阵',
    hazardTag: '远程火球警戒',
    tacticalTip: '注意石像鬼炮台蓄力红线，按 Shift/右键 盾反可直接将火球轰回砖阵。',
  },
  {
    title: '幽影猎犬回廊',
    subtitle: '幽影冲锋者 ×1 · 移动浮石防线',
    hazardTag: '俯冲突袭',
    tacticalTip: '猎犬锁定位置后会向下俯冲，提前按 W/↑ 疾风冲刺避开或伺机迎击光球触发重击！',
  },
  {
    title: '熔岩裂谷防线',
    subtitle: '高爆炎核砖块 · 石像鬼魔炮 ×1',
    hazardTag: '连锁引爆',
    tacticalTip: '优先瞄准橙色高爆炎核，一击引爆即可大面积清场并斩杀附近守卫怪物。',
  },
  {
    title: '青铜双壁关隘',
    subtitle: '重甲青铜砖块 · 符文祭司碑 ×1',
    hazardTag: '双重弹幕',
    tacticalTip: '使用冲刺或盾反强化的「炽焰重击」光球，可快速破除多层重甲与石碑。',
  },
];

const ELITE_FLAVORS: EncounterFlavor[] = [
  {
    title: '黑曜石双子堡垒',
    subtitle: '精英守卫 · 石像鬼 ×2 + 幽影冲锋者 ×1',
    hazardTag: '高危交叉火力 · 必掉遗物',
    tacticalTip: '建议保持机动并使用盾反弹反火球，多球或破甲激光能迅速瓦解双炮阵。',
  },
  {
    title: '天谴祭坛核心',
    subtitle: '精英守卫 · 符文祭司碑 ×2 + 重甲壁垒',
    hazardTag: '密集弹幕 · 必掉遗物',
    tacticalTip: '先借高爆核心打开缺口，再贴近祭司碑连续弹射，击败后必定获得稀有遗物。',
  },
];

function createNodeMeta(
  row: number,
  type: MapNodeType,
  seed: number
): Pick<MapNode, 'title' | 'subtitle' | 'tacticalTip' | 'hazardTag'> {
  if (type === 'boss') {
    return {
      title: '渊墟巨像王座',
      subtitle: '终极领主 · 渊墟巨像 MK-I',
      hazardTag: '多阶段弹幕 · 召唤守卫',
      tacticalTip: '巨像蓄力红线封路时，可用盾反回敬追踪炮弹，并借护盾期全力输出其旋转星核。',
    };
  }
  if (type === 'elite') {
    const f = ELITE_FLAVORS[seed % ELITE_FLAVORS.length];
    return f;
  }
  if (type === 'event') {
    return {
      title: '未知遗迹奇遇',
      subtitle: '随机冒险事件 · 抉择改变战局',
      hazardTag: '抉择考验',
      tacticalTip: '可权衡生命、金币与风险以换取强力遗物、永久锻造或秘术模块。',
    };
  }
  if (type === 'campfire') {
    return {
      title: '星火圣坛营地',
      subtitle: '战前整备 · 休整或淬火',
      hazardTag: '安全休整点',
      tacticalTip: '血量危急时可修补 2 点生命；状态良好时推荐淬火强化伤害或冥想额外抽取模块。',
    };
  }
  if (type === 'shop') {
    return {
      title: '旅途秘宝黑市',
      subtitle: '以战利品金币交易遗物与强化',
      hazardTag: '自由补给',
      tacticalTip: '建议预留 60~110 金币再进店，可直接购买稀有遗物与永久伤害锻造。',
    };
  }

  const f = COMBAT_FLAVORS[(row + seed) % COMBAT_FLAVORS.length];
  return f;
}

/**
 * Generates an 8-row Slay-the-Spire-style branching Expedition Map with guaranteed non-repetitive routes.
 */
export function generateExpeditionMap(act = 1, rand: () => number = Math.random): ExpeditionMap {
  // Layout structure:
  // Row 0: 3 starting combat paths
  // Row 1: Combat / Event / Combat
  // Row 2: Elite / Combat / Event
  // Row 3: Campfire / Shop / Combat
  // Row 4: Combat / Elite / Event
  // Row 5: Shop / Event / Elite
  // Row 6: Campfire / Campfire (pre-boss preparation)
  // Row 7: Boss Sanctuary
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

  // Shuffle columns inside middle rows (1..5) so every run feels genuinely fresh!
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
    for (let c = 0; c < types.length; c++) {
      const seed = Math.floor(rand() * 1000) + r * 31 + c * 7;
      const meta = createNodeMeta(r, types[c], seed);
      const node: MapNode = {
        id: `n-${r}-${c}`,
        row: r,
        col: c,
        type: types[c],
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

  // Connect rows cleanly without crossing chaos, ensuring every node has at least 1 incoming & 1 outgoing edge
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
      // Trim 1 random side branch from center sometimes for variety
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
