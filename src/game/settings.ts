import { StorageLike } from './leaderboard';

export type GraphicsQuality = 'high' | 'medium' | 'low';
export type ShakeIntensity = 'standard' | 'reduced' | 'off';
export type FpsLimit = 0 | 60 | 120;
export type AppLanguage = 'zh' | 'en';

export interface KeyBindings {
  parry: string;
  dash: string;
  pause: string;
}

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  parry: 'ShiftLeft',
  dash: 'KeyK',
  pause: 'KeyP',
};

export interface GameSettings {
  quality: GraphicsQuality;
  shadows: boolean;
  bloom: boolean;
  screenShake: ShakeIntensity;
  masterVolume: number;
  musicVolume: number;
  muted: boolean;
  musicEnabled: boolean;
  reverbEnabled: boolean;
  paddleSensitivity: number;
  fpsLimit: FpsLimit;
  highContrastProjectiles: boolean;
  showFps: boolean;
  language: AppLanguage;
  keyBindings: KeyBindings;
}

export const SETTINGS_STORAGE_KEY = 'prism_breaker_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  quality: 'high',
  shadows: true,
  bloom: true,
  screenShake: 'standard',
  masterVolume: 0.78,
  musicVolume: 0.78,
  muted: false,
  musicEnabled: true,
  reverbEnabled: true,
  paddleSensitivity: 1.0,
  fpsLimit: 0,
  highContrastProjectiles: false,
  showFps: false,
  language: 'zh',
  keyBindings: { ...DEFAULT_KEY_BINDINGS },
};

const KEY_CODE_LABELS: Record<string, string> = {
  ShiftLeft: 'Shift',
  ShiftRight: 'R-Shift',
  ControlLeft: 'Ctrl',
  ControlRight: 'R-Ctrl',
  AltLeft: 'Alt',
  AltRight: 'R-Alt',
  Space: 'Space',
  Escape: 'Esc',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Enter: 'Enter',
  Tab: 'Tab',
};

export function formatKeyCodeLabel(code: string): string {
  if (!code) return '?';
  if (KEY_CODE_LABELS[code]) return KEY_CODE_LABELS[code];
  if (code.startsWith('Key') && code.length === 4) return code.slice(3);
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  return code;
}

function sanitizeKeyCode(code: unknown, fallback: string): string {
  if (typeof code !== 'string') return fallback;
  const trimmed = code.trim();
  if (!trimmed || trimmed.length > 20) return fallback;
  // Disallow rebinding movement/attack core keys to prevent soft-locking
  if (
    trimmed === 'KeyW' ||
    trimmed === 'KeyA' ||
    trimmed === 'KeyS' ||
    trimmed === 'KeyD' ||
    trimmed === 'Space'
  ) {
    return fallback;
  }
  return trimmed;
}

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

  const fpsLimit: FpsLimit =
    src.fpsLimit === 60 || src.fpsLimit === 120 || src.fpsLimit === 0
      ? src.fpsLimit
      : DEFAULT_SETTINGS.fpsLimit;

  const language: AppLanguage = src.language === 'en' ? 'en' : 'zh';

  const rawKeys = src.keyBindings ?? DEFAULT_KEY_BINDINGS;
  const keyBindings: KeyBindings = {
    parry: sanitizeKeyCode(rawKeys.parry, DEFAULT_KEY_BINDINGS.parry),
    dash: sanitizeKeyCode(rawKeys.dash, DEFAULT_KEY_BINDINGS.dash),
    pause: sanitizeKeyCode(rawKeys.pause, DEFAULT_KEY_BINDINGS.pause),
  };

  return {
    quality,
    shadows: typeof src.shadows === 'boolean' ? src.shadows : DEFAULT_SETTINGS.shadows,
    bloom: typeof src.bloom === 'boolean' ? src.bloom : DEFAULT_SETTINGS.bloom,
    screenShake,
    masterVolume: Number(clampNumber(src.masterVolume, 0, 1, DEFAULT_SETTINGS.masterVolume).toFixed(2)),
    musicVolume: Number(clampNumber(src.musicVolume, 0, 1, DEFAULT_SETTINGS.musicVolume).toFixed(2)),
    muted: typeof src.muted === 'boolean' ? src.muted : DEFAULT_SETTINGS.muted,
    musicEnabled:
      typeof src.musicEnabled === 'boolean' ? src.musicEnabled : DEFAULT_SETTINGS.musicEnabled,
    reverbEnabled:
      typeof src.reverbEnabled === 'boolean' ? src.reverbEnabled : DEFAULT_SETTINGS.reverbEnabled,
    paddleSensitivity: Number(
      clampNumber(src.paddleSensitivity, 0.7, 1.5, DEFAULT_SETTINGS.paddleSensitivity).toFixed(2)
    ),
    fpsLimit,
    highContrastProjectiles:
      typeof src.highContrastProjectiles === 'boolean'
        ? src.highContrastProjectiles
        : DEFAULT_SETTINGS.highContrastProjectiles,
    showFps: typeof src.showFps === 'boolean' ? src.showFps : DEFAULT_SETTINGS.showFps,
    language,
    keyBindings,
  };
}

export function loadSettings(storage?: StorageLike): GameSettings {
  const store = getSafeStorage(storage);
  if (!store) return { ...DEFAULT_SETTINGS, keyBindings: { ...DEFAULT_KEY_BINDINGS } };
  try {
    const raw = store.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, keyBindings: { ...DEFAULT_KEY_BINDINGS } };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return clampSettings(parsed);
  } catch {
    return { ...DEFAULT_SETTINGS, keyBindings: { ...DEFAULT_KEY_BINDINGS } };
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
  return saveSettings(
    { ...DEFAULT_SETTINGS, keyBindings: { ...DEFAULT_KEY_BINDINGS } },
    storage
  );
}

export function getShakeScale(intensity: ShakeIntensity): number {
  if (intensity === 'off') return 0;
  if (intensity === 'reduced') return 0.45;
  return 1.0;
}
