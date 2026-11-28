import { LeaderboardEntry } from './types';

export const LEADERBOARD_STORAGE_KEY = 'prism_breaker_leaderboard_v2';
export const MAX_LEADERBOARD_ENTRIES = 10;

export const SEED_LEADERBOARD: LeaderboardEntry[] = [
  { id: 'seed-1', name: '凌霄', score: 16800, stage: 8, date: '2026-11-20', isSeed: true },
  { id: 'seed-2', name: '赤焰', score: 12400, stage: 6, date: '2026-11-21', isSeed: true },
  { id: 'seed-3', name: '玄武', score: 8900, stage: 5, date: '2026-11-22', isSeed: true },
  { id: 'seed-4', name: '星隼', score: 5400, stage: 3, date: '2026-11-23', isSeed: true },
  { id: 'seed-5', name: '墨影', score: 2650, stage: 2, date: '2026-11-24', isSeed: true },
];

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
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

export function sortLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries]
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.stage - a.stage;
    })
    .slice(0, MAX_LEADERBOARD_ENTRIES);
}

export function loadLeaderboard(storage: StorageLike | null = getDefaultStorage()): LeaderboardEntry[] {
  if (!storage) return sortLeaderboard(SEED_LEADERBOARD);
  try {
    const raw = storage.getItem(LEADERBOARD_STORAGE_KEY);
    if (!raw) {
      const seeded = sortLeaderboard(SEED_LEADERBOARD);
      storage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return sortLeaderboard(SEED_LEADERBOARD);
    const valid = parsed.filter(
      (item): item is LeaderboardEntry =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.score === 'number' &&
        typeof item.stage === 'number'
    );
    return sortLeaderboard(valid.length > 0 ? valid : SEED_LEADERBOARD);
  } catch {
    return sortLeaderboard(SEED_LEADERBOARD);
  }
}

export function sanitizeArcadeName(raw: string): string {
  // Support Chinese, English, numbers, underscores, hyphens
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[^\u4e00-\u9fa5A-Z0-9 _-]/g, '')
    .slice(0, 12);
  return cleaned;
}

export function saveLeaderboardScore(
  input: { name: string; score: number; stage: number; date?: string },
  storage: StorageLike | null = getDefaultStorage()
): { entries: LeaderboardEntry[]; savedEntry: LeaderboardEntry | null } {
  const cleanName = sanitizeArcadeName(input.name);
  if (!cleanName) {
    return { entries: loadLeaderboard(storage), savedEntry: null };
  }

  const current = loadLeaderboard(storage);
  const newEntry: LeaderboardEntry = {
    id: `run-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    name: cleanName,
    score: Math.max(0, Math.round(input.score)),
    stage: Math.max(1, Math.round(input.stage)),
    date: input.date ?? new Date().toISOString().slice(0, 10),
    isSeed: false,
  };

  const updated = sortLeaderboard([...current, newEntry]);
  if (storage) {
    try {
      storage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }

  return { entries: updated, savedEntry: newEntry };
}

export function getBestLeaderboardScore(entries: LeaderboardEntry[]): number {
  if (entries.length === 0) return 0;
  return entries[0].score;
}
