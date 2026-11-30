import { StorageLike } from './leaderboard';
import { MetaState, MetaUpgradeDef, MetaUpgradeId } from './types';

export const META_STORAGE_KEY = 'prism_breaker_meta_v1';

export const META_UPGRADE_CATALOG: MetaUpgradeDef[] = [
  {
    id: 'hull_plating',
    name: '玄铁龙骨',
    description: '提升出征初始生命上限',
    maxLevel: 5,
    baseCost: 60,
    costStep: 75,
    bonusPerLevelLabel: 'Lv2 / Lv4 各 +1 生命',
  },
  {
    id: 'magnetic_chassis',
    name: '承接翼展',
    description: '拓宽基础护盾接球范围',
    maxLevel: 5,
    baseCost: 50,
    costStep: 55,
    bonusPerLevelLabel: '每级 +8% 宽度',
  },
  {
    id: 'flux_capacitor',
    name: '秘宝罗盘',
    description: '提升战利品掉率与时长',
    maxLevel: 5,
    baseCost: 55,
    costStep: 60,
    bonusPerLevelLabel: '每级 +4% 掉落 · +12% 时长',
  },
  {
    id: 'reactor_core',
    name: '星陨熔炉',
    description: '提升全局得分与激光威力',
    maxLevel: 5,
    baseCost: 65,
    costStep: 70,
    bonusPerLevelLabel: '每级 +15% 得分（Lv4 双倍激光）',
  },
  {
    id: 'shard_harvester',
    name: '星髓萃取',
    description: '提高星髓结晶获取量',
    maxLevel: 5,
    baseCost: 45,
    costStep: 50,
    bonusPerLevelLabel: '每级 +20% 星髓',
  },
  {
    id: 'aegis_startup',
    name: '先祖底盾',
    description: '开局自动展开底部护盾',
    maxLevel: 5,
    baseCost: 70,
    costStep: 75,
    bonusPerLevelLabel: '开局附带 7–19 秒底盾',
  },
];

export function createDefaultMetaState(): MetaState {
  return {
    shards: 120,
    totalRuns: 0,
    bestStage: 1,
    totalBosses: 0,
    upgrades: {
      hull_plating: 0,
      magnetic_chassis: 0,
      flux_capacitor: 0,
      reactor_core: 0,
      shard_harvester: 0,
      aegis_startup: 0,
    },
  };
}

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

export function getUpgradeCost(def: MetaUpgradeDef, currentLevel: number): number {
  return def.baseCost + currentLevel * def.costStep;
}

export function loadMetaState(storage: StorageLike | null = getDefaultStorage()): MetaState {
  const fallback = createDefaultMetaState();
  if (!storage) return fallback;

  try {
    const raw = storage.getItem(META_STORAGE_KEY);
    if (!raw) {
      storage.setItem(META_STORAGE_KEY, JSON.stringify(fallback));
      return fallback;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;

    return {
      shards: typeof parsed.shards === 'number' && parsed.shards >= 0 ? Math.floor(parsed.shards) : fallback.shards,
      totalRuns: typeof parsed.totalRuns === 'number' ? Math.max(0, Math.floor(parsed.totalRuns)) : 0,
      bestStage: typeof parsed.bestStage === 'number' ? Math.max(1, Math.floor(parsed.bestStage)) : 1,
      totalBosses: typeof parsed.totalBosses === 'number' ? Math.max(0, Math.floor(parsed.totalBosses)) : 0,
      upgrades: {
        hull_plating: clampLv(parsed.upgrades?.hull_plating),
        magnetic_chassis: clampLv(parsed.upgrades?.magnetic_chassis),
        flux_capacitor: clampLv(parsed.upgrades?.flux_capacitor),
        reactor_core: clampLv(parsed.upgrades?.reactor_core),
        shard_harvester: clampLv(parsed.upgrades?.shard_harvester),
        aegis_startup: clampLv(parsed.upgrades?.aegis_startup),
      },
    };
  } catch {
    return fallback;
  }
}

function clampLv(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(5, Math.floor(val)));
}

export function saveMetaState(
  state: MetaState,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(META_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function purchaseMetaUpgrade(
  state: MetaState,
  upgradeId: MetaUpgradeId,
  storage: StorageLike | null = getDefaultStorage()
): { nextState: MetaState; purchased: boolean } {
  const def = META_UPGRADE_CATALOG.find((u) => u.id === upgradeId);
  if (!def) return { nextState: state, purchased: false };

  const currentLv = state.upgrades[upgradeId] ?? 0;
  if (currentLv >= def.maxLevel) {
    return { nextState: state, purchased: false };
  }

  const cost = getUpgradeCost(def, currentLv);
  if (state.shards < cost) {
    return { nextState: state, purchased: false };
  }

  const nextState: MetaState = {
    ...state,
    shards: state.shards - cost,
    upgrades: {
      ...state.upgrades,
      [upgradeId]: currentLv + 1,
    },
  };
  saveMetaState(nextState, storage);
  return { nextState, purchased: true };
}

export function bankRunProgress(
  state: MetaState,
  run: { shardsEarned: number; stageReached: number; bossesDefeated: number },
  storage: StorageLike | null = getDefaultStorage()
): MetaState {
  const nextState: MetaState = {
    ...state,
    shards: state.shards + Math.max(0, Math.round(run.shardsEarned)),
    totalRuns: state.totalRuns + 1,
    bestStage: Math.max(state.bestStage, run.stageReached),
    totalBosses: state.totalBosses + Math.max(0, run.bossesDefeated),
  };
  saveMetaState(nextState, storage);
  return nextState;
}
