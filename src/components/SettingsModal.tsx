import React, { useEffect, useRef, useState } from 'react';
import { t } from '../game/i18n';
import { importSaveBackup, serializeSaveBackup } from '../game/saveBackup';
import {
  formatKeyCodeLabel,
  FpsLimit,
  GameSettings,
  GraphicsQuality,
  KeyBindings,
  ShakeIntensity,
} from '../game/settings';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onReset: () => void;
  onReloadSave?: () => void;
  onClose: () => void;
}

const FPS_OPTIONS: Array<{ value: FpsLimit }> = [{ value: 0 }, { value: 60 }, { value: 120 }];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onReset,
  onReloadSave,
  onClose,
}) => {
  const [listeningSlot, setListeningSlot] = useState<keyof KeyBindings | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [saveNotice, setSaveNotice] = useState<{ text: string; isError: boolean } | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const lang = settings.language ?? 'zh';
  const canFullscreen =
    typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);

  const QUALITY_OPTIONS: Array<{ value: GraphicsQuality; label: string; sub: string }> = [
    { value: 'high', label: lang === 'en' ? 'U' : '极', sub: t(lang, 'qualityHighSub') },
    { value: 'medium', label: lang === 'en' ? 'B' : '衡', sub: t(lang, 'qualityMedSub') },
    { value: 'low', label: lang === 'en' ? 'E' : '简', sub: t(lang, 'qualityLowSub') },
  ];

  const SHAKE_OPTIONS: Array<{ value: ShakeIntensity; label: string }> = [
    { value: 'standard', label: t(lang, 'shakeStd') },
    { value: 'reduced', label: t(lang, 'shakeReduced') },
    { value: 'off', label: t(lang, 'shakeOff') },
  ];

  const KEYBIND_SLOTS: Array<{ key: keyof KeyBindings; label: string }> = [
    { key: 'parry', label: t(lang, 'bindParry') },
    { key: 'dash', label: t(lang, 'bindDash') },
    { key: 'pause', label: t(lang, 'bindPause') },
  ];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (listeningSlot) {
        e.preventDefault();
        e.stopPropagation();
        if (e.code === 'Escape') {
          setListeningSlot(null);
          return;
        }
        if (
          e.code === 'KeyW' ||
          e.code === 'KeyA' ||
          e.code === 'KeyS' ||
          e.code === 'KeyD' ||
          e.code === 'Space'
        ) {
          return;
        }
        const nextBindings: KeyBindings = { ...settings.keyBindings, [listeningSlot]: e.code };
        onChange({ ...settings, keyBindings: nextBindings });
        setListeningSlot(null);
        return;
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [listeningSlot, onChange, onClose, settings]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!saveNotice) return;
    const timer = window.setTimeout(() => setSaveNotice(null), 3200);
    return () => window.clearTimeout(timer);
  }, [saveNotice]);

  const update = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const handleToggleFullscreen = () => {
    if (typeof document === 'undefined' || !document.fullscreenEnabled) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  };

  const handleExportSave = () => {
    const json = serializeSaveBackup();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prism-breaker-save-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setSaveNotice({ text: t(lang, 'saveExportedOk'), isError: false });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = importSaveBackup(text);
      if (res.ok) {
        onReloadSave?.();
        setSaveNotice({ text: t(lang, 'saveImportedOk'), isError: false });
      } else {
        setSaveNotice({ text: t(lang, 'saveImportErr'), isError: true });
      }
    } catch {
      setSaveNotice({ text: t(lang, 'saveImportErr'), isError: true });
    }
  };

  const volumePct = Math.round(settings.masterVolume * 100);
  const musicVolPct = Math.round((settings.musicVolume ?? 0.78) * 100);
  const activeBars = settings.muted ? 0 : Math.ceil((volumePct / 100) * 8);
  const sensLabel = `${settings.paddleSensitivity.toFixed(1)}x`;
  const sensRatio = Math.max(0, Math.min(1, (settings.paddleSensitivity - 0.7) / 0.8));
  const sensDescriptor =
    settings.paddleSensitivity < 0.9
      ? t(lang, 'sensCalm')
      : settings.paddleSensitivity > 1.2
        ? t(lang, 'sensSwift')
        : t(lang, 'sensBalanced');

  return (
    <div
      data-testid="settings-modal"
      className="fixed inset-0 z-50 flex items-start md:items-center justify-center bg-[#181f30]/78 p-3 sm:p-6 select-none overflow-y-auto"
    >
      <svg className="pointer-events-none absolute h-0 w-0" aria-hidden="true">
        <defs>
          <filter id="codexPaperGrain" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
      </svg>

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="modal-ink-enter relative w-full max-w-4xl 2xl:max-w-5xl my-auto"
      >
        <div
          className="relative rounded-2xl p-2 sm:p-2.5 border-[3px] border-[#4c331c]"
          style={{
            background: 'linear-gradient(135deg, #3a291d 0%, #261b13 52%, #322318 100%)',
            boxShadow: '0 24px 55px rgba(15, 19, 30, 0.78), inset 0 0 0 1.5px rgba(212, 165, 92, 0.5)',
          }}
        >
          {[
            'top-1.5 left-1.5',
            'top-1.5 right-1.5 rotate-90',
            'bottom-1.5 left-1.5 -rotate-90',
            'bottom-1.5 right-1.5 rotate-180',
          ].map((pos, i) => (
            <svg
              key={i}
              viewBox="0 0 28 28"
              className={`pointer-events-none absolute z-30 h-6 w-6 ${pos}`}
              aria-hidden="true"
            >
              <path
                d="M2 2 L24 2 L18 8 L8 8 L8 18 L2 24 Z"
                fill="#c29043"
                stroke="#3a2513"
                strokeWidth="1.8"
              />
              <circle cx="6" cy="6" r="1.7" fill="#5b3d1c" />
            </svg>
          ))}

          <div
            className="relative grid grid-cols-1 md:grid-cols-2 rounded-xl border-2 border-[#6e4c2a]/75 overflow-hidden"
            style={{
              background:
                'radial-gradient(ellipse at 50% 45%, #efe3c8 0%, #e4d3b0 62%, #cfb990 100%)',
              boxShadow: 'inset 0 0 42px rgba(92, 61, 30, 0.34)',
            }}
          >
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.075] mix-blend-multiply"
            >
              <rect width="100%" height="100%" filter="url(#codexPaperGrain)" />
            </svg>

            <div
              aria-hidden="true"
              className="pointer-events-none hidden md:block absolute inset-y-0 left-1/2 -translate-x-1/2 w-10 z-10"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(62, 41, 22, 0.22) 45%, rgba(36, 22, 11, 0.38) 50%, rgba(62, 41, 22, 0.2) 55%, transparent 100%)',
              }}
            />
            <svg
              aria-hidden="true"
              viewBox="0 0 12 400"
              preserveAspectRatio="none"
              className="pointer-events-none hidden md:block absolute inset-y-4 left-1/2 -translate-x-1/2 w-3 z-20"
            >
              <line
                x1="6"
                y1="0"
                x2="6"
                y2="400"
                stroke="#5b3d22"
                strokeWidth="1.4"
                strokeDasharray="6 10"
              />
            </svg>

            <button
              type="button"
              onClick={onClose}
              aria-label={t(lang, 'settingsTitle')}
              className="group absolute top-3.5 right-3.5 z-30 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#2b0f0c] bg-[#8f2922] text-xs font-bold text-[#f7ead3] shadow-[1px_2px_0_#2b0f0c] transition-transform duration-150 hover:scale-105 hover:bg-[#a6322a]"
            >
              ✕
            </button>

            {/* ==================== LEFT FOLIO ==================== */}
            <section
              aria-labelledby="settings-graphics-heading"
              className="relative z-10 flex flex-col justify-between gap-4 p-5 sm:p-6 border-b md:border-b-0 border-[#9c7d52]/40"
            >
              <div>
                <div className="flex items-end justify-between border-b-2 border-[#2c1f14]/75 pb-2">
                  <div>
                    <span className="block text-[11px] font-bold tracking-[0.28em] text-[#7a4b26]">
                      {t(lang, 'settingsVolTop')}
                    </span>
                    <h2
                      id="settings-title"
                      className="font-calligraphy text-3xl sm:text-4xl leading-none tracking-[0.14em] text-[#1c130c] mt-0.5"
                    >
                      {t(lang, 'settingsTitle')}
                    </h2>
                  </div>
                  <h3
                    id="settings-graphics-heading"
                    className="font-brush text-lg sm:text-xl tracking-[0.16em] text-[#7b241d]"
                  >
                    {t(lang, 'settingsSubtitleRight')}
                  </h3>
                </div>

                <div className="mt-4 flex items-center gap-3.5 rounded-xl border border-[#8f6f44]/45 bg-[#dfd0b1]/75 p-3">
                  <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-[#4c341d] bg-[#22293e] overflow-hidden shadow-[inset_0_0_16px_rgba(12,18,32,0.72)]">
                    {settings.bloom && (
                      <div
                        aria-hidden="true"
                        className="absolute inset-1 rounded-full animate-pulse"
                        style={{
                          background:
                            'radial-gradient(circle, rgba(244, 194, 98, 0.48) 0%, rgba(108, 224, 245, 0.24) 55%, transparent 78%)',
                        }}
                      />
                    )}
                    {settings.shadows && (
                      <div
                        aria-hidden="true"
                        className="absolute bottom-2 h-2 w-8 rounded-full bg-[#131826]/75 blur-[1px]"
                      />
                    )}
                    <svg
                      viewBox="0 0 48 48"
                      className={`relative z-10 h-10 w-10 transition-transform duration-200 ${
                        settings.screenShake === 'standard'
                          ? 'animate-[statusFrozenShiver_2.8s_ease-in-out_infinite]'
                          : ''
                      }`}
                      aria-hidden="true"
                    >
                      <polygon
                        points="24,4 36,19 24,44 12,19"
                        fill={settings.quality === 'low' ? '#c8923e' : '#f2c162'}
                        stroke="#332212"
                        strokeWidth="2"
                      />
                      {settings.quality !== 'low' && (
                        <>
                          <polygon points="24,4 36,19 24,23" fill="#ffe7a8" opacity="0.85" />
                          <polygon points="24,23 36,19 24,44" fill="#a86824" opacity="0.7" />
                        </>
                      )}
                    </svg>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="font-brush text-base tracking-[0.12em] text-[#221810]">
                      {t(lang, 'previewTitle')}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#5c4732] tabular-nums">
                      {settings.quality === 'high'
                        ? t(lang, 'qualityHigh')
                        : settings.quality === 'medium'
                          ? t(lang, 'qualityMed')
                          : t(lang, 'qualityLow')}{' '}
                      · {settings.fpsLimit === 0 ? t(lang, 'fpsUncapped') : `${settings.fpsLimit} FPS`} ·{' '}
                      {settings.highContrastProjectiles ? t(lang, 'highContrastLabel') : 'Standard'}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs font-bold tracking-[0.16em] text-[#5e452e]">
                    <span>{t(lang, 'graphicsQuality')}</span>
                    <span className="text-[#8a2820]">
                      {QUALITY_OPTIONS.find((q) => q.value === settings.quality)?.sub}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label={t(lang, 'graphicsQuality')}>
                    {QUALITY_OPTIONS.map((opt) => {
                      const active = settings.quality === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          data-setting-quality={opt.value}
                          aria-pressed={active}
                          onClick={() => update('quality', opt.value)}
                          className={`group relative flex flex-col items-center justify-center rounded-xl py-2 border-2 transition-all duration-150 ${
                            active
                              ? 'border-[#5a1611] bg-[#8e2922] text-[#faf0dc] shadow-[2px_3px_0_#382618]'
                              : 'border-[#7c6140] bg-[#e5d5b5] text-[#3a2a1c] hover:border-[#3d2817] hover:bg-[#ecdcc0]'
                          }`}
                        >
                          <span className="font-calligraphy text-xl leading-none">{opt.label}</span>
                          <span
                            className={`mt-1 text-[10px] tracking-wider ${
                              active ? 'text-[#f2d8b3]' : 'text-[#6e563d]'
                            }`}
                          >
                            {opt.sub}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-setting-shadows="true"
                    aria-pressed={settings.shadows}
                    onClick={() => update('shadows', !settings.shadows)}
                    className={`flex items-center justify-between rounded-xl px-2.5 py-2 border-2 transition-all duration-150 ${
                      settings.shadows
                        ? 'border-[#3a2718] bg-[#d9c49e] text-[#1c130c] shadow-[2px_2px_0_#4a3220]'
                        : 'border-[#9c8260]/65 bg-[#e6d7ba]/60 text-[#735c45]'
                    }`}
                  >
                    <span className="font-brush text-sm tracking-[0.08em]">{t(lang, 'shadowsLabel')}</span>
                    <span
                      className={`h-5 px-1.5 rounded-full border flex items-center justify-center text-[10px] font-bold ${
                        settings.shadows
                          ? 'border-[#5a1611] bg-[#8e2922] text-[#faf0dc]'
                          : 'border-[#8a7052] bg-transparent text-[#7a634b]'
                      }`}
                    >
                      {settings.shadows ? t(lang, 'stateOn') : t(lang, 'stateOff')}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-setting-bloom="true"
                    aria-pressed={settings.bloom}
                    onClick={() => update('bloom', !settings.bloom)}
                    className={`flex items-center justify-between rounded-xl px-2.5 py-2 border-2 transition-all duration-150 ${
                      settings.bloom
                        ? 'border-[#3a2718] bg-[#d9c49e] text-[#1c130c] shadow-[2px_2px_0_#4a3220]'
                        : 'border-[#9c8260]/65 bg-[#e6d7ba]/60 text-[#735c45]'
                    }`}
                  >
                    <span className="font-brush text-sm tracking-[0.08em]">{t(lang, 'bloomLabel')}</span>
                    <span
                      className={`h-5 px-1.5 rounded-full border flex items-center justify-center text-[10px] font-bold ${
                        settings.bloom
                          ? 'border-[#5a1611] bg-[#8e2922] text-[#faf0dc]'
                          : 'border-[#8a7052] bg-transparent text-[#7a634b]'
                      }`}
                    >
                      {settings.bloom ? t(lang, 'stateOn') : t(lang, 'stateOff')}
                    </span>
                  </button>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-setting-high-contrast="true"
                    aria-pressed={settings.highContrastProjectiles}
                    onClick={() => update('highContrastProjectiles', !settings.highContrastProjectiles)}
                    className={`flex items-center justify-between rounded-xl px-2.5 py-2 border-2 transition-all duration-150 ${
                      settings.highContrastProjectiles
                        ? 'border-[#3a2718] bg-[#d9c49e] text-[#1c130c] shadow-[2px_2px_0_#4a3220]'
                        : 'border-[#9c8260]/65 bg-[#e6d7ba]/60 text-[#735c45]'
                    }`}
                  >
                    <span className="font-brush text-xs sm:text-sm tracking-[0.06em] truncate pr-1">
                      {t(lang, 'highContrastLabel')}
                    </span>
                    <span
                      className={`h-5 px-1.5 shrink-0 rounded-full border flex items-center justify-center text-[10px] font-bold ${
                        settings.highContrastProjectiles
                          ? 'border-[#5a1611] bg-[#8e2922] text-[#faf0dc]'
                          : 'border-[#8a7052] bg-transparent text-[#7a634b]'
                      }`}
                    >
                      {settings.highContrastProjectiles ? t(lang, 'stateOn') : t(lang, 'stateOff')}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-setting-show-fps="true"
                    aria-pressed={settings.showFps}
                    onClick={() => update('showFps', !settings.showFps)}
                    className={`flex items-center justify-between rounded-xl px-2.5 py-2 border-2 transition-all duration-150 ${
                      settings.showFps
                        ? 'border-[#3a2718] bg-[#d9c49e] text-[#1c130c] shadow-[2px_2px_0_#4a3220]'
                        : 'border-[#9c8260]/65 bg-[#e6d7ba]/60 text-[#735c45]'
                    }`}
                  >
                    <span className="font-brush text-xs sm:text-sm tracking-[0.06em]">
                      {t(lang, 'showFpsLabel')}
                    </span>
                    <span
                      className={`h-5 px-1.5 shrink-0 rounded-full border flex items-center justify-center text-[10px] font-bold ${
                        settings.showFps
                          ? 'border-[#5a1611] bg-[#8e2922] text-[#faf0dc]'
                          : 'border-[#8a7052] bg-transparent text-[#7a634b]'
                      }`}
                    >
                      {settings.showFps ? t(lang, 'stateShown') : t(lang, 'stateHidden')}
                    </span>
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 border-t border-[#8a6a42]/45 pt-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-brush text-base tracking-[0.1em] text-[#281b11]">
                    {t(lang, 'fpsLimitLabel')}
                  </span>
                  <div className="flex gap-1.5" role="group" aria-label={t(lang, 'fpsLimitLabel')}>
                    {FPS_OPTIONS.map((opt) => {
                      const active = settings.fpsLimit === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          data-setting-fps-limit={opt.value}
                          aria-pressed={active}
                          onClick={() => update('fpsLimit', opt.value)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold border transition-colors ${
                            active
                              ? 'border-[#3e2a19] bg-[#36261a] text-[#f5e7cc]'
                              : 'border-[#8a6d49] bg-[#e9dac0] text-[#4c3724] hover:bg-[#f1e4cb]'
                          }`}
                        >
                          {opt.value === 0 ? t(lang, 'fpsUncapped') : opt.value}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="font-brush text-base tracking-[0.1em] text-[#281b11]">
                    {t(lang, 'screenShakeLabel')}
                  </span>
                  <div className="flex gap-1.5" role="group" aria-label={t(lang, 'screenShakeLabel')}>
                    {SHAKE_OPTIONS.map((opt) => {
                      const active = settings.screenShake === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          data-setting-shake={opt.value}
                          aria-pressed={active}
                          onClick={() => update('screenShake', opt.value)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold border transition-colors ${
                            active
                              ? 'border-[#3e2a19] bg-[#36261a] text-[#f5e7cc]'
                              : 'border-[#8a6d49] bg-[#e9dac0] text-[#4c3724] hover:bg-[#f1e4cb]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="font-brush text-base tracking-[0.1em] text-[#281b11]">
                    {t(lang, 'displayModeLabel')}
                  </span>
                  <button
                    type="button"
                    data-setting-fullscreen="true"
                    disabled={!canFullscreen}
                    aria-pressed={isFullscreen}
                    onClick={handleToggleFullscreen}
                    className={`rounded-lg px-3 py-1 text-xs font-bold border transition-colors ${
                      !canFullscreen
                        ? 'border-[#9c8260]/60 bg-[#e6d7ba]/60 text-[#7a634b] cursor-not-allowed'
                        : isFullscreen
                          ? 'border-[#5a1611] bg-[#8e2922] text-[#faf0dc]'
                          : 'border-[#8a6d49] bg-[#e9dac0] text-[#3a2a1c] hover:bg-[#f1e4cb]'
                    }`}
                  >
                    {!canFullscreen
                      ? t(lang, 'fullscreenUnavailable')
                      : isFullscreen
                        ? t(lang, 'fullscreenExit')
                        : t(lang, 'fullscreenEnter')}
                  </button>
                </div>
              </div>
            </section>

            {/* ==================== RIGHT FOLIO ==================== */}
            <section
              aria-labelledby="settings-audio-heading"
              className="relative z-10 flex flex-col justify-between gap-4 p-5 sm:p-6"
            >
              <div>
                <div className="flex items-end justify-between border-b-2 border-[#2c1f14]/75 pb-2 pr-7">
                  <div>
                    <span className="block text-[11px] font-bold tracking-[0.28em] text-[#7a4b26]">
                      {t(lang, 'settingsVolBottom')}
                    </span>
                    <h3
                      id="settings-audio-heading"
                      className="font-calligraphy text-3xl sm:text-4xl leading-none tracking-[0.14em] text-[#1c130c] mt-0.5"
                    >
                      {t(lang, 'settingsAudioHeading')}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1" role="group" aria-label={t(lang, 'languageLabel')}>
                    <button
                      type="button"
                      data-setting-lang="zh"
                      onClick={() => update('language', 'zh')}
                      className={`rounded-lg px-2 py-0.5 text-[11px] font-bold border ${
                        lang === 'zh'
                          ? 'border-[#5a1611] bg-[#8e2922] text-[#faf0dc]'
                          : 'border-[#8a6d49] bg-[#e9dac0] text-[#4c3724]'
                      }`}
                    >
                      中文
                    </button>
                    <button
                      type="button"
                      data-setting-lang="en"
                      onClick={() => update('language', 'en')}
                      className={`rounded-lg px-2 py-0.5 text-[11px] font-bold border ${
                        lang === 'en'
                          ? 'border-[#5a1611] bg-[#8e2922] text-[#faf0dc]'
                          : 'border-[#8a6d49] bg-[#e9dac0] text-[#4c3724]'
                      }`}
                    >
                      EN
                    </button>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-[#8f6f44]/45 bg-[#dfd0b1]/75 p-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <label
                          htmlFor="setting-master-volume"
                          className="font-brush text-sm sm:text-base tracking-[0.1em] text-[#22170e]"
                        >
                          {t(lang, 'masterVolLabel')}
                        </label>
                        <span className="font-mono text-xs font-bold text-[#7d231b] tabular-nums">
                          {settings.muted ? t(lang, 'mutedText') : `${volumePct}%`}
                        </span>
                      </div>

                      <div className="flex h-4 items-end gap-1" aria-hidden="true">
                        {Array.from({ length: 8 }, (_, idx) => {
                          const lit = idx < activeBars;
                          const hPct = 38 + idx * 8.5;
                          return (
                            <div
                              key={idx}
                              style={{ height: `${hPct}%` }}
                              className={`flex-1 rounded-sm border transition-all duration-150 ${
                                lit
                                  ? 'border-[#4a1812] bg-[#9c3227]'
                                  : 'border-[#8f7450]/55 bg-[#d5c3a0]'
                              }`}
                            />
                          );
                        })}
                      </div>

                      <input
                        id="setting-master-volume"
                        data-setting-volume="true"
                        type="range"
                        min={0}
                        max={100}
                        step={2}
                        value={volumePct}
                        onChange={(e) => update('masterVolume', Number(e.target.value) / 100)}
                        className="game-range mt-2 w-full"
                      />
                    </div>

                    <div className="sm:border-l sm:border-[#8f6f44]/35 sm:pl-3 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <label
                          htmlFor="setting-music-volume"
                          className="font-brush text-sm sm:text-base tracking-[0.1em] text-[#22170e]"
                        >
                          {t(lang, 'musicVolLabel')}
                        </label>
                        <span className="font-mono text-xs font-bold text-[#4a3220] tabular-nums">
                          {!settings.musicEnabled || settings.muted ? t(lang, 'musicOff') : `${musicVolPct}%`}
                        </span>
                      </div>
                      <div className="relative h-2 rounded-full overflow-hidden bg-[#cbb791] border border-[#5f472d] my-1">
                        <div
                          className="h-full rounded-full bg-[#b57c2e] transition-all duration-100"
                          style={{ width: `${settings.musicEnabled ? musicVolPct : 0}%` }}
                        />
                      </div>
                      <input
                        id="setting-music-volume"
                        data-setting-music-volume="true"
                        type="range"
                        min={0}
                        max={100}
                        step={2}
                        value={musicVolPct}
                        onChange={(e) => update('musicVolume', Number(e.target.value) / 100)}
                        className="game-range mt-2 w-full"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    data-setting-muted="true"
                    aria-pressed={settings.muted}
                    onClick={() => update('muted', !settings.muted)}
                    className={`flex items-center justify-between rounded-xl px-2 py-2 border-2 transition-all duration-150 ${
                      !settings.muted
                        ? 'border-[#3a2718] bg-[#d9c49e] text-[#1c130c] shadow-[2px_2px_0_#4a3220]'
                        : 'border-[#7c2720] bg-[#e2b9b2] text-[#5e1813]'
                    }`}
                  >
                    <span className="font-brush text-xs sm:text-sm tracking-[0.06em] truncate pr-1">
                      {t(lang, 'sfxToggleLabel')}
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold border shrink-0 ${
                        !settings.muted
                          ? 'border-[#3e2a19] bg-[#36261a] text-[#f5e7cc]'
                          : 'border-[#6b1c17] bg-[#8e2922] text-[#faf0dc]'
                      }`}
                    >
                      {settings.muted ? t(lang, 'sfxOff') : t(lang, 'sfxOn')}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-setting-music="true"
                    aria-pressed={settings.musicEnabled}
                    onClick={() => update('musicEnabled', !settings.musicEnabled)}
                    className={`flex items-center justify-between rounded-xl px-2 py-2 border-2 transition-all duration-150 ${
                      settings.musicEnabled
                        ? 'border-[#3a2718] bg-[#d9c49e] text-[#1c130c] shadow-[2px_2px_0_#4a3220]'
                        : 'border-[#9c8260]/65 bg-[#e6d7ba]/60 text-[#735c45]'
                    }`}
                  >
                    <span className="font-brush text-xs sm:text-sm tracking-[0.06em] truncate pr-1">
                      {t(lang, 'musicToggleLabel')}
                    </span>
                    <span
                      className={`h-5 px-1.5 shrink-0 rounded-full border flex items-center justify-center text-[10px] font-bold ${
                        settings.musicEnabled
                          ? 'border-[#5a1611] bg-[#8e2922] text-[#faf0dc]'
                          : 'border-[#8a7052] bg-transparent text-[#7a634b]'
                      }`}
                    >
                      {settings.musicEnabled ? t(lang, 'musicOn') : t(lang, 'musicOff')}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-setting-reverb="true"
                    aria-pressed={settings.reverbEnabled}
                    onClick={() => update('reverbEnabled', !settings.reverbEnabled)}
                    className={`flex items-center justify-between rounded-xl px-2 py-2 border-2 transition-all duration-150 ${
                      settings.reverbEnabled
                        ? 'border-[#3a2718] bg-[#d9c49e] text-[#1c130c] shadow-[2px_2px_0_#4a3220]'
                        : 'border-[#9c8260]/65 bg-[#e6d7ba]/60 text-[#735c45]'
                    }`}
                  >
                    <span className="font-brush text-xs sm:text-sm tracking-[0.06em] truncate pr-1">
                      {t(lang, 'reverbLabel')}
                    </span>
                    <span
                      className={`h-5 px-1.5 shrink-0 rounded-full border flex items-center justify-center text-[10px] font-bold ${
                        settings.reverbEnabled
                          ? 'border-[#5a1611] bg-[#8e2922] text-[#faf0dc]'
                          : 'border-[#8a7052] bg-transparent text-[#7a634b]'
                      }`}
                    >
                      {settings.reverbEnabled ? t(lang, 'stateOn') : t(lang, 'stateOff')}
                    </span>
                  </button>
                </div>

                <div className="mt-3 rounded-xl border border-[#8f6f44]/45 bg-[#dfd0b1]/75 p-3">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="setting-sensitivity"
                      className="font-brush text-base tracking-[0.12em] text-[#22170e]"
                    >
                      {t(lang, 'sensitivityLabel')}
                    </label>
                    <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
                      <span className="text-[#6e5136]">{sensDescriptor}</span>
                      <span className="rounded-md border border-[#4f3620] bg-[#36261a] px-2 py-0.5 text-[#f4e4c5]">
                        {sensLabel}
                      </span>
                    </div>
                  </div>
                  <div className="relative mt-2 h-2 rounded-full overflow-hidden bg-[#cbb791] border border-[#5f472d]">
                    <div
                      className="h-full rounded-full bg-[#8e2922] transition-all duration-100"
                      style={{ width: `${Math.round(sensRatio * 100)}%` }}
                    />
                  </div>
                  <input
                    id="setting-sensitivity"
                    data-setting-sensitivity="true"
                    type="range"
                    min={70}
                    max={150}
                    step={5}
                    value={Math.round(settings.paddleSensitivity * 100)}
                    onChange={(e) => update('paddleSensitivity', Number(e.target.value) / 100)}
                    className="game-range mt-2 w-full"
                  />
                </div>

                <div className="mt-3 rounded-xl border border-[#8f6f44]/45 bg-[#dfd0b1]/75 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-brush text-base tracking-[0.1em] text-[#22170e]">
                      {t(lang, 'keybindsLabel')}
                    </span>
                    <span className="text-[10px] text-[#6e5136]">
                      {listeningSlot ? t(lang, 'keybindsListening') : t(lang, 'keybindsHint')}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {KEYBIND_SLOTS.map((slot) => {
                      const listening = listeningSlot === slot.key;
                      return (
                        <button
                          key={slot.key}
                          type="button"
                          data-keybind-slot={slot.key}
                          onClick={() => setListeningSlot(listening ? null : slot.key)}
                          className={`relative flex flex-col items-center justify-center rounded-xl px-2 py-1.5 border-2 transition-colors ${
                            listening
                              ? 'border-[#8e2922] bg-[#8e2922] text-[#faf0dc] shadow-[0_0_12px_rgba(142,41,34,0.45)] animate-pulse'
                              : 'border-[#5a4229] bg-[#e9dac0] text-[#281b11] hover:bg-[#f2e5cb]'
                          }`}
                        >
                          {listening && (
                            <span
                              aria-hidden="true"
                              className="absolute top-1 right-1 h-1.5 w-1.5 rotate-45 bg-[#f2ca77]"
                            />
                          )}
                          <span className="text-[10px] font-bold tracking-wider opacity-80">
                            {slot.label}
                          </span>
                          <span className="mt-0.5 font-mono text-xs font-black">
                            {listening
                              ? t(lang, 'listeningDots')
                              : formatKeyCodeLabel(settings.keyBindings[slot.key])}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="space-y-2 border-t border-[#8a6a42]/45 pt-3">
                {saveNotice && (
                  <p
                    role="status"
                    className={`text-xs font-bold tracking-wide ${
                      saveNotice.isError ? 'text-[#8e2922]' : 'text-[#285e3c]'
                    }`}
                  >
                    {saveNotice.text}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-reset-settings="true"
                      onClick={onReset}
                      className="rounded-xl px-2.5 py-1.5 font-brush text-xs sm:text-sm tracking-[0.08em] text-[#5c3e26] border border-[#8e6f46]/60 bg-[#e6d7ba] transition-colors hover:border-[#3a2618] hover:text-[#1c130c]"
                    >
                      {t(lang, 'resetSettings')}
                    </button>
                    <button
                      type="button"
                      data-export-save="true"
                      onClick={handleExportSave}
                      className="rounded-xl px-2.5 py-1.5 font-brush text-xs sm:text-sm tracking-[0.08em] text-[#3f2c1b] border border-[#8e6f46]/60 bg-[#e9dac0] transition-colors hover:border-[#3a2618] hover:bg-[#f2e4cb]"
                    >
                      {t(lang, 'exportSaveBtn')}
                    </button>
                    <button
                      type="button"
                      data-import-save="true"
                      onClick={() => importInputRef.current?.click()}
                      className="rounded-xl px-2.5 py-1.5 font-brush text-xs sm:text-sm tracking-[0.08em] text-[#3f2c1b] border border-[#8e6f46]/60 bg-[#e9dac0] transition-colors hover:border-[#3a2618] hover:bg-[#f2e4cb]"
                    >
                      {t(lang, 'importSaveBtn')}
                    </button>
                    <input
                      ref={importInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportFile}
                      className="hidden"
                      aria-label={t(lang, 'importSaveBtn')}
                    />
                  </div>

                  <button
                    type="button"
                    data-close-settings="true"
                    onClick={onClose}
                    className="group relative flex items-center gap-2 rounded-xl border-2 border-[#4d1711] bg-[#8b2720] px-5 py-2 text-[#faf0dc] shadow-[3px_4px_0_#382618] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#9f2f27]"
                  >
                    <span className="h-2 w-2 rotate-45 bg-[#f2ca77]" aria-hidden="true" />
                    <span className="font-calligraphy text-xl leading-none tracking-[0.16em]">
                      {t(lang, 'confirmSettings')}
                    </span>
                  </button>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
