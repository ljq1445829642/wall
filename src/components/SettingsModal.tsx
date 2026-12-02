import React, { useEffect } from 'react';
import { GameSettings, GraphicsQuality, ShakeIntensity } from '../game/settings';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onReset: () => void;
  onClose: () => void;
}

const QUALITY_OPTIONS: Array<{ value: GraphicsQuality; label: string; sub: string }> = [
  { value: 'high', label: '极', sub: '高画质' },
  { value: 'medium', label: '衡', sub: '中画质' },
  { value: 'low', label: '简', sub: '低画质' },
];

const SHAKE_OPTIONS: Array<{ value: ShakeIntensity; label: string }> = [
  { value: 'standard', label: '标准' },
  { value: 'reduced', label: '减弱' },
  { value: 'off', label: '关闭' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onReset,
  onClose,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const update = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const volumePct = Math.round(settings.masterVolume * 100);
  const activeBars = settings.muted ? 0 : Math.ceil((volumePct / 100) * 8);
  const sensLabel = `${settings.paddleSensitivity.toFixed(1)}x`;
  const sensRatio = Math.max(0, Math.min(1, (settings.paddleSensitivity - 0.7) / 0.8));
  const sensDescriptor =
    settings.paddleSensitivity < 0.9 ? '沉稳' : settings.paddleSensitivity > 1.2 ? '迅捷' : '均衡';

  return (
    <div
      data-testid="settings-modal"
      className="fixed inset-0 z-50 flex items-start md:items-center justify-center bg-[#0d0a08]/76 p-3 sm:p-6 select-none overflow-y-auto"
    >
      {/* Shared SVG Filters for Parchment Fiber & Hand-Inked Edges */}
      <svg className="pointer-events-none absolute h-0 w-0" aria-hidden="true">
        <defs>
          <filter id="codexPaperGrain" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <filter id="codexInkEdge" x="-2%" y="-2%" width="104%" height="104%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.6" />
          </filter>
        </defs>
      </svg>

      {/* Open Dual-Folio Parchment & Smoked Leather Codex */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="modal-ink-enter relative w-full max-w-4xl my-auto"
      >
        {/* Outer Smoked Leather & Forged Brass Book Board */}
        <div
          className="relative p-2 sm:p-3 border-[3px] border-[#0a0705]"
          style={{
            background: 'linear-gradient(135deg, #2d2018 0%, #1c1410 52%, #261b14 100%)',
            boxShadow: '0 24px 55px rgba(0, 0, 0, 0.85), inset 0 0 0 1.5px rgba(204, 157, 86, 0.45)',
          }}
        >
          {/* Brass Corner Clasps */}
          {[
            'top-1 left-1',
            'top-1 right-1 rotate-90',
            'bottom-1 left-1 -rotate-90',
            'bottom-1 right-1 rotate-180',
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
                stroke="#0b0805"
                strokeWidth="1.8"
              />
              <circle cx="6" cy="6" r="1.7" fill="#4b3216" />
            </svg>
          ))}

          {/* Aged Vellum Pages Container */}
          <div
            className="relative grid grid-cols-1 md:grid-cols-2 border-2 border-[#1b130d] overflow-hidden"
            style={{
              background:
                'radial-gradient(ellipse at 50% 45%, #efe3c8 0%, #e4d3b0 62%, #cfb990 100%)',
              boxShadow: 'inset 0 0 42px rgba(92, 61, 30, 0.34)',
            }}
          >
            {/* Subtle Paper Fiber Overlay */}
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.075] mix-blend-multiply"
            >
              <rect width="100%" height="100%" filter="url(#codexPaperGrain)" />
            </svg>

            {/* Center Book Spine Shadow & Stitched Binding Cord (desktop) */}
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

            {/* Top-Right Close Wax Seal */}
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭设置"
              className="group absolute top-3.5 right-3.5 z-30 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#2b0f0c] bg-[#8f2922] text-xs font-bold text-[#f7ead3] shadow-[1px_2px_0_#2b0f0c] transition-transform duration-150 hover:scale-105 hover:bg-[#a6322a]"
            >
              ✕
            </button>

            {/* ==================== LEFT FOLIO: 观象 · 视效 ==================== */}
            <section
              aria-labelledby="settings-graphics-heading"
              className="relative z-10 flex flex-col justify-between gap-5 p-6 sm:p-8 border-b md:border-b-0 border-[#9c7d52]/40"
            >
              <div>
                {/* Folio Header */}
                <div className="flex items-end justify-between border-b-2 border-[#2c1f14]/75 pb-2.5">
                  <div>
                    <span className="block text-[11px] font-bold tracking-[0.32em] text-[#7a4b26]">
                      卷上 · 观象视效
                    </span>
                    <h2
                      id="settings-title"
                      className="font-calligraphy text-4xl leading-none tracking-[0.18em] text-[#1c130c] mt-0.5"
                    >
                      游戏设置
                    </h2>
                  </div>
                  <h3
                    id="settings-graphics-heading"
                    className="font-brush text-xl tracking-[0.2em] text-[#7b241d]"
                  >
                    星镜仪轨
                  </h3>
                </div>

                {/* Live Crystal Preview Medallion (reacts in real time to settings) */}
                <div className="mt-5 flex items-center gap-4 border border-[#8f6f44]/45 bg-[#dfd0b1]/75 p-3.5">
                  <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 border-[#23180f] bg-[#18161d] overflow-hidden shadow-[inset_0_0_16px_rgba(0,0,0,0.85)]">
                    {/* Optional Bloom Halo */}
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
                    {/* Ground Shadow Preview */}
                    {settings.shadows && (
                      <div
                        aria-hidden="true"
                        className="absolute bottom-2.5 h-2.5 w-10 rounded-full bg-black/75 blur-[1px]"
                      />
                    )}
                    <svg
                      viewBox="0 0 48 48"
                      className={`relative z-10 h-12 w-12 transition-transform duration-200 ${
                        settings.screenShake === 'standard'
                          ? 'animate-[statusFrozenShiver_2.8s_ease-in-out_infinite]'
                          : ''
                      }`}
                      aria-hidden="true"
                    >
                      <polygon
                        points="24,4 36,19 24,44 12,19"
                        fill={settings.quality === 'low' ? '#c8923e' : '#f2c162'}
                        stroke="#09080c"
                        strokeWidth="2"
                      />
                      {settings.quality !== 'low' && (
                        <>
                          <polygon points="24,4 36,19 24,23" fill="#ffe7a8" opacity="0.85" />
                          <polygon points="24,23 36,19 24,44" fill="#a86824" opacity="0.7" />
                        </>
                      )}
                      {settings.quality === 'high' && (
                        <circle cx="24" cy="21" r="19" fill="none" stroke="#85e4f5" strokeWidth="1" strokeDasharray="4 4" />
                      )}
                    </svg>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="font-brush text-lg tracking-[0.16em] text-[#221810]">
                      实时星象预览
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#5c4732] tabular-nums">
                      画质：{settings.quality === 'high' ? '极清' : settings.quality === 'medium' ? '均衡' : '省能'} ·
                      {settings.shadows ? ' 实时投影' : ' 无投影'} ·
                      {settings.bloom ? ' 圣光泛辉' : ' 素描原色'}
                    </p>
                  </div>
                </div>

                {/* 画面品质: Three Carved Wax & Brass Seal Stamps */}
                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs font-bold tracking-[0.2em] text-[#5e452e]">
                    <span>画面品质</span>
                    <span className="text-[#8a2820]">
                      {QUALITY_OPTIONS.find((q) => q.value === settings.quality)?.sub}
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2.5" role="group" aria-label="画面品质">
                    {QUALITY_OPTIONS.map((opt) => {
                      const active = settings.quality === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          data-setting-quality={opt.value}
                          aria-pressed={active}
                          onClick={() => update('quality', opt.value)}
                          className={`group relative flex flex-col items-center justify-center py-2.5 border-2 transition-all duration-150 ${
                            active
                              ? 'border-[#5a1611] bg-[#8e2922] text-[#faf0dc] shadow-[2px_3px_0_#2b1b12]'
                              : 'border-[#7c6140] bg-[#e5d5b5] text-[#3a2a1c] hover:border-[#3d2817] hover:bg-[#ecdcc0]'
                          }`}
                        >
                          <span className="font-calligraphy text-2xl leading-none">{opt.label}</span>
                          <span
                            className={`mt-1 text-[10px] tracking-widest ${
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

                {/* 实时阴影 & 泛光特效: Tactile Wax-Stamped Tokens */}
                <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    data-setting-shadows="true"
                    aria-pressed={settings.shadows}
                    onClick={() => update('shadows', !settings.shadows)}
                    className={`flex items-center justify-between px-2.5 sm:px-3.5 py-2.5 border-2 transition-all duration-150 ${
                      settings.shadows
                        ? 'border-[#2b1d12] bg-[#d9c49e] text-[#1c130c] shadow-[2px_2px_0_#382618]'
                        : 'border-[#9c8260]/65 bg-[#e6d7ba]/60 text-[#735c45]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap">
                      <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden="true">
                        <circle cx="10" cy="9" r="5" fill={settings.shadows ? '#1c130c' : 'none'} stroke="currentColor" strokeWidth="1.6" />
                        <ellipse cx="10" cy="16" rx="6" ry="2" fill="currentColor" opacity={settings.shadows ? 0.55 : 0.25} />
                      </svg>
                      <span className="font-brush text-sm sm:text-base tracking-[0.1em] sm:tracking-[0.14em] whitespace-nowrap">
                        实时阴影
                      </span>
                    </span>
                    <span
                      className={`h-5 w-5 shrink-0 rounded-full border flex items-center justify-center text-[10px] font-bold ${
                        settings.shadows
                          ? 'border-[#5a1611] bg-[#8e2922] text-[#faf0dc]'
                          : 'border-[#8a7052] bg-transparent text-[#7a634b]'
                      }`}
                    >
                      {settings.shadows ? '启' : '息'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-setting-bloom="true"
                    aria-pressed={settings.bloom}
                    onClick={() => update('bloom', !settings.bloom)}
                    className={`flex items-center justify-between px-2.5 sm:px-3.5 py-2.5 border-2 transition-all duration-150 ${
                      settings.bloom
                        ? 'border-[#2b1d12] bg-[#d9c49e] text-[#1c130c] shadow-[2px_2px_0_#382618]'
                        : 'border-[#9c8260]/65 bg-[#e6d7ba]/60 text-[#735c45]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap">
                      <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden="true">
                        <polygon
                          points="10,2 12,8 18,10 12,12 10,18 8,12 2,10 8,8"
                          fill={settings.bloom ? '#b86c1b' : 'none'}
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                      </svg>
                      <span className="font-brush text-sm sm:text-base tracking-[0.1em] sm:tracking-[0.14em] whitespace-nowrap">
                        泛光特效
                      </span>
                    </span>
                    <span
                      className={`h-5 w-5 shrink-0 rounded-full border flex items-center justify-center text-[10px] font-bold ${
                        settings.bloom
                          ? 'border-[#5a1611] bg-[#8e2922] text-[#faf0dc]'
                          : 'border-[#8a7052] bg-transparent text-[#7a634b]'
                      }`}
                    >
                      {settings.bloom ? '启' : '息'}
                    </span>
                  </button>
                </div>
              </div>

              {/* 打击震屏 */}
              <div className="border-t border-[#8a6a42]/45 pt-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-brush text-lg tracking-[0.16em] text-[#281b11]">打击震屏</span>
                  <div className="flex gap-1.5" role="group" aria-label="打击震屏">
                    {SHAKE_OPTIONS.map((opt) => {
                      const active = settings.screenShake === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          data-setting-shake={opt.value}
                          aria-pressed={active}
                          onClick={() => update('screenShake', opt.value)}
                          className={`px-3 py-1 text-xs font-bold tracking-[0.14em] border transition-colors ${
                            active
                              ? 'border-[#25180e] bg-[#2c2017] text-[#f5e7cc]'
                              : 'border-[#8a6d49] bg-[#e9dac0] text-[#4c3724] hover:bg-[#f1e4cb]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* ==================== RIGHT FOLIO: 听澜 · 身法 ==================== */}
            <section
              aria-labelledby="settings-audio-heading"
              className="relative z-10 flex flex-col justify-between gap-5 p-6 sm:p-8"
            >
              <div>
                {/* Folio Header */}
                <div className="flex items-end justify-between border-b-2 border-[#2c1f14]/75 pb-2.5 pr-7">
                  <div>
                    <span className="block text-[11px] font-bold tracking-[0.32em] text-[#7a4b26]">
                      卷下 · 听澜身法
                    </span>
                    <h3
                      id="settings-audio-heading"
                      className="font-calligraphy text-4xl leading-none tracking-[0.18em] text-[#1c130c] mt-0.5"
                    >
                      音律操控
                    </h3>
                  </div>
                  <span className="font-brush text-xl tracking-[0.2em] text-[#5c452d]">
                    编钟定调
                  </span>
                </div>

                {/* 主音量: Acoustic Chime Bars + Brass Fader */}
                <div className="mt-5 border border-[#8f6f44]/45 bg-[#dfd0b1]/75 p-4">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="setting-master-volume"
                      className="font-brush text-lg tracking-[0.16em] text-[#22170e]"
                    >
                      殿堂主音量
                    </label>
                    <span className="font-mono text-sm font-bold text-[#7d231b] tabular-nums">
                      {settings.muted ? '已静音' : `${volumePct}%`}
                    </span>
                  </div>

                  {/* Visual Chime Bell Organ Bars */}
                  <div className="mt-3 flex h-7 items-end gap-1.5" aria-hidden="true">
                    {Array.from({ length: 8 }, (_, idx) => {
                      const lit = idx < activeBars;
                      const hPct = 38 + idx * 8.5;
                      return (
                        <div
                          key={idx}
                          style={{ height: `${hPct}%` }}
                          className={`flex-1 border transition-all duration-150 ${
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
                    className="game-range mt-3 w-full"
                  />
                </div>

                {/* 全局音效 & 殿堂混响 */}
                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    data-setting-muted="true"
                    aria-pressed={settings.muted}
                    onClick={() => update('muted', !settings.muted)}
                    className={`flex items-center justify-between px-2.5 sm:px-3.5 py-2.5 border-2 transition-all duration-150 ${
                      !settings.muted
                        ? 'border-[#2b1d12] bg-[#d9c49e] text-[#1c130c] shadow-[2px_2px_0_#382618]'
                        : 'border-[#7c2720] bg-[#e2b9b2] text-[#5e1813]'
                    }`}
                  >
                    <span className="font-brush text-sm sm:text-base tracking-[0.1em] sm:tracking-[0.14em] whitespace-nowrap">
                      全局音效
                    </span>
                    <span
                      className={`px-1.5 py-0.5 text-[11px] font-bold border whitespace-nowrap shrink-0 ${
                        !settings.muted
                          ? 'border-[#2b1d12] bg-[#2a1f16] text-[#f5e7cc]'
                          : 'border-[#6b1c17] bg-[#8e2922] text-[#faf0dc]'
                      }`}
                    >
                      {settings.muted ? '静音' : '鸣响'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-setting-reverb="true"
                    aria-pressed={settings.reverbEnabled}
                    onClick={() => update('reverbEnabled', !settings.reverbEnabled)}
                    className={`flex items-center justify-between px-2.5 sm:px-3.5 py-2.5 border-2 transition-all duration-150 ${
                      settings.reverbEnabled
                        ? 'border-[#2b1d12] bg-[#d9c49e] text-[#1c130c] shadow-[2px_2px_0_#382618]'
                        : 'border-[#9c8260]/65 bg-[#e6d7ba]/60 text-[#735c45]'
                    }`}
                  >
                    <span className="font-brush text-sm sm:text-base tracking-[0.1em] sm:tracking-[0.14em] whitespace-nowrap">
                      殿堂混响
                    </span>
                    <span
                      className={`h-5 w-5 shrink-0 rounded-full border flex items-center justify-center text-[10px] font-bold ${
                        settings.reverbEnabled
                          ? 'border-[#5a1611] bg-[#8e2922] text-[#faf0dc]'
                          : 'border-[#8a7052] bg-transparent text-[#7a634b]'
                      }`}
                    >
                      {settings.reverbEnabled ? '启' : '息'}
                    </span>
                  </button>
                </div>

                {/* 移步灵敏度: Martial Stance Compass Gauge */}
                <div className="mt-4 border border-[#8f6f44]/45 bg-[#dfd0b1]/75 p-4">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="setting-sensitivity"
                      className="font-brush text-lg tracking-[0.16em] text-[#22170e]"
                    >
                      移步灵敏度
                    </label>
                    <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
                      <span className="text-[#6e5136]">{sensDescriptor}</span>
                      <span className="border border-[#3d2917] bg-[#2a1e15] px-2 py-0.5 text-[#f4e4c5]">
                        {sensLabel}
                      </span>
                    </div>
                  </div>

                  {/* Compass Needle Track */}
                  <div className="mt-2.5 flex items-center justify-between text-[10px] font-bold tracking-widest text-[#6e563d]">
                    <span>沉稳 0.7x</span>
                    <span>均衡 1.0x</span>
                    <span>迅捷 1.5x</span>
                  </div>
                  <div className="relative mt-1.5 h-2 bg-[#cbb791] border border-[#5f472d]">
                    <div
                      className="h-full bg-[#8e2922] transition-all duration-100"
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
                    className="game-range mt-2.5 w-full"
                  />
                </div>
              </div>

              {/* Footer Codex Stamps: Reset & Confirm Seal */}
              <div className="flex items-center justify-between gap-3 border-t border-[#8a6a42]/45 pt-4">
                <button
                  type="button"
                  data-reset-settings="true"
                  onClick={onReset}
                  className="flex items-center gap-1.5 px-3 py-1.5 font-brush text-base tracking-[0.14em] text-[#5c3e26] border border-[#8e6f46]/60 bg-[#e6d7ba] transition-colors hover:border-[#2a1c11] hover:text-[#1c130c]"
                >
                  <span>重归初设</span>
                </button>

                <button
                  type="button"
                  data-close-settings="true"
                  onClick={onClose}
                  className="group relative flex items-center gap-2.5 border-2 border-[#2a0c09] bg-[#8b2720] px-7 py-2 text-[#faf0dc] shadow-[3px_4px_0_#24160e] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#9f2f27]"
                >
                  <span className="h-2 w-2 rotate-45 bg-[#f2ca77]" aria-hidden="true" />
                  <span className="font-calligraphy text-2xl leading-none tracking-[0.22em]">
                    落印生效
                  </span>
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
