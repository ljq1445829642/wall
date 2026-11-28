import { CurseDef, CurseId } from './types';

export const CURSE_CATALOG: CurseDef[] = [
  {
    id: 'lead_boots',
    name: '铅铸重靴',
    summary: '漏接光球的沉重代价：战士移动速度降低 15%。',
  },
  {
    id: 'fragile_armor',
    name: '碎甲裂痕',
    summary: '护甲出现破损：受到怪物攻击时有 40% 概率额外眩晕缩窄。',
  },
  {
    id: 'frenzy_enemies',
    name: '渊墟狂躁',
    summary: '诅咒激怒魔像：敌方守卫与领主的弹幕冷却加快 20%。',
  },
  {
    id: 'greedy_tax',
    name: '贪婪蚀金',
    summary: '黑雾吞噬战利品：获得的所有金币收益减少 25%。',
  },
  {
    id: 'heavy_atmosphere',
    name: '迟滞力场',
    summary: '关节沉重僵化：盾反、格挡与疾风冲刺冷却延长 20%。',
  },
];

export const CURSE_MAP: Record<CurseId, CurseDef> = Object.fromEntries(
  CURSE_CATALOG.map((c) => [c.id, c])
) as Record<CurseId, CurseDef>;

export function rollRandomCurse(
  owned: CurseId[],
  rand: () => number = Math.random
): CurseDef {
  const ownedSet = new Set(owned);
  const unowned = CURSE_CATALOG.filter((c) => !ownedSet.has(c.id));
  const pool = unowned.length > 0 ? unowned : CURSE_CATALOG;
  return pool[Math.floor(rand() * pool.length)];
}
