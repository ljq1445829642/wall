export interface CalamityTier {
  level: number;
  name: string;
  badge: string;
  summary: string;
  shardMultiplier: number;
  enemyCadenceScale: number;
  enemyProjSpeedScale: number;
  brickHpScale: number;
  bossHpScale: number;
  moveRangeForwardPenalty: number;
  moveRangeSidePenalty: number;
  color: string;
}

export const MAX_CALAMITY_LEVEL = 5;

export const CALAMITY_TIERS: CalamityTier[] = [
  {
    level: 0,
    name: '常世初阵',
    badge: 'Lv.0',
    summary: '标准远征均衡体验 · 星髓 ×1.00',
    shardMultiplier: 1.0,
    enemyCadenceScale: 1.0,
    enemyProjSpeedScale: 1.0,
    brickHpScale: 1.0,
    bossHpScale: 1.0,
    moveRangeForwardPenalty: 0,
    moveRangeSidePenalty: 0,
    color: '#d8b46d',
  },
  {
    level: 1,
    name: '灾厄 I · 躁动',
    badge: 'Lv.1',
    summary: '魔物攻频 +12% · 弹幕速度 +12% · 星髓 ×1.15',
    shardMultiplier: 1.15,
    enemyCadenceScale: 0.9,
    enemyProjSpeedScale: 1.12,
    brickHpScale: 1.0,
    bossHpScale: 1.0,
    moveRangeForwardPenalty: 0,
    moveRangeSidePenalty: 0,
    color: '#6ec295',
  },
  {
    level: 2,
    name: '灾厄 II · 坚垒',
    badge: 'Lv.2',
    summary: '石阵与领主耐久 +20% · 攻频 +12% · 星髓 ×1.30',
    shardMultiplier: 1.3,
    enemyCadenceScale: 0.9,
    enemyProjSpeedScale: 1.12,
    brickHpScale: 1.2,
    bossHpScale: 1.2,
    moveRangeForwardPenalty: 0,
    moveRangeSidePenalty: 0,
    color: '#5fa4e0',
  },
  {
    level: 3,
    name: '灾厄 III · 缚域',
    badge: 'Lv.3',
    summary: '步战活动域收束（前域-25/侧域-18）· 星髓 ×1.50',
    shardMultiplier: 1.5,
    enemyCadenceScale: 0.86,
    enemyProjSpeedScale: 1.16,
    brickHpScale: 1.2,
    bossHpScale: 1.25,
    moveRangeForwardPenalty: 25,
    moveRangeSidePenalty: 18,
    color: '#b487de',
  },
  {
    level: 4,
    name: '灾厄 IV · 狂潮',
    badge: 'Lv.4',
    summary: '领主耐久 +35% · 攻频 +22% · 星髓 ×1.75',
    shardMultiplier: 1.75,
    enemyCadenceScale: 0.8,
    enemyProjSpeedScale: 1.2,
    brickHpScale: 1.28,
    bossHpScale: 1.35,
    moveRangeForwardPenalty: 25,
    moveRangeSidePenalty: 18,
    color: '#e59246',
  },
  {
    level: 5,
    name: '灾厄 V · 渊墟终焉',
    badge: 'Lv.5',
    summary: '全军狂暴（弹速+24% · 耐久+35% · 缚域深化）· 星髓 ×2.00',
    shardMultiplier: 2.0,
    enemyCadenceScale: 0.74,
    enemyProjSpeedScale: 1.24,
    brickHpScale: 1.35,
    bossHpScale: 1.45,
    moveRangeForwardPenalty: 35,
    moveRangeSidePenalty: 24,
    color: '#e05b5b',
  },
];

export function getCalamityConfig(level: number): CalamityTier {
  const clamped = Math.max(0, Math.min(MAX_CALAMITY_LEVEL, Math.round(Number(level) || 0)));
  return CALAMITY_TIERS[clamped] ?? CALAMITY_TIERS[0];
}
