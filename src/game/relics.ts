import { RelicDef, RelicId } from './types';

export const RELIC_CATALOG: RelicDef[] = [
  {
    id: 'ember_horn',
    name: '炎魔犄角',
    rarity: 'rare',
    summary: '完美盾反弹射敌弹时，额外向前方发射 2 道破甲炎矢。',
    accent: '#e09f3e',
  },
  {
    id: 'bronze_mirror',
    name: '古铜镇镜',
    rarity: 'common',
    summary: '每场战斗开局获得 12 秒玄岩底盾，且盾反冷却缩短 30%。',
    accent: '#b08954',
  },
  {
    id: 'star_compass',
    name: '星陨罗盘',
    rarity: 'common',
    summary: '自动磁吸周围掉落道具，且道具持续时间额外延长 25%。',
    accent: '#5b9bd5',
  },
  {
    id: 'shatter_maul',
    name: '碎岩重锤',
    rarity: 'rare',
    summary: '冲刺或盾反强化的「炽焰重击」光球伤害 +2，可直接粉碎黑曜石重甲。',
    accent: '#d9534f',
  },
  {
    id: 'crimson_chalice',
    name: '嗜血圣杯',
    rarity: 'rare',
    summary: '每击杀 2 只遗迹怪物或击败精英守卫，立即回复 1 点生命值。',
    accent: '#c94a6a',
  },
  {
    id: 'twin_satellites',
    name: '双子星核',
    rarity: 'boss',
    summary: '每次进场发球时额外伴生 1 枚光球，并将所有战利品金币 +30%。',
    accent: '#63b3ed',
  },
  {
    id: 'thunder_prism',
    name: '雷鸣棱镜',
    rarity: 'rare',
    summary: '连击达到 6 次时，自动降下雷霆轰击 2 个目标砖块或怪物。',
    accent: '#9d6bc9',
  },
  {
    id: 'guild_seal',
    name: '行商印玺',
    rarity: 'common',
    summary: '黑市商店全商品享 75 折优惠，进入事件节点额外获赠 35 金币。',
    accent: '#e09f3e',
  },
  {
    id: 'undying_sigil',
    name: '不屈残契',
    rarity: 'boss',
    summary: '受到致命打击时免疫坠毁并恢复至 2 点生命（每局限触发 1 次）。',
    accent: '#4ea885',
  },
  {
    id: 'arcane_cell',
    name: '聚能秘匣',
    rarity: 'common',
    summary: '疾风冲刺与盾反冷却缩减 25%，激光伤害 +1。',
    accent: '#7aa2f7',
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
