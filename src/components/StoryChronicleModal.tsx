import React, { useEffect, useState } from 'react';
import { BookOpen, ArrowRight } from 'lucide-react';
import titleKeyArt from '../assets/images/title_key_art_1796103256287.jpg';
import heroVanguardCrest from '../assets/images/hero_vanguard_crest_1796097756972.jpg';
import heroDuelistCrest from '../assets/images/hero_duelist_crest_1796097757571.jpg';
import heroArcanistCrest from '../assets/images/hero_arcanist_crest_1796097758151.jpg';
import { HERO_MAP } from '../game/heroes';
import { t } from '../game/i18n';
import { AppLanguage } from '../game/settings';
import { getHeroStoryProfile, getPrologueBeat } from '../game/story';
import { HeroId } from '../game/types';

interface StoryChronicleModalProps {
  heroId: HeroId;
  language?: AppLanguage;
  onProceed: () => void;
}

const HERO_ART: Record<HeroId, string> = {
  vanguard: heroVanguardCrest,
  duelist: heroDuelistCrest,
  arcanist: heroArcanistCrest,
};

/**
 * Illustrated Parchment & Bronze Scroll Interlude introducing the world lore and selected champion's oath.
 */
export const StoryChronicleModal: React.FC<StoryChronicleModalProps> = ({
  heroId,
  language = 'zh',
  onProceed,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [sceneImgFailed, setSceneImgFailed] = useState(false);

  const beat = getPrologueBeat(language);
  const hero = HERO_MAP[heroId];
  const heroLore = getHeroStoryProfile(heroId, language);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        onProceed();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onProceed]);

  return (
    <div
      data-testid="story-prologue-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#18120e]/82 p-4 sm:p-8 select-none overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="story-prologue-title"
        className="modal-ink-enter relative w-full max-w-5xl 2xl:max-w-6xl my-auto rounded-[24px] p-2.5 sm:p-3 border-[3px] border-[#4f3319]"
        style={{
          background: 'linear-gradient(145deg, #3c2a1d 0%, #241912 52%, #332318 100%)',
          boxShadow: '0 26px 60px rgba(10, 6, 4, 0.78), inset 0 1px 0 rgba(242, 200, 122, 0.42)',
        }}
      >
        {/* Ornate Bronze Corner Mounts */}
        {[
          'top-2 left-2',
          'top-2 right-2 rotate-90',
          'bottom-2 left-2 -rotate-90',
          'bottom-2 right-2 rotate-180',
        ].map((pos, idx) => (
          <svg
            key={idx}
            viewBox="0 0 32 32"
            aria-hidden="true"
            className={`pointer-events-none absolute z-30 h-7 w-7 ${pos}`}
          >
            <path
              d="M3 12 C3 6, 6 3, 12 3 L26 3 L20 9 L11 9 C9.5 9, 9 9.5, 9 11 L9 20 L3 26 Z"
              fill="#d6a04c"
              stroke="#3b220d"
              strokeWidth="1.6"
            />
            <circle cx="8.5" cy="8.5" r="2" fill="#5e3613" />
          </svg>
        ))}

        {/* Warm Illuminated Parchment Folio Split */}
        <div className="parchment-folio relative grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-[18px]">
          {/* Left Illustrated Chronicle Wing */}
          <div className="relative lg:col-span-5 flex flex-col justify-between p-5 sm:p-6 border-b lg:border-b-0 lg:border-r border-[#8d6738]/40 bg-gradient-to-b from-[#3b291d] via-[#2b1f18] to-[#231914] text-[#f5ead4]">
            <div>
              <div className="relative h-44 sm:h-52 w-full overflow-hidden rounded-xl border-2 border-[#a87c41]/65 shadow-[0_10px_24px_rgba(12,8,4,0.48)]">
                {!sceneImgFailed ? (
                  <img
                    src={titleKeyArt}
                    alt={beat.title}
                    referrerPolicy="no-referrer"
                    onError={() => setSceneImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-[#52291c] via-[#2c253d] to-[#1d2236]" />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(28,18,12,0.12) 0%, rgba(28,18,12,0.82) 100%)',
                  }}
                />
                <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2">
                  <span className="font-display text-xs font-bold tracking-[0.2em] text-[#f2ca77]">
                    {beat.chapterLabel}
                  </span>
                  <span className="rounded-md border border-[#e3b96c]/60 bg-[#7e221b]/90 px-2 py-0.5 font-brush text-xs text-[#fff2dc]">
                    {beat.stamp}
                  </span>
                </div>
              </div>

              {/* Oathbound Champion Dossier */}
              <div className="mt-4 rounded-xl border border-[#b78946]/45 bg-[#2e231c]/85 p-3.5">
                <div className="flex items-center gap-3.5">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 border-[#d4a04d]/75 bg-[#3b2d22]">
                    {!heroImgFailed ? (
                      <img
                        src={HERO_ART[heroId]}
                        alt={hero.name}
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgFailed(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-brush text-2xl text-[#f4d799]">
                        {hero.name.slice(0, 1)}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-base font-bold text-[#f7ecd5]">
                      {hero.name} · <span className="text-sm text-[#e8be6c]">{heroLore.epithet}</span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#cbb899]">{heroLore.origin}</div>
                  </div>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-[#e6d8be]">{heroLore.chronicle}</p>
                <p className="mt-2 border-t border-[#9a7441]/35 pt-2 font-display text-xs italic text-[#f2cb7a]">
                  {heroLore.oath}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 text-[11px] text-[#cbb696]">
              <BookOpen className="h-3.5 w-3.5 text-[#d9a64c]" />
              <span>{t(language, 'storyPrologueHint')}</span>
            </div>
          </div>

          {/* Right Illuminated Parchment Chronicle Prose */}
          <div className="relative lg:col-span-7 flex flex-col justify-between p-6 sm:p-8">
            <div>
              <div className="border-b-2 border-[#6e4a24]/35 pb-3 pr-2">
                <div className="text-xs font-bold tracking-[0.24em] text-[#8a3224]">
                  {beat.chapterLabel}
                </div>
                <h2
                  id="story-prologue-title"
                  className="mt-1 font-calligraphy text-3xl sm:text-4xl 2xl:text-[42px] leading-tight tracking-[0.08em] text-[#241509]"
                >
                  {beat.title}
                </h2>
              </div>

              <blockquote className="mt-4 rounded-xl border border-[#8e6738]/45 bg-[#ecdcb9]/80 px-4 py-3 font-display text-sm sm:text-base font-semibold leading-relaxed text-[#6b1e16]">
                {beat.epigraph}
              </blockquote>

              <div className="mt-4 space-y-3.5 text-sm sm:text-[15px] 2xl:text-base leading-relaxed text-[#2f1e0e]">
                {beat.paragraphs.map((p, idx) => (
                  <p key={idx} className={idx === 0 ? 'first-letter:font-brush first-letter:text-2xl first-letter:text-[#7e221b] first-letter:mr-1' : ''}>
                    {p}
                  </p>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#7a542d]/35 pt-4">
              <button
                type="button"
                data-story-skip="true"
                onClick={onProceed}
                className="rounded-xl border border-[#7c5a34]/65 bg-[#e6d2aa] px-4 py-2 text-xs sm:text-sm font-semibold text-[#473019] transition-colors hover:bg-[#efe0c0] hover:text-[#241509] whitespace-nowrap"
              >
                {t(language, 'storySkip')}
              </button>

              <button
                type="button"
                data-story-continue="true"
                onClick={onProceed}
                className="game-wax-seal flex items-center gap-2.5 rounded-xl px-6 py-2.5 font-brush text-lg sm:text-xl tracking-[0.18em] whitespace-nowrap"
              >
                <span>{t(language, 'storyContinue')}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
