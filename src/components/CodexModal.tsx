import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, History, Search, Trophy, X } from 'lucide-react';
import heroVanguardCrest from '../assets/images/hero_vanguard_crest_1796097756972.jpg';
import heroDuelistCrest from '../assets/images/hero_duelist_crest_1796097757571.jpg';
import heroArcanistCrest from '../assets/images/hero_arcanist_crest_1796097758151.jpg';
import {
  ACHIEVEMENT_CATALOG,
  AchievementDef,
  AchievementState,
} from '../game/achievements';
import { CURSE_CATALOG } from '../game/curses';
import { HERO_CATALOG } from '../game/heroes';
import { RunHistoryEntry } from '../game/history';
import { formatFloorLabel, t } from '../game/i18n';
import { RELIC_CATALOG } from '../game/relics';
import { AUGMENT_CATALOG, RARITY_META } from '../game/roguelike';
import { AppLanguage } from '../game/settings';
import {
  getAllRegionChronicles,
  getHeroStoryProfile,
  getPrologueBeat,
  StoryProgressState,
} from '../game/story';
import { HeroId, LeaderboardEntry } from '../game/types';
import { AugmentRuneBadgeIcon, CurseSigilIcon, RelicInkIcon } from './RelicArtwork';

export type CodexTab =
  | 'chronicles'
  | 'heroes'
  | 'augments'
  | 'relics'
  | 'curses'
  | 'achievements'
  | 'leaderboard'
  | 'history';

const HERO_PORTRAITS: Record<HeroId, string> = {
  vanguard: heroVanguardCrest,
  duelist: heroDuelistCrest,
  arcanist: heroArcanistCrest,
};

interface CodexModalProps {
  achievements: AchievementState;
  storyProgress?: StoryProgressState;
  leaderboard: LeaderboardEntry[];
  runHistory: RunHistoryEntry[];
  language?: AppLanguage;
  initialTab?: CodexTab;
  onClose: () => void;
}

export const CodexModal: React.FC<CodexModalProps> = ({
  achievements,
  storyProgress,
  leaderboard,
  runHistory,
  language = 'zh',
  initialTab = 'chronicles',
  onClose,
}) => {
  const [tab, setTab] = useState<CodexTab>(initialTab);
  const [query, setQuery] = useState('');
  const [achFilter, setAchFilter] = useState<'all' | 'unlocked'>('all');
  const [failedHeroImgs, setFailedHeroImgs] = useState<Record<string, boolean>>({});
  const unlockedCount = Object.keys(achievements.unlocked).length;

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

  const tabs: Array<{ id: CodexTab; label: string }> = [
    { id: 'chronicles', label: t(language, 'tabChronicles') },
    { id: 'heroes', label: t(language, 'tabHeroes') },
    { id: 'augments', label: t(language, 'tabAugments') },
    { id: 'relics', label: t(language, 'tabRelics') },
    { id: 'curses', label: t(language, 'tabCurses') },
    { id: 'achievements', label: `${t(language, 'tabAchievements')} ${unlockedCount}/${ACHIEVEMENT_CATALOG.length}` },
    { id: 'leaderboard', label: t(language, 'tabLeaderboard') },
    { id: 'history', label: t(language, 'tabRunHistory') },
  ];

  const normalizedQuery = query.trim().toLowerCase();

  const filteredAugments = useMemo(() => {
    if (!normalizedQuery) return AUGMENT_CATALOG;
    return AUGMENT_CATALOG.filter(
      (a) =>
        a.name.toLowerCase().includes(normalizedQuery) ||
        a.summary.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const filteredRelics = useMemo(() => {
    if (!normalizedQuery) return RELIC_CATALOG;
    return RELIC_CATALOG.filter(
      (r) =>
        r.name.toLowerCase().includes(normalizedQuery) ||
        r.summary.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const filteredCurses = useMemo(() => {
    if (!normalizedQuery) return CURSE_CATALOG;
    return CURSE_CATALOG.filter(
      (c) =>
        c.name.toLowerCase().includes(normalizedQuery) ||
        c.summary.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const filteredAchievements = useMemo(() => {
    return ACHIEVEMENT_CATALOG.filter((ach) => {
      if (achFilter === 'unlocked' && !achievements.unlocked[ach.id]) return false;
      if (!normalizedQuery) return true;
      return (
        ach.name.toLowerCase().includes(normalizedQuery) ||
        ach.description.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [achFilter, achievements.unlocked, normalizedQuery]);

  const showSearchBar =
    tab === 'augments' || tab === 'relics' || tab === 'curses' || tab === 'achievements';

  const totalLoreItems =
    HERO_CATALOG.length + AUGMENT_CATALOG.length + RELIC_CATALOG.length + CURSE_CATALOG.length + ACHIEVEMENT_CATALOG.length;
  const collectedLoreCount =
    achievements.heroesPlayed.length + AUGMENT_CATALOG.length + RELIC_CATALOG.length + CURSE_CATALOG.length + unlockedCount;
  const masteryPct = Math.round((collectedLoreCount / Math.max(1, totalLoreItems)) * 100);

  const prologue = useMemo(() => getPrologueBeat(language), [language]);
  const regions = useMemo(() => getAllRegionChronicles(language), [language]);
  const unlockedRegions = new Set(storyProgress?.unlockedRegions ?? ['ash_outskirts']);
  const defeatedBosses = new Set(storyProgress?.defeatedBosses ?? []);

  return (
    <div
      data-testid="codex-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#18120e]/82 p-3 sm:p-6 select-none overflow-y-auto"
    >
      {/* Carved Walnut & Bronze-Trimmed Manuscript Tome Outer Frame */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="codex-title"
        className="modal-ink-enter relative flex max-h-[92vh] w-full max-w-6xl 2xl:max-w-[1380px] flex-col rounded-[24px] border-[3px] border-[#4f3319] p-2 sm:p-2.5"
        style={{
          background: 'linear-gradient(145deg, #3c2a1d 0%, #241912 55%, #312217 100%)',
          boxShadow: '0 28px 65px rgba(10, 6, 4, 0.8), inset 0 1px 0 rgba(242, 200, 122, 0.45)',
        }}
      >
        {/* Brass Corner Mounts */}
        {[
          'top-2 left-2',
          'top-2 right-2 rotate-90',
          'bottom-2 left-2 -rotate-90',
          'bottom-2 right-2 rotate-180',
        ].map((pos, idx) => (
          <svg
            key={idx}
            viewBox="0 0 30 30"
            aria-hidden="true"
            className={`pointer-events-none absolute z-30 h-6 w-6 ${pos}`}
          >
            <path
              d="M3 12 C3 6, 6 3, 12 3 L25 3 L19 9 L11 9 C9.5 9, 9 9.5, 9 11 L9 19 L3 25 Z"
              fill="#d6a04c"
              stroke="#3b220d"
              strokeWidth="1.6"
            />
            <circle cx="8" cy="8" r="1.8" fill="#5e3613" />
          </svg>
        ))}

        {/* Warm Illuminated Aged Parchment Ledger Body */}
        <div className="parchment-folio flex min-h-0 flex-1 flex-col overflow-hidden rounded-[18px] p-5 sm:p-6 2xl:p-7">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#6e4a24]/35 pb-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-[#5c391a] bg-gradient-to-b from-[#8f2922] to-[#631814] shadow-md">
                <BookOpen className="h-6 w-6 text-[#fae6bf]" />
              </div>
              <div>
                <h2
                  id="codex-title"
                  className="font-calligraphy text-3xl sm:text-4xl leading-none tracking-[0.12em] text-[#221409]"
                >
                  {t(language, 'codexTitle')}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#5d4227]">
                  {t(language, 'codexSubtitle')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Mastery Ledger Seal */}
              <div className="hidden sm:flex items-center gap-3 rounded-xl border border-[#8e6738]/50 bg-[#e7d4ae] px-3.5 py-1.5">
                <div className="text-right">
                  <div className="text-[10px] font-bold tracking-wider text-[#6e4c2a]">
                    {t(language, 'codexMasteryLabel')}
                  </div>
                  <div className="font-display text-sm font-black text-[#7b221a] tabular-nums">
                    {masteryPct}%
                  </div>
                </div>
                <div className="h-2.5 w-24 overflow-hidden rounded-full border border-[#6e4c2a]/55 bg-[#ccb384]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#b54728] to-[#cf953a]"
                    style={{ width: `${masteryPct}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={t(language, 'codexCloseAria')}
                className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#3b1510] bg-[#8f2922] text-[#faf0dc] shadow-sm transition-transform hover:scale-105 hover:bg-[#a6342c]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Rounded Bookmark Tabs + Optional Search */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5" role="tablist">
              {tabs.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-codex-tab={item.id}
                    onClick={() => setTab(item.id)}
                    className={`rounded-xl border px-3.5 py-1.5 text-xs sm:text-sm font-bold tracking-wide transition-all whitespace-nowrap ${
                      active
                        ? 'border-[#4f1712] bg-gradient-to-b from-[#982d25] to-[#741d17] text-[#fff2dc] shadow-sm'
                        : 'border-[#8c693e]/50 bg-[#e7d5af]/85 text-[#47301a] hover:border-[#634321] hover:bg-[#efe1c1]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {showSearchBar && (
              <div className="flex items-center gap-2">
                {tab === 'achievements' && (
                  <div className="flex rounded-xl border border-[#8c693e]/50 bg-[#e5d2ab] p-0.5">
                    <button
                      type="button"
                      onClick={() => setAchFilter('all')}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                        achFilter === 'all'
                          ? 'bg-[#7d241c] text-[#fff2dc]'
                          : 'text-[#5b3f23] hover:text-[#27180c]'
                      }`}
                    >
                      {t(language, 'codexFilterAll')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAchFilter('unlocked')}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                        achFilter === 'unlocked'
                          ? 'bg-[#7d241c] text-[#fff2dc]'
                          : 'text-[#5b3f23] hover:text-[#27180c]'
                      }`}
                    >
                      {t(language, 'codexFilterUnlocked')}
                    </button>
                  </div>
                )}

                <label className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#6e4e2d]" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t(language, 'codexSearchPlaceholder')}
                    aria-label={t(language, 'codexSearchPlaceholder')}
                    className="w-48 sm:w-60 rounded-xl border border-[#8c693e]/60 bg-[#f6ebd4] py-1.5 pl-8 pr-7 text-xs text-[#26170b] placeholder:text-[#8c704f]"
                  />
                  {query && (
                    <button
                      type="button"
                      aria-label={t(language, 'codexSearchClear')}
                      onClick={() => setQuery('')}
                      className="absolute right-2 text-[#6e4e2d] hover:text-[#26170b]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </label>
              </div>
            )}
          </div>

          {/* Ledger Scroll Content */}
          <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1.5">
            {tab === 'chronicles' && (
              <div className="space-y-6">
                {/* Prologue Folio */}
                <section className="parchment-subcard p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#8c6738]/35 pb-2.5">
                    <div>
                      <span className="text-[11px] font-bold tracking-[0.22em] text-[#8a2e22]">
                        {t(language, 'chroniclesPrologueSection')} · {prologue.chapterLabel}
                      </span>
                      <h3 className="font-calligraphy text-2xl sm:text-3xl text-[#221308] mt-0.5">
                        {prologue.title}
                      </h3>
                    </div>
                    <span className="rounded-lg border border-[#7c221b]/60 bg-[#8d2820] px-2.5 py-1 font-brush text-xs text-[#fff3de]">
                      {prologue.stamp}
                    </span>
                  </div>
                  <blockquote className="mt-3 rounded-xl border border-[#8e6a3c]/40 bg-[#eadab6] px-4 py-2.5 font-display text-sm font-semibold text-[#6b1e16]">
                    {prologue.epigraph}
                  </blockquote>
                  <div className="mt-3 grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs sm:text-[13px] leading-relaxed text-[#382311]">
                    {prologue.paragraphs.map((p, idx) => (
                      <p key={idx} className="rounded-xl bg-[#f5ead0]/75 p-3 border border-[#9f7a49]/30">
                        {p}
                      </p>
                    ))}
                  </div>
                </section>

                {/* Champions Chronicle Strip */}
                <section>
                  <h3 className="mb-2.5 font-display text-sm font-bold tracking-[0.18em] text-[#5c3b1e]">
                    {t(language, 'chroniclesHeroesSection')}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {HERO_CATALOG.map((hero) => {
                      const profile = getHeroStoryProfile(hero.id, language);
                      return (
                        <article key={hero.id} className="parchment-subcard p-4 flex flex-col justify-between gap-2.5">
                          <div className="flex items-center gap-3">
                            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 border-[#6b4825] bg-[#302218]">
                              {!failedHeroImgs[hero.id] ? (
                                <img
                                  src={HERO_PORTRAITS[hero.id]}
                                  alt={hero.name}
                                  referrerPolicy="no-referrer"
                                  onError={() => setFailedHeroImgs((prev) => ({ ...prev, [hero.id]: true }))}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center font-brush text-xl text-[#f3d9a3]">
                                  {hero.name.slice(0, 1)}
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="font-display text-base font-bold text-[#221308]">
                                {hero.name}
                              </div>
                              <div className="text-xs font-semibold text-[#852d22] truncate">
                                {profile.epithet}
                              </div>
                              <div className="text-[11px] text-[#66492c] truncate">
                                {profile.origin}
                              </div>
                            </div>
                          </div>
                          <p className="text-xs leading-relaxed text-[#3a2513]">{profile.chronicle}</p>
                          <div className="border-t border-[#8a6539]/30 pt-2 text-[11px] font-semibold italic text-[#6d241b]">
                            {profile.oath}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>

                {/* Four Realms & Boss Chronicles */}
                <section>
                  <h3 className="mb-2.5 font-display text-sm font-bold tracking-[0.18em] text-[#5c3b1e]">
                    {t(language, 'chroniclesRegionsSection')}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {regions.map((reg) => {
                      const isCharted = unlockedRegions.has(reg.regionId);
                      const isBossDefeated = defeatedBosses.has(reg.bossId);
                      return (
                        <article key={reg.regionId} className="parchment-subcard p-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-2 border-b border-[#8d683a]/35 pb-2">
                            <div>
                              <div className="text-[10px] font-bold tracking-[0.18em] text-[#7a4b22]">
                                {reg.orderLabel}
                              </div>
                              <h4 className="font-brush text-2xl text-[#221308] leading-tight">
                                {reg.title}
                              </h4>
                            </div>
                            <div className="text-right text-[11px] font-bold">
                              <span className={isCharted ? 'text-[#20593b]' : 'text-[#7c6142]'}>
                                {isCharted ? t(language, 'chroniclesRegionUnlocked') : t(language, 'chroniclesRegionSealed')}
                              </span>
                              {isBossDefeated && (
                                <div className="text-[10px] text-[#8d241b]">
                                  · {t(language, 'chroniclesBossDefeated')}
                                </div>
                              )}
                            </div>
                          </div>
                          <p className="text-xs italic text-[#664526]">{reg.atmosphere}</p>
                          <div className="space-y-1.5 text-xs leading-relaxed text-[#332010]">
                            {reg.paragraphs.map((p, i) => (
                              <p key={i}>{p}</p>
                            ))}
                          </div>
                          <div className="rounded-xl border border-[#8e5338]/40 bg-[#ebd4b1] p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display text-xs font-bold text-[#751d16]">
                                {reg.bossName}
                              </span>
                              <span className="text-[10px] font-semibold text-[#664628]">
                                {reg.bossTitle}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-[#472c18]">{reg.bossTaunt}</p>
                            {isBossDefeated && (
                              <p className="mt-1 border-t border-[#916044]/30 pt-1 text-[11px] font-semibold text-[#2a5c3f]">
                                {reg.bossDefeatNote}
                              </p>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {tab === 'heroes' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {HERO_CATALOG.map((hero) => {
                  const played = achievements.heroesPlayed.includes(hero.id);
                  const lore = getHeroStoryProfile(hero.id, language);
                  return (
                    <article
                      key={hero.id}
                      className="parchment-subcard overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <div className="relative h-40 w-full overflow-hidden border-b border-[#7a542d]/45 bg-[#2d2118]">
                          {!failedHeroImgs[hero.id] ? (
                            <img
                              src={HERO_PORTRAITS[hero.id]}
                              alt={hero.name}
                              referrerPolicy="no-referrer"
                              onError={() => setFailedHeroImgs((prev) => ({ ...prev, [hero.id]: true }))}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center font-brush text-4xl text-[#f3d9a3]">
                              {hero.name}
                            </div>
                          )}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0"
                            style={{
                              background:
                                'linear-gradient(180deg, transparent 42%, rgba(34, 21, 10, 0.88) 100%)',
                            }}
                          />
                          <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-end justify-between text-[#faf0dc]">
                            <div>
                              <h3 className="font-display text-lg font-bold leading-tight">
                                {hero.name}
                              </h3>
                              <div className="text-[11px] text-[#ecc476]">{hero.title}</div>
                            </div>
                            {played && (
                              <span className="rounded-lg border border-[#d6a04a]/60 bg-[#2d583d]/90 px-2 py-0.5 text-[10px] font-bold text-[#e6f9ed]">
                                {t(language, 'codexHeroPlayed')}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="p-4 space-y-2">
                          <div className="text-xs font-bold text-[#7d251d]">
                            {t(language, 'signatureTrait')} · {hero.traitName}
                          </div>
                          <p className="text-xs leading-relaxed text-[#3a2614]">
                            {hero.traitSummary}
                          </p>
                          <p className="border-t border-[#916e42]/35 pt-2 text-[11px] leading-relaxed text-[#5c4126]">
                            {lore.chronicle}
                          </p>
                        </div>
                      </div>

                      <div className="border-t border-[#916e42]/35 bg-[#e6d2aa]/70 px-4 py-2.5 flex items-center justify-between text-[11px] font-bold text-[#4a321b] tabular-nums">
                        <span>{t(language, 'statVitality')}: {hero.startingLives}</span>
                        <span>{t(language, 'statAgility')}: {hero.moveSpeedScale >= 1.15 ? 5 : hero.moveSpeedScale >= 1.0 ? 4 : 3}/5</span>
                        <span>{t(language, 'statCharge')}: {hero.chargeSpeedScale >= 1.4 ? 5 : hero.chargeSpeedScale >= 1.1 ? 4 : 3}/5</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {tab === 'augments' && (
              filteredAugments.length === 0 ? (
                <div className="parchment-subcard py-12 text-center text-sm text-[#664b2e]">
                  {t(language, 'codexEmptySearch')}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {filteredAugments.map((aug) => {
                    const meta = RARITY_META[aug.rarity];
                    return (
                      <article
                        key={aug.id}
                        className="parchment-subcard p-3.5 flex items-start gap-3"
                      >
                        <div
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-[#4f3319] bg-[#2a2335]"
                          style={{ boxShadow: `inset 0 0 0 1px ${meta.color}88` }}
                        >
                          <AugmentRuneBadgeIcon augmentId={aug.id} rarity={aug.rarity} className="h-8 w-8" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display text-sm font-bold text-[#221308] truncate">
                              {aug.name}
                            </h3>
                            <span
                              className="shrink-0 text-[10px] font-bold"
                              style={{ color: '#7a251c' }}
                            >
                              {meta.label} · {t(language, 'codexMaxStacks')} {aug.maxStacks}
                              {t(language, 'codexStackUnit')}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#422c17]">
                            {aug.summary}
                          </p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )
            )}

            {tab === 'relics' && (
              filteredRelics.length === 0 ? (
                <div className="parchment-subcard py-12 text-center text-sm text-[#664b2e]">
                  {t(language, 'codexEmptySearch')}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {filteredRelics.map((relic) => (
                    <article key={relic.id} className="parchment-subcard p-3.5 flex items-start gap-3">
                      <div
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-[#4f3319] bg-[#2b2433]"
                        style={{ boxShadow: `inset 0 0 0 1px ${relic.accent}88` }}
                      >
                        <RelicInkIcon relicId={relic.id} className="h-8 w-8" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display text-sm font-bold text-[#221308]">
                          {relic.name}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#422c17]">
                          {relic.summary}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              )
            )}

            {tab === 'curses' && (
              filteredCurses.length === 0 ? (
                <div className="parchment-subcard py-12 text-center text-sm text-[#664b2e]">
                  {t(language, 'codexEmptySearch')}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {filteredCurses.map((curse) => (
                    <article
                      key={curse.id}
                      className="rounded-xl border-2 border-[#6b2824]/55 bg-gradient-to-b from-[#eed6cd] to-[#dfc0b5] p-3.5 flex items-start gap-3 text-[#2a1210]"
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-[#5c1e1a] bg-[#3b1c20]">
                        <CurseSigilIcon curseId={curse.id} className="h-8 w-8" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-sm font-bold text-[#3d110e]">
                            {curse.name}
                          </h3>
                          <span className="text-[10px] font-bold text-[#7d211b]">
                            {t(language, 'codexCurseTag')}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#4f201c]">
                          {curse.summary}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              )
            )}

            {tab === 'achievements' && (
              filteredAchievements.length === 0 ? (
                <div className="parchment-subcard py-12 text-center text-sm text-[#664b2e]">
                  {t(language, 'codexEmptySearch')}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {filteredAchievements.map((ach) => {
                    const unlockedDate = achievements.unlocked[ach.id];
                    const tierLabel =
                      ach.tier === 'gold'
                        ? t(language, 'tierGold')
                        : ach.tier === 'silver'
                          ? t(language, 'tierSilver')
                          : t(language, 'tierBronze');
                    return (
                      <article
                        key={ach.id}
                        className={`parchment-subcard p-3.5 flex items-start gap-3 ${
                          unlockedDate ? '' : 'opacity-72 saturate-75'
                        }`}
                      >
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 ${
                            unlockedDate
                              ? 'border-[#5a3b14] bg-gradient-to-b from-[#e8bd63] to-[#b57a29] text-[#261407]'
                              : 'border-[#7c6648] bg-[#cbb995] text-[#6d593f]'
                          }`}
                        >
                          <Trophy className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display text-sm font-bold text-[#221308] truncate">
                              {ach.name}
                            </h3>
                            <span className="shrink-0 text-[10px] font-bold text-[#7d251c]">
                              {tierLabel}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#4a321a]">{ach.description}</p>
                          <div className="mt-1.5 text-[10px] font-bold">
                            {unlockedDate ? (
                              <span className="text-[#1f5e3b]">
                                ✓ {t(language, 'codexMedalEarned')} · {unlockedDate}
                              </span>
                            ) : (
                              <span className="text-[#786146]">{t(language, 'codexLocked')}</span>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )
            )}

            {tab === 'leaderboard' && (
              <div className="space-y-2.5">
                {leaderboard.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="parchment-subcard flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-full border font-display text-xs font-black tabular-nums ${
                          idx === 0
                            ? 'border-[#613c11] bg-gradient-to-b from-[#ecc16a] to-[#bf822c] text-[#251305]'
                            : idx === 1
                              ? 'border-[#4a4f5c] bg-gradient-to-b from-[#dce0e8] to-[#9aa3b2] text-[#1a202c]'
                              : idx === 2
                                ? 'border-[#5a3016] bg-gradient-to-b from-[#d99362] to-[#9b5b33] text-[#221107]'
                                : 'border-[#7a5d3b] bg-[#dfd0b1] text-[#4c3721]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div>
                        <div className="font-display text-sm font-bold text-[#221308]">
                          {entry.name}
                        </div>
                        <div className="text-[11px] text-[#664b2e] tabular-nums">
                          {formatFloorLabel(language, entry.stage)} · {entry.date}
                        </div>
                      </div>
                    </div>
                    <div className="font-display text-lg font-black text-[#84241c] tabular-nums">
                      {entry.score.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === 'history' && (
              runHistory.length === 0 ? (
                <div className="parchment-subcard flex flex-col items-center gap-2 py-14 text-center text-sm text-[#664b2e]">
                  <History className="h-7 w-7 text-[#8e6a3c]" />
                  <span>{t(language, 'historyEmpty')}</span>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {runHistory.map((rec) => {
                    const isVictory = rec.outcome === 'victory';
                    const hName = HERO_CATALOG.find((h) => h.id === rec.heroId)?.name ?? rec.heroId;
                    return (
                      <div
                        key={rec.id}
                        className="parchment-subcard flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                              isVictory
                                ? 'border-[#1d5437] bg-[#2a6b48] text-[#eefcf4]'
                                : 'border-[#631c17] bg-[#8f2922] text-[#fff1ed]'
                            }`}
                          >
                            {isVictory ? t(language, 'historyVictory') : t(language, 'historyDefeat')}
                          </span>
                          <div>
                            <div className="font-display text-sm font-bold text-[#221308]">
                              {hName} · {formatFloorLabel(language, rec.stage)}
                            </div>
                            <div className="text-[11px] text-[#664b2e] tabular-nums">
                              {t(language, 'statMaxCombo')} {rec.maxCombo} · {t(language, 'statParries')} {rec.parriesCount} · {rec.date}
                            </div>
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <div className="font-display text-base font-black text-[#84241c]">
                            {rec.score.toLocaleString()}
                          </div>
                          <div className="text-[11px] font-bold text-[#7c5019]">
                            +{rec.shardsEarned} {t(language, 'historyShards')}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const AchievementToast: React.FC<{ achievement: AchievementDef; language?: AppLanguage }> = ({
  achievement,
  language = 'zh',
}) => (
  <div
    data-testid="achievement-toast"
    className="pointer-events-none fixed bottom-6 right-6 z-50 modal-ink-enter flex items-center gap-3 rounded-2xl border-2 border-[#9a6a2a] bg-gradient-to-r from-[#2c2118] via-[#221a14] to-[#2e231a] px-4 py-3 text-[#f6e8cb] shadow-[0_14px_34px_rgba(14,18,30,0.65)]"
  >
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d69c46]/65 bg-gradient-to-b from-[#e8bd63] to-[#b57a29] text-[#261407]">
      <Trophy className="h-5 w-5" />
    </div>
    <div>
      <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#f2ca77]">
        {t(language, 'codexMedalEarned')}
      </div>
      <div className="font-display text-sm font-black text-[#fff3dc]">{achievement.name}</div>
      <div className="text-[11px] text-[#d9c49d]">{achievement.description}</div>
    </div>
  </div>
);

