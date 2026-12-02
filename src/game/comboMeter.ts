export type ComboMeterTier = 0 | 1 | 2 | 3;

export interface ComboMeterTierMeta {
  tier: ComboMeterTier;
  thresholdFill: number;
  label: string;
  roman: string;
  accent: string;
  glow: string;
  pulseDurationMs: number;
}

export const COMBO_METER_TIERS: ComboMeterTierMeta[] = [
  {
    tier: 0,
    thresholdFill: 0,
    label: '蓄势',
    roman: '—',
    accent: '#8e95a6',
    glow: 'rgba(142, 149, 166, 0.22)',
    pulseDurationMs: 0,
  },
  {
    tier: 1,
    thresholdFill: 0.16,
    label: '起势',
    roman: '壹',
    accent: '#6ec49c',
    glow: 'rgba(110, 196, 156, 0.45)',
    pulseDurationMs: 1200,
  },
  {
    tier: 2,
    thresholdFill: 0.48,
    label: '疾风',
    roman: '贰',
    accent: '#e8b45c',
    glow: 'rgba(232, 180, 92, 0.52)',
    pulseDurationMs: 820,
  },
  {
    tier: 3,
    thresholdFill: 0.8,
    label: '破阵',
    roman: '极',
    accent: '#f06e58',
    glow: 'rgba(240, 110, 88, 0.62)',
    pulseDurationMs: 540,
  },
];

export interface ComboMeterState {
  fill: number;
  tier: ComboMeterTier;
  meta: ComboMeterTierMeta;
  rallyCount: number;
  comboCount: number;
}

export function getComboMeterTierMeta(tier: ComboMeterTier): ComboMeterTierMeta {
  return COMBO_METER_TIERS[tier] ?? COMBO_METER_TIERS[0];
}

export function computeComboMeterState(opts: {
  maxBallRally: number;
  maxRallyStacks: number;
  combo: number;
}): ComboMeterState {
  const rallyCount = Math.max(0, Math.floor(opts.maxBallRally || 0));
  const cap = Math.max(4, Math.floor(opts.maxRallyStacks || 6));
  const comboCount = Math.max(0, Math.floor(opts.combo || 0));

  let rawFill = 0;
  if (rallyCount > 0) {
    const rallyFraction = rallyCount / cap;
    const intraBonus = Math.min(0.12, comboCount * 0.015);
    rawFill = Math.min(1, rallyFraction + intraBonus);
  } else if (comboCount > 0) {
    // Opening launch chain before first paddle return gently primes the bar without jumping tiers prematurely
    rawFill = Math.min(0.14, comboCount * 0.032);
  }

  const fill = Math.max(0, Math.min(1, Number(rawFill.toFixed(3))));

  let tier: ComboMeterTier = 0;
  if (rallyCount >= 5 || fill >= COMBO_METER_TIERS[3].thresholdFill) {
    tier = 3;
  } else if (rallyCount >= 3 || fill >= COMBO_METER_TIERS[2].thresholdFill) {
    tier = 2;
  } else if (rallyCount >= 1 || fill >= COMBO_METER_TIERS[1].thresholdFill) {
    tier = 1;
  }

  return {
    fill,
    tier,
    meta: getComboMeterTierMeta(tier),
    rallyCount,
    comboCount,
  };
}

export function evaluateComboTierTransition(
  prevTier: ComboMeterTier,
  nextTier: ComboMeterTier
): boolean {
  return nextTier > prevTier;
}
