import React from 'react';
import { Volume2, VolumeX, Trophy, Hammer } from 'lucide-react';

interface TitleOverlayProps {
  bestScore: number;
  shards: number;
  muted: boolean;
  onStart: () => void;
  onOpenArmory: () => void;
  onOpenLeaderboard: () => void;
  onToggleMute: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  bestScore,
  shards,
  muted,
  onStart,
  onOpenArmory,
  onOpenLeaderboard,
  onToggleMute,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Calm obsidian vignette scrim over live 3D sanctuary */}
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(11, 13, 20, 0.86) 0%, rgba(11, 13, 20, 0.56) 52%, rgba(11, 13, 20, 0.90) 100%)',
        }}
      />

      {/* Top utility row */}
      <div className="flex items-center justify-between px-6 pt-5 pointer-events-auto">
        <div className="flex items-center gap-4 text-xs font-mono tracking-wider text-slate-300 tabular-nums">
          <span>
            最高纪录 · <span className="text-amber-300 font-bold">{bestScore.toLocaleString()}</span>
          </span>
          <span aria-hidden="true">/</span>
          <span>
            星髓储备 ·{' '}
            <span data-testid="title-shards" className="text-sky-300 font-bold">
              {shards.toLocaleString()}
            </span>
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? '开启音效' : '静音'}
          className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-700/80 bg-[#111521]/90 text-slate-200 transition-colors duration-150 hover:border-amber-400 hover:text-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>

      {/* Centered Hero Title Lockup */}
      <div className="mx-auto flex max-w-xl flex-col items-center px-6 text-center pointer-events-auto">
        <svg
          viewBox="0 0 460 132"
          className="w-full max-w-[440px] h-auto mb-4"
          role="img"
          aria-label="星陨破阵"
        >
          <defs>
            <linearGradient id="bronzeEmblem" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f3c677" />
              <stop offset="55%" stopColor="#e09f3e" />
              <stop offset="100%" stopColor="#d9534f" />
            </linearGradient>
          </defs>

          <polygon
            points="230,6 254,30 230,54 206,30"
            fill="#111521"
            stroke="url(#bronzeEmblem)"
            strokeWidth="2.5"
          />
          <polygon points="230,13 245,30 230,47 215,30" fill="#e09f3e" opacity="0.22" />
          <line x1="230" y1="6" x2="230" y2="54" stroke="#e09f3e" strokeWidth="1.5" opacity="0.75" />
          <line x1="206" y1="30" x2="254" y2="30" stroke="#5b9bd5" strokeWidth="1.5" opacity="0.75" />

          <line x1="36" y1="30" x2="188" y2="30" stroke="#334155" strokeWidth="2" />
          <line x1="272" y1="30" x2="424" y2="30" stroke="#334155" strokeWidth="2" />
          <rect x="184" y="27" width="6" height="6" fill="#e09f3e" />
          <rect x="270" y="27" width="6" height="6" fill="#5b9bd5" />

          <text
            x="230"
            y="100"
            textAnchor="middle"
            fill="#f8fafc"
            stroke="#0b0d14"
            strokeWidth="7"
            paintOrder="stroke fill"
            style={{
              fontFamily: '"Noto Sans SC", "Chakra Petch", sans-serif',
              fontWeight: 800,
              fontSize: '48px',
              letterSpacing: '0.16em',
            }}
          >
            星陨破阵
          </text>
          <line x1="96" y1="118" x2="364" y2="118" stroke="#e09f3e" strokeWidth="2" opacity="0.75" />
        </svg>

        <p className="mb-8 max-w-lg text-sm leading-relaxed text-slate-300">
          化身重装重剑战士深入渊墟：规划分支路线、拾取
          <span className="text-amber-300 font-semibold"> 烤鸡腿 </span>
          扩大接球体型（小心受击被打回原型！）、连续接球蓄势加速破防，并用
          <span className="text-sky-300 font-semibold"> 举盾格挡 / 盾反 </span>
          守住战线，切勿漏球染上诅咒。
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="min-w-[168px] whitespace-nowrap shrink-0 rounded-md bg-amber-400 px-7 py-3.5 font-display text-base font-bold tracking-wider text-slate-950 transition-transform duration-150 hover:bg-amber-300 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            开启远征
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenArmory();
            }}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-md border border-amber-500/45 bg-[#111521]/92 px-5 py-3.5 font-display text-sm font-semibold tracking-wider text-amber-200 transition-colors duration-150 hover:border-amber-300 hover:text-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          >
            <Hammer className="h-4 w-4 text-amber-400" />
            <span>秘宝工坊</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenLeaderboard();
            }}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-md border border-slate-700 bg-[#111521]/92 px-5 py-3.5 font-display text-sm font-semibold tracking-wider text-slate-200 transition-colors duration-150 hover:border-sky-400/70 hover:text-sky-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            <Trophy className="h-4 w-4 text-amber-400" />
            <span>英雄榜</span>
          </button>
        </div>
      </div>

      {/* Single-line control hint */}
      <div className="px-6 pb-5 text-center">
        <p className="text-xs font-mono tracking-wide text-slate-400">
          鼠标 / A D 移动 <span aria-hidden="true">·</span> 空格 / 左键 发球与轻剑气{' '}
          <span aria-hidden="true">·</span> 按住 Shift / 右键 / Q 盾反与举盾格挡{' '}
          <span aria-hidden="true">·</span> W / ↑ 疾风冲刺{' '}
          <span aria-hidden="true">·</span> P 暂停
        </p>
      </div>
    </div>
  );
};
