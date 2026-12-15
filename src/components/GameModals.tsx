import React, { useEffect, useState } from 'react';
import heroArcanistPortrait from '../assets/images/hero_arcanist_crest_1796097758151.jpg';
import heroDuelistPortrait from '../assets/images/hero_duelist_crest_1796097757571.jpg';
import heroVanguardPortrait from '../assets/images/hero_vanguard_crest_1796097756972.jpg';
import mapTableWood from '../assets/images/map_table_wood_1796103256974.jpg';
import titleKeyArt from '../assets/images/title_key_art_1796103256287.jpg';
import { CALAMITY_TIERS, getCalamityConfig } from '../game/calamity';
import { getHeroDisplay, HERO_CATALOG, HERO_MAP } from '../game/heroes';
import { RunHistoryEntry } from '../game/history';
import { formatFloorLabel, t } from '../game/i18n';
import { getUpgradeCost, META_UPGRADE_CATALOG } from '../game/meta';
import { RELIC_MAP } from '../game/relics';
import {
  AUGMENT_ARCHETYPE_META,
  AUGMENT_MAP,
  countOwnedArchetypeStacks,
  RARITY_META,
} from '../game/roguelike';
import {
  AppLanguage,
  DEFAULT_KEY_BINDINGS,
  formatKeyCodeLabel,
  KeyBindings,
} from '../game/settings';
import { buildEpilogueChronicle, getHeroStoryProfile } from '../game/story';
import { AugmentInkArt } from './AugmentInkArt';
import { RelicInkIcon } from './RelicArtwork';
import {
  AugmentId,
  GameMode,
  HeroId,
  HudSnapshot,
  LeaderboardEntry,
  MetaState,
  MetaUpgradeId,
  RoguelikeAugment,
} from '../game/types';

const HERO_PORTRAITS: Record<'vanguard' | 'duelist' | 'arcanist', string> = {
  vanguard: heroVanguardPortrait,
  duelist: heroDuelistPortrait,
  arcanist: heroArcanistPortrait,
};

const ArmoryUpgradeIcon: React.FC<{ id: MetaUpgradeId }> = ({ id }) => {
  if (id === 'hull_plating') {
    return (
      <svg viewBox="0 0 36 36" className="h-8 w-8" aria-hidden="true">
        <path d="M18 4 L30 9 V19 C30 26 24 30 18 33 C12 30 6 26 6 19 V9 Z" fill="#4f6d8f" stroke="#241509" strokeWidth="2.2" />
        <path d="M18 8 L26 11.5 V18.5 C26 23.5 22 26.5 18 28.5 C14 26.5 10 23.5 10 18.5 V11.5 Z" fill="#c99345" stroke="#241509" strokeWidth="1.4" />
        <path d="M18 12 V24 M13 18 H23" stroke="#fff3d6" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'magnetic_chassis') {
    return (
      <svg viewBox="0 0 36 36" className="h-8 w-8" aria-hidden="true">
        <rect x="4" y="14" width="28" height="8" rx="4" fill="#d49b46" stroke="#241509" strokeWidth="2.1" />
        <path d="M7 11 L3 18 L7 25 M29 11 L33 18 L29 25" fill="none" stroke="#8ad4f5" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="18" cy="18" r="2.8" fill="#fff2d4" stroke="#241509" strokeWidth="1.4" />
      </svg>
    );
  }
  if (id === 'flux_capacitor') {
    return (
      <svg viewBox="0 0 36 36" className="h-8 w-8" aria-hidden="true">
        <circle cx="18" cy="18" r="12" fill="#2c4e41" stroke="#241509" strokeWidth="2.2" />
        <polygon points="18,6 21,15 30,18 21,21 18,30 15,21 6,18 15,15" fill="#7ce0b2" stroke="#241509" strokeWidth="1.5" />
        <circle cx="18" cy="18" r="3" fill="#f7d87a" stroke="#241509" strokeWidth="1.2" />
      </svg>
    );
  }
  if (id === 'reactor_core') {
    return (
      <svg viewBox="0 0 36 36" className="h-8 w-8" aria-hidden="true">
        <path d="M8 24 L28 24 L25 31 L11 31 Z" fill="#5c3621" stroke="#241509" strokeWidth="2" />
        <path d="M18 5 C22 10 27 14 25 21 C23 24 13 24 11 21 C9 14 14 10 18 5 Z" fill="#e5633c" stroke="#241509" strokeWidth="2" />
        <path d="M18 11 C20 14 22 17 20 21 H16 C14 17 16 14 18 11 Z" fill="#ffe28a" />
      </svg>
    );
  }
  if (id === 'shard_harvester') {
    return (
      <svg viewBox="0 0 36 36" className="h-8 w-8" aria-hidden="true">
        <polygon points="18,3 24,13 33,18 24,23 18,33 12,23 3,18 12,13" fill="#e8b85c" stroke="#241509" strokeWidth="2.1" />
        <polygon points="18,9 22,18 18,27 14,18" fill="#fff3ca" stroke="#825016" strokeWidth="1.3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 36" className="h-8 w-8" aria-hidden="true">
      <path d="M5 24 Q18 13 31 24 L28 29 Q18 20 8 29 Z" fill="#63b5e8" stroke="#241509" strokeWidth="2" />
      <polygon points="18,7 22,13 18,17 14,13" fill="#f7d87a" stroke="#241509" strokeWidth="1.5" />
    </svg>
  );
};

interface PauseModalProps {
  hud: HudSnapshot;
  language?: AppLanguage;
  keyBindings?: KeyBindings;
  gamepadConnected?: boolean;
  onResume: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onQuitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  language = 'zh',
  keyBindings = DEFAULT_KEY_BINDINGS,
  gamepadConnected = false,
  onResume,
  onOpenSettings,
  onRestart,
  onQuitToTitle,
}) => {
  const ownedAugments = Object.entries(hud.activeAugments)
    .filter((entry): entry is [AugmentId, number] => (entry[1] ?? 0) > 0 && entry[0] in AUGMENT_MAP)
    .map(([id, count]) => ({ def: AUGMENT_MAP[id], count }));
  const ownedRelics = hud.activeRelics.filter((id) => id in RELIC_MAP).map((id) => RELIC_MAP[id]);
  const heroDef = HERO_MAP[hud.heroId];
  const calamity = getCalamityConfig(hud.calamityLevel ?? 0);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#110f18]/92 backdrop-blur-md p-4 sm:p-8 select-none">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="modal-ink-enter ink-panel grid w-full max-w-4xl 2xl:max-w-5xl grid-cols-1 items-center gap-7 p-6 sm:p-8 md:grid-cols-[290px_1fr]"
      >
        {/* Left: Seal, Headline & Sculpted Action Plaques */}
        <div className="flex flex-col items-center text-center">
          <svg viewBox="0 0 240 24" className="mb-2 h-auto w-44" aria-hidden="true">
            <path d="M8 12 H96 M144 12 H232" stroke="#d9a24e" strokeWidth="1.6" opacity="0.78" />
            <polygon points="120,3 129,12 120,21 111,12" fill="#f0c36a" stroke="#422811" strokeWidth="1.6" />
          </svg>

          <h2 id="pause-title" className="font-brush text-4xl 2xl:text-5xl tracking-[0.22em] text-[#fbf1dc]">
            {t(language, 'pauseTitle')}
          </h2>
          <p className="mt-2 text-xs sm:text-sm tracking-wider text-[#d4c7af] tabular-nums">
            {hud.isTutorial
              ? t(language, 'tutorialMode')
              : `${hud.regionName} · ${formatFloorLabel(language, hud.stage)}`} · HP {hud.lives}
          </p>

          <div className="mt-6 flex w-full max-w-[270px] flex-col gap-3">
            <button
              type="button"
              onClick={onResume}
              className="ink-crest-cta w-full py-3 font-brush text-xl tracking-[0.22em] whitespace-nowrap"
            >
              {t(language, 'resumeRun')}
            </button>

            <button
              type="button"
              data-open-settings="true"
              onClick={onOpenSettings}
              className="ink-btn-secondary w-full py-2.5 font-display text-sm font-bold tracking-[0.18em] text-[#f5d07f] hover:text-white whitespace-nowrap"
            >
              {t(language, 'settingsTitle')}
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="ink-btn-secondary w-full py-2.5 font-display text-sm font-bold tracking-[0.18em] text-[#f2ead8] hover:text-white whitespace-nowrap"
            >
              {t(language, 'restartRun')}
            </button>

            <button
              type="button"
              onClick={onQuitToTitle}
              className="ink-btn-secondary w-full py-2.5 font-display text-sm tracking-[0.18em] text-[#c8c0b0] hover:text-[#fff2db] whitespace-nowrap"
            >
              {t(language, 'quitToTitle')}
            </button>
          </div>
        </div>

        {/* Right: Warm Parchment & Mineral Tactical Folio */}
        <div
          data-testid="pause-cheatsheet"
          className="parchment-folio flex flex-col gap-4 rounded-2xl p-5 sm:p-6 text-left"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#7a542d]/35 pb-2.5">
              <span className="text-xs font-bold tracking-[0.18em] text-[#7c261c]">
                {t(language, 'pauseBuildTitle')}
              </span>
              <div className="flex items-center gap-2 text-xs font-bold">
                <span className="rounded-lg border border-[#75532d]/45 bg-[#33273d] px-2.5 py-0.5 text-[#f7ebd1]">
                  {heroDef.name}
                </span>
                {calamity.level > 0 && (
                  <span className="rounded-lg border border-[#7d241b]/60 bg-[#6e1c16] px-2.5 py-0.5 text-[#ffe3cc]">
                    {calamity.badge}
                  </span>
                )}
              </div>
            </div>

            {ownedAugments.length === 0 && ownedRelics.length === 0 ? (
              <p className="mt-3 text-xs text-[#694d30]">{t(language, 'pauseNoBuild')}</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {ownedAugments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {ownedAugments.map(({ def, count }) => {
                      const rarity = RARITY_META[def.rarity];
                      return (
                        <div
                          key={def.id}
                          className="parchment-subcard flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs"
                        >
                          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#2a2335]">
                            <AugmentInkArt augmentId={def.id} className="h-4 w-4 shrink-0" />
                          </span>
                          <span className="font-bold text-[#25170b]">{def.name}</span>
                          {count > 1 && (
                            <span className="text-[11px] font-black text-[#8f291d]">
                              ×{count}
                            </span>
                          )}
                          <span className="sr-only">{rarity.label}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {ownedRelics.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {ownedRelics.map((relic) => (
                      <div
                        key={relic.id}
                        className="parchment-subcard flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs"
                      >
                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#2f2321]">
                          <RelicInkIcon relicId={relic.id} className="h-4 w-4 shrink-0" />
                        </span>
                        <span className="font-bold text-[#25170b]">{relic.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="border-t border-[#7a542d]/35 pt-3">
            <div className="mb-2.5 text-xs font-bold tracking-[0.18em] text-[#7c261c]">
              {t(language, 'pauseControlsTitle')}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div
                className={`rounded-xl border p-3 text-[11px] ${
                  !gamepadConnected
                    ? 'border-[#8f2922]/55 bg-[#efe0c1]'
                    : 'border-[#8a673a]/40 bg-[#e6d3ad]'
                }`}
              >
                <div className="mb-1.5 font-bold tracking-wider text-[#6e2119]">
                  {t(language, 'pauseKeyboardGroup')}
                </div>
                <div className="space-y-1.5 text-[#3b2613]">
                  <div className="flex justify-between gap-2">
                    <span>{t(language, 'pauseMoveLabel')}</span>
                    <kbd className="rounded-md border border-[#785732]/50 bg-[#f9eed6] px-1.5 font-mono text-[10px] font-bold text-[#2c1a0a]">WASD</kbd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>{t(language, 'pauseAimStrikeLabel')}</span>
                    <kbd className="rounded-md border border-[#785732]/50 bg-[#f9eed6] px-1.5 font-mono text-[10px] font-bold text-[#2c1a0a]">LMB / Space</kbd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>{t(language, 'bindParry')}</span>
                    <kbd className="rounded-md border border-[#8f2922]/45 bg-[#8a261e] px-1.5 font-mono text-[10px] font-bold text-[#fff1db]">
                      {formatKeyCodeLabel(keyBindings.parry)}
                    </kbd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>{t(language, 'bindDash')}</span>
                    <kbd className="rounded-md border border-[#8f2922]/45 bg-[#8a261e] px-1.5 font-mono text-[10px] font-bold text-[#fff1db]">
                      {formatKeyCodeLabel(keyBindings.dash)}
                    </kbd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>{t(language, 'bindPause')}</span>
                    <kbd className="rounded-md border border-[#8f2922]/45 bg-[#8a261e] px-1.5 font-mono text-[10px] font-bold text-[#fff1db]">
                      {formatKeyCodeLabel(keyBindings.pause)}
                    </kbd>
                  </div>
                </div>
              </div>

              <div
                className={`rounded-xl border p-3 text-[11px] ${
                  gamepadConnected
                    ? 'border-[#255482]/65 bg-[#dde6ef]'
                    : 'border-[#8a673a]/40 bg-[#e6d3ad]'
                }`}
              >
                <div className="mb-1.5 font-bold tracking-wider text-[#264b73]">
                  {t(language, 'pauseGamepadGroup')}
                </div>
                <div className="space-y-1.5 text-[#3b2613]">
                  <div className="flex justify-between gap-2">
                    <span>{t(language, 'pauseMoveLabel')}</span>
                    <kbd className="rounded-md border border-[#566b85]/45 bg-[#edf3f8] px-1.5 font-mono text-[10px] font-bold text-[#1d324a]">LS / D-Pad</kbd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>{t(language, 'pauseAimStrikeLabel')}</span>
                    <kbd className="rounded-md border border-[#566b85]/45 bg-[#edf3f8] px-1.5 font-mono text-[10px] font-bold text-[#1d324a]">RS · A / RT</kbd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>{t(language, 'bindParry')}</span>
                    <kbd className="rounded-md border border-[#566b85]/45 bg-[#edf3f8] px-1.5 font-mono text-[10px] font-bold text-[#1d324a]">X / LB</kbd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>{t(language, 'bindDash')}</span>
                    <kbd className="rounded-md border border-[#566b85]/45 bg-[#edf3f8] px-1.5 font-mono text-[10px] font-bold text-[#1d324a]">B / RB</kbd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>{t(language, 'bindPause')}</span>
                    <kbd className="rounded-md border border-[#566b85]/45 bg-[#edf3f8] px-1.5 font-mono text-[10px] font-bold text-[#1d324a]">Start</kbd>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface AugmentDraftModalProps {
  stage: number;
  choices: RoguelikeAugment[];
  activeAugments: Partial<Record<AugmentId, number>>;
  language?: AppLanguage;
  onSelect: (id: AugmentId) => void;
}

const DRAFT_SURFACE: Record<RoguelikeAugment['rarity'], { grad: string; crestBg: string; border: string; ink: string }> = {
  white: {
    grad: 'linear-gradient(170deg, #3c3329 0%, #2a231d 60%, #231c18 100%)',
    crestBg: '#362c22',
    border: '#d69e49',
    ink: '#f6d692',
  },
  green: {
    grad: 'linear-gradient(170deg, #1f3c33 0%, #192d27 60%, #162420 100%)',
    crestBg: '#203d34',
    border: '#68c99c',
    ink: '#a4f2cc',
  },
  blue: {
    grad: 'linear-gradient(170deg, #253654 0%, #1d2840 60%, #192136 100%)',
    crestBg: '#273959',
    border: '#72b6f0',
    ink: '#b8e0ff',
  },
  red: {
    grad: 'linear-gradient(170deg, #4f2222 0%, #381818 60%, #2b1414 100%)',
    crestBg: '#522220',
    border: '#f2b755',
    ink: '#ffe094',
  },
};

export const AugmentDraftModal: React.FC<AugmentDraftModalProps> = ({
  stage,
  choices,
  activeAugments,
  language = 'zh',
  onSelect,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const match = /^Digit([1-3])$/.exec(e.code);
      if (!match) return;
      const picked = choices[Number(match[1]) - 1];
      if (!picked) return;
      e.preventDefault();
      onSelect(picked.id);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [choices, onSelect]);

  return (
    <div
      data-testid="augment-draft-modal"
      className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#18141f]/84 p-5 sm:p-8 overflow-y-auto select-none"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="draft-title"
        className="modal-ink-enter flex w-full max-w-5xl 2xl:max-w-6xl flex-col items-center"
      >
        <div className="flex flex-col items-center text-center">
          <span className="text-xs font-bold tracking-[0.34em] text-[#ebc06a] tabular-nums">
            {formatFloorLabel(language, stage)} · {t(language, 'draftSubtitle')}
          </span>
          <h2 id="draft-title" className="mt-1 font-brush text-4xl 2xl:text-5xl tracking-[0.22em] text-[#fbf1dc]">
            {t(language, 'draftTitle')}
          </h2>
          <svg viewBox="0 0 280 14" className="mt-2.5 w-64 h-auto" aria-hidden="true">
            <path d="M8 7 H124 M156 7 H272" stroke="#dfaa52" strokeWidth="1.6" opacity="0.72" />
            <polygon points="140,1 146,7 140,13 134,7" fill="#f2c468" stroke="#42260e" strokeWidth="1.2" />
          </svg>
        </div>

        <div className="mt-7 grid w-full grid-cols-1 gap-6 md:grid-cols-3">
          {choices.map((aug, choiceIdx) => {
            const currentStacks = activeAugments[aug.id] ?? 0;
            const rarity = RARITY_META[aug.rarity];
            const surface = DRAFT_SURFACE[aug.rarity];
            const archetypeMeta = aug.archetype ? AUGMENT_ARCHETYPE_META[aug.archetype] : null;
            const synergyStacks = countOwnedArchetypeStacks(activeAugments, aug.archetype);
            return (
              <button
                key={aug.id}
                type="button"
                data-augment-id={aug.id}
                data-rarity={aug.rarity}
                onClick={() => onSelect(aug.id)}
                style={{
                  background: surface.grad,
                  borderColor: surface.border,
                  boxShadow: `inset 0 1px 0 rgba(255, 240, 206, 0.25), 0 18px 34px rgba(10, 8, 16, 0.65)`,
                }}
                className="game-tablet group relative flex min-h-[320px] 2xl:min-h-[350px] flex-col justify-between rounded-[22px] border-2 p-6 text-center"
              >
                {/* Delicate Gold Corner Filigree Arcs */}
                <span aria-hidden="true" className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 rounded-tl-md border-t-2 border-l-2 opacity-65" style={{ borderColor: surface.border }} />
                <span aria-hidden="true" className="pointer-events-none absolute top-2.5 right-2.5 h-3.5 w-3.5 rounded-tr-md border-t-2 border-r-2 opacity-65" style={{ borderColor: surface.border }} />
                <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 left-2.5 h-3.5 w-3.5 rounded-bl-md border-b-2 border-l-2 opacity-65" style={{ borderColor: surface.border }} />
                <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 right-2.5 h-3.5 w-3.5 rounded-br-md border-b-2 border-r-2 opacity-65" style={{ borderColor: surface.border }} />

                <div className="flex items-center justify-between text-xs font-bold">
                  <div className="flex items-center gap-2">
                    <kbd className="rounded-lg border border-[#e5c176]/45 bg-[#201914]/70 px-2 py-0.5 font-mono text-[11px] text-[#f3cf80]">
                      {choiceIdx + 1}
                    </kbd>
                    <span className="tracking-wider" style={{ color: surface.ink }}>
                      {rarity.label}
                    </span>
                    {archetypeMeta && (
                      <span className="text-[11px] font-medium text-[#d6cbb8]/85">
                        · {language === 'en' ? archetypeMeta.en : archetypeMeta.zh}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1" aria-label={`层数 ${currentStacks}/${aug.maxStacks}`}>
                    {Array.from({ length: aug.maxStacks }).map((_, idx) => (
                      <span
                        key={idx}
                        className="h-2.5 w-2.5 rotate-45 rounded-[2px] border border-[#2d1e10]"
                        style={{
                          backgroundColor: idx < currentStacks ? surface.ink : 'rgba(255,244,220,0.16)',
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="my-4 flex flex-col items-center">
                  <div
                    className="relative flex h-24 w-24 items-center justify-center rounded-2xl border-2 transition-transform duration-200 group-hover:scale-105"
                    style={{
                      backgroundColor: surface.crestBg,
                      borderColor: surface.border,
                      boxShadow: `inset 0 0 16px rgba(255, 224, 150, 0.14), 0 8px 18px rgba(12, 8, 12, 0.45)`,
                    }}
                  >
                    <AugmentInkArt augmentId={aug.id} className="h-16 w-16" />
                  </div>

                  <h3 className="mt-4 font-brush text-2xl 2xl:text-3xl font-bold tracking-wider text-[#fcf3e0] group-hover:text-white">
                    {aug.name}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#e0d6c2]">
                    {aug.summary}
                  </p>
                  {synergyStacks >= 1 && archetypeMeta && (
                    <p
                      className="mt-1.5 text-[11px] font-semibold tracking-wider tabular-nums"
                      style={{ color: archetypeMeta.color }}
                    >
                      {language === 'en'
                        ? `Resonance ×${synergyStacks}`
                        : `同源共鸣 ×${synergyStacks}`}
                    </p>
                  )}
                </div>

                <div
                  className="rounded-xl border py-2 font-display text-xs font-bold tracking-[0.22em] transition-colors group-hover:brightness-110"
                  style={{
                    borderColor: `${surface.border}66`,
                    backgroundColor: 'rgba(255, 244, 218, 0.08)',
                    color: surface.ink,
                  }}
                >
                  {t(language, 'inscribeAction')}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface HeroSelectModalProps {
  selectedHero: HeroId;
  selectedMode: GameMode;
  selectedCalamity: number;
  language?: AppLanguage;
  onSelectHero: (id: HeroId) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectCalamity: (level: number) => void;
  onConfirm: (id: HeroId, mode: GameMode, calamityLevel: number) => void;
  onClose: () => void;
}

const StatPips: React.FC<{ label: string; value: number; max: number; color: string }> = ({
  label,
  value,
  max,
  color,
}) => (
  <div className="flex items-center justify-between gap-4">
    <span className="text-xs font-semibold tracking-[0.14em] text-[#593d22]">{label}</span>
    <div className="flex items-center gap-1.5">
      {Array.from({ length: max }).map((_, idx) => (
        <span
          key={idx}
          className="h-2.5 w-5 rounded-full border border-[#5e3d1d]/55 transition-colors"
          style={{
            backgroundColor: idx < value ? color : '#d9c59d',
            boxShadow: idx < value ? `0 0 6px ${color}66` : undefined,
          }}
        />
      ))}
    </div>
  </div>
);

export const HeroSelectModal: React.FC<HeroSelectModalProps> = ({
  selectedHero,
  selectedMode,
  selectedCalamity,
  language = 'zh',
  onSelectHero,
  onSelectMode,
  onSelectCalamity,
  onConfirm,
  onClose,
}) => {
  const [failedPortraits, setFailedPortraits] = useState<Record<string, boolean>>({});
  const [showOtherTrials, setShowOtherTrials] = useState(selectedMode !== 'expedition');
  const activeHero = HERO_CATALOG.find((h) => h.id === selectedHero) ?? HERO_CATALOG[0];
  const activeHeroDisplay = getHeroDisplay(activeHero.id, language);
  const activeLore = getHeroStoryProfile(activeHero.id, language);
  const activePortrait = HERO_PORTRAITS[activeHero.id];
  const activeImgFailed = failedPortraits[activeHero.id];
  const calamityConfig = getCalamityConfig(selectedCalamity);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') {
        const picked = HERO_CATALOG[Number(e.code.slice(-1)) - 1];
        if (picked) {
          e.preventDefault();
          onSelectHero(picked.id);
        }
        return;
      }
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        e.preventDefault();
        const idx = HERO_CATALOG.findIndex((h) => h.id === selectedHero);
        const delta = e.code === 'ArrowDown' ? 1 : -1;
        const next = HERO_CATALOG[(Math.max(0, idx) + delta + HERO_CATALOG.length) % HERO_CATALOG.length];
        if (next) onSelectHero(next.id);
        return;
      }
      if (e.code === 'Enter') {
        const tag = (document.activeElement as HTMLElement | null)?.tagName;
        if (tag !== 'BUTTON') {
          e.preventDefault();
          onConfirm(selectedHero, selectedMode, selectedCalamity);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedHero, selectedMode, selectedCalamity, onSelectHero, onConfirm]);

  const MODE_OPTIONS: Array<{ id: GameMode; label: string; hint: string }> = [
    { id: 'expedition', label: t(language, 'modeExpedition'), hint: t(language, 'modeExpeditionHint') },
    { id: 'siege', label: t(language, 'modeSiege'), hint: t(language, 'modeSiegeHint') },
    { id: 'tetris', label: t(language, 'modeTetris'), hint: t(language, 'modeTetrisHint') },
  ];

  const agilityPips = activeHero.moveSpeedScale >= 1.15 ? 5 : activeHero.moveSpeedScale >= 1.0 ? 4 : 3;
  const chargePips = activeHero.chargeSpeedScale >= 1.4 ? 5 : activeHero.chargeSpeedScale >= 1.1 ? 4 : 3;

  return (
    <div
      data-testid="hero-select-modal"
      className="fixed inset-0 z-30 overflow-y-auto bg-[#1b1724] select-none"
    >
      <img
        src={titleKeyArt}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-30"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background: `radial-gradient(circle at 38% 48%, ${activeHero.accent}2e 0%, rgba(28, 22, 34, 0.84) 55%, rgba(20, 15, 22, 0.94) 100%)`,
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hero-select-title"
        className="modal-ink-enter relative z-10 mx-auto flex min-h-full w-full max-w-7xl 2xl:max-w-[1440px] flex-col justify-between px-6 py-6 sm:px-12 sm:py-8"
      >
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onClose}
            className="ink-btn-secondary px-4 py-2 text-xs font-bold tracking-[0.16em] whitespace-nowrap"
          >
            {t(language, 'backToTitle')}
          </button>

          <h2 id="hero-select-title" className="font-brush text-4xl 2xl:text-5xl tracking-[0.22em] text-[#fbf1dc]">
            {t(language, 'heroSelectTitle')}
          </h2>

          <div className="w-24 hidden sm:block" aria-hidden="true" />
        </div>

        {/* Center War Council: Focused Champion Shrine + Streamlined Expedition Launch Column */}
        <div className="my-auto grid grid-cols-1 items-center gap-8 py-6 lg:grid-cols-12">
          <div className="lg:col-span-7 flex flex-col sm:flex-row items-stretch gap-6">
            {/* Rounded Bronze-Framed Portrait Shrine */}
            <div
              className="relative h-[380px] 2xl:h-[440px] w-[264px] 2xl:w-[296px] shrink-0 self-center overflow-hidden rounded-[22px] border-[3px] bg-[#2a2230]"
              style={{
                borderColor: activeHero.accent,
                boxShadow: `0 18px 36px rgba(12, 8, 16, 0.65), inset 0 0 0 2px rgba(255, 238, 200, 0.25)`,
              }}
            >
              {activePortrait && !activeImgFailed ? (
                <img
                  src={activePortrait}
                  alt={activeHero.name}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedPortraits((prev) => ({ ...prev, [activeHero.id]: true }))
                  }
                  className={`h-full w-full object-cover object-top ${
                    activeHero.id === 'duelist' ? 'scale-[1.16]' : 'scale-[1.06]'
                  }`}
                />
              ) : (
                <div
                  className="flex h-full w-full items-center justify-center font-brush text-5xl text-[#f5dfb2]"
                  style={{ background: `radial-gradient(circle, ${activeHero.accent}44, #282032 75%)` }}
                >
                  {activeHero.name.slice(0, 1)}
                </div>
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: 'linear-gradient(180deg, transparent 54%, rgba(28, 20, 26, 0.94) 100%)',
                }}
              />
              <div className="absolute right-4 bottom-4 left-4">
                <div className="text-xs font-bold tracking-[0.2em]" style={{ color: activeHero.accent }}>
                  {activeHeroDisplay.title}
                </div>
                <div className="font-brush text-3xl tracking-wider text-[#fbf2df]">
                  {activeHeroDisplay.name}
                </div>
                <div className="mt-1 text-[11px] text-[#ded1ba] line-clamp-2">{activeLore.oath}</div>
              </div>
            </div>

            {/* Pure Champion Dossier Parchment Folio (Trait, Lore, Tactical Reach & Attributes) */}
            <div className="parchment-folio flex flex-1 min-w-[270px] flex-col justify-between gap-3.5 rounded-[20px] p-5 sm:p-6 text-left">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold tracking-[0.2em] text-[#85261c]">
                    {t(language, 'signatureTrait')}
                  </span>
                  <span className="text-[11px] font-semibold text-[#684a2a]">{activeLore.origin}</span>
                </div>
                <h3 className="mt-1.5 font-display text-2xl 2xl:text-3xl font-bold tracking-wider text-[#221308]">
                  {activeHeroDisplay.traitName}
                </h3>
                <p className="mt-2 text-xs sm:text-sm font-medium leading-relaxed text-[#422a15]">
                  {activeHeroDisplay.traitSummary}
                </p>
                <p className="mt-3 border-t border-[#8a663b]/30 pt-3 text-xs leading-relaxed text-[#5c3e23]">
                  {activeLore.chronicle}
                </p>
                <div className="mt-3 rounded-xl border border-[#8a663b]/35 bg-[#e6d1aa]/70 px-3.5 py-2.5 text-xs">
                  <div className="font-bold tracking-wider text-[#7c261c]">
                    {t(language, 'heroDomainLabel')} · {activeHeroDisplay.domainLabel}
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-[#4a2e14]">
                    {activeHeroDisplay.signatureLabel}
                  </div>
                </div>
              </div>

              <div className="parchment-subcard space-y-2.5 p-4">
                <StatPips label={t(language, 'statVitality')} value={activeHero.startingLives} max={6} color="#c23f39" />
                <StatPips label={t(language, 'statAgility')} value={agilityPips} max={5} color="#2d7d57" />
                <StatPips label={t(language, 'statCharge')} value={chargePips} max={5} color="#bf7d22" />
              </div>
            </div>
          </div>

          {/* Right 5 Cols: 3 Champion Medallions + Compact Expedition Setup & Embark Crest */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <span className="text-xs font-bold tracking-[0.26em] text-[#e5cfa3]">
              {t(language, 'chooseHeroHeading')}
            </span>

            {HERO_CATALOG.map((hero, heroIdx) => {
              const isSelected = hero.id === selectedHero;
              const portraitSrc = HERO_PORTRAITS[hero.id];
              const imgFailed = failedPortraits[hero.id];
              const heroDisplay = getHeroDisplay(hero.id, language);
              const lore = getHeroStoryProfile(hero.id, language);
              return (
                <button
                  key={hero.id}
                  type="button"
                  data-hero-id={hero.id}
                  aria-pressed={isSelected}
                  onClick={() => onSelectHero(hero.id)}
                  style={{
                    borderColor: isSelected ? hero.accent : 'rgba(196, 152, 88, 0.36)',
                    background: isSelected
                      ? 'linear-gradient(155deg, rgba(64, 52, 74, 0.96) 0%, rgba(42, 34, 48, 0.96) 100%)'
                      : 'linear-gradient(155deg, rgba(44, 48, 68, 0.88) 0%, rgba(30, 34, 48, 0.92) 100%)',
                  }}
                  className={`flex items-center gap-3.5 rounded-2xl border-2 p-2.5 text-left transition-all duration-150 ${
                    isSelected
                      ? '-translate-x-1.5 shadow-[0_12px_24px_rgba(12,8,18,0.55)]'
                      : 'hover:-translate-x-1 hover:brightness-110'
                  }`}
                >
                  <div className="relative h-15 w-15 shrink-0 overflow-hidden rounded-xl border-2 border-[#c89648]/65 bg-[#2a2334]">
                    {portraitSrc && !imgFailed ? (
                      <img
                        src={portraitSrc}
                        alt={heroDisplay.name}
                        referrerPolicy="no-referrer"
                        className={`h-full w-full object-cover object-top ${
                          hero.id === 'duelist' ? 'scale-[1.18]' : 'scale-[1.08]'
                        }`}
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <span className="font-brush text-2xl text-[#fcf2de]">{heroDisplay.name}</span>
                        <kbd className="rounded border border-[#e5c176]/35 bg-[#1b1f2e] px-1.5 py-0.5 font-mono text-[10px] text-[#d4b678]">
                          {heroIdx + 1}
                        </kbd>
                      </span>
                      <span className="text-xs font-bold" style={{ color: hero.accent }}>
                        {heroDisplay.title}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-[#e6d6b8] truncate">
                      {heroDisplay.traitName} · {lore.epithet}
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Streamlined Calamity Dial & Optional Endless Trials */}
            <div className="ink-card space-y-2.5 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-[0.14em] text-[#e5cfa3]">
                  {t(language, 'calamityLabel')} · <span className="text-[#f2bc6b]">{calamityConfig.name}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowOtherTrials((v) => !v)}
                  className="text-[11px] font-semibold text-[#b8c4d9] underline-offset-4 hover:text-[#f7e2b6] hover:underline"
                >
                  {showOtherTrials
                    ? (selectedMode === 'expedition' ? t(language, 'modeExpedition') : MODE_OPTIONS.find((m) => m.id === selectedMode)?.label)
                    : `${t(language, 'otherTrialsToggle')} ▾`}
                </button>
              </div>

              <div className="grid grid-cols-6 gap-1.5">
                {CALAMITY_TIERS.map((tier) => {
                  const active = selectedCalamity === tier.level;
                  return (
                    <button
                      key={tier.level}
                      type="button"
                      data-calamity-level={tier.level}
                      onClick={() => onSelectCalamity(tier.level)}
                      className={`rounded-lg border py-1 text-[11px] font-bold tabular-nums transition-all ${
                        active
                          ? 'border-[#e8b45c] bg-[#6e241d] text-[#fff1d6] shadow-sm'
                          : 'border-[#6b5336]/60 bg-[#252c40] text-[#c7c0b0] hover:border-[#c89648]'
                      }`}
                    >
                      {tier.badge}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] leading-snug text-[#c8c0b0]">{calamityConfig.summary}</p>

              {showOtherTrials && (
                <div className="grid grid-cols-3 gap-1.5 border-t border-[#c89648]/25 pt-2.5">
                  {MODE_OPTIONS.map((modeOpt) => {
                    const active = selectedMode === modeOpt.id;
                    return (
                      <button
                        key={modeOpt.id}
                        type="button"
                        data-mode-option={modeOpt.id}
                        onClick={() => onSelectMode(modeOpt.id)}
                        className={`whitespace-nowrap rounded-lg border px-2 py-1 text-[11px] font-bold tracking-wider transition-all ${
                          active
                            ? 'border-[#e8b45c] bg-[#8b2922] text-[#fff2dc]'
                            : 'border-[#5a4a3a] bg-[#21273a] text-[#cfc7b6] hover:border-[#c89648]'
                        }`}
                      >
                        {modeOpt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              data-confirm-hero="true"
              onClick={() => onConfirm(selectedHero, selectedMode, selectedCalamity)}
              className="ink-crest-cta mt-1 w-full py-3.5 font-brush text-2xl 2xl:text-3xl tracking-[0.26em]"
            >
              {selectedMode === 'expedition'
                ? t(language, 'embarkExpedition')
                : selectedMode === 'siege'
                  ? t(language, 'embarkSiege')
                  : t(language, 'embarkTetris')}
            </button>
          </div>
        </div>

        <div className="text-center text-xs tracking-[0.2em] text-[#cfc2ab]">
          {t(language, 'heroSelectFooter')}
        </div>
      </div>
    </div>
  );
};

interface ArmoryModalProps {
  meta: MetaState;
  language?: AppLanguage;
  onUpgrade: (id: MetaUpgradeId) => void;
  onClose: () => void;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({ meta, language = 'zh', onUpgrade, onClose }) => {
  const [bgError, setBgError] = useState(false);

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-[#211812] select-none">
      {!bgError && (
        <img
          src={mapTableWood}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setBgError(true)}
          className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-75"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 28%, rgba(226, 152, 64, 0.22) 0%, rgba(34, 23, 16, 0.84) 64%, rgba(22, 15, 11, 0.94) 100%)',
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="armory-title"
        className="modal-ink-enter relative z-10 mx-auto flex min-h-full w-full max-w-5xl 2xl:max-w-6xl flex-col justify-between px-6 py-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={onClose}
            className="ink-btn-secondary px-4 py-2 text-xs font-bold tracking-[0.16em]"
          >
            {t(language, 'backBtn')}
          </button>

          <h2 id="armory-title" className="font-brush text-4xl 2xl:text-5xl tracking-[0.22em] text-[#fbf1dc]">
            {t(language, 'armoryTitle')}
          </h2>

          <div className="parchment-subcard flex items-center gap-2 rounded-xl px-4 py-2 text-xs tabular-nums">
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
              <polygon
                points="10,1 14,7 19,10 14,13 10,19 6,13 1,10 6,7"
                fill="#ebb85c"
                stroke="#3d240b"
                strokeWidth="1.6"
              />
            </svg>
            <span className="font-semibold text-[#664624]">{t(language, 'shardsAvailable')}</span>
            <span data-testid="armory-shards" className="text-base font-black text-[#8f291d]">
              {meta.shards.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="parchment-folio my-auto rounded-[22px] p-5 sm:p-7">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {META_UPGRADE_CATALOG.map((def) => {
              const level = meta.upgrades[def.id] ?? 0;
              const maxed = level >= def.maxLevel;
              const cost = getUpgradeCost(def, level);
              const canAfford = !maxed && meta.shards >= cost;

              return (
                <div key={def.id} className="parchment-subcard flex flex-col justify-between rounded-2xl p-4 sm:p-5">
                  <div>
                    <div className="flex items-start gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-[#6a4722] bg-[#36261a]">
                        <ArmoryUpgradeIcon id={def.id} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="font-display text-lg font-bold tracking-wide text-[#241408]">
                            {def.name}
                          </h3>
                          <span className="text-xs font-black text-[#8c271d] tabular-nums">
                            Lv {level}/{def.maxLevel}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#5c4024]">{def.description}</p>
                      </div>
                    </div>

                    <p className="mt-3 rounded-lg bg-[#e6d2aa]/70 px-2.5 py-1.5 text-xs font-semibold text-[#472e17]">
                      {def.bonusPerLevelLabel}
                    </p>

                    <div className="mt-3 flex gap-1.5" aria-hidden="true">
                      {Array.from({ length: def.maxLevel }).map((_, i) => (
                        <div
                          key={i}
                          className={`h-2.5 flex-1 rounded-full border border-[#5e3d1c]/55 ${
                            i < level ? 'bg-gradient-to-r from-[#d48e32] to-[#ebc166]' : 'bg-[#d4c09a]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford}
                    data-upgrade-id={def.id}
                    onClick={() => onUpgrade(def.id)}
                    className={`mt-4 w-full rounded-xl py-2.5 text-xs font-bold tracking-[0.16em] tabular-nums ${
                      maxed
                        ? 'border border-[#8c6b42]/45 bg-[#dfd0af] text-[#6d5438] cursor-default'
                        : canAfford
                          ? 'ink-btn-primary'
                          : 'border border-[#8c6b42]/40 bg-[#dfd0af]/75 text-[#8a7052] cursor-not-allowed'
                    }`}
                  >
                    {maxed ? t(language, 'forgeMaxed') : `${t(language, 'forgeAction')} · ${cost} ${t(language, 'historyShards')}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="ink-btn-secondary px-8 py-2.5 font-display text-sm font-bold tracking-[0.2em]"
          >
            {t(language, 'leaveArmory')}
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  hud: HudSnapshot;
  leaderboard: LeaderboardEntry[];
  language?: AppLanguage;
  onSaveScore: (name: string) => LeaderboardEntry | null;
  onOpenArmory: () => void;
  onPlayAgain: () => void;
  onQuitToTitle: () => void;
}

const RANK_COLOR: Record<HudSnapshot['runRank'], string> = {
  S: '#f0c465',
  A: '#b494ef',
  B: '#7cb4e8',
  C: '#d6cdb9',
};

export const GameOverModal: React.FC<GameOverModalProps> = ({
  hud,
  leaderboard,
  language = 'zh',
  onSaveScore,
  onOpenArmory,
  onPlayAgain,
  onQuitToTitle,
}) => {
  const [playerName, setPlayerName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [savedEntryId, setSavedEntryId] = useState<string | null>(null);
  const isVictory = hud.outcome === 'victory' || hud.phase === 'victory';
  const rankColor = RANK_COLOR[hud.runRank] ?? RANK_COLOR.C;
  const rankLabel =
    hud.runRank === 'S'
      ? t(language, 'rankLegend')
      : hud.runRank === 'A'
        ? t(language, 'rankElite')
        : hud.runRank === 'B'
          ? t(language, 'rankStalwart')
          : t(language, 'rankInitiate');

  const epilogue = buildEpilogueChronicle(hud, language);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerName.trim()) {
      setErrorMsg(t(language, 'errHandleLen'));
      return;
    }
    const saved = onSaveScore(playerName);
    if (!saved) {
      setErrorMsg(t(language, 'errHandleInvalid'));
      return;
    }
    setErrorMsg('');
    setSavedEntryId(saved.id);
  };

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-[#1b151e]/88 p-5 sm:p-8 select-none">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background: isVictory
            ? 'radial-gradient(ellipse at 50% 24%, rgba(224, 173, 93, 0.26) 0%, rgba(28, 22, 34, 0.92) 66%)'
            : 'radial-gradient(ellipse at 50% 24%, rgba(186, 72, 66, 0.24) 0%, rgba(26, 20, 28, 0.92) 66%)',
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-title"
        className="modal-ink-enter ink-panel relative z-10 mx-auto my-auto flex w-full max-w-3xl 2xl:max-w-4xl flex-col justify-center rounded-[24px] p-6 sm:p-8"
      >
        <div className="flex flex-col items-center text-center">
          <div className="relative flex items-center justify-center">
            <div
              data-testid="run-rank-seal"
              className="relative flex h-22 w-22 flex-col items-center justify-center rounded-2xl border-2 bg-[#2a2234]"
              style={{
                borderColor: rankColor,
                boxShadow: `0 10px 24px rgba(12, 8, 16, 0.55), inset 0 0 18px ${rankColor}26`,
              }}
            >
              <span className="font-brush text-4xl leading-none" style={{ color: rankColor }}>
                {hud.runRank}
              </span>
              <span className="mt-0.5 text-[10px] font-bold tracking-widest text-[#e2d9c8]">
                {rankLabel}
              </span>
            </div>
          </div>

          <h2
            id="gameover-title"
            className={`mt-4 font-brush text-4xl 2xl:text-5xl tracking-[0.22em] ${
              isVictory ? 'text-[#f6cf7c]' : 'text-[#ef8982]'
            }`}
          >
            {isVictory ? t(language, 'victoryTitle') : t(language, 'defeatTitle')}
          </h2>
          <p className="mt-1 text-xs sm:text-sm tracking-wider text-[#d4c7b0]">
            {hud.regionName} · {formatFloorLabel(language, hud.stage)} · +{hud.shardsEarned} {t(language, 'historyShards')}
          </p>
        </div>

        {/* Epilogue Chronicle Parchment Box */}
        <div className="parchment-folio mt-5 rounded-2xl p-4 sm:p-5 text-left">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#7a542d]/35 pb-2">
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#221308]">
                {epilogue.title}
              </h3>
              <div className="text-[11px] font-semibold text-[#704f2c]">{epilogue.subtitle}</div>
            </div>
            <span className="rounded-lg border border-[#7c221b]/60 bg-[#8d2820] px-2.5 py-0.5 font-brush text-xs text-[#fff3de]">
              {epilogue.sealText}
            </span>
          </div>
          <div className="mt-2.5 space-y-1.5 text-xs sm:text-[13px] leading-relaxed text-[#382311]">
            {epilogue.paragraphs.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        </div>

        {/* 4 Carved Combat Plaques */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="ink-card p-3 text-center">
            <div className="text-[11px] text-[#cbbca4]">{t(language, 'statScore')}</div>
            <div className="mt-1 text-lg font-bold text-[#fbf3e1] tabular-nums">{hud.score.toLocaleString()}</div>
          </div>
          <div className="ink-card p-3 text-center">
            <div className="text-[11px] text-[#cbbca4]">{t(language, 'statShardConvert')}</div>
            <div className="mt-1 text-lg font-bold text-[#f2c468] tabular-nums">+{hud.scoreBonusShards}</div>
          </div>
          <div className="ink-card p-3 text-center">
            <div className="text-[11px] text-[#cbbca4]">{t(language, 'statMaxCombo')}</div>
            <div className="mt-1 text-lg font-bold text-[#e2e7f0] tabular-nums">{hud.maxCombo}x</div>
          </div>
          <div className="ink-card p-3 text-center">
            <div className="text-[11px] text-[#cbbca4]">{t(language, 'statParries')}</div>
            <div className="mt-1 text-lg font-bold text-[#e2e7f0] tabular-nums">{hud.parriesCount}</div>
          </div>
        </div>

        {/* Inscription Ledger Input */}
        {!savedEntryId ? (
          <form onSubmit={handleSubmit} className="mt-5">
            <div className="flex gap-2.5">
              <input
                id="arcade-handle"
                type="text"
                maxLength={12}
                value={playerName}
                onChange={(e) => {
                  setPlayerName(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder={t(language, 'saveRecordPlaceholder')}
                aria-label={t(language, 'saveRecordPlaceholder')}
                className="flex-1 rounded-xl border-2 border-[#7e5b32]/65 bg-[#252c42] px-4 py-2.5 text-sm text-[#f7efe0] placeholder:text-[#969fb5] focus:border-[#ecc06d] focus:outline-none"
              />
              <button
                type="submit"
                className="ink-btn-primary whitespace-nowrap shrink-0 px-5 py-2.5 text-sm font-bold tracking-wider"
              >
                {t(language, 'saveRecordAction')}
              </button>
            </div>
            {errorMsg && <p className="mt-1.5 text-xs text-[#f2958e]">{errorMsg}</p>}
          </form>
        ) : (
          <div className="mt-5 rounded-xl border border-[#68ba93]/60 bg-[#1e382e] px-4 py-2.5 text-center text-xs font-semibold text-[#b8f0d3]">
            {t(language, 'saveRecordDone')}
          </div>
        )}

        <div className="mt-4 space-y-1.5">
          {leaderboard.slice(0, 5).map((entry, index) => {
            const isCurrent = entry.id === savedEntryId;
            return (
              <div
                key={entry.id}
                className={`flex items-center justify-between rounded-xl border px-4 py-2 text-xs ${
                  isCurrent
                    ? 'border-[#e8b658] bg-[#423222] text-[#fce2a4] font-bold'
                    : 'border-[#5a4a3a]/55 bg-[#262d42]/90 text-[#ded6c6]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-5 font-display font-bold text-[#ecc06d] tabular-nums">#{index + 1}</span>
                  <span>{entry.name}</span>
                </div>
                <div className="flex items-center gap-5 tabular-nums">
                  <span className="text-[#b8bece]">{formatFloorLabel(language, entry.stage)}</span>
                  <span className="font-bold text-[#fbf2de]">{entry.score.toLocaleString()}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="ink-crest-cta flex-1 min-w-[160px] py-3 font-brush text-xl tracking-[0.22em]"
          >
            {t(language, 'playAgain')}
          </button>
          <button
            type="button"
            onClick={onOpenArmory}
            className="ink-btn-secondary px-6 py-3 text-sm font-bold tracking-wider text-[#f3ca78] hover:text-white"
          >
            {t(language, 'armoryTitle')}
          </button>
          <button
            type="button"
            onClick={onQuitToTitle}
            className="ink-btn-secondary px-6 py-3 text-sm tracking-wider text-[#d8d0c0] hover:text-white"
          >
            {t(language, 'quitToTitle')}
          </button>
        </div>
      </div>
    </div>
  );
};

interface LeaderboardModalProps {
  entries: LeaderboardEntry[];
  history?: RunHistoryEntry[];
  language?: AppLanguage;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  entries,
  history = [],
  language = 'zh',
  onClose,
}) => {
  const [bgError, setBgError] = useState(false);
  const [activeTab, setActiveTab] = useState<'board' | 'history'>('board');

  const resolveModeShort = (mode: GameMode) => {
    if (mode === 'siege') return t(language, 'modeSiege');
    if (mode === 'tetris') return t(language, 'modeTetris');
    return t(language, 'modeExpedition');
  };

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-[#211812] select-none">
      {!bgError && (
        <img
          src={mapTableWood}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setBgError(true)}
          className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-70"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 25%, rgba(219, 160, 74, 0.2) 0%, rgba(26, 20, 18, 0.88) 70%)',
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="leaderboard-title"
        className="modal-ink-enter relative z-10 mx-auto flex min-h-full w-full max-w-3xl 2xl:max-w-4xl flex-col justify-between px-6 py-8"
      >
        <div>
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={onClose}
              className="ink-btn-secondary px-4 py-2 text-xs font-bold tracking-[0.16em]"
            >
              {t(language, 'backBtn')}
            </button>

            <h2 id="leaderboard-title" className="font-brush text-4xl 2xl:text-5xl tracking-[0.22em] text-[#fbf1dc]">
              {t(language, 'leaderboardTitle')}
            </h2>

            <div className="w-20" aria-hidden="true" />
          </div>

          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              data-leaderboard-tab="board"
              onClick={() => setActiveTab('board')}
              className={`rounded-xl border px-5 py-2 text-xs font-bold tracking-[0.16em] transition-colors ${
                activeTab === 'board'
                  ? 'border-[#ecc06d] bg-[#6b2019] text-[#fff2db]'
                  : 'border-[#7c5d37]/60 bg-[#2a221c]/85 text-[#d4c5ab] hover:text-white'
              }`}
            >
              {t(language, 'tabLeaderboard')}
            </button>
            <button
              type="button"
              data-leaderboard-tab="history"
              onClick={() => setActiveTab('history')}
              className={`rounded-xl border px-5 py-2 text-xs font-bold tracking-[0.16em] transition-colors ${
                activeTab === 'history'
                  ? 'border-[#ecc06d] bg-[#6b2019] text-[#fff2db]'
                  : 'border-[#7c5d37]/60 bg-[#2a221c]/85 text-[#d4c5ab] hover:text-white'
              }`}
            >
              {t(language, 'tabRunHistory')} ({history.length})
            </button>
          </div>
        </div>

        <div className="parchment-folio my-auto rounded-[22px] p-5 sm:p-6">
          {activeTab === 'board' ? (
            <div className="space-y-2.5">
              {entries.map((entry, idx) => {
                const badgeBg =
                  idx === 0
                    ? 'from-[#edc066] to-[#be812a] text-[#261406] border-[#613b0f]'
                    : idx === 1
                      ? 'from-[#dfe3eb] to-[#9ea7b8] text-[#1c2330] border-[#4f5869]'
                      : idx === 2
                        ? 'from-[#d89362] to-[#9b5b33] text-[#241106] border-[#593016]'
                        : 'from-[#e6d3ad] to-[#cbb283] text-[#4c3721] border-[#785a36]';
                return (
                  <div
                    key={entry.id}
                    className="parchment-subcard flex items-center justify-between rounded-xl px-5 py-3 text-sm"
                  >
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-full border bg-gradient-to-b text-xs font-black tabular-nums ${badgeBg}`}
                      >
                        {idx + 1}
                      </span>
                      <span className="font-display font-bold tracking-wide text-[#241509]">
                        {entry.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-6 tabular-nums">
                      <span className="text-xs font-semibold text-[#6c4f2f]">
                        {formatFloorLabel(language, entry.stage)}
                      </span>
                      <span className="font-black text-base text-[#8a241b]">
                        {entry.score.toLocaleString()}
                      </span>
                      <span className="hidden sm:inline text-xs text-[#7c6142]">{entry.date}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div data-testid="run-history-list" className="space-y-2.5">
              {history.length === 0 ? (
                <div className="parchment-subcard px-6 py-12 text-center text-sm text-[#664b2e]">
                  {t(language, 'historyEmpty')}
                </div>
              ) : (
                history.map((run) => {
                  const heroDef = HERO_MAP[run.heroId];
                  const cal = getCalamityConfig(run.calamityLevel);
                  const isVictory = run.outcome === 'victory';
                  return (
                    <div
                      key={run.id}
                      className="parchment-subcard flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-bold tracking-wider ${
                            isVictory
                              ? 'border-[#1d5437] bg-[#2a6b48] text-[#eefcf4]'
                              : 'border-[#631c17] bg-[#8f2922] text-[#fff1ed]'
                          }`}
                        >
                          {isVictory ? t(language, 'historyVictory') : t(language, 'historyDefeat')}
                        </span>
                        <div>
                          <div className="flex items-center gap-2 font-bold text-[#241509]">
                            <span>{heroDef.name}</span>
                            <span className="text-[#694c2e]">· {resolveModeShort(run.mode)}</span>
                            {cal.level > 0 && (
                              <span className="text-[10px] font-bold text-[#8a261c]">
                                {cal.badge}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#755838]">{run.date}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 tabular-nums">
                        <span className="font-semibold text-[#5e4124]">{formatFloorLabel(language, run.stage)}</span>
                        <span className="font-black text-sm text-[#8a241b]">{run.score.toLocaleString()}</span>
                        <span className="hidden sm:inline text-[#4c3a25]">
                          {t(language, 'statMaxCombo')} {run.maxCombo}x
                        </span>
                        <span className="hidden sm:inline text-[#4c3a25]">
                          {t(language, 'statParries')} {run.parriesCount}
                        </span>
                        <span className="font-bold text-[#7c4d14]">
                          +{run.shardsEarned} {t(language, 'historyShards')}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="ink-btn-secondary px-8 py-2.5 font-display text-sm font-bold tracking-[0.2em]"
          >
            {t(language, 'backBtn')}
          </button>
        </div>
      </div>
    </div>
  );
};
