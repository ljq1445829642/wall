import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Pause, Shield, Volume2, VolumeX, Wind } from 'lucide-react';
import { CURSE_MAP } from '../game/curses';
import { HERO_MAP } from '../game/heroes';
import { RELIC_MAP } from '../game/relics';
import { AUGMENT_MAP, RARITY_META } from '../game/roguelike';
import { AugmentId, HudSnapshot, RelicId } from '../game/types';
import { RELIC_RARITY_LABELS, RelicInkIcon, RelicScrollCard } from './RelicArtwork';
import { ComboMeter } from './ComboMeter';
import { InkSplatterOverlay } from './InkSplatterOverlay';
import { StatusEffectStrip } from './StatusEffectStrip';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onParry: () => void;
  onDash: () => void;
  onSkipTutorial: () => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  muted,
  onToggleMute,
  onPause,
  onParry,
  onDash,
  onSkipTutorial,
}) => {
  const bossPct = hud.bossMaxHp > 0 ? Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100)) : 0;
  const elitePct = hud.eliteMaxHp > 0 ? Math.max(0, Math.min(100, (hud.eliteHp / hud.eliteMaxHp) * 100)) : 0;
  const activeAugList = Object.entries(hud.activeAugments) as Array<[AugmentId, number]>;
  const hasGoal = !hud.isBossStage && !hud.isTutorial && hud.encounterGoalTarget > 0;
  const hero = HERO_MAP[hud.heroId] ?? HERO_MAP.vanguard;
  const [inspectedRelicId, setInspectedRelicId] = useState<RelicId | null>(null);

  // Visual acquisition sequence: center scroll unroll -> icon flies to HUD corner -> socket dock
  const prevRelicsRef = useRef<RelicId[]>(hud.activeRelics);
  const backpackRef = useRef<HTMLElement | null>(null);
  const slotRefs = useRef<Partial<Record<RelicId, HTMLButtonElement | null>>>({});
  const centerMedallionRef = useRef<HTMLDivElement | null>(null);
  const [animQueue, setAnimQueue] = useState<RelicId[]>([]);
  const [activeSeq, setActiveSeq] = useState<{
    relicId: RelicId;
    phase: 'scroll' | 'fly' | 'dock';
    flyVectors?: {
      startX: number;
      startY: number;
      dx: number;
      dy: number;
      midX: number;
      midY: number;
    };
  } | null>(null);

  useEffect(() => {
    const prev = prevRelicsRef.current;
    if (hud.activeRelics.length < prev.length || hud.activeRelics.length === 0) {
      prevRelicsRef.current = hud.activeRelics;
      setAnimQueue([]);
      setActiveSeq(null);
      return;
    }
    const prevSet = new Set(prev);
    const newlyAdded = hud.activeRelics.filter((id) => !prevSet.has(id));
    if (newlyAdded.length > 0) {
      setAnimQueue((q) => [...q, ...newlyAdded]);
    }
    prevRelicsRef.current = hud.activeRelics;
  }, [hud.activeRelics]);

  useEffect(() => {
    if (activeSeq || animQueue.length === 0) return;
    const [nextId, ...rest] = animQueue;
    setAnimQueue(rest);
    setActiveSeq({ relicId: nextId, phase: 'scroll' });
  }, [activeSeq, animQueue]);

  useEffect(() => {
    if (!activeSeq) return;
    if (activeSeq.phase === 'scroll') {
      const timer = window.setTimeout(() => {
        const medallionRect = centerMedallionRef.current?.getBoundingClientRect();
        const startX = medallionRect
          ? medallionRect.left + medallionRect.width / 2
          : window.innerWidth * 0.5;
        const startY = medallionRect
          ? medallionRect.top + medallionRect.height / 2
          : window.innerHeight * 0.45;

        const targetSlot = slotRefs.current[activeSeq.relicId];
        const targetRect =
          targetSlot && targetSlot.getBoundingClientRect().width > 0
            ? targetSlot.getBoundingClientRect()
            : backpackRef.current && backpackRef.current.getBoundingClientRect().width > 0
              ? backpackRef.current.getBoundingClientRect()
              : null;

        const endX = targetRect ? targetRect.left + targetRect.width / 2 : 44;
        const endY = targetRect ? targetRect.top + targetRect.height / 2 : 96;
        const dx = endX - startX;
        const dy = endY - startY;

        setActiveSeq((curr) =>
          curr && curr.relicId === activeSeq.relicId
            ? {
                ...curr,
                phase: 'fly',
                flyVectors: {
                  startX,
                  startY,
                  dx,
                  dy,
                  midX: dx * 0.42,
                  midY: dy * 0.62 - 44,
                },
              }
            : curr
        );
      }, 1300);
      return () => window.clearTimeout(timer);
    }

    if (activeSeq.phase === 'fly') {
      const timer = window.setTimeout(() => {
        setInspectedRelicId(activeSeq.relicId);
        setActiveSeq((curr) =>
          curr && curr.relicId === activeSeq.relicId ? { ...curr, phase: 'dock' } : curr
        );
      }, 820);
      return () => window.clearTimeout(timer);
    }

    const timer = window.setTimeout(() => {
      setActiveSeq(null);
    }, 620);
    return () => window.clearTimeout(timer);
  }, [activeSeq]);

  const activeInspectId =
    inspectedRelicId && hud.activeRelics.includes(inspectedRelicId)
      ? inspectedRelicId
      : hud.activeRelics.length > 0
        ? hud.activeRelics[hud.activeRelics.length - 1]
        : null;
  const inspectedRelic = activeInspectId ? RELIC_MAP[activeInspectId] : null;
  const relicSlotCount = Math.max(4, Math.ceil(hud.activeRelics.length / 4) * 4);
  const activeSeqRelic = activeSeq ? RELIC_MAP[activeSeq.relicId] : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between overflow-hidden">
      {/* Subtle Perimeter Hand-Inked Splatter Overlay on Damage or Difficult Clear */}
      <InkSplatterOverlay
        seq={hud.inkSplatterSeq}
        kind={hud.inkSplatterKind}
        intensity={hud.inkSplatterIntensity}
      />

      {/* Floating Comic Damage Popups projected from 3D world space */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {hud.popups.map((pop) => (
          <div
            key={pop.id}
            className="comic-popup absolute select-none whitespace-nowrap font-display font-black tracking-wide"
            style={{
              left: `${pop.xPct}%`,
              top: `${pop.yPct}%`,
              color: pop.color,
              fontSize: pop.isCrit ? '21px' : '15px',
              textShadow:
                '-2px -2px 0 #07080c, 2px -2px 0 #07080c, -2px 2px 0 #07080c, 2px 2px 0 #07080c, 0 3px 0 #07080c',
            }}
          >
            {pop.text}
          </div>
        ))}
      </div>

      {/* Top perimeter strip — Score hidden during combat; region & tactical metrics shown */}
      <div className="relative z-10 mx-auto flex w-full max-w-[min(100%,calc(100vh*1.62))] items-start justify-between gap-4 px-5 pt-3">
        {/* Top-left: Region + Hero + Gold + Tactical Readouts */}
        <div className="flex flex-wrap items-baseline gap-5">
          <div>
            <div className="text-[10px] tracking-widest text-[#9aa0ae]">
              {hud.isTutorial ? `教学演练 · ${hero.name}` : `${hud.regionName} · ${hero.name}`}
            </div>
            <div
              data-testid="hud-stage"
              className="font-display text-base font-bold leading-tight text-[#e8c891] tabular-nums"
              style={{ textShadow: '0 2px 6px rgba(7,8,12,0.95)' }}
            >
              {hud.isTutorial ? `第 ${hud.tutorialStep}/4 课` : `第 ${hud.stage} 层`}
              <span className="hidden lg:inline text-xs font-normal text-[#b5b9c4] ml-2">
                {hud.nodeTitle}
              </span>
            </div>
          </div>

          {!hud.isTutorial && (
            <div>
              <div className="text-[10px] tracking-widest text-[#8c919e]">金币</div>
              <div
                data-testid="hud-gold"
                className="text-sm font-bold leading-none text-[#e0c896] tabular-nums"
                style={{ textShadow: '0 2px 4px rgba(7,8,12,0.95)' }}
              >
                {hud.gold}
              </div>
            </div>
          )}

          {hasGoal && (
            <div data-testid="hud-goal" className="min-w-[82px]">
              <div className="flex items-center justify-between gap-2 text-[10px] tracking-widest text-[#8c919e]">
                <span>{hud.gameMode === 'tetris' ? '全消' : '破阵'}</span>
                <span className="font-bold text-[#d8a557] tabular-nums">
                  {hud.encounterGoalCurrent}/{hud.encounterGoalTarget}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden border border-[#07080c] bg-[#12151f]">
                <div
                  className="h-full origin-left bg-[#d8a557] transition-transform duration-200"
                  style={{
                    transform: `scaleX(${Math.max(
                      0,
                      Math.min(1, hud.encounterGoalCurrent / Math.max(1, hud.encounterGoalTarget))
                    )})`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Combat Momentum (战意) positive feedback gauge */}
          <div
            key={hud.feedbackFlashSeq}
            data-testid="hud-momentum"
            className={`min-w-[96px] ${hud.feedbackFlashSeq > 0 ? 'momentum-tier-burst' : ''}`}
          >
            <div className="flex items-center justify-between gap-2 text-[10px] tracking-widest">
              <span className="text-[#8c919e]">战意</span>
              <span
                className="font-bold tabular-nums"
                style={{
                  color:
                    hud.momentumTier >= 3
                      ? '#ef6c57'
                      : hud.momentumTier === 2
                        ? '#e8b45c'
                        : hud.momentumTier === 1
                          ? '#6ec49c'
                          : '#9aa0ae',
                }}
              >
                {hud.momentumLabel}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden border border-[#07080c] bg-[#12151f]">
              <div
                className="h-full origin-left transition-transform duration-150"
                style={{
                  transform: `scaleX(${Math.max(0.02, Math.min(1, hud.momentum / 100))})`,
                  backgroundColor:
                    hud.momentumTier >= 3
                      ? '#ef6c57'
                      : hud.momentumTier === 2
                        ? '#e8b45c'
                        : hud.momentumTier === 1
                          ? '#6ec49c'
                          : '#5b6375',
                }}
              />
            </div>
          </div>

          {hud.deathLineActive && (
            <div>
              <div className="text-[10px] tracking-widest text-[#d96b66]">死线</div>
              <div
                data-testid="hud-death-margin"
                className={`text-sm font-bold leading-none tabular-nums ${
                  hud.lineMarginPx >= 0 && hud.lineMarginPx <= 85
                    ? 'text-[#f06e6e]'
                    : hud.lineMarginPx >= 0 && hud.lineMarginPx <= 165
                      ? 'text-[#d8a557]'
                      : 'text-[#c4c8d1]'
                }`}
              >
                {hud.lineMarginPx >= 0 ? `${hud.lineMarginPx}px` : '--'}
              </div>
            </div>
          )}

          {hud.combo >= 2 && (
            <div>
              <div className="text-[10px] tracking-widest text-[#8c919e]">连击</div>
              <div
                className="font-display text-base font-black leading-none text-[#e8a849] tabular-nums"
                style={{ textShadow: '0 2px 6px rgba(7,8,12,0.95)' }}
              >
                {hud.combo}x
              </div>
            </div>
          )}

          {hud.maxBallRally >= 1 && (
            <div>
              <div className="text-[10px] tracking-widest text-[#8c919e]">蓄势</div>
              <div data-testid="hud-rally" className="text-sm font-bold leading-none text-[#f2bc6b] tabular-nums">
                {hud.maxBallRally}阶
              </div>
            </div>
          )}
        </div>

        {/* Top-center: Animated Tutorial Guide Strip OR Boss/Elite Bar */}
        {hud.isTutorial ? (
          <div
            key={hud.tutorialStep}
            data-testid="tutorial-banner"
            className="ink-panel task-step-enter pointer-events-auto flex items-center gap-3 px-4 py-2"
          >
            <BookOpen className="h-4 w-4 shrink-0 text-[#d8a557]" />
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold tracking-widest text-[#e8c891]">演武指引</span>
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {[1, 2, 3, 4].map((stepIdx) => {
                    const done = stepIdx < hud.tutorialStep;
                    const active = stepIdx === hud.tutorialStep;
                    return (
                      <span
                        key={stepIdx}
                        className={`h-2 w-2 rotate-45 border border-[#07080c] transition-all ${
                          done
                            ? 'bg-[#6ec49c]'
                            : active
                              ? 'task-active-pulse bg-[#e8b45c]'
                              : 'bg-[#1a1f2c]'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
              <span className="text-xs leading-snug text-[#efe8d9]">{hud.tutorialLabel}</span>
            </div>
            <button
              type="button"
              data-skip-tutorial="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onSkipTutorial();
              }}
              className="ink-btn-secondary ml-1 shrink-0 px-2.5 py-1 text-[11px] font-semibold text-[#d8d2c5]"
            >
              跳过教学
            </button>
          </div>
        ) : hud.isBossStage ? (
          <div className="flex flex-1 max-w-xs flex-col items-center gap-1 px-2">
            <div className="flex w-full items-center justify-between text-[11px] font-bold">
              <span className="truncate text-[#e67c76]">{hud.bossName}</span>
              <span className="text-[#e6dfd0] tabular-nums">
                {hud.bossHp}/{hud.bossMaxHp}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden border-2 border-[#090b10] bg-[#12141b]">
              <div
                className="h-full bg-[#c95954] transition-transform duration-150 origin-left"
                style={{ transform: `scaleX(${bossPct / 100})` }}
              />
            </div>
          </div>
        ) : hud.isEliteEncounter && hud.eliteMaxHp > 0 ? (
          <div data-testid="hud-elite-bar" className="flex flex-1 max-w-xs flex-col items-center gap-1 px-2">
            <div className="flex w-full items-center justify-between text-[11px] font-bold">
              <span className="truncate text-[#e8b45c]">精英 · {hud.eliteLabel}</span>
              <span className="text-[#e6dfd0] tabular-nums">
                {hud.eliteHp}/{hud.eliteMaxHp}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden border-2 border-[#090b10] bg-[#12141b]">
              <div
                className="h-full bg-[#cf9642] transition-transform duration-150 origin-left"
                style={{ transform: `scaleX(${elitePct / 100})` }}
              />
            </div>
          </div>
        ) : null}

        {/* Top-right: Active Buff Timers + Hand-Inked HP Pips + Controls */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2.5 text-[11px] text-[#b5b9c4] tabular-nums">
            {hud.laserTime > 0 && <span>连弩 {hud.laserTime.toFixed(1)}s</span>}
            {hud.wideTime > 0 && <span>巨盾 {hud.wideTime.toFixed(1)}s</span>}
            {hud.shieldTime > 0 && <span>底盾 {hud.shieldTime.toFixed(1)}s</span>}
          </div>

          <div className="flex items-center gap-1.5" aria-label={`生命: ${hud.lives}`}>
            {Array.from({ length: Math.max(3, hud.lives) }).map((_, idx) => {
              const filled = idx < hud.lives;
              return (
                <svg key={idx} viewBox="0 0 24 24" className="h-4.5 w-4.5" aria-hidden="true">
                  <polygon
                    points="12,2 22,12 12,22 2,12"
                    fill={filled ? '#cf9642' : '#12151e'}
                    stroke="#07080c"
                    strokeWidth="2.5"
                  />
                  <polygon
                    points="12,5 19,12 12,19 5,12"
                    fill="none"
                    stroke={filled ? '#f4dfb6' : '#3a4050'}
                    strokeWidth="1.2"
                  />
                </svg>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? '开启音效 (M)' : '静音 (M)'}
              title="静音 (M)"
              className="ink-btn-secondary flex h-8 w-8 items-center justify-center text-[#d8d2c5]"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="暂停游戏 (P)"
              title="暂停 (P / Esc)"
              className="ink-btn-secondary flex h-8 w-8 items-center justify-center text-[#d8d2c5]"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated Left-Sidebar Hand-Inked Relic Backpack (遗物背包) */}
      {!hud.isTutorial && (
        <aside
          ref={backpackRef}
          data-testid="hud-relic-backpack"
          className="pointer-events-auto fixed left-4 top-16 z-20 hidden w-[192px] sm:block"
        >
          <div
            className="border-2 border-[#080a0e] p-2.5"
            style={{
              backgroundColor: 'rgba(18, 21, 31, 0.88)',
              backgroundImage:
                'repeating-linear-gradient(-45deg, rgba(212, 168, 92, 0.028) 0px, rgba(212, 168, 92, 0.028) 1px, transparent 1px, transparent 7px)',
              boxShadow: 'inset 0 0 0 1px rgba(210, 166, 94, 0.34), 4px 5px 0 rgba(7, 8, 12, 0.88)',
            }}
          >
            <div className="mb-2 flex items-center justify-between border-b border-[#d2a65e]/25 pb-1.5">
              <div className="flex items-center gap-1.5">
                <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                  <path
                    d="M7 9 C7 6, 9 4, 12 4 C15 4, 17 6, 17 9 L20 11 L19 20 L5 20 L4 11 Z"
                    fill="#9b6e3c"
                    stroke="#080a0e"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <path d="M5 12 L19 12" stroke="#080a0e" strokeWidth="1.6" />
                  <rect x="10.5" y="11" width="3" height="3.5" fill="#e5c88e" stroke="#080a0e" strokeWidth="1.2" />
                </svg>
                <span className="font-display text-xs font-bold tracking-wider text-[#e8c891]">
                  遗物背包
                </span>
              </div>
              <span className="text-[11px] font-bold text-[#c7bfa8] tabular-nums">
                {hud.activeRelics.length}/10
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {Array.from({ length: relicSlotCount }).map((_, idx) => {
                const relicId = hud.activeRelics[idx];
                const relic = relicId ? RELIC_MAP[relicId] : null;
                if (!relic) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="flex h-9 w-9 items-center justify-center border border-dashed border-[#444a59]/70 bg-[#0b0e16]/75"
                      aria-hidden="true"
                    >
                      <span className="h-1.5 w-1.5 rotate-45 bg-[#2a303d]" />
                    </div>
                  );
                }
                const isSelected = activeInspectId === relic.id;
                const isInFlightTarget =
                  activeSeq?.relicId === relic.id &&
                  (activeSeq.phase === 'scroll' || activeSeq.phase === 'fly');
                const isDocking = activeSeq?.relicId === relic.id && activeSeq.phase === 'dock';
                return (
                  <button
                    key={relic.id}
                    ref={(el) => {
                      slotRefs.current[relic.id] = el;
                    }}
                    type="button"
                    tabIndex={-1}
                    data-relic-id={relic.id}
                    data-arriving={isDocking ? 'true' : undefined}
                    title={`${relic.name}：${relic.summary}`}
                    onMouseEnter={() => setInspectedRelicId(relic.id)}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setInspectedRelicId(relic.id);
                    }}
                    className={`relative flex h-9 w-9 items-center justify-center border-2 border-[#080a0e] transition-transform hover:-translate-y-0.5 ${
                      isDocking ? 'relic-socket-arrive' : ''
                    }`}
                    style={{
                      backgroundColor: isInFlightTarget
                        ? 'rgba(32, 26, 18, 0.72)'
                        : isSelected
                          ? 'rgba(34, 30, 24, 0.96)'
                          : 'rgba(13, 16, 24, 0.92)',
                      boxShadow: isInFlightTarget
                        ? `inset 0 0 0 1px ${relic.accent}`
                        : isSelected
                          ? `inset 0 0 0 1px ${relic.accent}, 2px 2px 0 #07080c`
                          : `inset 0 0 0 1px rgba(212, 168, 92, 0.28), 2px 2px 0 #07080c`,
                    }}
                  >
                    {isDocking && (
                      <span
                        className="relic-dock-ring pointer-events-none absolute -inset-1 border-2"
                        style={{ borderColor: relic.accent }}
                        aria-hidden="true"
                      />
                    )}
                    {isInFlightTarget ? (
                      <span className="h-2 w-2 rotate-45 border border-[#e5c88e]/70" />
                    ) : (
                      <RelicInkIcon relicId={relic.id} className="h-7 w-7" />
                    )}
                  </button>
                );
              })}
            </div>

            {inspectedRelic ? (
              <div className="mt-2 border-t border-[#d2a65e]/20 pt-1.5 text-[11px] leading-snug">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-[#efe8d9] truncate">{inspectedRelic.name}</span>
                  <span
                    className="shrink-0 text-[10px]"
                    style={{ color: RELIC_RARITY_LABELS[inspectedRelic.rarity].color }}
                  >
                    {RELIC_RARITY_LABELS[inspectedRelic.rarity].label}
                  </span>
                </div>
                <div className="mt-0.5 text-[10px] text-[#bdb6a6]">{inspectedRelic.summary}</div>
              </div>
            ) : (
              <div className="mt-2 border-t border-[#d2a65e]/15 pt-1.5 text-[10px] text-[#838998]">
                奇遇 · 黑市 · 领主可得
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Center Scroll Unroll + Curved Icon Flight to HUD Corner */}
      {activeSeq && activeSeqRelic && (activeSeq.phase === 'scroll' || activeSeq.phase === 'fly') && (
        <div
          data-testid="hud-relic-scroll"
          data-phase={activeSeq.phase}
          className="pointer-events-none fixed inset-0 z-45 flex items-center justify-center px-4 pb-10"
          aria-live="polite"
        >
          <RelicScrollCard
            relic={activeSeqRelic}
            wrapperClassName={
              activeSeq.phase === 'scroll' ? 'relic-center-scroll-enter' : 'relic-center-scroll-exit'
            }
            bodyClassName="relic-center-scroll-body"
            medallionRef={centerMedallionRef}
            hideMedallionIcon={activeSeq.phase === 'fly'}
          />
        </div>
      )}

      {activeSeq && activeSeqRelic && activeSeq.phase === 'fly' && activeSeq.flyVectors && (
        <div
          data-testid="hud-relic-flying-icon"
          data-relic-id={activeSeqRelic.id}
          className="relic-fly-arc pointer-events-none fixed z-50 flex h-13 w-13 items-center justify-center border-2 border-[#080a0e]"
          style={
            {
              left: `${activeSeq.flyVectors.startX}px`,
              top: `${activeSeq.flyVectors.startY}px`,
              backgroundColor: 'rgba(18, 21, 31, 0.96)',
              boxShadow: `inset 0 0 0 1px ${activeSeqRelic.accent}, 0 0 0 2px rgba(247, 222, 126, 0.45), 3px 4px 0 rgba(7,8,12,0.85)`,
              '--fly-dx': `${activeSeq.flyVectors.dx}px`,
              '--fly-dy': `${activeSeq.flyVectors.dy}px`,
              '--fly-mid-x': `${activeSeq.flyVectors.midX}px`,
              '--fly-mid-y': `${activeSeq.flyVectors.midY}px`,
            } as React.CSSProperties
          }
          aria-hidden="true"
        >
          <span
            className="relic-fly-glow pointer-events-none absolute -inset-2 border-2"
            style={{ borderColor: activeSeqRelic.accent }}
          />
          <RelicInkIcon relicId={activeSeqRelic.id} className="h-9 w-9" />
        </div>
      )}

      {/* Transient Stage Banner & Action Callouts */}
      <div className="relative z-10 mx-auto flex flex-col items-center gap-1 px-5 text-center">
        {hud.stageBannerTimer > 0 && hud.stageBannerText && (
          <div
            key={hud.stageBannerText}
            className="stage-banner-anim font-brush text-3xl sm:text-4xl tracking-[0.2em] text-[#efe8d9]"
            style={{
              textShadow: '-3px -3px 0 #07080c, 3px -3px 0 #07080c, -3px 3px 0 #07080c, 3px 3px 0 #07080c',
            }}
          >
            {hud.stageBannerText}
          </div>
        )}
        {hud.actionCalloutTimer > 0 && hud.actionCalloutText && (
          <div
            key={hud.actionCalloutText}
            data-testid="hud-callout"
            className="callout-pop-anim font-display text-sm sm:text-base font-bold tracking-wider text-[#f0be6e]"
            style={{
              textShadow: '-2px -2px 0 #07080c, 2px -2px 0 #07080c, -2px 2px 0 #07080c, 2px 2px 0 #07080c',
            }}
          >
            {hud.actionCalloutText}
          </div>
        )}
      </div>

      {/* Bottom Perimeter: Hand-Inked Augment/Curse Strip + Center-Bottom Combo Meter + Skill Buttons */}
      <div className="relative z-10 mx-auto flex w-full max-w-[min(100%,calc(100vh*1.62))] flex-col gap-2 px-4 pb-3 md:grid md:grid-cols-[1fr_auto_1fr] md:items-end md:gap-3 md:px-5">
        <div className="hidden md:flex flex-wrap items-center gap-2 text-[11px] text-[#959aa6] max-w-md justify-self-start">
          {activeAugList.map(([id, count]) => {
            const aug = AUGMENT_MAP[id];
            if (!aug) return null;
            const rarity = RARITY_META[aug.rarity];
            return (
              <span
                key={id}
                title={`${aug.name}：${aug.summary}`}
                style={{ borderColor: '#090b10', boxShadow: `inset 0 0 0 1px ${rarity.border}, 2px 2px 0 #07080c`, color: rarity.color }}
                className="bg-[#12151f]/90 border-2 px-2 py-0.5"
              >
                {aug.name}
                {count > 1 ? ` ×${count}` : ''}
              </span>
            );
          })}
          {hud.activeCurses.map((cid, idx) => {
            const curse = CURSE_MAP[cid];
            if (!curse) return null;
            return (
              <span
                key={`${cid}-${idx}`}
                title={`${curse.name}：${curse.summary}`}
                className="border-2 border-[#090b10] bg-[#1e1316]/90 px-2 py-0.5 text-[#e67c76]"
                style={{ boxShadow: 'inset 0 0 0 1px rgba(201,98,93,0.45), 2px 2px 0 #07080c' }}
              >
                {curse.name}
              </span>
            );
          })}
        </div>

        <div className="order-2 md:order-none mx-auto flex flex-col items-center gap-1.5 text-center md:justify-self-center">
          {hud.isCharging && hud.chargeRatio > 0.04 && hud.phase === 'playing' && (
            <div data-testid="hud-charge-meter" className="ink-panel flex items-center gap-2 px-3 py-1">
              <span className="text-[11px] font-bold tracking-wider text-[#f0d39c]">蓄力</span>
              <div className="h-2.5 w-28 overflow-hidden border border-[#090b10] bg-[#0a0c12]">
                <div
                  className="h-full origin-left transition-transform duration-75"
                  style={{
                    transform: `scaleX(${Math.min(1, hud.chargeRatio)})`,
                    backgroundColor:
                      hud.chargeRatio >= 0.85 ? '#e05858' : hud.chargeRatio >= 0.25 ? '#dfaa57' : '#8c919e',
                  }}
                />
              </div>
              <span className="text-[11px] font-bold text-[#efe8d9] tabular-nums w-8 text-left">
                {Math.round(hud.chargeRatio * 100)}%
              </span>
            </div>
          )}
          {hud.phase === 'playing' && (
            <ComboMeter
              fill={hud.comboMeterFill}
              tier={hud.comboMeterTier}
              label={hud.comboMeterLabel}
              rallyCount={hud.maxBallRally}
              comboCount={hud.combo}
              burstSeq={hud.comboBurstSeq}
            />
          )}
          {hud.ballStuck && hud.phase === 'playing' && (
            <span
              className="text-xs font-medium tracking-widest text-[#e6dfd0]/85"
              style={{ textShadow: '-1px -1px 0 #07080c, 1px 1px 0 #07080c, 0 2px 6px rgba(7,8,12,0.95)' }}
            >
              左键 / 空格 发球 · 长按蓄力
            </span>
          )}
        </div>

        {/* Compact Hand-Inked Skill Buttons + Animated Status Effects Stacked Above */}
        <div className="order-1 md:order-none self-end md:justify-self-end pointer-events-auto flex flex-col items-end gap-2">
          <StatusEffectStrip effects={hud.statusEffects} />

          <div className="flex items-center gap-2">
            <button
              type="button"
              tabIndex={-1}
              data-action-parry="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onParry();
              }}
              className={`ink-btn-secondary flex items-center gap-1.5 px-3 py-1.5 text-xs ${
                hud.parryActive
                  ? '!border-[#cf9642] !bg-[#cf9642]/25 text-[#efe8d9] font-bold'
                  : hud.blockActive
                    ? '!border-[#719ac7] !bg-[#719ac7]/25 text-[#efe8d9] font-bold'
                    : hud.parryCooldown <= 0
                      ? 'text-[#e6dfd0]'
                      : 'opacity-55 text-[#8c919e]'
              }`}
            >
              <Shield className="h-3.5 w-3.5 text-[#cf9642]" />
              <span>{hud.blockActive && !hud.parryActive ? '格挡中' : '盾反'}</span>
              <span className="text-[10px] text-[#9ea3af] tabular-nums">
                {hud.parryActive
                  ? '弹反'
                  : hud.blockActive
                    ? '防御'
                    : hud.parryCooldown > 0
                      ? `${hud.parryCooldown.toFixed(1)}s`
                      : 'Shift'}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-action-dash="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onDash();
              }}
              className={`ink-btn-secondary flex items-center gap-1.5 px-3 py-1.5 text-xs ${
                hud.dashActive
                  ? '!border-[#719ac7] !bg-[#719ac7]/25 text-[#efe8d9] font-bold'
                  : hud.dashCooldown <= 0
                    ? 'text-[#e6dfd0]'
                    : 'opacity-55 text-[#8c919e]'
              }`}
            >
              <Wind className="h-3.5 w-3.5 text-[#719ac7]" />
              <span>冲刺</span>
              <span className="text-[10px] text-[#9ea3af] tabular-nums">
                {hud.dashActive ? '无敌' : hud.dashCooldown > 0 ? `${hud.dashCooldown.toFixed(1)}s` : 'W'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
