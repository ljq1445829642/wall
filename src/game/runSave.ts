import { HERO_MAP } from './heroes';
import { StorageLike } from './leaderboard';
import {
  ActiveEventState,
  AugmentId,
  CurseId,
  ExpeditionMap,
  GameMode,
  HeroId,
  RelicId,
  RoguelikeAugment,
  ShopItem,
} from './types';

export const RUN_SAVE_STORAGE_KEY = 'prism_breaker_active_run_v1';

export type ResumablePhase = 'map' | 'draft' | 'event' | 'shop' | 'campfire';

export interface ActiveRunSave {
  version: 1;
  savedAt: string;
  heroId: HeroId;
  gameMode: GameMode;
  calamityLevel: number;
  stage: number;
  biomeIndex: number;
  regionName: string;
  lives: number;
  maxLives: number;
  gold: number;
  score: number;
  shardsEarned: number;
  forgeBonusDamage: number;
  bricksCleared: number;
  enemiesDefeated: number;
  bossesDefeated: number;
  maxCombo: number;
  parriesCount: number;
  undyingUsed: boolean;
  activeAugments: Partial<Record<AugmentId, number>>;
  activeRelics: RelicId[];
  activeCurses: CurseId[];
  seenEventIds: string[];
  expeditionMap: ExpeditionMap;
  phase: ResumablePhase;
  draftChoices: RoguelikeAugment[];
  activeEvent: ActiveEventState | null;
  shopItems: ShopItem[];
  campfireDone: boolean;
}

const VALID_PHASES = new Set<ResumablePhase>(['map', 'draft', 'event', 'shop', 'campfire']);

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function saveActiveRun(save: ActiveRunSave, storage?: StorageLike): void {
  const target = storage ?? getDefaultStorage();
  if (!target) return;
  try {
    target.setItem(RUN_SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function clearActiveRun(storage?: StorageLike): void {
  const target = storage ?? getDefaultStorage();
  if (!target) return;
  try {
    target.setItem(RUN_SAVE_STORAGE_KEY, '');
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveRun(storage?: StorageLike): ActiveRunSave | null {
  const target = storage ?? getDefaultStorage();
  if (!target) return null;
  try {
    const raw = target.getItem(RUN_SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveRunSave>;
    if (!parsed || parsed.version !== 1) return null;
    if (!parsed.expeditionMap || !Array.isArray(parsed.expeditionMap.nodes) || parsed.expeditionMap.nodes.length === 0) {
      return null;
    }
    const heroId: HeroId =
      parsed.heroId && parsed.heroId in HERO_MAP ? parsed.heroId : 'vanguard';
    const phase: ResumablePhase =
      parsed.phase && VALID_PHASES.has(parsed.phase) ? parsed.phase : 'map';
    const maxLives = Math.max(1, Math.min(20, Number(parsed.maxLives ?? 6) || 6));
    const lives = Math.max(1, Math.min(maxLives, Number(parsed.lives ?? maxLives) || 1));

    return {
      version: 1,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
      heroId,
      gameMode: parsed.gameMode === 'siege' || parsed.gameMode === 'tetris' ? parsed.gameMode : 'expedition',
      calamityLevel: Math.max(0, Math.min(5, Math.floor(Number(parsed.calamityLevel ?? 0) || 0))),
      stage: Math.max(1, Math.floor(Number(parsed.stage ?? 1) || 1)),
      biomeIndex: Math.max(0, Math.floor(Number(parsed.biomeIndex ?? 0) || 0)),
      regionName: typeof parsed.regionName === 'string' && parsed.regionName ? parsed.regionName : '灰烬外城',
      lives,
      maxLives,
      gold: Math.max(0, Math.floor(Number(parsed.gold ?? 0) || 0)),
      score: Math.max(0, Math.floor(Number(parsed.score ?? 0) || 0)),
      shardsEarned: Math.max(0, Math.floor(Number(parsed.shardsEarned ?? 0) || 0)),
      forgeBonusDamage: Math.max(0, Math.floor(Number(parsed.forgeBonusDamage ?? 0) || 0)),
      bricksCleared: Math.max(0, Math.floor(Number(parsed.bricksCleared ?? 0) || 0)),
      enemiesDefeated: Math.max(0, Math.floor(Number(parsed.enemiesDefeated ?? 0) || 0)),
      bossesDefeated: Math.max(0, Math.floor(Number(parsed.bossesDefeated ?? 0) || 0)),
      maxCombo: Math.max(0, Math.floor(Number(parsed.maxCombo ?? 0) || 0)),
      parriesCount: Math.max(0, Math.floor(Number(parsed.parriesCount ?? 0) || 0)),
      undyingUsed: Boolean(parsed.undyingUsed),
      activeAugments: parsed.activeAugments && typeof parsed.activeAugments === 'object' ? { ...parsed.activeAugments } : {},
      activeRelics: Array.isArray(parsed.activeRelics) ? [...parsed.activeRelics] : [],
      activeCurses: Array.isArray(parsed.activeCurses) ? [...parsed.activeCurses] : [],
      seenEventIds: Array.isArray(parsed.seenEventIds) ? [...parsed.seenEventIds] : [],
      expeditionMap: {
        act: Number(parsed.expeditionMap.act ?? 1) || 1,
        rows: Number(parsed.expeditionMap.rows ?? parsed.expeditionMap.nodes.length) || 8,
        nodes: parsed.expeditionMap.nodes.map((n) => ({ ...n, nextIds: [...(n.nextIds ?? [])] })),
        currentNodeId: parsed.expeditionMap.currentNodeId ?? null,
        completedNodeIds: Array.isArray(parsed.expeditionMap.completedNodeIds)
          ? [...parsed.expeditionMap.completedNodeIds]
          : [],
      },
      phase,
      draftChoices: Array.isArray(parsed.draftChoices) ? [...parsed.draftChoices] : [],
      activeEvent: parsed.activeEvent ? { ...parsed.activeEvent } : null,
      shopItems: Array.isArray(parsed.shopItems) ? parsed.shopItems.map((s) => ({ ...s })) : [],
      campfireDone: Boolean(parsed.campfireDone),
    };
  } catch {
    return null;
  }
}

export function getSavedRunSummary(save: ActiveRunSave): {
  heroName: string;
  stage: number;
  regionName: string;
  lives: number;
  maxLives: number;
  gold: number;
  score: number;
} {
  const hero = HERO_MAP[save.heroId] ?? HERO_MAP.vanguard;
  return {
    heroName: hero.name,
    stage: save.stage,
    regionName: save.regionName,
    lives: save.lives,
    maxLives: save.maxLives,
    gold: save.gold,
    score: save.score,
  };
}
