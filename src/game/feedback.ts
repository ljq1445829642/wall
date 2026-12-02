export type MomentumTier = 0 | 1 | 2 | 3;

export interface MomentumTierMeta {
  tier: MomentumTier;
  threshold: number;
  label: string;
  speedBonus: number;
  chargeBonus: number;
  goldBonus: number;
  color: string;
}

export const MOMENTUM_TIERS: MomentumTierMeta[] = [
  {
    tier: 0,
    threshold: 0,
    label: '蓄势',
    speedBonus: 1.0,
    chargeBonus: 1.0,
    goldBonus: 0,
    color: '#8f96a6',
  },
  {
    tier: 1,
    threshold: 25,
    label: '势起',
    speedBonus: 1.06,
    chargeBonus: 1.12,
    goldBonus: 12,
    color: '#6ec49c',
  },
  {
    tier: 2,
    threshold: 55,
    label: '破竹',
    speedBonus: 1.12,
    chargeBonus: 1.24,
    goldBonus: 24,
    color: '#e8b45c',
  },
  {
    tier: 3,
    threshold: 82,
    label: '神勇',
    speedBonus: 1.18,
    chargeBonus: 1.4,
    goldBonus: 40,
    color: '#ef6c57',
  },
];

export function getMomentumTier(value: number): MomentumTierMeta {
  const safe = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  for (let i = MOMENTUM_TIERS.length - 1; i >= 0; i--) {
    if (safe >= MOMENTUM_TIERS[i].threshold) {
      return MOMENTUM_TIERS[i];
    }
  }
  return MOMENTUM_TIERS[0];
}

export interface MomentumGainResult {
  nextMomentum: number;
  prevTier: MomentumTier;
  nextTier: MomentumTier;
  tieredUp: boolean;
  rewardGold: number;
  resetDash: boolean;
  tierLabel: string;
  tierColor: string;
}

export function applyMomentumGain(current: number, delta: number): MomentumGainResult {
  const safeCurrent = Math.max(0, Math.min(100, Number.isFinite(current) ? current : 0));
  const safeDelta = Math.max(0, Number.isFinite(delta) ? delta : 0);
  const prevMeta = getMomentumTier(safeCurrent);
  const nextMomentum = Math.min(100, safeCurrent + safeDelta);
  const nextMeta = getMomentumTier(nextMomentum);
  const tieredUp = nextMeta.tier > prevMeta.tier;

  return {
    nextMomentum,
    prevTier: prevMeta.tier,
    nextTier: nextMeta.tier,
    tieredUp,
    rewardGold: tieredUp ? nextMeta.goldBonus : 0,
    resetDash: tieredUp && nextMeta.tier >= 2,
    tierLabel: nextMeta.label,
    tierColor: nextMeta.color,
  };
}

export function decayMomentum(current: number, dt: number, holdTimer: number): {
  nextMomentum: number;
  nextHoldTimer: number;
} {
  const safeCurrent = Math.max(0, Math.min(100, current));
  const safeDt = Math.max(0, dt);
  if (holdTimer > 0) {
    return {
      nextMomentum: safeCurrent,
      nextHoldTimer: Math.max(0, holdTimer - safeDt),
    };
  }
  if (safeCurrent <= 0) {
    return { nextMomentum: 0, nextHoldTimer: 0 };
  }
  const tier = getMomentumTier(safeCurrent).tier;
  const decayRate = tier === 3 ? 11.5 : tier === 2 ? 9.5 : 7.5;
  return {
    nextMomentum: Math.max(0, safeCurrent - decayRate * safeDt),
    nextHoldTimer: 0,
  };
}

export interface ComboMilestoneReward {
  triggered: boolean;
  goldBonus: number;
  healOneLife: boolean;
  label: string;
}

export function evaluateComboMilestone(
  combo: number,
  currentLives: number,
  maxLives: number
): ComboMilestoneReward {
  if (combo <= 0 || combo % 5 !== 0) {
    return { triggered: false, goldBonus: 0, healOneLife: false, label: '' };
  }
  const tier = Math.min(4, Math.floor(combo / 5));
  const goldBonus = 8 + tier * 6;
  const healOneLife = combo % 15 === 0 && currentLives < maxLives;
  const label = healOneLife
    ? `${combo} 连击 · +${goldBonus} 金币 · 生命 +1`
    : `${combo} 连击 · 赏金 +${goldBonus}`;
  return {
    triggered: true,
    goldBonus,
    healOneLife,
    label,
  };
}
