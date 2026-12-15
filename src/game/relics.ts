import { RelicDef, RelicId } from './types';

export const RELIC_CATALOG: RelicDef[] = [
  {
    id: 'ember_horn',
    name: '炎魔犄角',
    rarity: 'rare',
    summary: '盾反额外发射 2 道破甲炎矢',
    accent: '#d19a47',
  },
  {
    id: 'bronze_mirror',
    name: '古铜镇镜',
    rarity: 'common',
    summary: '开局 12 秒底盾 · 盾反冷却 -30%',
    accent: '#b8945e',
  },
  {
    id: 'star_compass',
    name: '星陨罗盘',
    rarity: 'common',
    summary: '自动磁吸道具 · 持续 +25%',
    accent: '#719ac7',
  },
  {
    id: 'shatter_maul',
    name: '碎岩重锤',
    rarity: 'rare',
    summary: '重击伤害 +2 · 可碎黑曜石砖',
    accent: '#c9625d',
  },
  {
    id: 'crimson_chalice',
    name: '嗜血圣杯',
    rarity: 'rare',
    summary: '每击杀 2 只怪物回复 1 生命',
    accent: '#c45e72',
  },
  {
    id: 'twin_satellites',
    name: '双星契约',
    rarity: 'boss',
    summary: '开局多 1 枚光球 · 金币 +30%',
    accent: '#719ac7',
  },
  {
    id: 'thunder_prism',
    name: '雷鸣棱镜',
    rarity: 'rare',
    summary: '每 6 连击降雷轰击 2 个目标',
    accent: '#987eb8',
  },
  {
    id: 'guild_seal',
    name: '行商印玺',
    rarity: 'common',
    summary: '黑市 75 折 · 奇遇获 35 金币',
    accent: '#d19a47',
  },
  {
    id: 'undying_sigil',
    name: '不屈残契',
    rarity: 'boss',
    summary: '抵挡 1 次致命伤并回血至 2',
    accent: '#63a384',
  },
  {
    id: 'arcane_cell',
    name: '聚能秘匣',
    rarity: 'common',
    summary: '技能冷却 -25% · 连弩伤害 +1',
    accent: '#7d97cc',
  },
];

export const RELIC_MAP: Record<RelicId, RelicDef> = Object.fromEntries(
  RELIC_CATALOG.map((r) => [r.id, r])
) as Record<RelicId, RelicDef>;

export function rollAvailableRelic(
  owned: RelicId[],
  preferredRarity?: RelicDef['rarity'],
  rand: () => number = Math.random
): RelicDef | null {
  const ownedSet = new Set(owned);
  let candidates = RELIC_CATALOG.filter((r) => !ownedSet.has(r.id));
  if (preferredRarity) {
    const filtered = candidates.filter((r) => r.rarity === preferredRarity);
    if (filtered.length > 0) candidates = filtered;
  }
  if (candidates.length === 0) return null;
  const idx = Math.floor(rand() * candidates.length);
  return candidates[idx];
}

export interface RelicRarityMeta {
  label: string;
  darkTextColor: string;
  parchmentInkColor: string;
  sealColor: string;
}

export const RELIC_RARITY_INK_META: Record<RelicDef['rarity'], RelicRarityMeta> = {
  common: {
    label: '凡品遗物',
    darkTextColor: '#8ab4e6',
    parchmentInkColor: '#254a70',
    sealColor: '#46688e',
  },
  rare: {
    label: '秘宝遗物',
    darkTextColor: '#e6b25c',
    parchmentInkColor: '#874910',
    sealColor: '#b36b1d',
  },
  boss: {
    label: '镇渊圣物',
    darkTextColor: '#e67872',
    parchmentInkColor: '#8c1f19',
    sealColor: '#a62b24',
  },
};

export interface RelicTooltipContent {
  id: RelicId;
  name: string;
  rarity: RelicDef['rarity'];
  rarityLabel: string;
  summary: string;
  accent: string;
  inkColor: string;
  sealColor: string;
}

export function getRelicTooltipContent(
  relicId: RelicId | null | undefined,
  options?: { isInFlight?: boolean }
): RelicTooltipContent | null {
  if (!relicId || options?.isInFlight) return null;
  const relic = RELIC_MAP[relicId];
  if (!relic) return null;
  const meta = RELIC_RARITY_INK_META[relic.rarity];
  return {
    id: relic.id,
    name: relic.name,
    rarity: relic.rarity,
    rarityLabel: meta.label,
    summary: relic.summary,
    accent: relic.accent,
    inkColor: meta.parchmentInkColor,
    sealColor: meta.sealColor,
  };
}

export function computeBackpackTooltipRowOffset(slotIndex: number, columns = 4): {
  row: number;
  col: number;
  topPx: number;
  caretTopPx: number;
} {
  const safeIndex = Math.max(0, Math.floor(slotIndex));
  const safeCols = Math.max(1, Math.floor(columns));
  const row = Math.floor(safeIndex / safeCols);
  const col = safeIndex % safeCols;
  // Backpack card top padding (10) + header (~26) + mb-2 (8) = 44px; each row is 36px + 6px gap = 42px
  const slotCenterY = 44 + row * 42 + 18;
  const topPx = Math.max(0, row * 42);
  const caretTopPx = Math.max(14, slotCenterY - topPx - 6);
  return { row, col, topPx, caretTopPx };
}

