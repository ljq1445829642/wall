import { GameMode } from './types';

export type InkSplatterKind = 'damage' | 'clear' | 'parry';

export interface InkSplatterPalette {
  sumi: string;
  accent: string;
  highlight: string;
  durationMs: number;
}

export function computeDamageSplatterIntensity(opts: {
  livesRemaining: number;
  isBreach?: boolean;
  isBurnTick?: boolean;
}): number {
  if (opts.isBreach) return 1.0;
  if (opts.livesRemaining <= 0) return 0.96;
  if (opts.livesRemaining === 1) return 0.9;
  if (opts.isBurnTick) return 0.62;
  return 0.74;
}

export function shouldTriggerClearSplatter(opts: {
  isBoss: boolean;
  isElite: boolean;
  gameMode: GameMode;
  stage: number;
  isTutorial: boolean;
  tutorialStep: number;
}): { trigger: boolean; intensity: number } {
  if (opts.isTutorial) {
    return opts.tutorialStep >= 4
      ? { trigger: true, intensity: 0.7 }
      : { trigger: false, intensity: 0 };
  }
  if (opts.isBoss) {
    return { trigger: true, intensity: 1.0 };
  }
  if (opts.isElite) {
    return { trigger: true, intensity: 0.9 };
  }
  if (opts.gameMode === 'siege' || opts.gameMode === 'tetris') {
    return { trigger: true, intensity: 0.85 };
  }
  if (opts.stage >= 2) {
    return { trigger: true, intensity: Math.min(0.88, 0.66 + (opts.stage - 2) * 0.05) };
  }
  return { trigger: false, intensity: 0 };
}

export function getInkSplatterPalette(kind: InkSplatterKind): InkSplatterPalette {
  if (kind === 'damage') {
    return {
      sumi: '#080609',
      accent: '#9c221d',
      highlight: '#d14338',
      durationMs: 920,
    };
  }
  if (kind === 'parry') {
    return {
      sumi: '#141008',
      accent: '#cf9642',
      highlight: '#fde047',
      durationMs: 520,
    };
  }
  return {
    sumi: '#09080c',
    accent: '#c9933b',
    highlight: '#f5d482',
    durationMs: 1080,
  };
}
