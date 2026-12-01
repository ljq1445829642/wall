import { ActiveStatusEffect, StatusEffectId } from './types';

export interface StatusEffectDef {
  id: StatusEffectId;
  name: string;
  badgeText: string;
  effectSummary: string;
  defaultDuration: number;
  tickInterval: number;
  accent: string;
  borderTint: string;
  bgTint: string;
}

export const STATUS_EFFECT_CATALOG: StatusEffectDef[] = [
  {
    id: 'frozen',
    name: '寒霜侵体',
    badgeText: '冻结',
    effectSummary: '移速 -38%',
    defaultDuration: 4.5,
    tickInterval: 0,
    accent: '#78b8f0',
    borderTint: 'rgba(120, 184, 240, 0.55)',
    bgTint: 'rgba(16, 28, 44, 0.9)',
  },
  {
    id: 'burning',
    name: '炽焰灼烧',
    badgeText: '灼烧',
    effectSummary: '持续损血',
    defaultDuration: 5.5,
    tickInterval: 2.5,
    accent: '#ef6c44',
    borderTint: 'rgba(239, 108, 68, 0.58)',
    bgTint: 'rgba(38, 18, 16, 0.9)',
  },
  {
    id: 'stunned',
    name: '震荡硬直',
    badgeText: '硬直',
    effectSummary: '无法格挡',
    defaultDuration: 0.9,
    tickInterval: 0,
    accent: '#e2b455',
    borderTint: 'rgba(226, 180, 85, 0.55)',
    bgTint: 'rgba(32, 25, 16, 0.9)',
  },
];

export const STATUS_EFFECT_MAP: Record<StatusEffectId, StatusEffectDef> = Object.fromEntries(
  STATUS_EFFECT_CATALOG.map((def) => [def.id, def])
) as Record<StatusEffectId, StatusEffectDef>;

export const FROZEN_MOVE_SCALE = 0.62;

export function applyStatusEffect(
  effects: ActiveStatusEffect[],
  id: StatusEffectId,
  duration?: number
): ActiveStatusEffect[] {
  const def = STATUS_EFFECT_MAP[id];
  const nextDuration = Math.max(0.2, duration ?? def.defaultDuration);
  const existing = effects.find((e) => e.id === id);

  if (existing) {
    return effects.map((e) =>
      e.id === id
        ? {
            ...e,
            remaining: Math.max(e.remaining, nextDuration),
            duration: Math.max(e.duration, nextDuration),
          }
        : e
    );
  }

  return [
    ...effects,
    {
      id,
      remaining: nextDuration,
      duration: nextDuration,
      tickTimer: def.tickInterval > 0 ? def.tickInterval : 0,
    },
  ];
}

export function stepStatusEffects(
  effects: ActiveStatusEffect[],
  dt: number
): { next: ActiveStatusEffect[]; burnTicks: number } {
  if (effects.length === 0) {
    return { next: effects, burnTicks: 0 };
  }

  let burnTicks = 0;
  const next: ActiveStatusEffect[] = [];

  for (const eff of effects) {
    const remaining = eff.remaining - dt;
    if (remaining <= 0) continue;

    let tickTimer = eff.tickTimer;
    if (eff.id === 'burning') {
      const interval = STATUS_EFFECT_MAP.burning.tickInterval;
      tickTimer -= dt;
      while (tickTimer <= 0) {
        burnTicks += 1;
        tickTimer += interval;
      }
    }

    next.push({
      ...eff,
      remaining,
      tickTimer,
    });
  }

  return { next, burnTicks };
}

export function computeStatusMoveMultiplier(effects: ActiveStatusEffect[]): number {
  const isFrozen = effects.some((e) => e.id === 'frozen' && e.remaining > 0);
  return isFrozen ? FROZEN_MOVE_SCALE : 1;
}
