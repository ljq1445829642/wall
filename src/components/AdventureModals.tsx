import React, { useEffect, useState } from 'react';
import altarEventArt from '../assets/images/altar_event_art_1796103258528.jpg';
import campfireHearthArt from '../assets/images/campfire_hearth_art_1796103258028.jpg';
import mapTableWood from '../assets/images/map_table_wood_1796103256974.jpg';
import { t } from '../game/i18n';
import { AppLanguage } from '../game/settings';
import { ActiveEventState, ShopItem } from '../game/types';
import { RelicInkIcon } from './RelicArtwork';

interface EventModalProps {
  event: ActiveEventState;
  lives: number;
  gold: number;
  language?: AppLanguage;
  onChoose: (choiceId: string) => void;
  onContinue: () => void;
}

export const EventModal: React.FC<EventModalProps> = ({
  event,
  lives,
  gold,
  language = 'zh',
  onChoose,
  onContinue,
}) => {
  const [artError, setArtError] = useState(false);
  const isResolved = Boolean(event.resolvedText);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isResolved) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          onContinue();
        }
        return;
      }
      const match = /^Digit([1-4])$/.exec(e.code);
      if (!match) return;
      const idx = Number(match[1]) - 1;
      const choice = event.choices[idx];
      if (!choice) return;
      const lacksGold = typeof choice.minGold === 'number' && gold < choice.minGold;
      const lacksLives = typeof choice.minLives === 'number' && lives < choice.minLives;
      if (lacksGold || lacksLives) return;
      e.preventDefault();
      onChoose(choice.id);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isResolved, event.choices, gold, lives, onChoose, onContinue]);

  return (
    <div
      data-testid="event-modal"
      className="fixed inset-0 z-30 overflow-y-auto bg-[#1b1624] select-none"
    >
      {!artError && (
        <img
          src={altarEventArt}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setArtError(true)}
          className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-65"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 42%, rgba(36, 26, 48, 0.35) 18%, rgba(22, 16, 28, 0.88) 84%)',
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-title"
        className="relative z-10 mx-auto flex min-h-full w-full max-w-3xl 2xl:max-w-4xl flex-col justify-between px-6 py-8"
      >
        <div className="flex items-center justify-between gap-4">
          <span className="text-xs font-bold tracking-[0.28em] text-[#d6b7f5]">
            {t(language, 'eventHeader')}
          </span>
          <div className="parchment-subcard flex items-center gap-3 rounded-xl px-4 py-1.5 text-xs tabular-nums">
            <span>HP <strong className="text-[#9e271e]">{lives}</strong></span>
            <span className="text-[#8d683a]">·</span>
            <span>{t(language, 'goldLabel')} <strong className="text-[#9e6214]">{gold}</strong></span>
          </div>
        </div>

        <div className="my-auto py-6">
          <div className="parchment-folio rounded-[22px] p-6 sm:p-8">
            <h2 id="event-title" className="font-brush text-3xl sm:text-4xl tracking-[0.16em] text-[#241408]">
              {event.title}
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#3b2513]">{event.prose}</p>

            {!isResolved ? (
              <div className="mt-6 flex flex-col gap-3">
                {event.choices.map((choice, idx) => {
                  const lacksGold = typeof choice.minGold === 'number' && gold < choice.minGold;
                  const lacksLives = typeof choice.minLives === 'number' && lives < choice.minLives;
                  const disabled = lacksGold || lacksLives;
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      disabled={disabled}
                      data-event-choice={choice.id}
                      onClick={() => onChoose(choice.id)}
                      className={`game-ribbon-btn parchment-subcard rounded-2xl px-5 py-3.5 text-left transition-all ${
                        disabled
                          ? 'opacity-50 cursor-not-allowed'
                          : 'hover:translate-x-1.5 hover:border-[#8f2922]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <kbd className="rounded-lg border border-[#7c562c] bg-[#4a2e16] px-2 py-0.5 font-mono text-[10px] font-bold text-[#fbe4b2]">
                            {idx + 1}
                          </kbd>
                          <span className="font-display text-sm sm:text-base font-bold tracking-wide text-[#241408]">
                            {choice.label}
                          </span>
                        </div>
                        {disabled && (
                          <span className="text-xs font-bold text-[#9c241b]">
                            {lacksGold
                              ? t(language, 'eventReqGold').replace('{n}', String(choice.minGold))
                              : t(language, 'eventReqLives').replace('{n}', String(choice.minLives))}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 pl-8 text-xs text-[#593c21]">{choice.detail}</p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                <div className="parchment-subcard flex items-start gap-3 rounded-2xl px-4 py-3.5 text-sm leading-relaxed text-[#2b1a0c]">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 h-2.5 w-2.5 shrink-0 rotate-45 rounded-[2px] border border-[#5a2912] bg-[#c98732]"
                  />
                  <span>{event.resolvedText}</span>
                </div>
                <button
                  type="button"
                  data-event-continue="true"
                  onClick={onContinue}
                  className="ink-crest-cta w-full py-3 font-brush text-xl tracking-[0.22em]"
                >
                  {t(language, 'eventContinue')}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="h-4" aria-hidden="true" />
      </div>
    </div>
  );
};

interface ShopModalProps {
  items: ShopItem[];
  gold: number;
  lives: number;
  maxLives: number;
  activeCursesCount: number;
  language?: AppLanguage;
  onBuy: (itemId: string) => void;
  onLeave: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  items,
  gold,
  lives,
  maxLives,
  activeCursesCount,
  language = 'zh',
  onBuy,
  onLeave,
}) => {
  const [bgError, setBgError] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onLeave();
        return;
      }
      if (e.code === 'Enter') {
        const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
        if (activeTag !== 'BUTTON') {
          e.preventDefault();
          onLeave();
        }
        return;
      }
      const match = /^Digit([1-6])$/.exec(e.code);
      if (!match) return;
      const item = items[Number(match[1]) - 1];
      if (!item) return;
      const fullHealBlocked = item.kind === 'heal' && lives >= maxLives;
      const noCurseBlocked = item.kind === 'cleanse' && activeCursesCount === 0;
      const canBuy = !item.sold && !fullHealBlocked && !noCurseBlocked && gold >= item.price;
      if (canBuy) {
        e.preventDefault();
        onBuy(item.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [items, gold, lives, maxLives, activeCursesCount, onBuy, onLeave]);

  return (
    <div
      data-testid="shop-modal"
      className="fixed inset-0 z-30 overflow-y-auto bg-[#1a221e] select-none"
    >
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
            'radial-gradient(ellipse at 50% 34%, rgba(72, 148, 112, 0.22) 0%, rgba(22, 26, 28, 0.85) 68%, rgba(16, 18, 22, 0.94) 100%)',
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-title"
        className="relative z-10 mx-auto flex min-h-full w-full max-w-6xl 2xl:max-w-[1320px] flex-col justify-between px-6 py-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold tracking-[0.26em] text-[#86dbb0]">
              {t(language, 'shopHeader')}
            </span>
            <h2 id="shop-title" className="font-brush text-4xl 2xl:text-5xl tracking-[0.2em] text-[#fbf1dc]">
              {t(language, 'shopTitle')}
            </h2>
          </div>

          <div className="parchment-subcard flex items-center gap-4 rounded-xl px-4 py-2 text-xs tabular-nums">
            <span>
              HP <strong className="text-[#9e271e]">{lives}/{maxLives}</strong>
            </span>
            {activeCursesCount > 0 && (
              <span className="font-bold text-[#8c241c]">{t(language, 'tabCurses')} {activeCursesCount}</span>
            )}
            <span className="font-black text-[#9e6214]">{t(language, 'goldLabel')} {gold}</span>
          </div>
        </div>

        <div className="parchment-folio my-auto rounded-[22px] p-5 sm:p-7">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item, idx) => {
              const fullHealBlocked = item.kind === 'heal' && lives >= maxLives;
              const noCurseBlocked = item.kind === 'cleanse' && activeCursesCount === 0;
              const canBuy = !item.sold && !fullHealBlocked && !noCurseBlocked && gold >= item.price;

              return (
                <div
                  key={item.id}
                  className="parchment-subcard flex flex-col justify-between rounded-2xl p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        {item.kind === 'relic' && item.relicId ? (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-[#6a4722] bg-[#30242c]">
                            <RelicInkIcon relicId={item.relicId} className="h-8 w-8" />
                          </div>
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#6a4722] bg-[#2f2b3a]">
                            <span className="h-4 w-4 rotate-45 rounded-[2px]" style={{ backgroundColor: item.accent }} />
                          </div>
                        )}
                        <h3 className="font-display text-base font-bold tracking-wide text-[#241408] truncate">
                          {item.title}
                        </h3>
                      </div>
                      <kbd className="shrink-0 rounded-md border border-[#7e5a31]/45 bg-[#f7ead1] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#5e3d1e]">
                        {idx + 1}
                      </kbd>
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-[#4f341c]">{item.description}</p>
                  </div>

                  <button
                    type="button"
                    disabled={!canBuy}
                    data-shop-item={item.id}
                    onClick={() => onBuy(item.id)}
                    className={`mt-5 w-full rounded-xl py-2.5 text-xs font-bold tracking-[0.16em] tabular-nums ${
                      item.sold
                        ? 'border border-[#8c6b42]/45 bg-[#dfd0af] text-[#6d5438] cursor-default'
                        : canBuy
                          ? 'ink-btn-primary'
                          : 'border border-[#8c6b42]/40 bg-[#dfd0af]/75 text-[#8a7052] cursor-not-allowed'
                    }`}
                  >
                    {item.sold
                      ? t(language, 'shopSold')
                      : fullHealBlocked
                        ? t(language, 'shopFullHp')
                        : noCurseBlocked
                          ? t(language, 'shopNoCurse')
                          : `${item.price} ${t(language, 'shopBuySuffix')}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            data-shop-leave="true"
            onClick={onLeave}
            className="ink-btn-secondary px-9 py-2.5 font-display text-sm font-bold tracking-[0.2em]"
          >
            {t(language, 'shopLeave')}
          </button>
        </div>
      </div>
    </div>
  );
};

interface CampfireModalProps {
  lives: number;
  maxLives: number;
  forgeBonusDamage: number;
  activeCursesCount: number;
  campfireDone: boolean;
  language?: AppLanguage;
  onAction: (action: 'rest' | 'forge' | 'meditate' | 'cleanse') => void;
  onLeave: () => void;
}

export const CampfireModal: React.FC<CampfireModalProps> = ({
  lives,
  maxLives,
  forgeBonusDamage,
  activeCursesCount,
  campfireDone,
  language = 'zh',
  onAction,
  onLeave,
}) => {
  const [artError, setArtError] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (campfireDone) {
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') {
          e.preventDefault();
          onLeave();
        }
        return;
      }
      if (e.code === 'Digit1' && lives < maxLives) {
        e.preventDefault();
        onAction('rest');
      } else if (e.code === 'Digit2') {
        e.preventDefault();
        onAction('forge');
      } else if (e.code === 'Digit3') {
        e.preventDefault();
        onAction('meditate');
      } else if (e.code === 'Digit4' && activeCursesCount > 0) {
        e.preventDefault();
        onAction('cleanse');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [campfireDone, lives, maxLives, activeCursesCount, onAction, onLeave]);

  return (
    <div
      data-testid="campfire-modal"
      className="fixed inset-0 z-30 overflow-y-auto bg-[#211712] select-none"
    >
      {!artError && (
        <img
          src={campfireHearthArt}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setArtError(true)}
          className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-78"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(30,20,14,0.72) 0%, rgba(26,16,10,0.34) 44%, rgba(24,15,12,0.88) 100%)',
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="campfire-title"
        className="relative z-10 mx-auto flex min-h-full w-full max-w-5xl 2xl:max-w-6xl flex-col justify-between px-6 py-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold tracking-[0.28em] text-[#f2be69]">
              {t(language, 'campfireHeader')}
            </span>
            <h2 id="campfire-title" className="font-brush text-4xl 2xl:text-5xl tracking-[0.2em] text-[#fbf1dc]">
              {t(language, 'campfireTitle')}
            </h2>
          </div>

          <div className="parchment-subcard rounded-xl px-4 py-2 text-xs tabular-nums">
            HP <strong className="text-[#9e271e]">{lives}/{maxLives}</strong> · {t(language, 'forgeAction')}{' '}
            <strong className="text-[#9e6214]">+{forgeBonusDamage}</strong>
          </div>
        </div>

        <div className="mt-auto pb-4 pt-10">
          {!campfireDone ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                disabled={lives >= maxLives}
                data-campfire-action="rest"
                onClick={() => onAction('rest')}
                className={`game-tablet rounded-2xl border-2 border-[#64a889] bg-gradient-to-b from-[#233f36] to-[#1a2e28] p-5 text-left shadow-lg ${
                  lives >= maxLives ? 'opacity-45 cursor-not-allowed' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wider text-[#88dfc0]">
                    {t(language, 'campRestTag')}
                  </span>
                  <kbd className="rounded-lg border border-[#5ba382]/60 bg-[#14251f] px-2 py-0.5 font-mono text-[10px] text-[#88dfc0]">1</kbd>
                </div>
                <h3 className="mt-2 font-display text-xl font-bold text-[#fcf4e3]">
                  {t(language, 'campRestTitle')}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#cfe3d9]">
                  {t(language, 'campRestDetail')}
                </p>
                <div className="mt-4 text-xs font-bold text-[#95ebc4]">
                  {lives >= maxLives ? t(language, 'shopFullHp') : t(language, 'campChooseAction')}
                </div>
              </button>

              <button
                type="button"
                data-campfire-action="forge"
                onClick={() => onAction('forge')}
                className="game-tablet rounded-2xl border-2 border-[#d99e48] bg-gradient-to-b from-[#453121] to-[#302217] p-5 text-left shadow-lg"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wider text-[#f3c572]">
                    {t(language, 'campForgeTag')}
                  </span>
                  <kbd className="rounded-lg border border-[#d99e48]/60 bg-[#261a11] px-2 py-0.5 font-mono text-[10px] text-[#f3c572]">2</kbd>
                </div>
                <h3 className="mt-2 font-display text-xl font-bold text-[#fcf4e3]">
                  {t(language, 'campSmithTitle')}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#e6d7c0]">
                  {t(language, 'campSmithDetail')}
                </p>
                <div className="mt-4 text-xs font-bold text-[#f7ce7d]">
                  {t(language, 'campChooseAction')}
                </div>
              </button>

              <button
                type="button"
                data-campfire-action="meditate"
                onClick={() => onAction('meditate')}
                className="game-tablet rounded-2xl border-2 border-[#71a2d6] bg-gradient-to-b from-[#23344f] to-[#1a263b] p-5 text-left shadow-lg"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wider text-[#9bc9fa]">
                    {t(language, 'campMeditateTag')}
                  </span>
                  <kbd className="rounded-lg border border-[#71a2d6]/60 bg-[#142033] px-2 py-0.5 font-mono text-[10px] text-[#9bc9fa]">3</kbd>
                </div>
                <h3 className="mt-2 font-display text-xl font-bold text-[#fcf4e3]">
                  {t(language, 'campMeditateTitle')}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#cfe0f2]">
                  {t(language, 'campMeditateDetail')}
                </p>
                <div className="mt-4 text-xs font-bold text-[#a4d1ff]">
                  {t(language, 'campChooseAction')}
                </div>
              </button>

              <button
                type="button"
                disabled={activeCursesCount === 0}
                data-campfire-action="cleanse"
                onClick={() => onAction('cleanse')}
                className={`game-tablet rounded-2xl border-2 border-[#b291df] bg-gradient-to-b from-[#342748] to-[#261c36] p-5 text-left shadow-lg ${
                  activeCursesCount === 0 ? 'opacity-45 cursor-not-allowed' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wider text-[#cfb5f5]">
                    {t(language, 'campPurifyTag')}
                  </span>
                  <kbd className="rounded-lg border border-[#b291df]/60 bg-[#1f162e] px-2 py-0.5 font-mono text-[10px] text-[#cfb5f5]">4</kbd>
                </div>
                <h3 className="mt-2 font-display text-xl font-bold text-[#fcf4e3]">
                  {t(language, 'campPurifyTitle')}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#ddd2ee]">
                  {t(language, 'campPurifyDetail').replace('{n}', String(activeCursesCount))}
                </p>
                <div className="mt-4 text-xs font-bold text-[#d8c1fa]">
                  {activeCursesCount === 0
                    ? t(language, 'campPurifyNoCurse')
                    : t(language, 'campPurifyCount').replace('{n}', String(activeCursesCount))}
                </div>
              </button>
            </div>
          ) : (
            <div className="mx-auto max-w-md space-y-4 text-center">
              <div className="parchment-folio rounded-2xl p-4 text-sm font-semibold tracking-wide text-[#241509]">
                {t(language, 'campfireDoneText')}
              </div>
              <button
                type="button"
                data-campfire-leave="true"
                onClick={onLeave}
                className="ink-crest-cta w-full py-3 font-brush text-xl tracking-[0.26em]"
              >
                {t(language, 'campfireLeave')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
