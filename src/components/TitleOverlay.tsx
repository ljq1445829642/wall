import React, { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import titleKeyArt from '../assets/images/title_key_art_1796103256287.jpg';

interface TitleOverlayProps {
  bestScore: number;
  shards: number;
  muted: boolean;
  onStart: () => void;
  onStartTutorial: () => void;
  onOpenArmory: () => void;
  onOpenLeaderboard: () => void;
  onToggleMute: () => void;
}

const EMBER_MOTES = [
  { left: '61%', top: '34%', delay: '0s', size: 'h-1.5 w-1.5', color: '#f7c96e' },
  { left: '68%', top: '52%', delay: '1.1s', size: 'h-1 w-1', color: '#8de2f7' },
  { left: '76%', top: '40%', delay: '2.2s', size: 'h-1.5 w-1.5', color: '#f29f54' },
  { left: '57%', top: '63%', delay: '0.6s', size: 'h-1 w-1', color: '#f7c96e' },
  { left: '72%', top: '27%', delay: '1.7s', size: 'h-1 w-1', color: '#f29f54' },
];

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  bestScore,
  shards,
  muted,
  onStart,
  onStartTutorial,
  onOpenArmory,
  onOpenLeaderboard,
  onToggleMute,
}) => {
  const [artFailed, setArtFailed] = useState(false);

  return (
    <div className="fixed inset-0 z-20 overflow-hidden select-none">
      {/* Full-Bleed Hand-Inked Game Key Illustration */}
      {!artFailed ? (
        <img
          src={titleKeyArt}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setArtFailed(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 68% 48%, rgba(214, 152, 66, 0.22) 0%, rgba(16, 22, 34, 0.92) 48%, #07080d 100%)',
          }}
        />
      )}

      {/* Atmospheric Dark Ink-Wash Scrim (preserves luminous sanctuary on right, crisp contrast on left) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(96deg, rgba(6, 7, 12, 0.94) 0%, rgba(8, 10, 16, 0.82) 28%, rgba(8, 10, 16, 0.34) 52%, rgba(6, 7, 12, 0.16) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 67% 46%, transparent 26%, rgba(5, 6, 10, 0.62) 100%)',
        }}
      />

      {/* Subtle Floating Starlight Embers over the Sanctuary */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {EMBER_MOTES.map((mote, i) => (
          <span
            key={i}
            style={{
              left: mote.left,
              top: mote.top,
              backgroundColor: mote.color,
              animationDelay: mote.delay,
              boxShadow: `0 0 10px ${mote.color}`,
            }}
            className={`ember-mote absolute rounded-full ${mote.size}`}
          />
        ))}
      </div>

      {/* Top-Right Diegetic Currency & Sound Medallions (zero website navbar) */}
      <div className="pointer-events-auto absolute top-6 right-7 z-30 flex items-center gap-3">
        <div className="game-plaque flex items-center gap-4 px-4 py-2 text-xs tabular-nums">
          <div className="flex items-center gap-1.5">
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
              <polygon
                points="10,1 14,7 19,10 14,13 10,19 6,13 1,10 6,7"
                fill="#ebb85c"
                stroke="#07080c"
                strokeWidth="1.6"
              />
            </svg>
            <span className="text-[#b5ac9a]">星髓</span>
            <strong data-testid="title-shards" className="font-bold text-[#f2ca77]">
              {shards.toLocaleString()}
            </strong>
          </div>

          <span aria-hidden="true" className="h-3.5 w-px bg-[#cf9642]/30" />

          <div className="flex items-center gap-1.5">
            <span className="text-[#b5ac9a]">最高战绩</span>
            <strong className="font-bold text-[#f3ecdc]">{bestScore.toLocaleString()}</strong>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? '开启音效' : '静音'}
          className="game-plaque flex h-9 items-center gap-1.5 px-3 text-xs text-[#e6dfd0] transition-transform hover:-translate-y-0.5 hover:text-white"
        >
          {muted ? (
            <VolumeX className="h-3.5 w-3.5 text-[#df6c65]" />
          ) : (
            <Volume2 className="h-3.5 w-3.5 text-[#7cc9a0]" />
          )}
          <span>{muted ? '静音' : '音效'}</span>
        </button>
      </div>

      {/* Left-Side Game Title Crest & Sculpted Command Stack */}
      <div className="relative z-20 flex h-full w-full max-w-[500px] flex-col justify-between px-9 py-10 sm:px-14 sm:py-12">
        {/* Calligraphic Game Emblem */}
        <div className="pt-2">
          <svg
            viewBox="0 0 380 164"
            className="w-full max-w-[368px] h-auto overflow-visible"
            role="img"
            aria-label="星陨破阵"
          >
            <defs>
              <linearGradient id="gameTitleGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fff0c9" />
                <stop offset="48%" stopColor="#dfa64f" />
                <stop offset="100%" stopColor="#9c5c26" />
              </linearGradient>
              <linearGradient id="gameTitleSeal" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#cc4842" />
                <stop offset="100%" stopColor="#7f201d" />
              </linearGradient>
            </defs>

            {/* Crossed Astral Crest & Ink Horizon */}
            <g opacity="0.94">
              <circle
                cx="34"
                cy="30"
                r="20"
                fill="none"
                stroke="#cf9642"
                strokeWidth="1.2"
                strokeDasharray="4 3"
                opacity="0.6"
              />
              <polygon
                points="34,10 38,26 54,30 38,34 34,50 30,34 14,30 30,26"
                fill="url(#gameTitleGold)"
                stroke="#07080c"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <circle cx="34" cy="30" r="3" fill="#b8423d" stroke="#07080c" strokeWidth="1.2" />
              <path
                d="M64 30 Q180 23 348 30"
                stroke="url(#gameTitleGold)"
                strokeWidth="1.5"
                fill="none"
                opacity="0.82"
              />
            </g>

            {/* Primary Hand-Inked Title Brushwork */}
            <text
              x="6"
              y="112"
              fill="#f6efe0"
              stroke="#06070b"
              strokeWidth="11"
              paintOrder="stroke fill"
              style={{
                fontFamily: '"Ma Shan Zheng", "Noto Serif SC", serif',
                fontWeight: 700,
                fontSize: '66px',
                letterSpacing: '0.1em',
              }}
            >
              星陨破阵
            </text>

            {/* Vermilion Seal Stamp */}
            <g transform="translate(314, 62) rotate(-3)">
              <rect
                x="0"
                y="0"
                width="34"
                height="48"
                rx="2"
                fill="url(#gameTitleSeal)"
                stroke="#07080c"
                strokeWidth="2.5"
              />
              <rect
                x="3.5"
                y="3.5"
                width="27"
                height="41"
                rx="1"
                fill="none"
                stroke="#fae0d2"
                strokeWidth="0.9"
                opacity="0.55"
              />
              <text
                x="17"
                y="22"
                textAnchor="middle"
                fill="#fff1e8"
                style={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, fontSize: '14px' }}
              >
                破
              </text>
              <text
                x="17"
                y="39"
                textAnchor="middle"
                fill="#fff1e8"
                style={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, fontSize: '14px' }}
              >
                阵
              </text>
            </g>

            {/* Tapered Brush Slash */}
            <path
              d="M8 131 Q136 122 304 132"
              stroke="url(#gameTitleGold)"
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M14 139 Q106 135 198 139"
              stroke="#bf4c45"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
              opacity="0.9"
            />
          </svg>

          <p className="mt-1 pl-1.5 font-display text-xs tracking-[0.34em] text-[#cbbd9f]">
            陨星遗迹 · 剑阵破劫录
          </p>
        </div>

        {/* Vertical Game Command Ribbons (Zero Web Borders/Rows/Lucide Lists) */}
        <div className="my-auto flex flex-col items-start gap-2.5 py-4" role="menu" aria-label="游戏主菜单">
          {/* Primary Embark Blade Banner */}
          <div className="mb-3 w-full max-w-[300px] border-2 border-[#06070b] bg-[#06070b] p-[2px] shadow-[5px_6px_0_rgba(4,5,9,0.95)]">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="ink-crest-cta group flex w-full items-center justify-between px-7 py-3.5 text-left"
            >
              <div className="flex items-center gap-3">
                <svg viewBox="0 0 24 24" className="h-5 w-5 transition-transform duration-150 group-hover:scale-110" aria-hidden="true">
                  <path
                    d="M4 20 L18 6 M14 4 L20 4 L20 10"
                    fill="none"
                    stroke="#1c1208"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path d="M5 15 L9 19" stroke="#7d231f" strokeWidth="2.6" strokeLinecap="round" />
                </svg>
                <span className="font-brush text-2xl tracking-[0.22em] text-[#170f06]">
                  开始远征
                </span>
              </div>
              <span className="h-2.5 w-2.5 rotate-45 bg-[#7d231f] border border-[#170f06]" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            data-tutorial-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartTutorial();
            }}
            className="game-ribbon-btn group flex w-full max-w-[260px] items-center gap-3.5 px-5 py-2.5 text-left hover:translate-x-2"
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rotate-45 border border-[#cf9642]/75 bg-[#12151f] transition-all duration-150 group-hover:scale-110 group-hover:bg-[#e8b45c]"
            />
            <span className="font-display text-lg font-bold tracking-[0.22em] text-[#efe8d9] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] group-hover:text-[#fff7e4]">
              教学演练
            </span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenArmory();
            }}
            className="game-ribbon-btn group flex w-full max-w-[260px] items-center gap-3.5 px-5 py-2.5 text-left hover:translate-x-2"
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rotate-45 border border-[#cf9642]/75 bg-[#12151f] transition-all duration-150 group-hover:scale-110 group-hover:bg-[#e8b45c]"
            />
            <span className="font-display text-lg font-bold tracking-[0.22em] text-[#efe8d9] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] group-hover:text-[#fff7e4]">
              锻造工坊
            </span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenLeaderboard();
            }}
            className="game-ribbon-btn group flex w-full max-w-[260px] items-center gap-3.5 px-5 py-2.5 text-left hover:translate-x-2"
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rotate-45 border border-[#cf9642]/75 bg-[#12151f] transition-all duration-150 group-hover:scale-110 group-hover:bg-[#e8b45c]"
            />
            <span className="font-display text-lg font-bold tracking-[0.22em] text-[#efe8d9] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] group-hover:text-[#fff7e4]">
              荣耀榜单
            </span>
          </button>
        </div>

        {/* Quiet Bottom-Left Control Glyph Strip (zero web footer border) */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-1 text-[11px] tracking-wider text-[#cfc6b4]/70">
          <span>A/D 移步</span>
          <span className="text-[#cf9642]/50">◆</span>
          <span>左键 / 空格 挥剑蓄力</span>
          <span className="text-[#cf9642]/50">◆</span>
          <span>Shift 盾反</span>
          <span className="text-[#cf9642]/50">◆</span>
          <span>W 冲刺</span>
        </div>
      </div>
    </div>
  );
};
