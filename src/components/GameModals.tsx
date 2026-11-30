import React, { useState } from 'react';
import { Trophy, RotateCcw, Play, Home, X, Hammer, Zap, Crown, Swords } from 'lucide-react';
import { HERO_CATALOG } from '../game/heroes';
import { getUpgradeCost, META_UPGRADE_CATALOG } from '../game/meta';
import { RARITY_META } from '../game/roguelike';
import {
  AugmentId,
  HeroId,
  HudSnapshot,
  LeaderboardEntry,
  MetaState,
  MetaUpgradeId,
  RoguelikeAugment,
} from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onQuitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onRestart,
  onQuitToTitle,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d12]/88 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="w-full max-w-sm rounded border border-white/10 bg-[#141720] p-6 shadow-2xl"
      >
        <h2 id="pause-title" className="font-display text-xl font-bold tracking-wider text-[#e5e0d5]">
          游戏暂停
        </h2>
        <p className="mt-1 text-xs text-[#8c919e] tabular-nums">
          第 {hud.stage} 层 · 得分 {hud.score.toLocaleString()} · 生命 {hud.lives}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded bg-[#c99345] px-5 py-2.5 text-sm font-bold tracking-wider text-[#111318] transition-colors hover:bg-[#d8a557]"
          >
            <Play className="h-4 w-4" />
            <span>继续</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded border border-white/15 bg-[#0e1017] px-5 py-2.5 text-sm text-[#d8d2c5] transition-colors hover:border-[#c99345]/60"
          >
            <RotateCcw className="h-4 w-4" />
            <span>重新开始</span>
          </button>

          <button
            type="button"
            onClick={onQuitToTitle}
            className="flex w-full items-center justify-center gap-2 rounded border border-white/10 px-5 py-2 text-sm text-[#8c919e] transition-colors hover:text-[#e5e0d5]"
          >
            <Home className="h-4 w-4" />
            <span>返回标题</span>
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
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d12]/88 p-4 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="draft-title"
        className="w-full max-w-3xl rounded border border-white/10 bg-[#141720] p-6 shadow-2xl"
      >
        <div className="flex items-baseline justify-between gap-2 border-b border-white/10 pb-3">
          <h2 id="draft-title" className="font-display text-xl font-bold tracking-wider text-[#e5e0d5]">
            选择秘术
          </h2>
          <span className="text-xs text-[#8c919e] tabular-nums">第 {stage} 层</span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-3">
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
                  borderColor: rarity.border,
                  backgroundColor: rarity.bg,
                }}
                className="group flex flex-col justify-between rounded border p-4 text-left transition-transform duration-150 hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c99345]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span
                      className="rounded px-1.5 py-0.5 font-semibold"
                      style={{
                        color: rarity.color,
                        backgroundColor: 'rgba(255,255,255,0.05)',
                      }}
                    >
                      {rarity.label}
                    </span>
                    <span className="text-[#6f7584] tabular-nums">
                      {currentStacks}/{aug.maxStacks}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2">
                    <Zap className="h-4 w-4 shrink-0" style={{ color: rarity.color }} />
                    <h3 className="text-base font-bold text-[#e5e0d5] group-hover:text-white">
                      {aug.name}
                    </h3>
                  </div>

                  <p className="mt-2 text-xs text-[#9ea3af]">{aug.summary}</p>
                </div>

                <div
                  className="mt-5 border-t border-white/5 pt-2.5 text-xs font-medium"
                  style={{ color: rarity.color }}
                >
                  装配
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

export const HeroSelectModal: React.FC<HeroSelectModalProps> = ({
  selectedHero,
  onSelectHero,
  onConfirm,
  onClose,
}) => {
  return (
    <div
      data-testid="hero-select-modal"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d12]/88 p-4 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hero-select-title"
        className="w-full max-w-3xl rounded border border-white/10 bg-[#141720] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Swords className="h-4 w-4 text-[#c99345]" />
            <h2 id="hero-select-title" className="font-display text-lg font-bold tracking-wider text-[#e5e0d5]">
              选择出征勇者
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="返回主界面"
            className="flex h-8 w-8 items-center justify-center rounded border border-white/10 text-[#959aa6] transition-colors hover:border-[#c99345]/60 hover:text-[#e5e0d5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {HERO_CATALOG.map((hero) => {
            const isSelected = hero.id === selectedHero;
            return (
              <button
                key={hero.id}
                type="button"
                data-hero-id={hero.id}
                aria-pressed={isSelected}
                onClick={() => onSelectHero(hero.id)}
                style={{
                  borderColor: isSelected ? hero.accent : 'rgba(255,255,255,0.1)',
                }}
                className={`flex flex-col justify-between rounded border p-4 text-left transition-colors ${
                  isSelected ? 'bg-[#191d29]' : 'bg-[#0e1017] hover:bg-[#151822]'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-base font-bold text-[#e5e0d5]">{hero.name}</h3>
                    <span className="text-[11px] font-medium" style={{ color: hero.accent }}>
                      {hero.title}
                    </span>
                  </div>

                  <div className="mt-2 text-xs font-semibold" style={{ color: hero.accent }}>
                    {hero.traitName}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#9ea3af]">{hero.traitSummary}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px] text-[#8c919e] tabular-nums">
                  <span>生命 {hero.startingLives}</span>
                  <span>移速 {Math.round(hero.moveSpeedScale * 100)}%</span>
                  <span>蓄力 {Math.round(hero.chargeSpeedScale * 100)}%</span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-white/10 px-4 py-2 text-sm text-[#8c919e] transition-colors hover:text-[#e5e0d5]"
          >
            返回
          </button>
          <button
            type="button"
            data-confirm-hero="true"
            onClick={() => onConfirm(selectedHero)}
            className="rounded bg-[#c99345] px-6 py-2 text-sm font-bold tracking-wider text-[#111318] transition-colors hover:bg-[#d8a557]"
          >
            踏入星图
          </button>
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
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0d12]/88 p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="armory-title"
        className="w-full max-w-2xl rounded border border-white/10 bg-[#141720] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Hammer className="h-4 w-4 text-[#c99345]" />
            <h2 id="armory-title" className="font-display text-lg font-bold tracking-wider text-[#e5e0d5]">
              锻造工坊
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right text-xs text-[#959aa6] tabular-nums">
              星髓{' '}
              <span data-testid="armory-shards" className="text-base font-bold text-[#d19a47] ml-1">
                {meta.shards.toLocaleString()}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭工坊"
              className="flex h-8 w-8 items-center justify-center rounded border border-white/10 text-[#959aa6] transition-colors hover:border-[#c99345]/60 hover:text-[#e5e0d5]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {META_UPGRADE_CATALOG.map((def) => {
            const level = meta.upgrades[def.id] ?? 0;
            const maxed = level >= def.maxLevel;
            const cost = getUpgradeCost(def, level);
            const canAfford = !maxed && meta.shards >= cost;

            return (
              <div
                key={def.id}
                className="flex flex-col justify-between rounded border border-white/10 bg-[#0e1017] p-4"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#e5e0d5]">{def.name}</h3>
                    <span className="text-xs text-[#959aa6] tabular-nums">
                      Lv {level}/{def.maxLevel}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-[#8c919e]">{def.bonusPerLevelLabel}</p>

                  <div className="mt-2.5 flex gap-1.5" aria-hidden="true">
                    {Array.from({ length: def.maxLevel }).map((_, i) => (
                      <div
                        key={i}
                        className={`h-1 flex-1 rounded-xs ${i < level ? 'bg-[#c99345]' : 'bg-white/10'}`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  data-upgrade-id={def.id}
                  onClick={() => onUpgrade(def.id)}
                  className={`mt-4 w-full rounded px-3 py-2 text-xs font-bold tabular-nums transition-colors ${
                    maxed
                      ? 'bg-[#191d28] text-[#5d6370] cursor-default'
                      : canAfford
                        ? 'bg-[#c99345] text-[#111318] hover:bg-[#d8a557]'
                        : 'border border-white/10 text-[#5d6370] cursor-not-allowed'
                  }`}
                >
                  {maxed ? '已满级' : `升级 · ${cost} 星髓`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-white/15 bg-[#191d28] px-5 py-2 text-sm text-[#e5e0d5] transition-colors hover:border-[#c99345]/60"
          >
            关闭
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
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d12]/88 p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-title"
        className="w-full max-w-lg rounded border border-white/10 bg-[#141720] p-6 shadow-2xl"
      >
        <div className="flex items-baseline justify-between gap-4">
          <div className="flex items-center gap-2">
            {isVictory && <Crown className="h-5 w-5 text-[#c99345]" />}
            <h2
              id="gameover-title"
              className={`font-display text-2xl font-bold tracking-wider ${
                isVictory ? 'text-[#d8a557]' : 'text-[#d97772]'
              }`}
            >
              {isVictory ? '凯旋而归' : '战败撤退'}
            </h2>
          </div>
          <span className="text-xs text-[#959aa6] tabular-nums">
            +{hud.shardsEarned} 星髓
          </span>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-3 border-y border-white/10 py-4">
          <div>
            <div className="text-[11px] text-[#8c919e]">得分</div>
            <div className="mt-0.5 text-lg font-bold text-[#e5e0d5] tabular-nums">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#8c919e]">层数</div>
            <div className="mt-0.5 text-lg font-bold text-[#d19a47] tabular-nums">
              第 {hud.stage} 层
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#8c919e]">连击</div>
            <div className="mt-0.5 text-lg font-bold text-[#cfd3dc] tabular-nums">
              {hud.maxCombo}x
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#8c919e]">盾反</div>
            <div className="mt-0.5 text-lg font-bold text-[#cfd3dc] tabular-nums">
              {hud.parriesCount}
            </div>
          </div>
        </div>

        {!savedEntryId ? (
          <form onSubmit={handleSubmit} className="mt-4">
            <div className="flex gap-2">
              <input
                id="arcade-handle"
                type="text"
                maxLength={12}
                value={playerName}
                onChange={(e) => {
                  setPlayerName(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="输入代号登记战绩"
                aria-label="登记战绩代号"
                className="flex-1 rounded border border-white/15 bg-[#0e1017] px-3.5 py-2 text-sm text-[#e5e0d5] placeholder:text-[#5d6370] focus:border-[#c99345] focus:outline-none"
              />
              <button
                type="submit"
                className="whitespace-nowrap shrink-0 rounded bg-[#c99345] px-4 py-2 text-sm font-bold text-[#111318] transition-colors hover:bg-[#d8a557]"
              >
                保存
              </button>
            </div>
            {errorMsg && <p className="mt-1.5 text-xs text-[#c9625d]">{errorMsg}</p>}
          </form>
        ) : (
          <div className="mt-4 rounded border border-[#63a384]/35 bg-[#121e1a] px-3.5 py-2 text-xs text-[#8bc4a8]">
            已保存至排行榜
          </div>
        )}

        <div className="mt-4">
          <div className="max-h-36 overflow-y-auto border border-white/10 rounded">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-[#0e1017] text-[#8c919e]">
                <tr>
                  <th className="px-3 py-1.5 font-medium">#</th>
                  <th className="px-3 py-1.5 font-medium">代号</th>
                  <th className="px-3 py-1.5 font-medium text-right">层数</th>
                  <th className="px-3 py-1.5 font-medium text-right">得分</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {leaderboard.slice(0, 5).map((entry, index) => {
                  const isCurrent = entry.id === savedEntryId;
                  return (
                    <tr
                      key={entry.id}
                      className={isCurrent ? 'bg-[#c99345]/15 text-[#e8c891] font-semibold' : 'text-[#b5b9c4]'}
                    >
                      <td className="px-3 py-1.5 tabular-nums">{index + 1}</td>
                      <td className="px-3 py-1.5">{entry.name}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">第 {entry.stage} 层</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{entry.score.toLocaleString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded bg-[#c99345] px-5 py-2.5 text-sm font-bold tracking-wider text-[#111318] transition-colors hover:bg-[#d8a557]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>再来一局</span>
          </button>

          <button
            type="button"
            onClick={onOpenArmory}
            className="flex items-center justify-center gap-2 whitespace-nowrap rounded border border-white/15 bg-[#0e1017] px-4 py-2.5 text-sm text-[#d8d2c5] transition-colors hover:border-[#c99345]/60"
          >
            <Hammer className="h-4 w-4 text-[#c99345]" />
            <span>工坊</span>
          </button>

          <button
            type="button"
            onClick={onQuitToTitle}
            className="flex items-center justify-center gap-2 whitespace-nowrap rounded border border-white/10 px-4 py-2.5 text-sm text-[#8c919e] transition-colors hover:text-[#e5e0d5]"
          >
            <Home className="h-4 w-4" />
            <span>主菜单</span>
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
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d12]/88 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="leaderboard-title"
        className="w-full max-w-lg rounded border border-white/10 bg-[#141720] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#c99345]" />
            <h2 id="leaderboard-title" className="font-display text-lg font-bold tracking-wider text-[#e5e0d5]">
              排行榜
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭排行榜"
            className="flex h-8 w-8 items-center justify-center rounded border border-white/10 text-[#959aa6] transition-colors hover:border-[#c99345]/60 hover:text-[#e5e0d5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-[#8c919e]">
              <tr>
                <th className="py-2 pr-3 font-medium">名次</th>
                <th className="py-2 px-3 font-medium">代号</th>
                <th className="py-2 px-3 font-medium text-right">层数</th>
                <th className="py-2 px-3 font-medium text-right">得分</th>
                <th className="py-2 pl-3 font-medium text-right">日期</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {entries.map((entry, idx) => (
                <tr key={entry.id} className={idx === 0 ? 'text-[#d8a557] font-semibold' : 'text-[#b5b9c4]'}>
                  <td className="py-2 pr-3 tabular-nums">{idx + 1}</td>
                  <td className="py-2 px-3">{entry.name}</td>
                  <td className="py-2 px-3 text-right tabular-nums">第 {entry.stage} 层</td>
                  <td className="py-2 px-3 text-right tabular-nums">{entry.score.toLocaleString()}</td>
                  <td className="py-2 pl-3 text-right text-[#6f7584] tabular-nums">{entry.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-white/15 bg-[#191d28] px-5 py-2 text-sm text-[#e5e0d5] transition-colors hover:border-[#c99345]/60"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};
