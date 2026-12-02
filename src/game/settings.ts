import { StorageLike } from './leaderboard';

export type GraphicsQuality = 'high' | 'medium' | 'low';
export type ShakeIntensity = 'standard' | 'reduced' | 'off';

export interface GameSettings {
  quality: GraphicsQuality;
  shadows: boolean;
  bloom: boolean;
  screenShake: ShakeIntensity;
  masterVolume: number;
  muted: boolean;
  reverbEnabled: boolean;
  paddleSensitivity: number;
}

export const SETTINGS_STORAGE_KEY = 'prism_breaker_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  quality: 'high',
  shadows: true,
  bloom: true,
  screenShake: 'standard',
  masterVolume: 0.78,
  muted: false,
  reverbEnabled: true,
  paddleSensitivity: 1.0,
};

function getSafeStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function clampSettings(input: Partial<GameSettings> | null | undefined): GameSettings {
  const src = input ?? {};
  const quality: GraphicsQuality =
    src.quality === 'low' || src.quality === 'medium' || src.quality === 'high'
      ? src.quality
      : DEFAULT_SETTINGS.quality;

  const screenShake: ShakeIntensity =
    src.screenShake === 'off' || src.screenShake === 'reduced' || src.screenShake === 'standard'
      ? src.screenShake
      : DEFAULT_SETTINGS.screenShake;

  return {
    quality,
    shadows: typeof src.shadows === 'boolean' ? src.shadows : DEFAULT_SETTINGS.shadows,
    bloom: typeof src.bloom === 'boolean' ? src.bloom : DEFAULT_SETTINGS.bloom,
    screenShake,
    masterVolume: Number(clampNumber(src.masterVolume, 0, 1, DEFAULT_SETTINGS.masterVolume).toFixed(2)),
    muted: typeof src.muted === 'boolean' ? src.muted : DEFAULT_SETTINGS.muted,
    reverbEnabled:
      typeof src.reverbEnabled === 'boolean' ? src.reverbEnabled : DEFAULT_SETTINGS.reverbEnabled,
    paddleSensitivity: Number(
      clampNumber(src.paddleSensitivity, 0.7, 1.5, DEFAULT_SETTINGS.paddleSensitivity).toFixed(2)
    ),
  };
}

export function loadSettings(storage?: StorageLike): GameSettings {
  const store = getSafeStorage(storage);
  if (!store) return { ...DEFAULT_SETTINGS };
  try {
    const raw = store.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return clampSettings(parsed);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings, storage?: StorageLike): GameSettings {
  const clean = clampSettings(settings);
  const store = getSafeStorage(storage);
  if (store) {
    try {
      store.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }
  return clean;
}

export function resetSettings(storage?: StorageLike): GameSettings {
  return saveSettings({ ...DEFAULT_SETTINGS }, storage);
}

export function getShakeScale(intensity: ShakeIntensity): number {
  if (intensity === 'off') return 0;
  if (intensity === 'reduced') return 0.45;
  return 1.0;
}
