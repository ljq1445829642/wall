import { StorageLike } from './leaderboard';
import { GameMode, HeroId } from './types';

export interface RunHistoryEntry {
  id: string;
  date: string;
  heroId: HeroId;
  mode: GameMode;
  calamityLevel: number;
  outcome: 'victory' | 'defeat';
  stage: number;
  score: number;
  maxCombo: number;
  parriesCount: number;
  shardsEarned: number;
  relicCount: number;
}

export const HISTORY_STORAGE_KEY = 'prism_breaker_history_v1';
export const MAX_HISTORY_ENTRIES = 10;

function getDefaultStorage(): StorageLike | null {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function isValidEntry(value: unknown): value is RunHistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const e = value as Partial<RunHistoryEntry>;
  return (
    typeof e.id === 'string' &&
    typeof e.date === 'string' &&
    (e.heroId === 'vanguard' || e.heroId === 'duelist' || e.heroId === 'arcanist') &&
    (e.mode === 'expedition' || e.mode === 'siege' || e.mode === 'tetris') &&
    typeof e.calamityLevel === 'number' &&
    (e.outcome === 'victory' || e.outcome === 'defeat') &&
    typeof e.stage === 'number' &&
    typeof e.score === 'number' &&
    typeof e.maxCombo === 'number' &&
    typeof e.parriesCount === 'number' &&
    typeof e.shardsEarned === 'number' &&
    typeof e.relicCount === 'number'
  );
}

export interface HistoryStorageLike extends StorageLike {
  removeItem?(key: string): void;
}

export function loadRunHistory(storage: HistoryStorageLike | null = getDefaultStorage()): RunHistoryEntry[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidEntry).slice(0, MAX_HISTORY_ENTRIES);
  } catch {
    return [];
  }
}

export function recordRunHistory(
  input: Omit<RunHistoryEntry, 'id' | 'date'> & { id?: string; date?: string },
  storage: HistoryStorageLike | null = getDefaultStorage()
): RunHistoryEntry[] {
  const existing = loadRunHistory(storage);
  const now = new Date();
  const dateStr = input.date ?? now.toISOString().slice(0, 16).replace('T', ' ');
  const entry: RunHistoryEntry = {
    id: input.id ?? `run-${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`,
    date: dateStr,
    heroId: input.heroId,
    mode: input.mode,
    calamityLevel: Math.max(0, Math.min(5, Math.floor(input.calamityLevel))),
    outcome: input.outcome,
    stage: Math.max(1, Math.floor(input.stage)),
    score: Math.max(0, Math.floor(input.score)),
    maxCombo: Math.max(0, Math.floor(input.maxCombo)),
    parriesCount: Math.max(0, Math.floor(input.parriesCount)),
    shardsEarned: Math.max(0, Math.floor(input.shardsEarned)),
    relicCount: Math.max(0, Math.floor(input.relicCount)),
  };

  const next = [entry, ...existing].slice(0, MAX_HISTORY_ENTRIES);
  if (storage) {
    try {
      storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function clearRunHistory(storage: HistoryStorageLike | null = getDefaultStorage()): void {
  if (!storage) return;
  try {
    if (typeof storage.removeItem === 'function') {
      storage.removeItem(HISTORY_STORAGE_KEY);
    } else {
      storage.setItem(HISTORY_STORAGE_KEY, '[]');
    }
  } catch {
    // Ignore storage removal errors
  }
}
