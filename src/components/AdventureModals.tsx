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
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d14]/90 p-4 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-title"
        className="w-full max-w-xl rounded-lg border border-violet-400/40 bg-[#111521] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <ScrollText className="h-5 w-5 text-violet-300" />
            <h2 id="event-title" className="font-display text-xl font-bold text-slate-50">
              {event.title}
            </h2>
          </div>
          <div className="font-mono text-xs text-slate-300 tabular-nums">
            生命 {lives} · 金币 {gold}
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-200">{event.prose}</p>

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
                  className={`rounded-md border p-3.5 text-left transition-colors ${
                    disabled
                      ? 'border-slate-800 bg-[#0b0d14]/60 text-slate-500 cursor-not-allowed'
                      : 'border-slate-700 bg-[#0b0d14] hover:border-amber-400 text-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold">{choice.label}</span>
                    {disabled && (
                      <span className="text-[11px] font-mono text-rose-400">
                        {lacksGold ? `需要 ${choice.minGold} 金币` : `需要至少 ${choice.minLives} 点生命`}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{choice.detail}</p>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="rounded-md border border-amber-500/35 bg-[#171d2b] p-4 text-sm leading-relaxed text-amber-100">
              {event.resolvedText}
            </div>
            <button
              type="button"
              data-event-continue="true"
              onClick={onContinue}
              className="w-full rounded-md bg-amber-400 px-5 py-3 font-display text-sm font-bold tracking-wider text-slate-950 transition-colors hover:bg-amber-300"
            >
              继续远征 →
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
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d14]/90 p-4 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-title"
        className="w-full max-w-3xl rounded-lg border border-emerald-500/40 bg-[#111521] p-6 shadow-2xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 id="shop-title" className="font-display text-xl font-bold text-slate-50">
                旅途秘宝黑市
              </h2>
              <p className="text-xs text-slate-400">
                遗迹商队在此贩售古遗物、秘术模块、净魂圣水与锻造组件
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 font-mono text-sm tabular-nums">
            <span className="text-rose-300">
              生命 {lives}/{maxLives}
            </span>
            {activeCursesCount > 0 && (
              <span className="text-violet-300">诅咒 {activeCursesCount}</span>
            )}
            <span className="font-bold text-amber-300">持有金币：{gold}</span>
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
                className="flex flex-col justify-between rounded-md border border-slate-800 bg-[#0b0d14] p-4"
              >
                <div>
                  <div className="text-xs font-mono font-bold" style={{ color: item.accent }}>
                    {item.kind === 'relic'
                      ? '珍稀遗物'
                      : item.kind === 'augment'
                        ? '秘术模块'
                        : item.kind === 'forge'
                          ? '武器淬炼'
                          : item.kind === 'cleanse'
                            ? '诅咒净化'
                            : '应急补给'}
                  </div>
                  <h3 className="mt-1.5 font-display text-base font-bold text-slate-100">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    {item.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canBuy}
                  data-shop-item={item.id}
                  onClick={() => onBuy(item.id)}
                  className={`mt-4 w-full rounded-md px-3 py-2 font-mono text-xs font-bold transition-colors ${
                    item.sold
                      ? 'bg-slate-800/70 text-slate-500 cursor-default'
                      : canBuy
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'border border-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {item.sold
                    ? '已售罄'
                    : fullHealBlocked
                      ? '生命已满'
                      : noCurseBlocked
                        ? '当前无诅咒'
                        : `购买 · ${item.price} 金币`}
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
            className="rounded-md bg-slate-800 px-6 py-2.5 font-display text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-700"
          >
            离开黑市，返回地图 →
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
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d14]/90 p-4 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="campfire-title"
        className="w-full max-w-2xl rounded-lg border border-amber-500/40 bg-[#111521] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-amber-400" />
            <div>
              <h2 id="campfire-title" className="font-display text-xl font-bold text-slate-50">
                星火圣坛营地
              </h2>
              <p className="text-xs text-slate-400">
                在温暖的营火旁整备战车，三选一强化你的下阶段作战能力
              </p>
            </div>
          </div>
          <div className="font-mono text-xs text-slate-300 tabular-nums">
            生命 {lives}/{maxLives} · 锻造加成 +{forgeBonusDamage}
          </div>
        </div>

        {!campfireDone ? (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              disabled={lives >= maxLives}
              data-campfire-action="rest"
              onClick={() => onAction('rest')}
              className={`flex flex-col justify-between rounded-md border p-4 text-left transition-colors ${
                lives >= maxLives
                  ? 'border-slate-800 bg-[#0b0d14]/60 text-slate-500 cursor-not-allowed'
                  : 'border-slate-700 bg-[#0b0d14] hover:border-emerald-400'
              }`}
            >
              <div>
                <Heart className="h-5 w-5 text-emerald-400" />
                <h3 className="mt-2 font-display text-base font-bold text-slate-100">圣火修补</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  修补破损战甲，立即恢复 2 点生命值（不超过上限）。
                </p>
              </div>
              <div className="mt-4 text-xs font-mono font-bold text-emerald-300">
                {lives >= maxLives ? '生命已满' : '选择休整 →'}
              </div>
            </button>

            <button
              type="button"
              data-campfire-action="forge"
              onClick={() => onAction('forge')}
              className="flex flex-col justify-between rounded-md border border-slate-700 bg-[#0b0d14] p-4 text-left transition-colors hover:border-amber-400"
            >
              <div>
                <Hammer className="h-5 w-5 text-amber-400" />
                <h3 className="mt-2 font-display text-base font-bold text-slate-100">炉火淬炼</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  淬炼星陨球核与大剑，本局炽焰重击与蓄势伤害永久 +1。
                </p>
              </div>
              <div className="mt-4 text-xs font-mono font-bold text-amber-300">
                立即淬炼 →
              </div>
            </button>

            <button
              type="button"
              data-campfire-action="meditate"
              onClick={() => onAction('meditate')}
              className="flex flex-col justify-between rounded-md border border-slate-700 bg-[#0b0d14] p-4 text-left transition-colors hover:border-sky-400"
            >
              <div>
                <Sparkles className="h-5 w-5 text-sky-400" />
                <h3 className="mt-2 font-display text-base font-bold text-slate-100">星象冥想</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  凝神参悟古碑铭文，立即进行一次三选一秘术强化。
                </p>
              </div>
              <div className="mt-4 text-xs font-mono font-bold text-sky-300">
                开始冥想 →
              </div>
            </button>

            <button
              type="button"
              disabled={activeCursesCount === 0}
              data-campfire-action="cleanse"
              onClick={() => onAction('cleanse')}
              className={`flex flex-col justify-between rounded-md border p-4 text-left transition-colors ${
                activeCursesCount === 0
                  ? 'border-slate-800 bg-[#0b0d14]/60 text-slate-500 cursor-not-allowed'
                  : 'border-slate-700 bg-[#0b0d14] hover:border-violet-400'
              }`}
            >
              <div>
                <ShieldAlert className="h-5 w-5 text-violet-400" />
                <h3 className="mt-2 font-display text-base font-bold text-slate-100">圣火驱魔</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  借助星火净化黑雾，立即驱散身上承受的 1 个遗迹诅咒。
                </p>
              </div>
              <div className="mt-4 text-xs font-mono font-bold text-violet-300">
                {activeCursesCount === 0 ? '当前无诅咒' : `净化诅咒 (${activeCursesCount}) →`}
              </div>
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="rounded-md border border-amber-500/35 bg-[#171d2b] p-4 text-sm text-amber-100">
              营地整备完毕，战车引擎与符文已重新校准，准备迎战前方敌人。
            </div>
            <button
              type="button"
              data-campfire-leave="true"
              onClick={onLeave}
              className="w-full rounded-md bg-amber-400 px-5 py-3 font-display text-sm font-bold tracking-wider text-slate-950 transition-colors hover:bg-amber-300"
            >
              拔营启程，返回地图 →
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
