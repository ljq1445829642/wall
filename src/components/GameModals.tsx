import React, { useState } from 'react';
import { Trophy, RotateCcw, Play, Home, X, Hammer, Zap, Crown } from 'lucide-react';
import { getUpgradeCost, META_UPGRADE_CATALOG } from '../game/meta';
import {
  AugmentId,
  AugmentRarity,
  HudSnapshot,
  LeaderboardEntry,
  MetaState,
  MetaUpgradeId,
  RoguelikeAugment,
} from '../game/types';

const RARITY_LABEL: Record<AugmentRarity, string> = {
  common: '常见秘术',
  rare: '稀有秘术',
  epic: '史诗秘术',
};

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
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d14]/88 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="w-full max-w-sm rounded-lg border border-amber-500/40 bg-[#111521] p-6 shadow-2xl"
      >
        <h2 id="pause-title" className="font-display text-2xl font-bold tracking-wider text-slate-50">
          远征已暂停
        </h2>
        <p className="mt-1 text-xs font-mono text-slate-400 tabular-nums">
          第 {hud.stage} 层 <span aria-hidden="true">·</span> 得分 {hud.score.toLocaleString()}{' '}
          <span aria-hidden="true">·</span> 生命 {hud.lives}
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-amber-400 px-5 py-3 font-display text-sm font-bold tracking-wider text-slate-950 transition-colors hover:bg-amber-300"
          >
            <Play className="h-4 w-4" />
            <span>继续战斗</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-700 bg-[#0b0d14] px-5 py-3 font-display text-sm font-semibold tracking-wider text-slate-200 transition-colors hover:border-amber-400/70 hover:text-amber-300"
          >
            <RotateCcw className="h-4 w-4" />
            <span>重新开启远征</span>
          </button>

          <button
            type="button"
            onClick={onQuitToTitle}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-800 bg-transparent px-5 py-2.5 font-display text-sm font-semibold tracking-wider text-slate-400 transition-colors hover:border-slate-600 hover:text-slate-200"
          >
            <Home className="h-4 w-4" />
            <span>返回主菜单</span>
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
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d14]/88 p-4 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="draft-title"
        className="w-full max-w-3xl rounded-lg border border-amber-500/40 bg-[#111521] p-6 shadow-2xl"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <div className="text-xs font-mono tracking-widest text-amber-300">
              第 {stage} 层阵地突破成功
            </div>
            <h2 id="draft-title" className="mt-1 font-display text-2xl font-bold tracking-wider text-slate-50">
              选择战车秘术模块
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-400">
            从以下 {choices.length} 项铭文中择一装配，随后前往下一节点
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {choices.map((aug) => {
            const currentStacks = activeAugments[aug.id] ?? 0;
            return (
              <button
                key={aug.id}
                type="button"
                data-augment-id={aug.id}
                onClick={() => onSelect(aug.id)}
                className="group flex flex-col justify-between rounded-md border border-slate-700/80 bg-[#0b0d14] p-4 text-left transition-colors duration-150 hover:border-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span style={{ color: aug.accent }} className="font-bold">
                      {RARITY_LABEL[aug.rarity]}
                    </span>
                    <span className="text-slate-400 tabular-nums">
                      层数 {currentStacks}/{aug.maxStacks}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2">
                    <Zap className="h-4 w-4 shrink-0" style={{ color: aug.accent }} />
                    <h3 className="font-display text-lg font-bold tracking-wide text-slate-100 group-hover:text-amber-300">
                      {aug.name}
                    </h3>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-slate-300">{aug.summary}</p>
                </div>

                <div className="mt-5 border-t border-slate-800/90 pt-3 font-display text-xs font-bold tracking-wider text-amber-300">
                  装载此秘术 →
                </div>
              </button>
            );
          })}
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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0d14]/90 p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="armory-title"
        className="w-full max-w-2xl rounded-lg border border-amber-500/40 bg-[#111521] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Hammer className="h-5 w-5 text-amber-400" />
              <h2 id="armory-title" className="font-display text-2xl font-bold tracking-wider text-slate-50">
                秘宝锻造工坊
              </h2>
            </div>
            <p className="mt-1 text-xs font-mono text-slate-400 tabular-nums">
              累计远征 {meta.totalRuns} 次 <span aria-hidden="true">·</span> 最高层数 {meta.bestStage}{' '}
              <span aria-hidden="true">·</span> 讨伐领主 {meta.totalBosses} 次
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right font-mono">
              <div className="text-[10px] tracking-widest text-slate-400">可用星髓</div>
              <div data-testid="armory-shards" className="text-xl font-bold text-amber-300 tabular-nums">
                {meta.shards.toLocaleString()}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭工坊"
              className="flex h-9 w-9 items-center justify-center rounded border border-slate-700 text-slate-300 transition-colors hover:border-amber-400 hover:text-amber-300"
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
                className="flex flex-col justify-between rounded-md border border-slate-800 bg-[#0b0d14] p-4"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-base font-bold tracking-wide text-slate-100">
                      {def.name}
                    </h3>
                    <span className="font-mono text-xs text-sky-300 tabular-nums">
                      Lv {level}/{def.maxLevel}
                    </span>
                  </div>

                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{def.description}</p>
                  <p className="mt-1.5 font-mono text-[11px] text-amber-300">{def.bonusPerLevelLabel}</p>

                  {/* 5-segment progress bar */}
                  <div className="mt-2.5 flex gap-1.5" aria-hidden="true">
                    {Array.from({ length: def.maxLevel }).map((_, i) => (
                      <div
                        key={i}
                        className={`h-1.5 flex-1 rounded-xs ${i < level ? 'bg-amber-400' : 'bg-slate-800'}`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  data-upgrade-id={def.id}
                  onClick={() => onUpgrade(def.id)}
                  className={`mt-4 w-full rounded-md px-3 py-2 font-display text-xs font-bold tracking-wider transition-colors ${
                    maxed
                      ? 'bg-slate-800/70 text-slate-500 cursor-default'
                      : canAfford
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'border border-slate-800 bg-transparent text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {maxed ? '已满级' : `锻造升级 · ${cost} 星髓`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-slate-800 px-5 py-2.5 font-display text-sm font-semibold tracking-wider text-slate-100 transition-colors hover:bg-slate-700"
          >
            完成返回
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
      setErrorMsg('请输入 1–12 个字符的英雄代号。');
      return;
    }
    const saved = onSaveScore(playerName);
    if (!saved) {
      setErrorMsg('请使用汉字、字母或数字作为代号。');
      return;
    }
    setErrorMsg('');
    setSavedEntryId(saved.id);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d14]/90 p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-title"
        className={`w-full max-w-lg rounded-lg border bg-[#111521] p-6 shadow-2xl ${
          isVictory ? 'border-amber-400/60' : 'border-rose-500/45'
        }`}
      >
        <div className="flex items-baseline justify-between gap-4">
          <div className="flex items-center gap-2">
            {isVictory && <Crown className="h-6 w-6 text-amber-400" />}
            <h2
              id="gameover-title"
              className={`font-display text-3xl font-bold tracking-wider ${
                isVictory ? 'text-amber-300' : 'text-rose-400'
              }`}
            >
              {isVictory ? '渊墟凯旋' : '战车损毁'}
            </h2>
          </div>
          <span className="font-mono text-xs text-sky-300 tabular-nums">
            +{hud.shardsEarned} 星髓已入库
          </span>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-3 border-y border-slate-800 py-4">
          <div>
            <div className="text-[11px] font-mono text-slate-400">最终得分</div>
            <div className="mt-0.5 font-mono text-xl font-bold text-slate-50 tabular-nums">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-mono text-slate-400">抵达层数</div>
            <div className="mt-0.5 font-mono text-xl font-bold text-amber-300 tabular-nums">
              第 {hud.stage} 层
            </div>
          </div>
          <div>
            <div className="text-[11px] font-mono text-slate-400">最大连击</div>
            <div className="mt-0.5 font-mono text-xl font-bold text-sky-300 tabular-nums">
              {hud.maxCombo}x
            </div>
          </div>
          <div>
            <div className="text-[11px] font-mono text-slate-400">成功盾反</div>
            <div className="mt-0.5 font-mono text-xl font-bold text-emerald-300 tabular-nums">
              {hud.parriesCount} 次
            </div>
          </div>
        </div>

        {!savedEntryId ? (
          <form onSubmit={handleSubmit} className="mt-4">
            <label htmlFor="arcade-handle" className="block text-xs font-mono font-semibold tracking-wider text-slate-300">
              登记战绩至本地英雄榜
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="arcade-handle"
                type="text"
                maxLength={12}
                value={playerName}
                onChange={(e) => {
                  setPlayerName(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="输入代号（如：苍穹）"
                className="flex-1 rounded-md border border-slate-700 bg-[#0b0d14] px-3.5 py-2.5 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="submit"
                className="whitespace-nowrap shrink-0 rounded-md bg-amber-400 px-4 py-2.5 font-display text-sm font-bold tracking-wider text-slate-950 transition-colors hover:bg-amber-300"
              >
                保存战绩
              </button>
            </div>
            {errorMsg && <p className="mt-1.5 text-xs text-rose-400">{errorMsg}</p>}
          </form>
        ) : (
          <div className="mt-4 rounded-md border border-emerald-500/40 bg-emerald-950/30 px-3.5 py-2.5 text-xs font-mono text-emerald-300">
            战绩已刻录至本地英雄榜。
          </div>
        )}

        <div className="mt-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-mono font-bold tracking-wider text-slate-400">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            <span>本地英雄榜</span>
          </div>
          <div className="max-h-36 overflow-y-auto border border-slate-800 rounded-md">
            <table className="w-full text-left font-mono text-xs">
              <thead className="border-b border-slate-800 bg-[#0b0d14] text-slate-400">
                <tr>
                  <th className="px-3 py-1.5 font-medium">#</th>
                  <th className="px-3 py-1.5 font-medium">先驱者</th>
                  <th className="px-3 py-1.5 font-medium text-right">层数</th>
                  <th className="px-3 py-1.5 font-medium text-right">得分</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {leaderboard.slice(0, 5).map((entry, index) => {
                  const isCurrent = entry.id === savedEntryId;
                  return (
                    <tr
                      key={entry.id}
                      className={isCurrent ? 'bg-amber-500/15 text-amber-200 font-bold' : 'text-slate-300'}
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
            className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-amber-400 px-5 py-3 font-display text-sm font-bold tracking-wider text-slate-950 transition-colors hover:bg-amber-300"
          >
            <RotateCcw className="h-4 w-4" />
            <span>再次远征</span>
          </button>

          <button
            type="button"
            onClick={onOpenArmory}
            className="flex items-center justify-center gap-2 whitespace-nowrap rounded-md border border-amber-400/50 bg-[#0b0d14] px-4 py-3 font-display text-sm font-semibold tracking-wider text-amber-200 transition-colors hover:border-amber-300"
          >
            <Hammer className="h-4 w-4 text-amber-400" />
            <span>工坊</span>
          </button>

          <button
            type="button"
            onClick={onQuitToTitle}
            className="flex items-center justify-center gap-2 whitespace-nowrap rounded-md border border-slate-700 bg-transparent px-4 py-3 font-display text-sm font-semibold tracking-wider text-slate-300 transition-colors hover:border-slate-500 hover:text-slate-100"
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
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d14]/88 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="leaderboard-title"
        className="w-full max-w-lg rounded-lg border border-amber-500/40 bg-[#111521] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-400" />
            <h2 id="leaderboard-title" className="font-display text-2xl font-bold tracking-wider text-slate-50">
              渊墟英雄榜
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭排行榜"
            className="flex h-9 w-9 items-center justify-center rounded border border-slate-700 text-slate-300 transition-colors hover:border-amber-400 hover:text-amber-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left font-mono text-sm">
            <thead className="border-b border-slate-800 text-xs text-slate-400">
              <tr>
                <th className="py-2 pr-3 font-medium">名次</th>
                <th className="py-2 px-3 font-medium">先驱者</th>
                <th className="py-2 px-3 font-medium text-right">层数</th>
                <th className="py-2 px-3 font-medium text-right">得分</th>
                <th className="py-2 pl-3 font-medium text-right">日期</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {entries.map((entry, idx) => (
                <tr key={entry.id} className={idx === 0 ? 'text-amber-300 font-bold' : 'text-slate-200'}>
                  <td className="py-2 pr-3 tabular-nums">{idx + 1}</td>
                  <td className="py-2 px-3">{entry.name}</td>
                  <td className="py-2 px-3 text-right tabular-nums">第 {entry.stage} 层</td>
                  <td className="py-2 px-3 text-right tabular-nums">{entry.score.toLocaleString()}</td>
                  <td className="py-2 pl-3 text-right text-xs text-slate-400 tabular-nums">{entry.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-slate-800 px-5 py-2.5 font-display text-sm font-semibold tracking-wider text-slate-100 transition-colors hover:bg-slate-700"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};
