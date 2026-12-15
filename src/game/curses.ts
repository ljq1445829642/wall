import { CurseDef, CurseId } from './types';

export const CURSE_CATALOG: CurseDef[] = [
  {
    id: 'lead_boots',
    name: '铅铸重靴',
    summary: '移动速度 -15% · 活动范围大幅收缩',
    accent: '#ef8f73',
    sealColor: '#a63429',
    bgTint: '#251211',
  },
  {
    id: 'fragile_armor',
    name: '碎甲裂痕',
    summary: '受击时 40% 概率延长硬直',
    accent: '#f07f8d',
    sealColor: '#9b2342',
    bgTint: '#241118',
  },
  {
    id: 'frenzy_enemies',
    name: '渊墟狂躁',
    summary: '敌方攻击间隔缩短 20%',
    accent: '#d98ef0',
    sealColor: '#72268f',
    bgTint: '#201128',
  },
  {
    id: 'greedy_tax',
    name: '贪婪蚀金',
    summary: '金币获取减少 25%',
    accent: '#ebb267',
    sealColor: '#96541e',
    bgTint: '#22180e',
  },
  {
    id: 'heavy_atmosphere',
    name: '迟滞力场',
    summary: '盾反与冲刺冷却 +20% · 活动范围收缩',
    accent: '#88b3f2',
    sealColor: '#2d4d8f',
    bgTint: '#111828',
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
