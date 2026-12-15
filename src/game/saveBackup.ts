import { ACHIEVEMENTS_STORAGE_KEY } from './achievements';
import { HISTORY_STORAGE_KEY } from './history';
import { LEADERBOARD_STORAGE_KEY, StorageLike } from './leaderboard';
import { META_STORAGE_KEY } from './meta';
import { clampSettings, SETTINGS_STORAGE_KEY } from './settings';
import { STORY_STORAGE_KEY } from './story';

export const SAVE_BUNDLE_FORMAT = 'prism_breaker_save_v1' as const;

export const BACKUP_STORAGE_KEYS = [
  META_STORAGE_KEY,
  ACHIEVEMENTS_STORAGE_KEY,
  STORY_STORAGE_KEY,
  HISTORY_STORAGE_KEY,
  LEADERBOARD_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
] as const;

export type BackupStorageKey = (typeof BACKUP_STORAGE_KEYS)[number];

export interface SaveBackupBundle {
  format: typeof SAVE_BUNDLE_FORMAT;
  exportedAt: string;
  data: Partial<Record<BackupStorageKey, unknown>>;
}

function getSafeStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function createSaveBackupBundle(storage?: StorageLike): SaveBackupBundle {
  const store = getSafeStorage(storage);
  const data: Partial<Record<BackupStorageKey, unknown>> = {};
  if (store) {
    for (const key of BACKUP_STORAGE_KEYS) {
      const raw = store.getItem(key);
      if (!raw) continue;
      try {
        data[key] = JSON.parse(raw);
      } catch {
        // Skip corrupted single key cleanly rather than breaking export
      }
    }
  }
  return {
    format: SAVE_BUNDLE_FORMAT,
    exportedAt: new Date().toISOString(),
    data,
  };
}

export function serializeSaveBackup(storage?: StorageLike): string {
  return JSON.stringify(createSaveBackupBundle(storage), null, 2);
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export type ImportSaveResult =
  | { ok: true; restoredKeys: number }
  | { ok: false; reason: 'invalid_json' | 'invalid_format' | 'empty_payload' };

export function importSaveBackup(rawJson: string, storage?: StorageLike): ImportSaveResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, reason: 'invalid_json' };
  }

  if (!isPlainRecord(parsed) || parsed.format !== SAVE_BUNDLE_FORMAT || !isPlainRecord(parsed.data)) {
    return { ok: false, reason: 'invalid_format' };
  }

  const store = getSafeStorage(storage);
  const payload = parsed.data;
  let restoredKeys = 0;

  for (const key of BACKUP_STORAGE_KEYS) {
    if (!(key in payload)) continue;
    const entry = payload[key];
    if (entry === undefined || entry === null) continue;

    if (key === SETTINGS_STORAGE_KEY) {
      if (!isPlainRecord(entry)) continue;
      const sanitized = clampSettings(entry);
      store?.setItem(key, JSON.stringify(sanitized));
      restoredKeys += 1;
      continue;
    }

    if (key === HISTORY_STORAGE_KEY || key === LEADERBOARD_STORAGE_KEY) {
      if (!Array.isArray(entry)) continue;
      store?.setItem(key, JSON.stringify(entry));
      restoredKeys += 1;
      continue;
    }

    if (isPlainRecord(entry)) {
      store?.setItem(key, JSON.stringify(entry));
      restoredKeys += 1;
    }
  }

  if (restoredKeys === 0) {
    return { ok: false, reason: 'empty_payload' };
  }

  return { ok: true, restoredKeys };
}
