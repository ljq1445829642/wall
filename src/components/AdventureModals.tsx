import React from 'react';
import { Flame, Hammer, Heart, ScrollText, ShieldAlert, ShoppingBag, Sparkles } from 'lucide-react';
import { ActiveEventState, ShopItem } from '../game/types';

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
  const isResolved = Boolean(event.resolvedText);

  return (
    <div
      data-testid="event-modal"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d12]/88 p-4 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-title"
        className="w-full max-w-lg rounded border border-white/10 bg-[#141720] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <ScrollText className="h-4 w-4 text-[#987eb8]" />
            <h2 id="event-title" className="font-display text-lg font-bold text-[#e5e0d5]">
              {event.title}
            </h2>
          </div>
          <div className="text-xs text-[#959aa6] tabular-nums">
            生命 {lives} · 金币 {gold}
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#b9bec9]">{event.prose}</p>

        {!isResolved ? (
          <div className="mt-5 flex flex-col gap-2.5">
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
                  className={`rounded border p-3.5 text-left transition-colors ${
                    disabled
                      ? 'border-white/5 bg-[#0e1017] text-[#5d6370] cursor-not-allowed'
                      : 'border-white/10 bg-[#0e1017] hover:border-[#c99345]/70 text-[#e5e0d5]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{choice.label}</span>
                    {disabled && (
                      <span className="text-[11px] text-[#c9625d]">
                        {lacksGold ? `需 ${choice.minGold} 金币` : `需 ${choice.minLives} 生命`}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#8c919e]">{choice.detail}</p>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="rounded border border-[#c99345]/30 bg-[#1a1d27] p-4 text-sm text-[#e5e0d5]">
              {event.resolvedText}
            </div>
            <button
              type="button"
              data-event-continue="true"
              onClick={onContinue}
              className="w-full rounded bg-[#c99345] px-5 py-2.5 text-sm font-bold tracking-wider text-[#111318] transition-colors hover:bg-[#d8a557]"
            >
              继续远征
            </button>
          </div>
        )}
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
  return (
    <div
      data-testid="shop-modal"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d12]/88 p-4 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-title"
        className="w-full max-w-3xl rounded border border-white/10 bg-[#141720] p-6 shadow-2xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-[#63a384]" />
            <h2 id="shop-title" className="font-display text-lg font-bold text-[#e5e0d5]">
              秘宝黑市
            </h2>
          </div>

          <div className="flex items-center gap-4 text-xs tabular-nums text-[#a4a8b3]">
            <span>
              生命 {lives}/{maxLives}
            </span>
            {activeCursesCount > 0 && <span className="text-[#c9625d]">诅咒 {activeCursesCount}</span>}
            <span className="font-semibold text-[#d19a47]">金币 {gold}</span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const fullHealBlocked = item.kind === 'heal' && lives >= maxLives;
            const noCurseBlocked = item.kind === 'cleanse' && activeCursesCount === 0;
            const canBuy = !item.sold && !fullHealBlocked && !noCurseBlocked && gold >= item.price;

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded border border-white/10 bg-[#0e1017] p-4"
              >
                <div>
                  <h3 className="text-sm font-bold text-[#e5e0d5]">{item.title}</h3>
                  <p className="mt-1.5 text-xs text-[#8c919e]">{item.description}</p>
                </div>

                <button
                  type="button"
                  disabled={!canBuy}
                  data-shop-item={item.id}
                  onClick={() => onBuy(item.id)}
                  className={`mt-4 w-full rounded px-3 py-2 text-xs font-bold tabular-nums transition-colors ${
                    item.sold
                      ? 'bg-[#191d28] text-[#5d6370] cursor-default'
                      : canBuy
                        ? 'bg-[#c99345] text-[#111318] hover:bg-[#d8a557]'
                        : 'border border-white/10 text-[#5d6370] cursor-not-allowed'
                  }`}
                >
                  {item.sold
                    ? '已售'
                    : fullHealBlocked
                      ? '生命已满'
                      : noCurseBlocked
                        ? '无诅咒'
                        : `${item.price} 金币`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            data-shop-leave="true"
            onClick={onLeave}
            className="rounded border border-white/15 bg-[#191d28] px-5 py-2 text-sm text-[#e5e0d5] transition-colors hover:border-[#c99345]/60"
          >
            离开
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
  return (
    <div
      data-testid="campfire-modal"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d12]/88 p-4 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="campfire-title"
        className="w-full max-w-2xl rounded border border-white/10 bg-[#141720] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-[#c99345]" />
            <h2 id="campfire-title" className="font-display text-lg font-bold text-[#e5e0d5]">
              星火营地
            </h2>
          </div>
          <div className="text-xs text-[#959aa6] tabular-nums">
            生命 {lives}/{maxLives} · 锻造 +{forgeBonusDamage}
          </div>
        </div>

        {!campfireDone ? (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              disabled={lives >= maxLives}
              data-campfire-action="rest"
              onClick={() => onAction('rest')}
              className={`flex flex-col justify-between rounded border p-4 text-left transition-colors ${
                lives >= maxLives
                  ? 'border-white/5 bg-[#0e1017] text-[#5d6370] cursor-not-allowed'
                  : 'border-white/10 bg-[#0e1017] hover:border-[#63a384]'
              }`}
            >
              <div>
                <Heart className="h-4 w-4 text-[#63a384]" />
                <h3 className="mt-2 text-sm font-bold text-[#e5e0d5]">休整</h3>
                <p className="mt-1 text-xs text-[#8c919e]">生命 +2</p>
              </div>
              <div className="mt-4 text-xs text-[#63a384]">
                {lives >= maxLives ? '已满' : '选择'}
              </div>
            </button>

            <button
              type="button"
              data-campfire-action="forge"
              onClick={() => onAction('forge')}
              className="flex flex-col justify-between rounded border border-white/10 bg-[#0e1017] p-4 text-left transition-colors hover:border-[#c99345]"
            >
              <div>
                <Hammer className="h-4 w-4 text-[#c99345]" />
                <h3 className="mt-2 text-sm font-bold text-[#e5e0d5]">淬炼</h3>
                <p className="mt-1 text-xs text-[#8c919e]">全伤害 +1</p>
              </div>
              <div className="mt-4 text-xs text-[#c99345]">选择</div>
            </button>

            <button
              type="button"
              data-campfire-action="meditate"
              onClick={() => onAction('meditate')}
              className="flex flex-col justify-between rounded border border-white/10 bg-[#0e1017] p-4 text-left transition-colors hover:border-[#719ac7]"
            >
              <div>
                <Sparkles className="h-4 w-4 text-[#719ac7]" />
                <h3 className="mt-2 text-sm font-bold text-[#e5e0d5]">冥想</h3>
                <p className="mt-1 text-xs text-[#8c919e]">抽取秘术</p>
              </div>
              <div className="mt-4 text-xs text-[#719ac7]">选择</div>
            </button>

            <button
              type="button"
              disabled={activeCursesCount === 0}
              data-campfire-action="cleanse"
              onClick={() => onAction('cleanse')}
              className={`flex flex-col justify-between rounded border p-4 text-left transition-colors ${
                activeCursesCount === 0
                  ? 'border-white/5 bg-[#0e1017] text-[#5d6370] cursor-not-allowed'
                  : 'border-white/10 bg-[#0e1017] hover:border-[#987eb8]'
              }`}
            >
              <div>
                <ShieldAlert className="h-4 w-4 text-[#987eb8]" />
                <h3 className="mt-2 text-sm font-bold text-[#e5e0d5]">净化</h3>
                <p className="mt-1 text-xs text-[#8c919e]">驱散 1 诅咒</p>
              </div>
              <div className="mt-4 text-xs text-[#987eb8]">
                {activeCursesCount === 0 ? '无诅咒' : `选择 (${activeCursesCount})`}
              </div>
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="rounded border border-white/10 bg-[#191d28] p-4 text-sm text-[#cfc9bc]">
              整备完成。
            </div>
            <button
              type="button"
              data-campfire-leave="true"
              onClick={onLeave}
              className="w-full rounded bg-[#c99345] px-5 py-2.5 text-sm font-bold tracking-wider text-[#111318] transition-colors hover:bg-[#d8a557]"
            >
              启程
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
