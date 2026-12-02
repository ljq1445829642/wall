import React, { useState } from 'react';
import heroArcanistPortrait from '../assets/images/hero_arcanist_crest_1796097758151.jpg';
import heroDuelistPortrait from '../assets/images/hero_duelist_crest_1796097757571.jpg';
import heroVanguardPortrait from '../assets/images/hero_vanguard_crest_1796097756972.jpg';
import mapTableWood from '../assets/images/map_table_wood_1796103256974.jpg';
import titleKeyArt from '../assets/images/title_key_art_1796103256287.jpg';
import { HERO_CATALOG } from '../game/heroes';
import { getUpgradeCost, META_UPGRADE_CATALOG } from '../game/meta';
import { RARITY_META } from '../game/roguelike';
import {
  AugmentId,
  AugmentRarity,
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

const AugmentRuneGlyph: React.FC<{ rarity: AugmentRarity; color: string }> = ({ rarity, color }) => {
  if (rarity === 'red') {
    return (
      <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
        <polygon points="24,4 30,17 44,24 30,31 24,44 18,31 4,24 18,17" fill={color} stroke="#07080c" strokeWidth="2.4" strokeLinejoin="round" />
        <circle cx="24" cy="24" r="6" fill="#fff0d1" stroke="#07080c" strokeWidth="1.8" />
      </svg>
    );
  }
  if (rarity === 'blue') {
    return (
      <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
        <polygon points="24,5 39,16 34,39 14,39 9,16" fill="#172438" stroke={color} strokeWidth="2.2" />
        <polygon points="24,12 31,24 24,36 17,24" fill={color} stroke="#07080c" strokeWidth="1.8" />
      </svg>
    );
  }
  if (rarity === 'green') {
    return (
      <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
        <circle cx="24" cy="24" r="16" fill="#13251e" stroke={color} strokeWidth="2" strokeDasharray="5 3" />
        <path d="M24 10 C31 18, 31 29, 24 38 C17 29, 17 18, 24 10 Z" fill={color} stroke="#07080c" strokeWidth="2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
      <rect x="13" y="13" width="22" height="22" transform="rotate(45 24 24)" fill="#1d202b" stroke={color} strokeWidth="2" />
      <circle cx="24" cy="24" r="4.5" fill={color} stroke="#07080c" strokeWidth="1.6" />
    </svg>
  );
};

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onQuitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onOpenSettings,
  onRestart,
  onQuitToTitle,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#06070b]/84 p-4 select-none">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="modal-ink-enter flex w-full max-w-sm flex-col items-center text-center"
      >
        <svg viewBox="0 0 240 24" className="w-48 h-auto mb-2" aria-hidden="true">
          <path d="M8 12 H96 M144 12 H232" stroke="#cf9642" strokeWidth="1.5" opacity="0.7" />
          <polygon points="120,3 129,12 120,21 111,12" fill="#e8b45c" stroke="#07080c" strokeWidth="1.6" />
        </svg>

        <h2 id="pause-title" className="font-brush text-4xl tracking-[0.26em] text-[#f5eddc] drop-shadow-[0_3px_8px_rgba(0,0,0,0.95)]">
          战局暂歇
        </h2>
        <p className="mt-2 text-xs tracking-wider text-[#bfb5a2] tabular-nums">
          {hud.isTutorial ? '演武试炼' : `${hud.regionName} · 第 ${hud.stage} 层`} · 生命 {hud.lives}
        </p>

        <div className="mt-8 flex w-full max-w-[260px] flex-col gap-3">
          <div className="border-2 border-[#06070b] bg-[#06070b] p-[2px] shadow-[4px_5px_0_rgba(4,5,9,0.95)]">
            <button
              type="button"
              onClick={onResume}
              className="ink-crest-cta w-full py-3 font-brush text-xl tracking-[0.24em]"
            >
              继续征战
            </button>
          </div>

          <button
            type="button"
            data-open-settings="true"
            onClick={onOpenSettings}
            className="game-plaque w-full py-2.5 font-display text-sm font-bold tracking-[0.2em] text-[#f2ca77] transition-transform hover:-translate-y-0.5 hover:text-white"
          >
            游戏设置
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="game-plaque w-full py-2.5 font-display text-sm font-bold tracking-[0.2em] text-[#efe8d9] transition-transform hover:-translate-y-0.5 hover:text-white"
          >
            重开一局
          </button>

          <button
            type="button"
            onClick={onQuitToTitle}
            className="game-plaque w-full py-2.5 font-display text-sm tracking-[0.2em] text-[#a7acb8] transition-transform hover:-translate-y-0.5 hover:text-[#efe8d9]"
          >
            返回标题
          </button>
        </div>
      </div>
    </div>
  );
};

interface AugmentDraftModalProps {
  stage: number;
  choices: RoguelikeAugment[];
  activeAugments: Partial<Record<AugmentId, number>>;
  onSelect: (id: AugmentId) => void;
}

export const AugmentDraftModal: React.FC<AugmentDraftModalProps> = ({
  stage,
  choices,
  activeAugments,
  onSelect,
}) => {
  return (
    <div
      data-testid="augment-draft-modal"
      className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#06070b]/88 p-5 overflow-y-auto select-none"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="draft-title"
        className="modal-ink-enter flex w-full max-w-4xl flex-col items-center"
      >
        {/* Floating Altar Header Banner (no outer modal frame) */}
        <div className="flex flex-col items-center text-center">
          <span className="text-[11px] font-bold tracking-[0.34em] text-[#cf9642] tabular-nums">
            第 {stage} 层 · 星辰赐福
          </span>
          <h2 id="draft-title" className="mt-1 font-brush text-4xl tracking-[0.22em] text-[#f5eddc] drop-shadow-[0_3px_8px_rgba(0,0,0,0.95)]">
            择一秘术铭刻
          </h2>
          <svg viewBox="0 0 280 14" className="mt-2 w-60 h-auto" aria-hidden="true">
            <path d="M8 7 H124 M156 7 H272" stroke="#cf9642" strokeWidth="1.4" opacity="0.65" />
            <polygon points="140,1 146,7 140,13 134,7" fill="#e8b45c" stroke="#07080c" strokeWidth="1.2" />
          </svg>
        </div>

        {/* 3 Tall Fanned Tarot Rune Tablets */}
        <div className="mt-7 grid w-full grid-cols-1 gap-5 md:grid-cols-3">
          {choices.map((aug) => {
            const currentStacks = activeAugments[aug.id] ?? 0;
            const rarity = RARITY_META[aug.rarity];
            return (
              <button
                key={aug.id}
                type="button"
                data-augment-id={aug.id}
                data-rarity={aug.rarity}
                onClick={() => onSelect(aug.id)}
                style={{
                  backgroundColor: rarity.bg,
                  boxShadow: `inset 0 0 0 2px ${rarity.border}, 0 12px 24px rgba(0,0,0,0.85)`,
                }}
                className="game-tablet group relative flex min-h-[290px] flex-col justify-between border-2 border-[#06070b] p-6 text-center"
              >
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span
                    className="border border-black/60 px-2 py-0.5 tracking-wider"
                    style={{ color: rarity.color, backgroundColor: 'rgba(8,10,15,0.72)' }}
                  >
                    {rarity.label}
                  </span>
                  <div className="flex items-center gap-1" aria-label={`层数 ${currentStacks}/${aug.maxStacks}`}>
                    {Array.from({ length: aug.maxStacks }).map((_, idx) => (
                      <span
                        key={idx}
                        className="h-2 w-2 rotate-45 border border-[#07080c]"
                        style={{
                          backgroundColor: idx < currentStacks ? rarity.color : '#1b1f2c',
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="my-4 flex flex-col items-center">
                  <div
                    className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#07080c] bg-[#0d1018]"
                    style={{ boxShadow: `inset 0 0 0 1.5px ${rarity.color}88` }}
                  >
                    <AugmentRuneGlyph rarity={aug.rarity} color={rarity.color} />
                  </div>

                  <h3 className="mt-4 font-display text-xl font-bold tracking-wider text-[#f4ecdc] group-hover:text-white">
                    {aug.name}
                  </h3>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#c6c1b4]">
                    {aug.summary}
                  </p>
                </div>

                <div
                  className="border-t pt-3 font-display text-xs font-bold tracking-[0.22em]"
                  style={{ borderColor: `${rarity.border}44`, color: rarity.color }}
                >
                  铭刻此术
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
  onSelectHero: (id: HeroId) => void;
  onConfirm: (id: HeroId) => void;
  onClose: () => void;
}

const StatPips: React.FC<{ label: string; value: number; max: number; color: string }> = ({
  label,
  value,
  max,
  color,
}) => (
  <div className="flex items-center justify-between gap-4">
    <span className="text-xs tracking-[0.18em] text-[#b9b09d]">{label}</span>
    <div className="flex items-center gap-1.5">
      {Array.from({ length: max }).map((_, idx) => (
        <span
          key={idx}
          className="h-2.5 w-5 border border-[#07080c] transition-colors"
          style={{
            backgroundColor: idx < value ? color : '#181b26',
            boxShadow: idx < value ? `0 0 6px ${color}55` : undefined,
          }}
        />
      ))}
    </div>
  </div>
);

export const HeroSelectModal: React.FC<HeroSelectModalProps> = ({
  selectedHero,
  onSelectHero,
  onConfirm,
  onClose,
}) => {
  const [failedPortraits, setFailedPortraits] = useState<Record<string, boolean>>({});
  const activeHero = HERO_CATALOG.find((h) => h.id === selectedHero) ?? HERO_CATALOG[0];
  const activePortrait = HERO_PORTRAITS[activeHero.id];
  const activeImgFailed = failedPortraits[activeHero.id];

  const agilityPips = activeHero.moveSpeedScale >= 1.15 ? 5 : activeHero.moveSpeedScale >= 1.0 ? 4 : 3;
  const chargePips = activeHero.chargeSpeedScale >= 1.4 ? 5 : activeHero.chargeSpeedScale >= 1.1 ? 4 : 3;

  return (
    <div
      data-testid="hero-select-modal"
      className="fixed inset-0 z-30 overflow-y-auto bg-[#07080d] select-none"
    >
      {/* Full-Viewport Atmospheric Sanctuary Stage Backdrop */}
      <img
        src={titleKeyArt}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-24"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background: `radial-gradient(circle at 38% 50%, ${activeHero.accent}24 0%, rgba(8,10,16,0.88) 54%, rgba(5,6,10,0.98) 100%)`,
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hero-select-title"
        className="modal-ink-enter relative z-10 mx-auto flex min-h-full w-full max-w-6xl flex-col justify-between px-6 py-6 sm:px-10 sm:py-8"
      >
        {/* Top Floating Header — Return Stone Plaque + Monumental Title */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onClose}
            className="game-plaque px-4 py-2 text-xs font-bold tracking-[0.18em] text-[#d6cfc0] transition-transform hover:-translate-y-0.5 hover:text-white"
          >
            ← 返回标题
          </button>

          <div className="text-center">
            <h2 id="hero-select-title" className="font-brush text-3xl sm:text-4xl tracking-[0.26em] text-[#f4ecdc]">
              择将出征
            </h2>
          </div>

          <div className="w-24 hidden sm:block" aria-hidden="true" />
        </div>

        {/* Center Hero Stage: Left Spotlight Showcase + Right Roster Selector */}
        <div className="my-auto grid grid-cols-1 items-center gap-8 py-6 lg:grid-cols-12">
          {/* Left 7 Cols: Active Hero Illustrated Spotlight */}
          <div className="lg:col-span-7 flex flex-col sm:flex-row items-center gap-6">
            {/* Large Framed Portrait Shrine */}
            <div
              className="game-tablet relative h-[340px] w-[250px] shrink-0 overflow-hidden border-2 border-[#06070b] bg-[#0e1018]"
              style={{ boxShadow: `inset 0 0 0 2px ${activeHero.accent}, 8px 10px 0 rgba(4,5,9,0.94)` }}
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
                  className="flex h-full w-full items-center justify-center"
                  style={{ background: `radial-gradient(circle, ${activeHero.accent}33, #0b0d14 75%)` }}
                />
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: 'linear-gradient(180deg, transparent 58%, rgba(8,10,16,0.96) 100%)',
                }}
              />
              <div className="absolute right-4 bottom-3.5 left-4">
                <div className="text-[11px] font-bold tracking-[0.22em]" style={{ color: activeHero.accent }}>
                  {activeHero.title}
                </div>
                <div className="font-brush text-3xl tracking-wider text-[#f5eddc]">
                  {activeHero.name}
                </div>
              </div>
            </div>

            {/* Hero Lore, Signature Trait & Physical Notch Gauges */}
            <div className="flex flex-1 min-w-[260px] flex-col gap-5 text-left">
              <div>
                <span className="text-[11px] font-bold tracking-[0.24em]" style={{ color: activeHero.accent }}>
                  专属兵装秘技
                </span>
                <h3 className="mt-1 font-display text-2xl font-bold tracking-wider text-[#f3ecdc]">
                  {activeHero.traitName}
                </h3>
                <p className="mt-2.5 text-[13px] leading-relaxed text-[#c9c3b6]">
                  {activeHero.traitSummary}
                </p>
              </div>

              <div className="game-plaque space-y-2.5 p-4">
                <StatPips label="体魄生命" value={activeHero.startingLives} max={6} color="#d9605a" />
                <StatPips label="身法移速" value={agilityPips} max={5} color="#76c29d" />
                <StatPips label="蓄力破招" value={chargePips} max={5} color="#e8b45c" />
              </div>
            </div>
          </div>

          {/* Right 5 Cols: Portrait Medallion Switcher + Embark Blade CTA */}
          <div className="lg:col-span-5 flex flex-col gap-3.5">
            <span className="text-[11px] font-bold tracking-[0.28em] text-[#b4ab97]">
              点选出征英豪
            </span>

            {HERO_CATALOG.map((hero) => {
              const isSelected = hero.id === selectedHero;
              const portraitSrc = HERO_PORTRAITS[hero.id];
              const imgFailed = failedPortraits[hero.id];
              return (
                <button
                  key={hero.id}
                  type="button"
                  data-hero-id={hero.id}
                  aria-pressed={isSelected}
                  onClick={() => onSelectHero(hero.id)}
                  style={{
                    boxShadow: isSelected
                      ? `inset 0 0 0 2px ${hero.accent}, 5px 6px 0 #040509`
                      : 'inset 0 0 0 1px rgba(235,226,206,0.16), 3px 4px 0 #05060a',
                  }}
                  className={`flex items-center gap-4 border-2 border-[#06070b] p-2.5 text-left transition-transform duration-150 ${
                    isSelected
                      ? 'bg-[#1a1f2d] -translate-x-1.5'
                      : 'bg-[#0e1018]/90 hover:bg-[#151926] hover:-translate-x-1'
                  }`}
                >
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden border border-[#07080c] bg-[#0a0c12]">
                    {portraitSrc && !imgFailed ? (
                      <img
                        src={portraitSrc}
                        alt={hero.name}
                        referrerPolicy="no-referrer"
                        className={`h-full w-full object-cover object-top ${
                          hero.id === 'duelist' ? 'scale-[1.18]' : 'scale-[1.08]'
                        }`}
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-brush text-2xl text-[#f3ecdc]">{hero.name}</span>
                      <span className="text-[11px] font-bold" style={{ color: hero.accent }}>
                        {hero.title}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#a5a9b5] truncate">{hero.traitName}</div>
                  </div>
                </button>
              );
            })}

            <div className="mt-3 border-2 border-[#06070b] bg-[#06070b] p-[2px] shadow-[5px_6px_0_#040509]">
              <button
                type="button"
                data-confirm-hero="true"
                onClick={() => onConfirm(selectedHero)}
                className="ink-crest-cta w-full py-3.5 font-brush text-2xl tracking-[0.28em]"
              >
                踏入星图
              </button>
            </div>
          </div>
        </div>

        <div className="text-center text-[11px] tracking-[0.22em] text-[#8f8a7f]">
          三位英豪各有绝技与攻防节奏
        </div>
      </div>
    </div>
  );
};

interface ArmoryModalProps {
  meta: MetaState;
  onUpgrade: (id: MetaUpgradeId) => void;
  onClose: () => void;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({ meta, onUpgrade, onClose }) => {
  const [bgError, setBgError] = useState(false);

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-[#0a090c] select-none">
      {!bgError && (
        <img
          src={mapTableWood}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setBgError(true)}
          className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-80"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 28%, rgba(212, 134, 48, 0.16) 0%, rgba(8, 9, 14, 0.86) 62%, rgba(5, 6, 9, 0.96) 100%)',
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="armory-title"
        className="modal-ink-enter relative z-10 mx-auto flex min-h-full w-full max-w-4xl flex-col justify-between px-6 py-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={onClose}
            className="game-plaque px-4 py-2 text-xs font-bold tracking-[0.18em] text-[#d6cfc0] hover:text-white"
          >
            ← 返回
          </button>

          <h2 id="armory-title" className="font-brush text-3xl sm:text-4xl tracking-[0.26em] text-[#f4ecdc]">
            锻造工坊
          </h2>

          <div className="game-plaque flex items-center gap-2 px-4 py-2 text-xs tabular-nums">
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
              <polygon
                points="10,1 14,7 19,10 14,13 10,19 6,13 1,10 6,7"
                fill="#ebb85c"
                stroke="#07080c"
                strokeWidth="1.6"
              />
            </svg>
            <span className="text-[#b5ac9a]">可用星髓</span>
            <span data-testid="armory-shards" className="text-base font-bold text-[#f0c46b]">
              {meta.shards.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="my-auto grid grid-cols-1 gap-4 py-8 sm:grid-cols-2">
          {META_UPGRADE_CATALOG.map((def) => {
            const level = meta.upgrades[def.id] ?? 0;
            const maxed = level >= def.maxLevel;
            const cost = getUpgradeCost(def, level);
            const canAfford = !maxed && meta.shards >= cost;

            return (
              <div key={def.id} className="game-plaque flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-lg font-bold tracking-wider text-[#f3ecdc]">
                      {def.name}
                    </h3>
                    <span className="text-xs font-bold text-[#cf9642] tabular-nums">
                      Lv {level}/{def.maxLevel}
                    </span>
                  </div>

                  <p className="mt-1.5 text-xs text-[#aca89d]">{def.bonusPerLevelLabel}</p>

                  <div className="mt-3.5 flex gap-1.5" aria-hidden="true">
                    {Array.from({ length: def.maxLevel }).map((_, i) => (
                      <div
                        key={i}
                        className={`h-2 flex-1 border border-[#07080c] ${
                          i < level ? 'bg-[#e0a64b] shadow-[0_0_6px_rgba(224,166,75,0.4)]' : 'bg-[#181b26]'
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
                  className={`mt-5 w-full py-2.5 text-xs font-bold tracking-[0.18em] tabular-nums ${
                    maxed
                      ? 'border border-white/10 bg-[#151822] text-[#6d7280] cursor-default'
                      : canAfford
                        ? 'ink-btn-primary'
                        : 'border border-white/10 bg-[#10131c] text-[#6d7280] cursor-not-allowed'
                  }`}
                >
                  {maxed ? '已满级' : `淬炼 · ${cost} 星髓`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="game-plaque px-8 py-2.5 font-display text-sm tracking-[0.2em] text-[#efe8d9] hover:text-white"
          >
            离开工坊
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  hud: HudSnapshot;
  leaderboard: LeaderboardEntry[];
  onSaveScore: (name: string) => LeaderboardEntry | null;
  onOpenArmory: () => void;
  onPlayAgain: () => void;
  onQuitToTitle: () => void;
}

const RANK_STYLE: Record<HudSnapshot['runRank'], { color: string; label: string }> = {
  S: { color: '#f0c465', label: '传奇' },
  A: { color: '#9f82dc', label: '精锐' },
  B: { color: '#6ea8dc', label: '坚毅' },
  C: { color: '#b8b3a8', label: '初阵' },
};

export const GameOverModal: React.FC<GameOverModalProps> = ({
  hud,
  leaderboard,
  onSaveScore,
  onOpenArmory,
  onPlayAgain,
  onQuitToTitle,
}) => {
  const [playerName, setPlayerName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [savedEntryId, setSavedEntryId] = useState<string | null>(null);
  const isVictory = hud.outcome === 'victory' || hud.phase === 'victory';
  const rankMeta = RANK_STYLE[hud.runRank] ?? RANK_STYLE.C;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerName.trim()) {
      setErrorMsg('请输入 1–12 个字符的代号');
      return;
    }
    const saved = onSaveScore(playerName);
    if (!saved) {
      setErrorMsg('请使用汉字、字母或数字');
      return;
    }
    setErrorMsg('');
    setSavedEntryId(saved.id);
  };

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-[#07080d]/94 p-5 select-none">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background: isVictory
            ? 'radial-gradient(ellipse at 50% 24%, rgba(224, 173, 93, 0.22) 0%, rgba(7, 8, 13, 0.96) 66%)'
            : 'radial-gradient(ellipse at 50% 24%, rgba(186, 72, 66, 0.2) 0%, rgba(7, 8, 13, 0.96) 66%)',
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-title"
        className="modal-ink-enter relative z-10 mx-auto flex min-h-full w-full max-w-2xl flex-col justify-center py-4"
      >
        {/* Top Monument Seal & Headline */}
        <div className="flex flex-col items-center text-center">
          <div
            data-testid="run-rank-seal"
            className="flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-[#06070b] bg-[#141723]"
            style={{ boxShadow: `inset 0 0 0 2px ${rankMeta.color}, 0 8px 20px rgba(0,0,0,0.9)` }}
          >
            <span className="font-brush text-4xl leading-none" style={{ color: rankMeta.color }}>
              {hud.runRank}
            </span>
            <span className="mt-0.5 text-[10px] tracking-widest text-[#b9b2a4]">{rankMeta.label}</span>
          </div>

          <h2
            id="gameover-title"
            className={`mt-4 font-brush text-4xl tracking-[0.26em] ${
              isVictory ? 'text-[#f2c66d]' : 'text-[#e57b75]'
            }`}
          >
            {isVictory ? '凯旋而归' : '战败撤退'}
          </h2>
          <p className="mt-1 text-xs tracking-wider text-[#a7a194]">
            {hud.regionName} · 第 {hud.stage} 层 · 本局收获 +{hud.shardsEarned} 星髓
          </p>
        </div>

        {/* 4 Carved Combat Plaques */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="game-plaque p-3 text-center">
            <div className="text-[11px] text-[#9b9589]">战绩积分</div>
            <div className="mt-1 text-lg font-bold text-[#f3ecdc] tabular-nums">{hud.score.toLocaleString()}</div>
          </div>
          <div className="game-plaque p-3 text-center">
            <div className="text-[11px] text-[#9b9589]">积分折算</div>
            <div className="mt-1 text-lg font-bold text-[#e8b45c] tabular-nums">+{hud.scoreBonusShards} 星髓</div>
          </div>
          <div className="game-plaque p-3 text-center">
            <div className="text-[11px] text-[#9b9589]">最高连击</div>
            <div className="mt-1 text-lg font-bold text-[#d5d8e0] tabular-nums">{hud.maxCombo}x</div>
          </div>
          <div className="game-plaque p-3 text-center">
            <div className="text-[11px] text-[#9b9589]">盾反次数</div>
            <div className="mt-1 text-lg font-bold text-[#d5d8e0] tabular-nums">{hud.parriesCount}</div>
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
                placeholder="刻下名号"
                aria-label="登记战绩代号"
                className="flex-1 border-2 border-[#07080c] bg-[#0e1018] px-4 py-2.5 text-sm text-[#efe8d9] placeholder:text-[#666c7a] focus:border-[#cf9642] focus:outline-none"
              />
              <button
                type="submit"
                className="ink-btn-primary whitespace-nowrap shrink-0 px-5 py-2.5 text-sm font-bold tracking-wider"
              >
                铭刻战绩
              </button>
            </div>
            {errorMsg && <p className="mt-1.5 text-xs text-[#e67c76]">{errorMsg}</p>}
          </form>
        ) : (
          <div className="mt-5 border border-[#63a384]/50 bg-[#121e1a] px-4 py-2.5 text-center text-xs text-[#8bc4a8]">
            已登英灵碑
          </div>
        )}

        {/* Carved Stone Plaque Leaderboard Preview (zero HTML table) */}
        <div className="mt-4 space-y-1.5">
          {leaderboard.slice(0, 5).map((entry, index) => {
            const isCurrent = entry.id === savedEntryId;
            return (
              <div
                key={entry.id}
                className={`flex items-center justify-between border border-[#07080c] px-4 py-2 text-xs ${
                  isCurrent
                    ? 'bg-[#2a2114] text-[#f6d998] font-bold shadow-[inset_0_0_0_1px_#cf9642]'
                    : 'bg-[#10131c]/90 text-[#c3beb2]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-5 font-display font-bold text-[#cf9642] tabular-nums">#{index + 1}</span>
                  <span>{entry.name}</span>
                </div>
                <div className="flex items-center gap-5 tabular-nums">
                  <span className="text-[#8e939f]">第 {entry.stage} 层</span>
                  <span className="font-bold text-[#efe8d9]">{entry.score.toLocaleString()}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Action Plaques */}
        <div className="mt-6 flex flex-wrap gap-3">
          <div className="flex-1 min-w-[160px] border-2 border-[#06070b] bg-[#06070b] p-[2px]">
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="ink-crest-cta w-full py-3 font-brush text-xl tracking-[0.24em]"
            >
              再来一局
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenArmory}
            className="game-plaque px-6 py-3 text-sm font-bold tracking-wider text-[#e8b45c] hover:text-white"
          >
            锻造工坊
          </button>
          <button
            type="button"
            onClick={onQuitToTitle}
            className="game-plaque px-6 py-3 text-sm tracking-wider text-[#b5b8c2] hover:text-white"
          >
            返回标题
          </button>
        </div>
      </div>
    </div>
  );
};

interface LeaderboardModalProps {
  entries: LeaderboardEntry[];
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({ entries, onClose }) => {
  const [bgError, setBgError] = useState(false);

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-[#07080d] select-none">
      {!bgError && (
        <img
          src={mapTableWood}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setBgError(true)}
          className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-55"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 25%, rgba(207, 150, 66, 0.14) 0%, rgba(7, 8, 13, 0.94) 68%)',
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="leaderboard-title"
        className="modal-ink-enter relative z-10 mx-auto flex min-h-full w-full max-w-2xl flex-col justify-between px-6 py-8"
      >
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onClose}
            className="game-plaque px-4 py-2 text-xs font-bold tracking-[0.18em] text-[#d6cfc0] hover:text-white"
          >
            ← 返回
          </button>

          <h2 id="leaderboard-title" className="font-brush text-4xl tracking-[0.26em] text-[#f4ecdc]">
            荣耀榜单
          </h2>

          <div className="w-20" aria-hidden="true" />
        </div>

        <div className="my-auto space-y-2.5 py-8">
          {entries.map((entry, idx) => {
            const rankColor =
              idx === 0 ? '#f2c66d' : idx === 1 ? '#cfd7e3' : idx === 2 ? '#d68a5c' : '#8a8f9b';
            return (
              <div
                key={entry.id}
                className="game-plaque flex items-center justify-between px-5 py-3.5 text-sm"
                style={{
                  boxShadow:
                    idx === 0
                      ? 'inset 0 0 0 1.5px rgba(242, 198, 109, 0.55), 4px 5px 0 rgba(4,5,9,0.95)'
                      : undefined,
                }}
              >
                <div className="flex items-center gap-4">
                  <span
                    className="flex h-7 w-7 items-center justify-center rotate-45 border border-[#07080c] bg-[#161a26]"
                    style={{ boxShadow: `inset 0 0 0 1px ${rankColor}88` }}
                  >
                    <span className="-rotate-45 text-xs font-bold tabular-nums" style={{ color: rankColor }}>
                      {idx + 1}
                    </span>
                  </span>
                  <span className="font-display font-bold tracking-wide text-[#f2ead9]">
                    {entry.name}
                  </span>
                </div>

                <div className="flex items-center gap-6 tabular-nums">
                  <span className="text-xs text-[#9e9a8f]">第 {entry.stage} 层</span>
                  <span className="font-bold text-base" style={{ color: idx === 0 ? '#f2c66d' : '#efe8d9' }}>
                    {entry.score.toLocaleString()}
                  </span>
                  <span className="hidden sm:inline text-xs text-[#6f7482]">{entry.date}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="game-plaque px-8 py-2.5 font-display text-sm tracking-[0.2em] text-[#efe8d9] hover:text-white"
          >
            返回
          </button>
        </div>
      </div>
    </div>
  );
};
