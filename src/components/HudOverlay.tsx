import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Pause, Shield, Volume2, VolumeX, Wind } from 'lucide-react';
import { CURSE_MAP } from '../game/curses';
import { getHeroDisplay, HERO_MAP } from '../game/heroes';
import { formatFloorLabel, t } from '../game/i18n';
import { computeBackpackTooltipRowOffset, getRelicTooltipContent, RELIC_MAP } from '../game/relics';
import { AUGMENT_MAP, RARITY_META } from '../game/roguelike';
import { DEFAULT_KEY_BINDINGS, formatKeyCodeLabel, GameSettings } from '../game/settings';
import { AugmentId, HudSnapshot, RelicId } from '../game/types';
import {
  ActionParchmentTooltip,
  AugmentParchmentTooltip,
  AugmentRuneBadgeIcon,
  CurseParchmentTooltip,
  CurseSigilIcon,
  RELIC_RARITY_LABELS,
  RelicInkIcon,
  RelicParchmentTooltip,
  RelicScrollCard,
} from './RelicArtwork';
import { ComboMeter } from './ComboMeter';
import { InkSplatterOverlay } from './InkSplatterOverlay';
import { StatusEffectStrip } from './StatusEffectStrip';
import type { CurseId } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  settings?: GameSettings;
  onToggleMute: () => void;
  onPause: () => void;
  onParry: () => void;
  onDash: () => void;
  onSkipTutorial: () => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  muted,
  settings,
  onToggleMute,
  onPause,
  onParry,
  onDash,
  onSkipTutorial,
}) => {
  const lang = settings?.language ?? 'zh';
  const keyBindings = settings?.keyBindings ?? DEFAULT_KEY_BINDINGS;
  const parryKeyLabel = formatKeyCodeLabel(keyBindings.parry);
  const dashKeyLabel = formatKeyCodeLabel(keyBindings.dash);
  const pauseKeyLabel = formatKeyCodeLabel(keyBindings.pause);
  const bossPct = hud.bossMaxHp > 0 ? Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100)) : 0;
  const elitePct = hud.eliteMaxHp > 0 ? Math.max(0, Math.min(100, (hud.eliteHp / hud.eliteMaxHp) * 100)) : 0;
  const [bossGhostPct, setBossGhostPct] = useState(bossPct);
  const [eliteGhostPct, setEliteGhostPct] = useState(elitePct);

  useEffect(() => {
    if (bossPct >= bossGhostPct || hud.bossMaxHp <= 0) {
      setBossGhostPct(bossPct);
      return;
    }
    const timer = window.setTimeout(() => setBossGhostPct(bossPct), 150);
    return () => window.clearTimeout(timer);
  }, [bossPct, bossGhostPct, hud.bossMaxHp]);

  useEffect(() => {
    if (elitePct >= eliteGhostPct || hud.eliteMaxHp <= 0) {
      setEliteGhostPct(elitePct);
      return;
    }
    const timer = window.setTimeout(() => setEliteGhostPct(elitePct), 150);
    return () => window.clearTimeout(timer);
  }, [elitePct, eliteGhostPct, hud.eliteMaxHp]);

  const activeAugList = Object.entries(hud.activeAugments) as Array<[AugmentId, number]>;
  const hasGoal = !hud.isBossStage && !hud.isTutorial && hud.encounterGoalTarget > 0;
  const hero = HERO_MAP[hud.heroId] ?? HERO_MAP.vanguard;
  const heroDisplay = getHeroDisplay(hero.id, lang);
  const [inspectedRelicId, setInspectedRelicId] = useState<RelicId | null>(null);
  const [hoveredRelicId, setHoveredRelicId] = useState<RelicId | null>(null);
  const [hoveredTopAction, setHoveredTopAction] = useState<'mute' | 'pause' | null>(null);
  const [hoveredChip, setHoveredChip] = useState<
    | { kind: 'augment'; augmentId: AugmentId; count: number; tipLeftPx: number; caretLeftPx: number }
    | { kind: 'curse'; curseId: CurseId; key: string; tipLeftPx: number; caretLeftPx: number }
    | null
  >(null);
  const bottomStripRef = useRef<HTMLDivElement | null>(null);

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
  const hoveredRelicIndex = hoveredRelicId ? hud.activeRelics.indexOf(hoveredRelicId) : -1;
  const hoveredRelic = hoveredRelicIndex >= 0 && hoveredRelicId ? RELIC_MAP[hoveredRelicId] : null;
  const isHoveredInFlight =
    hoveredRelicId !== null &&
    activeSeq?.relicId === hoveredRelicId &&
    (activeSeq.phase === 'scroll' || activeSeq.phase === 'fly');
  const hoveredTooltipContent = getRelicTooltipContent(hoveredRelic?.id, {
    isInFlight: isHoveredInFlight,
  });
  const backpackTooltipOffset = computeBackpackTooltipRowOffset(hoveredRelicIndex, 4);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between overflow-hidden">
      {/* Subtle Perimeter Hand-Inked Splatter Overlay on Damage or Difficult Clear */}
      <InkSplatterOverlay
        seq={hud.inkSplatterSeq}
        kind={hud.inkSplatterKind}
        intensity={hud.inkSplatterIntensity}
      />

      {/* Floating Comic Damage Popups projected from 3D world space */}
      {hud.phase === 'playing' && (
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
      )}

      {/* Top perimeter strip — Score hidden during combat; region & tactical metrics shown */}
      <div className="relative z-10 mx-auto flex w-full max-w-[min(100%,calc(100vh*1.75))] 2xl:max-w-[1680px] flex-wrap sm:flex-nowrap items-start justify-between gap-x-3 gap-y-2 px-3 sm:px-5 2xl:px-7 pt-2.5 sm:pt-3 2xl:pt-4">
        {/* Top-left: Single Sculpted Corner Heraldry Plaque (Floor, Gold, Objective/Death-Line) */}
        <div className="game-plaque flex items-center gap-3.5 sm:gap-4 px-3.5 py-2 min-w-0">
          <div>
            <div className="text-[10px] 2xl:text-[11px] font-semibold tracking-widest text-[#b8becc]">
              {hud.isTutorial
                ? `${lang === 'en' ? 'Training' : '演武校准'} · ${heroDisplay.name}`
                : `${hud.regionName} · ${heroDisplay.name}`}
            </div>
            <div
              data-testid="hud-stage"
              className="font-display text-lg 2xl:text-xl font-black leading-tight text-[#f0cf92] tabular-nums"
            >
              {hud.isTutorial
                ? lang === 'en'
                  ? `Lesson ${hud.tutorialStep}/4`
                  : `第 ${hud.tutorialStep}/4 课`
                : formatFloorLabel(lang, hud.stage)}
              <span className="hidden lg:inline text-xs 2xl:text-sm font-medium text-[#cfd4e0] ml-2">
                {hud.nodeTitle}
              </span>
            </div>
          </div>

          {!hud.isTutorial && (
            <div className="flex items-center gap-1.5 border-l border-[#c99b52]/30 pl-3.5">
              <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden="true">
                <circle cx="10" cy="10" r="8" fill="#dfb056" stroke="#422a11" strokeWidth="1.8" />
                <rect x="8" y="8" width="4" height="4" fill="#32200e" />
              </svg>
              <div
                data-testid="hud-gold"
                className="font-display text-base 2xl:text-lg font-black leading-none text-[#f4da9c] tabular-nums"
              >
                {hud.gold}
              </div>
            </div>
          )}

          {hasGoal && (
            <div data-testid="hud-goal" className="min-w-[82px] 2xl:min-w-[96px] border-l border-[#c99b52]/30 pl-3.5">
              <div className="flex items-center justify-between gap-2 text-[10px] 2xl:text-[11px] tracking-widest text-[#aeb4c2]">
                <span>
                  {hud.gameMode === 'tetris'
                    ? lang === 'en'
                      ? 'Clears'
                      : '全消'
                    : lang === 'en'
                      ? 'Phalanx'
                      : '破阵'}
                </span>
                <span className="font-bold text-[#e2b05e] tabular-nums">
                  {hud.encounterGoalCurrent}/{hud.encounterGoalTarget}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full border border-[#4c3a23] bg-[#171d2b]">
                <div
                  className="h-full origin-left rounded-full bg-[#e2b05e] transition-transform duration-200"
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

          {hud.deathLineActive && (
            <div className="border-l border-[#c99b52]/30 pl-3.5">
              <div className="text-[10px] tracking-widest text-[#e07b76]">{t(lang, 'deathLineLabel')}</div>
              <div
                data-testid="hud-death-margin"
                className={`text-sm font-black leading-none tabular-nums ${
                  hud.lineMarginPx >= 0 && hud.lineMarginPx <= 85
                    ? 'text-[#ff7875]'
                    : hud.lineMarginPx >= 0 && hud.lineMarginPx <= 165
                      ? 'text-[#e5b35c]'
                      : 'text-[#cfd4e0]'
                }`}
              >
                {hud.lineMarginPx >= 0 ? `${hud.lineMarginPx}px` : '--'}
              </div>
            </div>
          )}
        </div>

        {/* Top-center: Animated Tutorial Guide Strip OR Boss/Elite Bar OR Stage Clear Condition */}
        <div className="order-3 sm:order-none flex w-full sm:w-auto sm:flex-1 justify-center">
          {hud.isTutorial ? (
            <div
              key={hud.tutorialStep}
              data-testid="tutorial-banner"
              className="ink-panel task-step-enter pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-2"
            >
              <BookOpen className="h-4 w-4 shrink-0 text-[#d8a557]" />
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold tracking-widest text-[#e8c891]">
                    {t(lang, 'tutorialBannerTitle')}
                  </span>
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    {[1, 2, 3, 4].map((stepIdx) => {
                      const done = stepIdx < hud.tutorialStep;
                      const active = stepIdx === hud.tutorialStep;
                      return (
                        <span
                          key={stepIdx}
                          className={`h-2 w-2 rotate-45 rounded-[2px] border border-[#3e2b17] transition-all ${
                            done
                              ? 'bg-[#6ec49c]'
                              : active
                                ? 'task-active-pulse bg-[#e8b45c]'
                                : 'bg-[#262d42]'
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
                className="ink-btn-secondary ml-1 shrink-0 whitespace-nowrap px-2.5 py-1 text-[11px] font-semibold text-[#d8d2c5]"
              >
                {t(lang, 'skipTutorial')}
              </button>
            </div>
          ) : hud.isBossStage ? (
            <div data-testid="hud-boss-bar" className="flex w-full max-w-sm 2xl:max-w-md flex-col items-center gap-1 px-2">
              <div className="flex w-full items-center justify-between text-[11px] 2xl:text-xs font-bold">
                <span className="truncate text-[#eb837c]">
                  {t(lang, 'bossLabel')} · {hud.bossName}
                </span>
                <span className="text-[#e6dfd0] tabular-nums">
                  {hud.bossHp}/{hud.bossMaxHp}
                </span>
              </div>
              <div className="relative h-3 2xl:h-3.5 w-full overflow-hidden rounded-full border-2 border-[#6e4a24] bg-[#1c2233] shadow-[0_3px_10px_rgba(12,15,24,0.65)]">
                {/* Delayed Ghost Damage Bar */}
                <div
                  data-testid="boss-ghost-bar"
                  className="absolute inset-0 origin-left rounded-full bg-[#f5e2a8] transition-transform duration-400 ease-out"
                  style={{ transform: `scaleX(${bossGhostPct / 100})` }}
                />
                {/* Live Crimson Health Bar */}
                <div
                  className="relative h-full origin-left rounded-full bg-gradient-to-r from-[#b53e38] to-[#e0655e] transition-transform duration-150"
                  style={{ transform: `scaleX(${bossPct / 100})` }}
                />
                {/* 33% and 66% Armor-Break Phase Threshold Markers + Diamond Seals */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 left-[33.3%] w-0.5 bg-[#1c2233]/90"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-[33.3%] h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-[#4a321a]"
                  style={{ backgroundColor: bossPct > 33.3 ? '#f4dfb6' : '#3d4559' }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 left-[66.6%] w-0.5 bg-[#1c2233]/90"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-[66.6%] h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-[#4a321a]"
                  style={{ backgroundColor: bossPct > 66.6 ? '#f4dfb6' : '#3d4559' }}
                />
              </div>
              {hud.clearConditionText && (
                <div
                  data-testid="hud-clear-condition"
                  className="text-[10px] 2xl:text-[11px] font-semibold tracking-wide text-[#e8c891]/90"
                  style={{ textShadow: '0 1px 4px rgba(10, 12, 20, 0.9)' }}
                >
                  {hud.clearConditionText}
                  {hud.clearConditionDetail ? ` · ${hud.clearConditionDetail}` : ''}
                </div>
              )}
            </div>
          ) : hud.isEliteEncounter && hud.eliteMaxHp > 0 ? (
            <div data-testid="hud-elite-bar" className="flex w-full max-w-sm 2xl:max-w-md flex-col items-center gap-1 px-2">
              <div className="flex w-full items-center justify-between text-[11px] 2xl:text-xs font-bold">
                <span className="truncate text-[#e8b45c]">
                  {t(lang, 'eliteLabel')} · {hud.eliteLabel}
                </span>
                <span className="text-[#e6dfd0] tabular-nums">
                  {hud.eliteHp}/{hud.eliteMaxHp}
                </span>
              </div>
              <div className="relative h-2.5 2xl:h-3 w-full overflow-hidden rounded-full border-2 border-[#6e4a24] bg-[#1c2233] shadow-[0_3px_10px_rgba(12,15,24,0.65)]">
                <div
                  className="absolute inset-0 origin-left rounded-full bg-[#f5e2a8] transition-transform duration-400 ease-out"
                  style={{ transform: `scaleX(${eliteGhostPct / 100})` }}
                />
                <div
                  className="relative h-full origin-left rounded-full bg-[#cf9642] transition-transform duration-150"
                  style={{ transform: `scaleX(${elitePct / 100})` }}
                />
              </div>
              {hud.clearConditionText && (
                <div
                  data-testid="hud-clear-condition"
                  className="text-[10px] 2xl:text-[11px] font-semibold tracking-wide text-[#e8c891]/90"
                  style={{ textShadow: '0 1px 4px rgba(10, 12, 20, 0.9)' }}
                >
                  {hud.clearConditionText}
                  {hud.clearConditionDetail ? ` · ${hud.clearConditionDetail}` : ''}
                </div>
              )}
            </div>
          ) : hud.clearConditionText ? (
            <div
              data-testid="hud-clear-condition"
              className="flex items-center gap-2 rounded-xl border border-[#7c5b31]/85 bg-[#1f263a]/94 px-3.5 py-1.5 2xl:px-4 2xl:py-2"
              style={{
                boxShadow: 'inset 0 0 0 1px rgba(235, 193, 120, 0.24), 0 4px 12px rgba(10, 12, 20, 0.58)',
              }}
            >
              <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                <polygon points="10,2 18,10 10,18 2,10" fill="#cf9642" stroke="#2d1e10" strokeWidth="1.8" />
                <circle cx="10" cy="10" r="2.2" fill="#f7e2b6" />
              </svg>
              <div className="flex flex-wrap items-baseline gap-x-2 sm:flex-col leading-tight">
                <span className="text-[11px] 2xl:text-xs font-bold tracking-wide text-[#f0d9ab]">
                  {t(lang, 'clearPrefix')}{hud.clearConditionText}
                </span>
                {hud.clearConditionDetail && (
                  <span className="text-[10px] 2xl:text-[11px] text-[#c2c8d6] tabular-nums">
                    {hud.clearConditionDetail}
                  </span>
                )}
              </div>
            </div>
          ) : null}
        </div>

        {/* Top-right: Active Buff Timers + Hand-Inked HP Pips + Controls */}
        <div className="order-2 sm:order-none flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden sm:flex items-center gap-2.5 text-[11px] 2xl:text-xs text-[#c2c7d4] tabular-nums">
            {hud.laserTime > 0 && (
              <span
                data-testid="hud-laser-status"
                className="inline-flex items-center gap-1 rounded-lg border border-[#8f4c45] bg-[#24293d]/94 px-2.5 py-0.5 text-[#f0d9ab]"
                style={{ boxShadow: 'inset 0 0 0 1px rgba(217, 83, 79, 0.35)' }}
              >
                <span>{t(lang, 'crossbowLabel')} {hud.laserTime.toFixed(1)}s</span>
                <span className={hud.laserCooldown > 0 ? 'text-[#e37d78]' : 'text-[#6ec49c]'}>
                  {hud.laserCooldown > 0
                    ? `${t(lang, 'cdLabel')} ${hud.laserCooldown.toFixed(1)}s`
                    : t(lang, 'readyLabel')}
                </span>
              </span>
            )}
            {hud.wideTime > 0 && <span>{t(lang, 'wideLabel')} {hud.wideTime.toFixed(1)}s</span>}
            {hud.shieldTime > 0 && <span>{t(lang, 'shieldLabel')} {hud.shieldTime.toFixed(1)}s</span>}
          </div>

          <div
            className="flex items-center gap-1 sm:gap-1.5"
            aria-label={lang === 'en' ? `HP: ${hud.lives}` : `生命: ${hud.lives}`}
          >
            {Array.from({ length: Math.max(3, hud.lives) }).map((_, idx) => {
              const filled = idx < hud.lives;
              return (
                <svg key={idx} viewBox="0 0 24 24" className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5 2xl:h-5 2xl:w-5" aria-hidden="true">
                  <polygon
                    points="12,2 22,12 12,22 2,12"
                    fill={filled ? '#cf9642' : '#1e2436'}
                    stroke="#3e2c18"
                    strokeWidth="2.2"
                  />
                  <polygon
                    points="12,5 19,12 12,19 5,12"
                    fill="none"
                    stroke={filled ? '#f4dfb6' : '#4a5369'}
                    strokeWidth="1.2"
                  />
                </svg>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            {settings?.showFps && (
              <span
                data-testid="hud-fps"
                className="rounded-lg border border-[#4c6b58] bg-[#1e2638]/92 px-2 py-1 font-mono text-[10px] font-bold text-[#9be0b5] tabular-nums"
              >
                {hud.fps ?? 60} FPS
              </span>
            )}
            <div className="relative">
              <button
                type="button"
                tabIndex={-1}
                onMouseEnter={() => setHoveredTopAction('mute')}
                onMouseLeave={() => setHoveredTopAction((prev) => (prev === 'mute' ? null : prev))}
                onFocus={() => setHoveredTopAction('mute')}
                onBlur={() => setHoveredTopAction((prev) => (prev === 'mute' ? null : prev))}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                aria-label={
                  lang === 'en'
                    ? muted
                      ? 'Unmute Audio (M)'
                      : 'Mute Audio (M)'
                    : muted
                      ? '开启音效 (M)'
                      : '静音 (M)'
                }
                aria-describedby={hoveredTopAction === 'mute' ? 'hud-mute-tooltip' : undefined}
                className="ink-btn-secondary flex h-8 w-8 2xl:h-9 2xl:w-9 items-center justify-center rounded-xl text-[#d8d2c5]"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              {hoveredTopAction === 'mute' && (
                <div className="pointer-events-none absolute right-0 top-[calc(100%+8px)] z-40">
                  <ActionParchmentTooltip
                    id="hud-mute-tooltip"
                    testId="hud-action-tooltip"
                    label={
                      lang === 'en'
                        ? muted
                          ? 'Unmute'
                          : 'Mute'
                        : muted
                          ? '开启音效'
                          : '静音'
                    }
                    shortcut="M"
                    pointerSide="top"
                    pointerOffsetPx={66}
                  />
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                tabIndex={-1}
                onMouseEnter={() => setHoveredTopAction('pause')}
                onMouseLeave={() => setHoveredTopAction((prev) => (prev === 'pause' ? null : prev))}
                onFocus={() => setHoveredTopAction('pause')}
                onBlur={() => setHoveredTopAction((prev) => (prev === 'pause' ? null : prev))}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                aria-label={
                  lang === 'en'
                    ? `Pause Game (${pauseKeyLabel})`
                    : `暂停游戏 (${pauseKeyLabel})`
                }
                aria-describedby={hoveredTopAction === 'pause' ? 'hud-pause-tooltip' : undefined}
                className="ink-btn-secondary flex h-8 w-8 2xl:h-9 2xl:w-9 items-center justify-center rounded-xl text-[#d8d2c5]"
              >
                <Pause className="h-4 w-4" />
              </button>
              {hoveredTopAction === 'pause' && (
                <div className="pointer-events-none absolute right-0 top-[calc(100%+8px)] z-40">
                  <ActionParchmentTooltip
                    id="hud-pause-tooltip"
                    testId="hud-action-tooltip"
                    label={t(lang, 'bindPause')}
                    shortcut={`${pauseKeyLabel} / Esc`}
                    pointerSide="top"
                    pointerOffsetPx={72}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated Left-Sidebar Hand-Inked Relic Backpack (遗物背包) */}
      {!hud.isTutorial && (
        <aside
          ref={backpackRef}
          data-testid="hud-relic-backpack"
          className="pointer-events-auto fixed left-4 2xl:left-7 top-[84px] 2xl:top-[92px] z-20 hidden w-[196px] 2xl:w-[224px] sm:block"
        >
          <div
            className={`relative rounded-2xl border border-[#73542d] ${
              hud.activeRelics.length > 0 || activeSeq ? 'p-3 2xl:p-3.5' : 'px-3 py-2'
            }`}
            style={{
              background: 'linear-gradient(160deg, rgba(34, 39, 58, 0.94) 0%, rgba(24, 29, 44, 0.95) 100%)',
              backgroundImage:
                'repeating-linear-gradient(-45deg, rgba(212, 168, 92, 0.032) 0px, rgba(212, 168, 92, 0.032) 1px, transparent 1px, transparent 7px), linear-gradient(160deg, rgba(34, 39, 58, 0.94) 0%, rgba(24, 29, 44, 0.95) 100%)',
              boxShadow: 'inset 0 0 0 1px rgba(214, 170, 98, 0.28), 0 10px 24px rgba(10, 12, 22, 0.62)',
            }}
          >
            <div className={`${hud.activeRelics.length > 0 || activeSeq ? 'mb-2 border-b border-[#d2a65e]/25 pb-1.5 ' : ''}flex items-center justify-between gap-2`}>
              <div className="flex items-center gap-1.5">
                <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                  <path
                    d="M7 9 C7 6, 9 4, 12 4 C15 4, 17 6, 17 9 L20 11 L19 20 L5 20 L4 11 Z"
                    fill="#9b6e3c"
                    stroke="#281a0e"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <path d="M5 12 L19 12" stroke="#281a0e" strokeWidth="1.6" />
                  <rect x="10.5" y="11" width="3" height="3.5" fill="#e5c88e" stroke="#281a0e" strokeWidth="1.2" />
                </svg>
                <span className="font-display text-xs 2xl:text-sm font-bold tracking-wider text-[#e8c891]">
                  {t(lang, 'relicBackpack')}
                </span>
              </div>
              <span className="text-[11px] font-bold text-[#c7bfa8] tabular-nums">
                {hud.activeRelics.length}/10
              </span>
            </div>

            {(hud.activeRelics.length > 0 || Boolean(activeSeq)) && (
              <>
                <div className="grid grid-cols-4 gap-1.5 2xl:gap-2">
                  {Array.from({ length: relicSlotCount }).map((_, idx) => {
                    const relicId = hud.activeRelics[idx];
                    const relic = relicId ? RELIC_MAP[relicId] : null;
                    if (!relic) {
                      return (
                        <div
                          key={`empty-${idx}`}
                          className="flex aspect-square items-center justify-center rounded-xl border border-dashed border-[#5c5344]/65 bg-[#1b2131]/75"
                          aria-hidden="true"
                        >
                          <span className="h-1.5 w-1.5 rotate-45 rounded-[1px] bg-[#3f4659]" />
                        </div>
                      );
                    }
                    const isSelected = activeInspectId === relic.id;
                    const isInFlightTarget =
                      activeSeq?.relicId === relic.id &&
                      (activeSeq.phase === 'scroll' || activeSeq.phase === 'fly');
                    const isDocking = activeSeq?.relicId === relic.id && activeSeq.phase === 'dock';
                    const isTooltipVisible = Boolean(hoveredTooltipContent && hoveredRelic?.id === relic.id);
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
                        aria-label={`${relic.name}：${relic.summary}`}
                        aria-describedby={isTooltipVisible ? `hud-relic-tooltip-${relic.id}` : undefined}
                        onMouseEnter={() => {
                          setInspectedRelicId(relic.id);
                          if (!isInFlightTarget) {
                            setHoveredRelicId(relic.id);
                          }
                        }}
                        onMouseLeave={() => {
                          setHoveredRelicId((prev) => (prev === relic.id ? null : prev));
                        }}
                        onFocus={() => {
                          setInspectedRelicId(relic.id);
                          if (!isInFlightTarget) {
                            setHoveredRelicId(relic.id);
                          }
                        }}
                        onBlur={() => {
                          setHoveredRelicId((prev) => (prev === relic.id ? null : prev));
                        }}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          setInspectedRelicId(relic.id);
                        }}
                        className={`relative flex aspect-square items-center justify-center rounded-xl border border-[#523d26] transition-transform hover:-translate-y-0.5 ${
                          isDocking ? 'relic-socket-arrive' : ''
                        }`}
                        style={{
                          backgroundColor: isInFlightTarget
                            ? 'rgba(42, 34, 24, 0.8)'
                            : isSelected || isTooltipVisible
                              ? 'rgba(46, 39, 32, 0.96)'
                              : 'rgba(26, 31, 46, 0.92)',
                          boxShadow: isInFlightTarget
                            ? `inset 0 0 0 1px ${relic.accent}`
                            : isTooltipVisible
                              ? `inset 0 0 0 1px #f7de7e, 0 0 0 1px ${relic.accent}, 0 4px 10px rgba(10, 12, 20, 0.6)`
                              : isSelected
                                ? `inset 0 0 0 1px ${relic.accent}, 0 3px 8px rgba(10, 12, 20, 0.55)`
                                : `inset 0 0 0 1px rgba(212, 168, 92, 0.28), 0 3px 8px rgba(10, 12, 20, 0.55)`,
                        }}
                      >
                        {isDocking && (
                          <span
                            className="relic-dock-ring pointer-events-none absolute -inset-1 rounded-xl border-2"
                            style={{ borderColor: relic.accent }}
                            aria-hidden="true"
                          />
                        )}
                        {isInFlightTarget ? (
                          <span className="h-2 w-2 rotate-45 border border-[#e5c88e]/70" />
                        ) : (
                          <RelicInkIcon relicId={relic.id} className="h-7 w-7 2xl:h-8 2xl:w-8" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {inspectedRelic && (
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
                )}
              </>
            )}

            {/* Floating Hand-Inked Parchment Tooltip on active relic icon hover */}
            {hoveredTooltipContent && hoveredRelic && (
              <div
                className="pointer-events-none absolute left-[calc(100%+10px)] z-40"
                style={{ top: `${backpackTooltipOffset.topPx}px` }}
              >
                <RelicParchmentTooltip
                  id={`hud-relic-tooltip-${hoveredRelic.id}`}
                  testId="relic-tooltip"
                  relic={hoveredRelic}
                  pointerSide="left"
                  pointerOffsetPx={backpackTooltipOffset.caretTopPx}
                />
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Center Scroll Unroll + Curved Icon Flight to HUD Corner */}
      {hud.phase === 'playing' && activeSeq && activeSeqRelic && (activeSeq.phase === 'scroll' || activeSeq.phase === 'fly') && (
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

      {hud.phase === 'playing' && activeSeq && activeSeqRelic && activeSeq.phase === 'fly' && activeSeq.flyVectors && (
        <div
          data-testid="hud-relic-flying-icon"
          data-relic-id={activeSeqRelic.id}
          className="relic-fly-arc pointer-events-none fixed z-50 flex h-13 w-13 items-center justify-center rounded-xl border border-[#7c582e]"
          style={
            {
              left: `${activeSeq.flyVectors.startX}px`,
              top: `${activeSeq.flyVectors.startY}px`,
              backgroundColor: 'rgba(30, 36, 54, 0.96)',
              boxShadow: `inset 0 0 0 1px ${activeSeqRelic.accent}, 0 0 0 2px rgba(247, 222, 126, 0.45), 0 8px 16px rgba(10, 12, 20, 0.72)`,
              '--fly-dx': `${activeSeq.flyVectors.dx}px`,
              '--fly-dy': `${activeSeq.flyVectors.dy}px`,
              '--fly-mid-x': `${activeSeq.flyVectors.midX}px`,
              '--fly-mid-y': `${activeSeq.flyVectors.midY}px`,
            } as React.CSSProperties
          }
          aria-hidden="true"
        >
          <span
            className="relic-fly-glow pointer-events-none absolute -inset-2 rounded-2xl border-2"
            style={{ borderColor: activeSeqRelic.accent }}
          />
          <RelicInkIcon relicId={activeSeqRelic.id} className="h-9 w-9" />
        </div>
      )}

      {/* Transient Stage Banner, Action Callouts & First-Run Context Coach Strip */}
      <div className="relative z-10 mx-auto flex flex-col items-center gap-1.5 px-5 text-center">
        {hud.phase === 'playing' && hud.stageBannerTimer > 0 && hud.stageBannerText && (
          <div
            key={hud.stageBannerText}
            className="stage-banner-anim font-brush text-3xl sm:text-4xl tracking-[0.2em] text-[#efe8d9]"
            style={{
              textShadow: '-3px -3px 0 #141926, 3px -3px 0 #141926, -3px 3px 0 #141926, 3px 3px 0 #141926',
            }}
          >
            {hud.stageBannerText}
          </div>
        )}
        {hud.phase === 'playing' && hud.actionCalloutTimer > 0 && hud.actionCalloutText && (
          <div
            key={hud.actionCalloutText}
            data-testid="hud-callout"
            className="callout-pop-anim font-display text-sm sm:text-base font-bold tracking-wider text-[#f0be6e]"
            style={{
              textShadow: '-2px -2px 0 #141926, 2px -2px 0 #141926, -2px 2px 0 #141926, 2px 2px 0 #141926',
            }}
          >
            {hud.actionCalloutText}
          </div>
        )}
      </div>

      {!hud.isTutorial && hud.coachPrompt?.active && hud.phase === 'playing' && (
        <div className="pointer-events-none fixed inset-x-0 top-[76px] 2xl:top-[84px] z-20 flex justify-center px-4">
          <div
            key={`coach-${hud.coachPrompt.stepIndex}`}
            data-testid="hud-coach-strip"
            className="task-step-enter game-plaque flex items-center gap-3 rounded-full px-4 py-1.5 text-xs"
          >
            <div className="flex items-center gap-1" aria-hidden="true">
              {Array.from({ length: hud.coachPrompt.totalSteps }).map((_, idx) => {
                const stepNum = idx + 1;
                const done = stepNum < hud.coachPrompt!.stepIndex;
                const current = stepNum === hud.coachPrompt!.stepIndex;
                return (
                  <span
                    key={stepNum}
                    className={`h-2 w-2 rotate-45 rounded-[2px] border border-[#3a2815] ${
                      done ? 'bg-[#6ec49c]' : current ? 'task-active-pulse bg-[#f0c56d]' : 'bg-[#2a3248]'
                    }`}
                  />
                );
              })}
            </div>
            <span className="font-semibold tracking-wide text-[#f6ecd6]">
              {hud.coachPrompt.title}
            </span>
            <kbd className="rounded-md border border-[#d6a352]/65 bg-[#33261a] px-2 py-0.5 font-mono text-[10px] font-bold text-[#fae0a4]">
              {hud.coachPrompt.keyHint}
            </kbd>
          </div>
        </div>
      )}

      {/* Bottom Perimeter: Hand-Inked Augment/Curse Strip + Center-Bottom Combo Meter + Skill Buttons */}
      <div className="relative z-10 mx-auto flex w-full max-w-[min(100%,calc(100vh*1.75))] 2xl:max-w-[1680px] flex-col gap-2 px-4 pb-3 md:grid md:grid-cols-[1fr_auto_1fr] md:items-end md:gap-3 md:px-5 2xl:px-7 2xl:pb-5">
        <div
          ref={bottomStripRef}
          data-testid="hud-build-strip"
          className="relative hidden md:flex flex-wrap items-center gap-2 text-[11px] 2xl:text-xs max-w-md 2xl:max-w-lg justify-self-start pointer-events-auto"
        >
          {activeAugList.map(([id, count]) => {
            const aug = AUGMENT_MAP[id];
            if (!aug) return null;
            const rarity = RARITY_META[aug.rarity];
            const isHovered = hoveredChip?.kind === 'augment' && hoveredChip.augmentId === id;
            const computeAnchor = (el: HTMLElement) => {
              const stripRect = bottomStripRef.current?.getBoundingClientRect();
              const elRect = el.getBoundingClientRect();
              if (!stripRect) return { tipLeftPx: 0, caretLeftPx: 20 };
              const relLeft = elRect.left - stripRect.left;
              const maxTipLeft = Math.max(0, window.innerWidth - stripRect.left - 244);
              const tipLeftPx = Math.max(0, Math.min(maxTipLeft, relLeft));
              const caretLeftPx = Math.max(14, Math.min(200, relLeft - tipLeftPx + elRect.width / 2 - 6));
              return { tipLeftPx, caretLeftPx };
            };
            return (
              <button
                key={id}
                type="button"
                tabIndex={-1}
                data-augment-chip={id}
                data-rarity={aug.rarity}
                aria-label={`${aug.name}：${aug.summary}`}
                aria-describedby={isHovered ? `hud-aug-tooltip-${id}` : undefined}
                onMouseEnter={(e) => {
                  const anchor = computeAnchor(e.currentTarget);
                  setHoveredChip({ kind: 'augment', augmentId: id, count, ...anchor });
                }}
                onMouseLeave={() => {
                  setHoveredChip((prev) =>
                    prev?.kind === 'augment' && prev.augmentId === id ? null : prev
                  );
                }}
                onFocus={(e) => {
                  const anchor = computeAnchor(e.currentTarget);
                  setHoveredChip({ kind: 'augment', augmentId: id, count, ...anchor });
                }}
                onBlur={() => {
                  setHoveredChip((prev) =>
                    prev?.kind === 'augment' && prev.augmentId === id ? null : prev
                  );
                }}
                onClick={(e) => e.currentTarget.blur()}
                style={{
                  backgroundColor: rarity.bg,
                  borderColor: rarity.border,
                  boxShadow: isHovered
                    ? `inset 0 0 0 1px #f7de7e, 0 0 0 1px ${rarity.color}, 0 6px 14px rgba(10, 12, 20, 0.65)`
                    : `inset 0 0 0 1px rgba(255, 240, 205, 0.14), 0 4px 10px rgba(10, 12, 20, 0.55)`,
                  color: rarity.color,
                }}
                className="flex cursor-help items-center gap-1.5 rounded-xl border px-2.5 py-1 font-display font-bold tracking-wide transition-transform hover:-translate-y-0.5"
              >
                <AugmentRuneBadgeIcon augmentId={id} rarity={aug.rarity} className="h-3.5 w-3.5 shrink-0" />
                <span>{aug.name}</span>
                {count > 1 && (
                  <span className="ml-0.5 flex items-center gap-0.5" aria-hidden="true">
                    {Array.from({ length: count }).map((_, pipIdx) => (
                      <span
                        key={pipIdx}
                        className="inline-block h-1.5 w-1.5 rotate-45 rounded-[1px] border border-[#2a1d10]"
                        style={{ backgroundColor: rarity.color }}
                      />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
          {hud.activeCurses.map((cid, idx) => {
            const curse = CURSE_MAP[cid];
            if (!curse) return null;
            const chipKey = `${cid}-${idx}`;
            const isHovered = hoveredChip?.kind === 'curse' && hoveredChip.key === chipKey;
            const computeAnchor = (el: HTMLElement) => {
              const stripRect = bottomStripRef.current?.getBoundingClientRect();
              const elRect = el.getBoundingClientRect();
              if (!stripRect) return { tipLeftPx: 0, caretLeftPx: 20 };
              const relLeft = elRect.left - stripRect.left;
              const maxTipLeft = Math.max(0, window.innerWidth - stripRect.left - 244);
              const tipLeftPx = Math.max(0, Math.min(maxTipLeft, relLeft));
              const caretLeftPx = Math.max(14, Math.min(200, relLeft - tipLeftPx + elRect.width / 2 - 6));
              return { tipLeftPx, caretLeftPx };
            };
            return (
              <button
                key={chipKey}
                type="button"
                tabIndex={-1}
                data-curse-chip={cid}
                aria-label={`${curse.name}：${curse.summary}`}
                aria-describedby={isHovered ? `hud-curse-tooltip-${chipKey}` : undefined}
                onMouseEnter={(e) => {
                  const anchor = computeAnchor(e.currentTarget);
                  setHoveredChip({ kind: 'curse', curseId: cid, key: chipKey, ...anchor });
                }}
                onMouseLeave={() => {
                  setHoveredChip((prev) =>
                    prev?.kind === 'curse' && prev.key === chipKey ? null : prev
                  );
                }}
                onFocus={(e) => {
                  const anchor = computeAnchor(e.currentTarget);
                  setHoveredChip({ kind: 'curse', curseId: cid, key: chipKey, ...anchor });
                }}
                onBlur={() => {
                  setHoveredChip((prev) =>
                    prev?.kind === 'curse' && prev.key === chipKey ? null : prev
                  );
                }}
                onClick={(e) => e.currentTarget.blur()}
                className="flex cursor-help items-center gap-1.5 rounded-xl border px-2.5 py-1 font-display font-bold tracking-wide transition-transform hover:-translate-y-0.5"
                style={{
                  backgroundColor: curse.bgTint,
                  borderColor: curse.sealColor,
                  color: curse.accent,
                  boxShadow: isHovered
                    ? `inset 0 0 0 1px #f7de7e, 0 0 0 1px ${curse.sealColor}, 0 6px 14px rgba(10, 12, 20, 0.65)`
                    : `inset 0 0 0 1px rgba(255, 220, 210, 0.14), 0 4px 10px rgba(10, 12, 20, 0.55)`,
                }}
              >
                <CurseSigilIcon curseId={cid} className="h-3.5 w-3.5 shrink-0" />
                <span>{curse.name}</span>
              </button>
            );
          })}

          {hoveredChip?.kind === 'augment' && AUGMENT_MAP[hoveredChip.augmentId] && (
            <div
              className="pointer-events-none absolute bottom-[calc(100%+10px)] z-50"
              style={{ left: `${hoveredChip.tipLeftPx}px` }}
            >
              <AugmentParchmentTooltip
                id={`hud-aug-tooltip-${hoveredChip.augmentId}`}
                testId="augment-tooltip"
                augment={AUGMENT_MAP[hoveredChip.augmentId]}
                count={hoveredChip.count}
                pointerSide="bottom"
                pointerOffsetPx={hoveredChip.caretLeftPx}
              />
            </div>
          )}

          {hoveredChip?.kind === 'curse' && CURSE_MAP[hoveredChip.curseId] && (
            <div
              className="pointer-events-none absolute bottom-[calc(100%+10px)] z-50"
              style={{ left: `${hoveredChip.tipLeftPx}px` }}
            >
              <CurseParchmentTooltip
                id={`hud-curse-tooltip-${hoveredChip.key}`}
                testId="curse-tooltip"
                curse={CURSE_MAP[hoveredChip.curseId]}
                pointerSide="bottom"
                pointerOffsetPx={hoveredChip.caretLeftPx}
              />
            </div>
          )}
        </div>

        <div className="order-2 md:order-none mx-auto flex flex-col items-center gap-1.5 text-center md:justify-self-center">
          {hud.isCharging && hud.chargeRatio > 0.04 && hud.phase === 'playing' && (
            <div data-testid="hud-charge-meter" className="ink-panel flex items-center gap-2.5 rounded-xl px-3.5 py-1.5">
              <span className="text-[11px] font-bold tracking-wider text-[#f0d39c]">{t(lang, 'chargeLabel')}</span>
              <div className="h-2.5 w-28 overflow-hidden rounded-full border border-[#543c23] bg-[#1a2030]">
                <div
                  className="h-full origin-left rounded-full transition-transform duration-75"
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
              momentum={hud.momentum}
              momentumTier={hud.momentumTier}
              momentumLabel={hud.momentumLabel}
              language={lang}
            />
          )}
          {hud.ballStuck && hud.phase === 'playing' && (
            <span
              className="text-xs 2xl:text-sm font-medium tracking-widest text-[#e6dfd0]/88"
              style={{ textShadow: '0 2px 8px rgba(10, 12, 20, 0.92)' }}
            >
              {hud.gamepadConnected ? t(lang, 'launchHintPad') : t(lang, 'launchHintKb')}
            </span>
          )}
        </div>

        {/* Sculpted Circular Bronze Ability Medallions with Live Radial Cooldown Rings */}
        <div
          className={`order-1 md:order-none self-end md:justify-self-end flex flex-col items-end gap-2 transition-opacity duration-150 ${
            hud.phase === 'playing' ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <StatusEffectStrip effects={hud.statusEffects} language={lang} />

          <div className="flex items-end gap-3.5 2xl:gap-4">
            {(() => {
              const parryMax = Math.max(0.4, hud.parryCooldownMax ?? 1.8);
              const parryRatio = hud.parryCooldown > 0 ? Math.min(1, hud.parryCooldown / parryMax) : 0;
              const ringR = 26;
              const ringC = 2 * Math.PI * ringR;
              const parryOffset = ringC * (1 - (1 - parryRatio));
              const parryReady = hud.parryCooldown <= 0;
              return (
                <button
                  type="button"
                  tabIndex={-1}
                  data-action-parry="true"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onParry();
                  }}
                  aria-label={`${t(lang, 'parryLabel')} (${hud.gamepadConnected ? 'X/LB' : parryKeyLabel})`}
                  className="group relative flex flex-col items-center focus:outline-none"
                >
                  <div
                    className={`relative flex h-14 w-14 2xl:h-16 2xl:w-16 items-center justify-center rounded-full border-2 transition-transform duration-150 group-hover:-translate-y-0.5 ${
                      hud.parryActive
                        ? 'border-[#fde047] bg-[#593c18] scale-105 shadow-[0_0_18px_rgba(250,204,21,0.55)]'
                        : hud.blockActive
                          ? 'border-[#7dd3fc] bg-[#243b57] shadow-[0_0_14px_rgba(125,211,252,0.4)]'
                          : parryReady
                            ? 'skill-ready-gleam border-[#cfa255] bg-[#242c42]'
                            : 'border-[#574938] bg-[#1a2030] opacity-75'
                    }`}
                  >
                    <svg viewBox="0 0 60 60" className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
                      <circle cx="30" cy="30" r={ringR} fill="none" stroke="rgba(214,168,90,0.16)" strokeWidth="3.5" />
                      <circle
                        cx="30"
                        cy="30"
                        r={ringR}
                        fill="none"
                        stroke={hud.parryActive ? '#fde047' : '#dfa94c'}
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeDasharray={ringC}
                        strokeDashoffset={parryOffset}
                      />
                    </svg>
                    {hud.parryCooldown > 0 && !hud.parryActive ? (
                      <span className="font-mono text-xs font-black text-[#f4d89e] tabular-nums">
                        {hud.parryCooldown.toFixed(1)}
                      </span>
                    ) : (
                      <Shield className="h-5 w-5 2xl:h-6 2xl:w-6 text-[#f0c56d]" />
                    )}
                  </div>
                  <div className="-mt-2 z-10 flex items-center gap-1 rounded-md border border-[#6e4e27] bg-[#231b13] px-2 py-0.5 text-[10px] font-bold text-[#f5e4c2] shadow-sm">
                    <span>{hud.blockActive && !hud.parryActive ? t(lang, 'guardingLabel') : t(lang, 'parryLabel')}</span>
                    <span className="text-[#d6a354]">
                      {hud.gamepadConnected ? 'X/LB' : parryKeyLabel}
                    </span>
                  </div>
                </button>
              );
            })()}

            {(() => {
              const dashMax = Math.max(0.4, hud.dashCooldownMax ?? 1.4);
              const dashRatio = hud.dashCooldown > 0 ? Math.min(1, hud.dashCooldown / dashMax) : 0;
              const ringR = 26;
              const ringC = 2 * Math.PI * ringR;
              const dashOffset = ringC * (1 - (1 - dashRatio));
              const dashReady = hud.dashCooldown <= 0;
              return (
                <button
                  type="button"
                  tabIndex={-1}
                  data-action-dash="true"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onDash();
                  }}
                  aria-label={`${t(lang, 'dashLabel')} (${hud.gamepadConnected ? 'B/RB' : dashKeyLabel})`}
                  className="group relative flex flex-col items-center focus:outline-none"
                >
                  <div
                    className={`relative flex h-14 w-14 2xl:h-16 2xl:w-16 items-center justify-center rounded-full border-2 transition-transform duration-150 group-hover:-translate-y-0.5 ${
                      hud.dashActive
                        ? 'border-[#93c5fd] bg-[#22425e] scale-105 shadow-[0_0_18px_rgba(96,165,250,0.55)]'
                        : dashReady
                          ? 'skill-ready-gleam border-[#6ea3d6] bg-[#222b42]'
                          : 'border-[#485266] bg-[#1a2030] opacity-75'
                    }`}
                  >
                    <svg viewBox="0 0 60 60" className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
                      <circle cx="30" cy="30" r={ringR} fill="none" stroke="rgba(113,154,199,0.18)" strokeWidth="3.5" />
                      <circle
                        cx="30"
                        cy="30"
                        r={ringR}
                        fill="none"
                        stroke="#74b2ed"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeDasharray={ringC}
                        strokeDashoffset={dashOffset}
                      />
                    </svg>
                    {hud.dashCooldown > 0 && !hud.dashActive ? (
                      <span className="font-mono text-xs font-black text-[#bae0ff] tabular-nums">
                        {hud.dashCooldown.toFixed(1)}
                      </span>
                    ) : (
                      <Wind className="h-5 w-5 2xl:h-6 2xl:w-6 text-[#88c2f8]" />
                    )}
                  </div>
                  <div className="-mt-2 z-10 flex items-center gap-1 rounded-md border border-[#3d5673] bg-[#1a2230] px-2 py-0.5 text-[10px] font-bold text-[#e3effa] shadow-sm">
                    <span>{hud.dashActive ? t(lang, 'invulnLabel') : t(lang, 'dashLabel')}</span>
                    <span className="text-[#88c2f8]">
                      {hud.gamepadConnected ? 'B/RB' : dashKeyLabel}
                    </span>
                  </div>
                </button>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
};
