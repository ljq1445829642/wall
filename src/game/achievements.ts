import { StorageLike } from './leaderboard';
import { HeroId, HudSnapshot } from './types';

export const ACHIEVEMENTS_STORAGE_KEY = 'prism_breaker_achievements_v1';

export type AchievementId =
  | 'first_parry'
  | 'parry_master'
  | 'combo_15'
  | 'first_boss'
  | 'expedition_victory'
  | 'calamity_2'
  | 'cursed_victor'
  | 'relic_collector'
  | 'full_build'
  | 'siege_wave_3'
  | 'tetris_master'
  | 'all_heroes';

export interface AchievementDef {
  id: AchievementId;
  name: string;
  description: string;
  tier: 'bronze' | 'silver' | 'gold';
  accent: string;
}

export interface AchievementState {
  unlocked: Partial<Record<AchievementId, string>>;
  heroesPlayed: HeroId[];
}

export const ACHIEVEMENT_CATALOG: AchievementDef[] = [
  {
    id: 'first_parry',
    name: '破阵之盾',
    description: '在实战中首次成功盾反敌方弹幕。',
    tier: 'bronze',
    accent: '#d8a657',
  },
  {
    id: 'parry_master',
    name: '金钟圣盾',
    description: '单局累计完成 5 次精准盾反。',
    tier: 'silver',
    accent: '#6ec295',
  },
  {
    id: 'combo_15',
    name: '星轨连鸣',
    description: '单局达成 15 连击以上。',
    tier: 'bronze',
    accent: '#d8a657',
  },
  {
    id: 'first_boss',
    name: '弑神初试',
    description: '击破任意一位渊墟领主首领。',
    tier: 'silver',
    accent: '#5ea4e0',
  },
  {
    id: 'expedition_victory',
    name: '渊墟终焉',
    description: '通关 8 阶远征战役并凯旋归来。',
    tier: 'gold',
    accent: '#f2ca77',
  },
  {
    id: 'calamity_2',
    name: '无惧灾厄',
    description: '在灾厄 Lv.2 或更高难度下赢得胜利。',
    tier: 'gold',
    accent: '#e05b5b',
  },
  {
    id: 'cursed_victor',
    name: '戴枷破阵',
    description: '携带至少 1 道渊墟诅咒赢得胜利。',
    tier: 'gold',
    accent: '#b487de',
  },
  {
    id: 'relic_collector',
    name: '秘宝行囊',
    description: '单局同时持有至少 4 件星图遗物。',
    tier: 'silver',
    accent: '#5ea4e0',
  },
  {
    id: 'full_build',
    name: '铭刻满庭',
    description: '单局累计激活至少 5 项秘术铭刻。',
    tier: 'silver',
    accent: '#6ec295',
  },
  {
    id: 'siege_wave_3',
    name: '绝境坚守',
    description: '在绝境压境模式下击破 30 块阵石或推进至第 3 波。',
    tier: 'silver',
    accent: '#ea580c',
  },
  {
    id: 'tetris_master',
    name: '星阵巧匠',
    description: '在方块降临模式下累计全消 5 组降临方阵。',
    tier: 'silver',
    accent: '#38bdf8',
  },
  {
    id: 'all_heroes',
    name: '三杰齐鸣',
    description: '分别率领凯恩、薇拉与莱昂出征远征战境。',
    tier: 'gold',
    accent: '#f2ca77',
  },
];

export const ACHIEVEMENT_MAP: Record<AchievementId, AchievementDef> = Object.fromEntries(
  ACHIEVEMENT_CATALOG.map((a) => [a.id, a])
) as Record<AchievementId, AchievementDef>;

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

export function loadAchievements(storage?: StorageLike): AchievementState {
  const target = storage ?? getDefaultStorage();
  if (!target) return { unlocked: {}, heroesPlayed: [] };
  try {
    const raw = target.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return { unlocked: {}, heroesPlayed: [] };
    const parsed = JSON.parse(raw) as Partial<AchievementState>;
    const unlocked: Partial<Record<AchievementId, string>> = {};
    if (parsed.unlocked && typeof parsed.unlocked === 'object') {
      for (const def of ACHIEVEMENT_CATALOG) {
        const val = parsed.unlocked[def.id];
        if (typeof val === 'string' && val.length > 0) {
          unlocked[def.id] = val;
        }
      }
    }
    const heroesPlayed: HeroId[] = Array.isArray(parsed.heroesPlayed)
      ? parsed.heroesPlayed.filter(
          (h): h is HeroId => h === 'vanguard' || h === 'duelist' || h === 'arcanist'
        )
      : [];
    return { unlocked, heroesPlayed };
  } catch {
    return { unlocked: {}, heroesPlayed: [] };
  }
}

export function saveAchievements(state: AchievementState, storage?: StorageLike): void {
  const target = storage ?? getDefaultStorage();
  if (!target) return;
  try {
    target.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function evaluateAchievements(
  state: AchievementState,
  hud: HudSnapshot,
  storage?: StorageLike
): { nextState: AchievementState; newlyUnlocked: AchievementDef[]; changed: boolean } {
  if (hud.phase === 'title' || hud.isTutorial) {
    return { nextState: state, newlyUnlocked: [], changed: false };
  }

  let changed = false;
  const heroesPlayed = state.heroesPlayed.includes(hud.heroId)
    ? state.heroesPlayed
    : [...state.heroesPlayed, hud.heroId];
  if (heroesPlayed.length !== state.heroesPlayed.length) {
    changed = true;
  }

  const nextUnlocked: Partial<Record<AchievementId, string>> = { ...state.unlocked };
  const newlyUnlocked: AchievementDef[] = [];
  const nowStamp = new Date().toISOString().slice(0, 10);

  const augmentCount = Object.values(hud.activeAugments).reduce((sum, n) => sum + (n ?? 0), 0);
  const checks: Record<AchievementId, boolean> = {
    first_parry: hud.parriesCount >= 1,
    parry_master: hud.parriesCount >= 5,
    combo_15: Math.max(hud.combo, hud.maxCombo) >= 15,
    first_boss: hud.bossesDefeated >= 1,
    expedition_victory: hud.outcome === 'victory' && hud.gameMode === 'expedition',
    calamity_2: hud.outcome === 'victory' && (hud.calamityLevel ?? 0) >= 2,
    cursed_victor: hud.outcome === 'victory' && hud.activeCurses.length >= 1,
    relic_collector: hud.activeRelics.length >= 4,
    full_build: augmentCount >= 5,
    siege_wave_3: hud.gameMode === 'siege' && (hud.siegeWave >= 3 || hud.bricksCleared >= 30),
    tetris_master: hud.gameMode === 'tetris' && hud.tetrisClearedCount >= 5,
    all_heroes:
      heroesPlayed.includes('vanguard') &&
      heroesPlayed.includes('duelist') &&
      heroesPlayed.includes('arcanist'),
  };

  for (const def of ACHIEVEMENT_CATALOG) {
    if (!nextUnlocked[def.id] && checks[def.id]) {
      nextUnlocked[def.id] = nowStamp;
      newlyUnlocked.push(def);
      changed = true;
    }
  }

  if (!changed) {
    return { nextState: state, newlyUnlocked: [], changed: false };
  }

  const nextState: AchievementState = {
    unlocked: nextUnlocked,
    heroesPlayed,
  };
  saveAchievements(nextState, storage);
  return { nextState, newlyUnlocked, changed: true };
}
