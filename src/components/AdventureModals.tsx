import React, { useState } from 'react';
import altarEventArt from '../assets/images/altar_event_art_1796103258528.jpg';
import campfireHearthArt from '../assets/images/campfire_hearth_art_1796103258028.jpg';
import mapTableWood from '../assets/images/map_table_wood_1796103256974.jpg';
import { ActiveEventState, ShopItem } from '../game/types';
import { RelicInkIcon } from './RelicArtwork';

interface EventModalProps {
  event: ActiveEventState;
  lives: number;
  gold: number;
  onChoose: (choiceId: string) => void;
  onContinue: () => void;
}

export const EventModal: React.FC<EventModalProps> = ({
  event,
  lives,
  gold,
  onChoose,
  onContinue,
}) => {
  const [artError, setArtError] = useState(false);
  const isResolved = Boolean(event.resolvedText);

  return (
    <div
      data-testid="event-modal"
      className="fixed inset-0 z-30 overflow-y-auto bg-[#07080d] select-none"
    >
      {!artError && (
        <img
          src={altarEventArt}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setArtError(true)}
          className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-55"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 42%, rgba(16, 14, 24, 0.35) 18%, rgba(6, 7, 11, 0.94) 84%)',
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-title"
        className="relative z-10 mx-auto flex min-h-full w-full max-w-2xl flex-col justify-between px-6 py-8"
      >
        <div className="flex items-center justify-between gap-4">
          <span className="text-[11px] font-bold tracking-[0.28em] text-[#b99ee6]">
            秘境奇遇
          </span>
          <div className="game-plaque flex items-center gap-3 px-3.5 py-1.5 text-xs tabular-nums text-[#e6dfd0]">
            <span>生命 <strong className="text-[#eb7b75]">{lives}</strong></span>
            <span className="text-[#cf9642]/35">·</span>
            <span>金币 <strong className="text-[#f0c46b]">{gold}</strong></span>
          </div>
        </div>

        <div className="my-auto py-6">
          <div className="game-plaque p-6 sm:p-7">
            <h2 id="event-title" className="font-brush text-3xl tracking-[0.18em] text-[#f5eddc]">
              {event.title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#cfc9bc]">{event.prose}</p>

            {!isResolved ? (
              <div className="mt-6 flex flex-col gap-3">
                {event.choices.map((choice) => {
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
                      className={`game-ribbon-btn border-2 border-[#07080c] bg-[#131622]/94 px-5 py-3.5 text-left transition-transform ${
                        disabled
                          ? 'opacity-45 text-[#696f7d] cursor-not-allowed'
                          : 'text-[#f3ecdc] hover:translate-x-1.5 hover:border-[#cf9642]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold tracking-wider">{choice.label}</span>
                        {disabled && (
                          <span className="text-[11px] text-[#e67c76]">
                            {lacksGold ? `需 ${choice.minGold} 金币` : `需 ${choice.minLives} 生命`}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#9fa4b0]">{choice.detail}</p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                <div className="border-l-2 border-[#cf9642] bg-[#141724]/92 px-4 py-3.5 text-sm leading-relaxed text-[#f3ecdc]">
                  {event.resolvedText}
                </div>
                <div className="border-2 border-[#06070b] bg-[#06070b] p-[2px]">
                  <button
                    type="button"
                    data-event-continue="true"
                    onClick={onContinue}
                    className="ink-crest-cta w-full py-3 font-brush text-xl tracking-[0.24em]"
                  >
                    继续远征
                  </button>
                </div>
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
  onBuy: (itemId: string) => void;
  onLeave: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  items,
  gold,
  lives,
  maxLives,
  activeCursesCount,
  onBuy,
  onLeave,
}) => {
  const [bgError, setBgError] = useState(false);

  return (
    <div
      data-testid="shop-modal"
      className="fixed inset-0 z-30 overflow-y-auto bg-[#090c0c] select-none"
    >
      {!bgError && (
        <img
          src={mapTableWood}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setBgError(true)}
          className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-85"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 34%, rgba(72, 148, 112, 0.16) 0%, rgba(7, 9, 12, 0.88) 66%, rgba(4, 5, 8, 0.96) 100%)',
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-title"
        className="relative z-10 mx-auto flex min-h-full w-full max-w-5xl flex-col justify-between px-6 py-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold tracking-[0.28em] text-[#78c49e]">
              行商秘柜
            </span>
            <h2 id="shop-title" className="font-brush text-4xl tracking-[0.22em] text-[#f4ecdc]">
              秘宝黑市
            </h2>
          </div>

          <div className="game-plaque flex items-center gap-4 px-4 py-2 text-xs tabular-nums text-[#cfc9bc]">
            <span>
              生命 <strong className="text-[#eb7b75]">{lives}/{maxLives}</strong>
            </span>
            {activeCursesCount > 0 && (
              <span className="text-[#e67c76]">诅咒 {activeCursesCount}</span>
            )}
            <span className="font-bold text-[#f0c46b]">金币 {gold}</span>
          </div>
        </div>

        <div className="my-auto grid grid-cols-1 gap-4 py-7 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const fullHealBlocked = item.kind === 'heal' && lives >= maxLives;
            const noCurseBlocked = item.kind === 'cleanse' && activeCursesCount === 0;
            const canBuy = !item.sold && !fullHealBlocked && !noCurseBlocked && gold >= item.price;

            return (
              <div
                key={item.id}
                className="game-plaque flex flex-col justify-between p-5"
                style={{
                  boxShadow: !item.sold
                    ? `inset 0 0 0 1px ${item.accent}66, 4px 5px 0 rgba(4,5,9,0.92)`
                    : undefined,
                }}
              >
                <div>
                  <div className="flex items-center gap-3">
                    {item.kind === 'relic' && item.relicId ? (
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-[#07080c] bg-[#121622]"
                        style={{ boxShadow: `inset 0 0 0 1px ${item.accent}` }}
                      >
                        <RelicInkIcon relicId={item.relicId} className="h-8 w-8" />
                      </div>
                    ) : (
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#07080c] bg-[#151824]"
                        style={{ boxShadow: `inset 0 0 0 1px ${item.accent}99` }}
                      >
                        <span className="h-3.5 w-3.5 rotate-45" style={{ backgroundColor: item.accent }} />
                      </div>
                    )}
                    <h3 className="font-display text-base font-bold tracking-wide text-[#f4ecdc]">
                      {item.title}
                    </h3>
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-[#a8a498]">{item.description}</p>
                </div>

                <button
                  type="button"
                  disabled={!canBuy}
                  data-shop-item={item.id}
                  onClick={() => onBuy(item.id)}
                  className={`mt-5 w-full py-2.5 text-xs font-bold tracking-[0.16em] tabular-nums ${
                    item.sold
                      ? 'border border-white/10 bg-[#151822] text-[#696f7d] cursor-default'
                      : canBuy
                        ? 'ink-btn-primary'
                        : 'border border-white/10 bg-[#10131c] text-[#696f7d] cursor-not-allowed'
                  }`}
                >
                  {item.sold
                    ? '已售罄'
                    : fullHealBlocked
                      ? '生命已满'
                      : noCurseBlocked
                        ? '无诅咒可除'
                        : `${item.price} 金币购置`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            data-shop-leave="true"
            onClick={onLeave}
            className="game-plaque px-9 py-2.5 font-display text-sm font-bold tracking-[0.22em] text-[#efe8d9] hover:text-white"
          >
            离开黑市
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
  onAction: (action: 'rest' | 'forge' | 'meditate' | 'cleanse') => void;
  onLeave: () => void;
}

export const CampfireModal: React.FC<CampfireModalProps> = ({
  lives,
  maxLives,
  forgeBonusDamage,
  activeCursesCount,
  campfireDone,
  onAction,
  onLeave,
}) => {
  const [artError, setArtError] = useState(false);

  return (
    <div
      data-testid="campfire-modal"
      className="fixed inset-0 z-30 overflow-y-auto bg-[#09080a] select-none"
    >
      {!artError && (
        <img
          src={campfireHearthArt}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setArtError(true)}
          className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-72"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(7,8,12,0.82) 0%, rgba(10,8,7,0.34) 44%, rgba(6,7,11,0.92) 100%)',
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="campfire-title"
        className="relative z-10 mx-auto flex min-h-full w-full max-w-4xl flex-col justify-between px-6 py-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold tracking-[0.3em] text-[#e8b45c]">
              夜幕扎营
            </span>
            <h2 id="campfire-title" className="font-brush text-4xl tracking-[0.22em] text-[#f5eddc]">
              星火营地
            </h2>
          </div>

          <div className="game-plaque px-4 py-2 text-xs tabular-nums text-[#dfd6c3]">
            生命 <strong className="text-[#eb7b75]">{lives}/{maxLives}</strong> · 淬炼{' '}
            <strong className="text-[#e8b45c]">+{forgeBonusDamage}</strong>
          </div>
        </div>

        <div className="mt-auto pb-4 pt-12">
          {!campfireDone ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                disabled={lives >= maxLives}
                data-campfire-action="rest"
                onClick={() => onAction('rest')}
                className={`game-tablet border-2 border-[#07080c] bg-[#121a17]/95 p-5 text-left ${
                  lives >= maxLives ? 'opacity-45 cursor-not-allowed' : ''
                }`}
                style={{ boxShadow: 'inset 0 0 0 1.5px #6eb89688' }}
              >
                <div className="text-[11px] font-bold tracking-wider text-[#6eb896]">围炉安歇</div>
                <h3 className="mt-1.5 font-display text-xl font-bold text-[#f3ecdc]">休整</h3>
                <p className="mt-1.5 text-xs text-[#b5bdb8]">回复 2 点生命</p>
                <div className="mt-4 text-xs font-bold text-[#6eb896]">
                  {lives >= maxLives ? '生命已满' : '行此策'}
                </div>
              </button>

              <button
                type="button"
                data-campfire-action="forge"
                onClick={() => onAction('forge')}
                className="game-tablet border-2 border-[#07080c] bg-[#1d1711]/95 p-5 text-left"
                style={{ boxShadow: 'inset 0 0 0 1.5px #cf964299' }}
              >
                <div className="text-[11px] font-bold tracking-wider text-[#e8b45c]">烈火铸锋</div>
                <h3 className="mt-1.5 font-display text-xl font-bold text-[#f3ecdc]">淬炼</h3>
                <p className="mt-1.5 text-xs text-[#c7baa6]">本局全伤害 +1</p>
                <div className="mt-4 text-xs font-bold text-[#e8b45c]">行此策</div>
              </button>

              <button
                type="button"
                data-campfire-action="meditate"
                onClick={() => onAction('meditate')}
                className="game-tablet border-2 border-[#07080c] bg-[#121723]/95 p-5 text-left"
                style={{ boxShadow: 'inset 0 0 0 1.5px #78a5d499' }}
              >
                <div className="text-[11px] font-bold tracking-wider text-[#78a5d4]">观星悟道</div>
                <h3 className="mt-1.5 font-display text-xl font-bold text-[#f3ecdc]">冥想</h3>
                <p className="mt-1.5 text-xs text-[#b4beca]">立即抽取秘术</p>
                <div className="mt-4 text-xs font-bold text-[#78a5d4]">行此策</div>
              </button>

              <button
                type="button"
                disabled={activeCursesCount === 0}
                data-campfire-action="cleanse"
                onClick={() => onAction('cleanse')}
                className={`game-tablet border-2 border-[#07080c] bg-[#191322]/95 p-5 text-left ${
                  activeCursesCount === 0 ? 'opacity-45 cursor-not-allowed' : ''
                }`}
                style={{ boxShadow: 'inset 0 0 0 1.5px #aa8fd188' }}
              >
                <div className="text-[11px] font-bold tracking-wider text-[#aa8fd1]">驱邪净魂</div>
                <h3 className="mt-1.5 font-display text-xl font-bold text-[#f3ecdc]">净化</h3>
                <p className="mt-1.5 text-xs text-[#bbb4c7]">驱散 1 道诅咒</p>
                <div className="mt-4 text-xs font-bold text-[#aa8fd1]">
                  {activeCursesCount === 0 ? '暂无诅咒' : `净化 (${activeCursesCount})`}
                </div>
              </button>
            </div>
          ) : (
            <div className="mx-auto max-w-md space-y-4 text-center">
              <div className="game-plaque p-4 text-sm tracking-wide text-[#f3ecdc]">
                余烬未熄，整装再行。
              </div>
              <div className="border-2 border-[#06070b] bg-[#06070b] p-[2px]">
                <button
                  type="button"
                  data-campfire-leave="true"
                  onClick={onLeave}
                  className="ink-crest-cta w-full py-3 font-brush text-xl tracking-[0.28em]"
                >
                  拔营启程
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
