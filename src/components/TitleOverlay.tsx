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
      {/* Subtle obsidian radial vignette framing the 3D sanctuary */}
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(11, 13, 18, 0.72) 0%, rgba(11, 13, 18, 0.42) 52%, rgba(11, 13, 18, 0.86) 100%)',
        }}
      />

      {/* Quiet top bar */}
      <div className="flex items-center justify-between px-6 pt-5 pointer-events-auto">
        <div className="flex items-center gap-4 text-xs tracking-wider text-[#959aa6] tabular-nums">
          <span>
            纪录 <span className="text-[#e3ded2] font-semibold ml-1">{bestScore.toLocaleString()}</span>
          </span>
          <span aria-hidden="true" className="text-white/20">·</span>
          <span>
            星髓{' '}
            <span data-testid="title-shards" className="text-[#d19a47] font-semibold ml-1">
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
          className="flex h-9 w-9 items-center justify-center rounded border border-white/10 bg-[#141720]/85 text-[#c7c2b6] transition-colors duration-150 hover:border-[#d19a47]/60 hover:text-[#e3ded2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d19a47]"
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>

      {/* Sculptural Title Lockup + Focused Actions */}
      <div className="mx-auto flex max-w-xl flex-col items-center px-6 text-center pointer-events-auto">
        <svg
          viewBox="0 0 460 132"
          className="w-full max-w-[390px] h-auto mb-7"
          role="img"
          aria-label="星陨破阵"
        >
          <defs>
            <linearGradient id="bronzeEmblem" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#e8c891" />
              <stop offset="55%" stopColor="#c99345" />
              <stop offset="100%" stopColor="#9c563a" />
            </linearGradient>
          </defs>

          <polygon
            points="230,8 252,30 230,52 208,30"
            fill="#141720"
            stroke="url(#bronzeEmblem)"
            strokeWidth="2"
          />
          <polygon points="230,15 243,30 230,45 217,30" fill="#c99345" opacity="0.22" />
          <line x1="230" y1="8" x2="230" y2="52" stroke="#c99345" strokeWidth="1.2" opacity="0.65" />
          <line x1="208" y1="30" x2="252" y2="30" stroke="#959aa6" strokeWidth="1.2" opacity="0.55" />

          <line x1="48" y1="30" x2="192" y2="30" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
          <line x1="268" y1="30" x2="412" y2="30" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />

          <text
            x="230"
            y="102"
            textAnchor="middle"
            fill="#ebe6da"
            stroke="#0d0f14"
            strokeWidth="7"
            paintOrder="stroke fill"
            style={{
              fontFamily: '"Noto Sans SC", "Chakra Petch", sans-serif',
              fontWeight: 700,
              fontSize: '46px',
              letterSpacing: '0.2em',
            }}
          >
            星陨破阵
          </text>
          <line x1="120" y1="119" x2="340" y2="119" stroke="#c99345" strokeWidth="1.5" opacity="0.55" />
        </svg>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="min-w-[164px] whitespace-nowrap shrink-0 rounded bg-[#c99345] px-8 py-3 font-display text-base font-bold tracking-widest text-[#111318] transition-colors duration-150 hover:bg-[#d8a557] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8c891]"
          >
            开始远征
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenArmory();
            }}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded border border-white/15 bg-[#151821]/90 px-5 py-3 text-sm font-medium tracking-wider text-[#d8d2c5] transition-colors duration-150 hover:border-[#c99345]/60 hover:text-[#ebe6da]"
          >
            <Hammer className="h-4 w-4 text-[#c99345]" />
            <span>工坊</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenLeaderboard();
            }}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded border border-white/15 bg-[#151821]/90 px-5 py-3 text-sm font-medium tracking-wider text-[#d8d2c5] transition-colors duration-150 hover:border-[#c99345]/60 hover:text-[#ebe6da]"
          >
            <Trophy className="h-4 w-4 text-[#c99345]" />
            <span>排行</span>
          </button>
        </div>
      </div>

      {/* Minimalist muted bottom keybind whisper */}
      <div className="px-6 pb-5 text-center">
        <p className="text-[11px] tracking-widest text-[#e3ded2]/45">
          A / D 移动 · 左键 / 空格 挥剑接球（长按蓄力） · 右键 / Shift 盾反格挡 · W 冲刺
        </p>
      </div>
    </div>
  );
};
