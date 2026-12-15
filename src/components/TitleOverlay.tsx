import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import titleRuinBackdrop from '../assets/images/title_ruin_backdrop_1796179672113.jpg';
import { CrystalAltarCanvas } from './CrystalAltarCanvas';

import { formatFloorLabel, t } from '../game/i18n';
import { ActiveRunSave, getSavedRunSummary } from '../game/runSave';
import { AppLanguage } from '../game/settings';

interface TitleOverlayProps {
  muted: boolean;
  language?: AppLanguage;
  hasModalOpen?: boolean;
  savedRun?: ActiveRunSave | null;
  onContinueRun?: () => void;
  onStart: () => void;
  onStartTutorial: () => void;
  onOpenCodex: () => void;
  onOpenSettings: () => void;
  onOpenArmory: () => void;
  onOpenLeaderboard?: () => void;
  onToggleMute: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  muted,
  language = 'zh',
  hasModalOpen = false,
  savedRun = null,
  onContinueRun,
  onStart,
  onStartTutorial,
  onOpenCodex,
  onOpenSettings,
  onOpenArmory,
  onToggleMute,
}) => {
  const [artFailed, setArtFailed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [pointerOffset, setPointerOffset] = useState({ x: 0, y: 0 });
  const [pulseTrigger, setPulseTrigger] = useState(0);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const savedSummary = savedRun ? getSavedRunSummary(savedRun) : null;

  const menuItems: Array<{
    id: string;
    label: string;
    badge?: string;
    isPrimary: boolean;
    dataAttr: Record<string, string>;
    action: () => void;
  }> = [
    ...(savedRun && savedSummary && onContinueRun
      ? [
          {
            id: 'continue',
            label: t(language, 'continueRun'),
            badge: `${formatFloorLabel(language, savedSummary.stage)} · ${savedSummary.heroName}`,
            isPrimary: true,
            dataAttr: { 'data-continue-run': 'true' },
            action: onContinueRun,
          },
        ]
      : []),
    {
      id: 'start',
      label: savedRun ? t(language, 'newRun') : t(language, 'startGame'),
      isPrimary: !savedRun,
      dataAttr: { 'data-start': 'true' },
      action: onStart,
    },
    {
      id: 'tutorial',
      label: t(language, 'tutorialMode'),
      isPrimary: false,
      dataAttr: { 'data-tutorial-start': 'true' },
      action: onStartTutorial,
    },
    {
      id: 'codex',
      label: t(language, 'codexTitle'),
      isPrimary: false,
      dataAttr: { 'data-open-codex': 'true' },
      action: onOpenCodex,
    },
    {
      id: 'armory',
      label: t(language, 'armoryTitle'),
      isPrimary: false,
      dataAttr: {},
      action: onOpenArmory,
    },
    {
      id: 'settings',
      label: t(language, 'settingsTitle'),
      isPrimary: false,
      dataAttr: { 'data-open-settings': 'true' },
      action: onOpenSettings,
    },
  ];

  // Keyboard vertical navigation (ArrowUp/ArrowDown/W/S)
  useEffect(() => {
    if (hasModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        setActiveIndex((prev) => {
          const next = (prev + 1) % menuItems.length;
          itemRefs.current[next]?.focus();
          return next;
        });
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        setActiveIndex((prev) => {
          const next = (prev - 1 + menuItems.length) % menuItems.length;
          itemRefs.current[next]?.focus();
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasModalOpen, menuItems.length]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    setPointerOffset({ x: nx, y: ny });
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        setPulseTrigger((c) => c + 1);
      }}
      className="fixed inset-0 z-20 overflow-hidden select-none"
    >
      {/* Shared SVG Filters for Hand-Inked Brush Tooth & Paper Texture */}
      <svg className="pointer-events-none absolute h-0 w-0" aria-hidden="true">
        <defs>
          <filter id="titleInkTooth" x="-5%" y="-10%" width="110%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="11" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id="titlePaperGrain" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="3" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
      </svg>

      {/* Hand-Inked Empty Sanctuary Ruin Backdrop (with gentle mouse parallax) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-transform duration-300 ease-out"
        style={{
          transform: `translate3d(${pointerOffset.x * -6}px, ${pointerOffset.y * -4}px, 0) scale(1.02)`,
        }}
      >
        {!artFailed ? (
          <img
            src={titleRuinBackdrop}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setArtFailed(true)}
            className="h-full w-full object-cover object-[72%_50%] sm:object-center"
          />
        ) : (
          <div
            className="h-full w-full"
            style={{
              background:
                'radial-gradient(ellipse at 71% 45%, rgba(214, 152, 66, 0.22) 0%, rgba(16, 22, 34, 0.92) 48%, #07080d 100%)',
            }}
          />
        )}
      </div>

      {/* Atmospheric Warm Slate-Ink Scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(96deg, rgba(18, 22, 34, 0.86) 0%, rgba(20, 25, 38, 0.68) 28%, rgba(20, 25, 38, 0.22) 52%, rgba(16, 20, 30, 0.08) 100%)',
        }}
      />

      {/* Live 60FPS 3D Rotating Hand-Inked Crystal Cluster & Orbiting Shards Inside the Arch */}
      <CrystalAltarCanvas pointerOffset={pointerOffset} pulseTrigger={pulseTrigger} />

      {/* Tactile Ink-Paper Grain Layer */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.055] mix-blend-overlay"
      >
        <rect width="100%" height="100%" filter="url(#titlePaperGrain)" />
      </svg>

      {/* Top-Right Hand-Inked Octagonal Bronze Mute Seal (Calligraphy Font) */}
      <div className="pointer-events-auto absolute top-6 right-7 2xl:top-8 2xl:right-10 z-30 flex items-center title-seal-float">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={language === 'en' ? (muted ? 'Unmute Audio' : 'Mute Audio') : (muted ? '开启音效' : '静音')}
          className="title-seal-btn group relative flex h-10 items-center gap-2 px-4 text-[#efe4cc] transition-transform duration-150 hover:-translate-y-0.5 hover:text-[#fff7e2]"
        >
          <svg
            viewBox="0 0 116 42"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <polygon
              points="8,2 108,2 114,8 114,34 108,40 8,40 2,34 2,8"
              fill="#22293d"
              fillOpacity="0.94"
              stroke="#4d351b"
              strokeWidth="2.4"
              filter="url(#titleInkTooth)"
            />
            <polygon
              points="10,4.5 106,4.5 111.5,10 111.5,32 106,37.5 10,37.5 4.5,32 4.5,10"
              fill="none"
              stroke="#c9984b"
              strokeOpacity="0.62"
              strokeWidth="1.1"
            />
          </svg>
          <span className="relative z-10 flex items-center gap-2">
            {muted ? (
              <VolumeX className="h-3.5 w-3.5 text-[#d4645c]" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[#cfa358]" />
            )}
            <span className="font-brush whitespace-nowrap text-[17px] leading-none tracking-[0.14em]">
              {muted ? t(language, 'soundMuted') : t(language, 'soundOn')}
            </span>
          </span>
        </button>
      </div>

      {/* Left-Side Calligraphic Title Crest & Sculpted Banner Stack */}
      <div className="relative z-20 flex h-full w-full max-w-[540px] 2xl:max-w-[640px] flex-col justify-end gap-4 px-6 pb-8 pt-20 sm:justify-center sm:gap-7 sm:px-14 2xl:px-24 sm:py-12">
        {/* Sweeping Heroic Brush Calligraphy Title Crest */}
        <div className="title-crest-enter relative">
          <svg
            viewBox="0 0 430 176"
            className="h-auto w-full max-w-[408px] overflow-visible"
            role="img"
            aria-label="星陨破阵"
          >
            <defs>
              <linearGradient id="titleEngravedGold" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#e5b867" />
                <stop offset="55%" stopColor="#bd873c" />
                <stop offset="100%" stopColor="#7a5121" />
              </linearGradient>
              <linearGradient id="titleCinnabarSeal" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#a4342d" />
                <stop offset="100%" stopColor="#631714" />
              </linearGradient>
            </defs>

            {/* Subtle Sumi-Ink Brush Wash Backdrop */}
            <path
              d="M10 74 Q102 42 224 58 T384 78 Q336 132 198 130 T10 108 Z"
              fill="#06070a"
              fillOpacity="0.54"
              filter="url(#titleInkTooth)"
            />

            {/* Hand-Inked Astrolabe Crest & Tapered Dry-Brush Stroke */}
            <g filter="url(#titleInkTooth)">
              <circle
                cx="36"
                cy="31"
                r="20"
                fill="#141319"
                fillOpacity="0.72"
                stroke="#b5833d"
                strokeWidth="1.2"
                strokeDasharray="5 3"
              />
              <polygon
                points="36,10 40,26 57,31 40,36 36,52 32,36 15,31 32,26"
                fill="#c99346"
                stroke="#06070a"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <circle cx="36" cy="31" r="3.4" fill="#8f2924" stroke="#06070a" strokeWidth="1.2" />
              <path
                d="M66 31 C154 25, 260 28, 378 32 C264 32, 154 31, 66 33 Z"
                fill="url(#titleEngravedGold)"
                opacity="0.9"
              />
            </g>

            {/* Artistic Chinese Brush Calligraphy Title */}
            <text
              x="10"
              y="120"
              fill="#f3ead4"
              stroke="#050609"
              strokeWidth="13"
              paintOrder="stroke fill"
              style={{
                fontFamily: '"Ma Shan Zheng", "Noto Serif SC", serif',
                fontWeight: 400,
                fontSize: '78px',
                letterSpacing: '0.08em',
              }}
            >
              星陨破阵
            </text>

            {/* Weathered Cinnabar Stamp Seal */}
            <g transform="translate(348, 60) rotate(-4)" filter="url(#titleInkTooth)">
              <rect
                x="0"
                y="0"
                width="36"
                height="52"
                rx="1.5"
                fill="url(#titleCinnabarSeal)"
                stroke="#06070a"
                strokeWidth="2.4"
              />
              <rect
                x="3.5"
                y="3.5"
                width="29"
                height="45"
                fill="none"
                stroke="#ebd3c3"
                strokeWidth="0.9"
                opacity="0.45"
              />
              <text
                x="18"
                y="24"
                textAnchor="middle"
                fill="#f6e7d8"
                style={{ fontFamily: '"Ma Shan Zheng", "Zhi Mang Xing", serif', fontSize: '18px' }}
              >
                破
              </text>
              <text
                x="18"
                y="43"
                textAnchor="middle"
                fill="#f6e7d8"
                style={{ fontFamily: '"Ma Shan Zheng", "Zhi Mang Xing", serif', fontSize: '18px' }}
              >
                阵
              </text>
            </g>

            {/* Organic Tapered Brush Slash & Cinnabar Underline */}
            <g filter="url(#titleInkTooth)">
              <path
                d="M8 140 C118 131, 234 134, 344 142 C232 140, 120 139, 8 144 Z"
                fill="url(#titleEngravedGold)"
              />
              <path
                d="M18 150 C102 146, 182 147, 244 150 C180 151, 102 150, 18 152 Z"
                fill="#99342d"
                opacity="0.92"
              />
            </g>
          </svg>
          {language === 'en' && (
            <div className="mt-1 pl-2 font-display text-xs font-bold tracking-[0.34em] text-[#e5be73]">
              PRISM BREAKER · STARFALL CITADEL
            </div>
          )}
        </div>

        {/* Diegetic Vertical Banner Scaffold (All Calligraphy Brush Typography) */}
        <nav
          aria-label="游戏主菜单"
          className="relative flex flex-col items-start gap-2 pl-4"
        >
          {/* Hand-Inked Vertical Scroll Spine */}
          <svg
            viewBox="0 0 18 320"
            preserveAspectRatio="none"
            className="pointer-events-none absolute top-1 bottom-1 left-0 w-4"
            aria-hidden="true"
          >
            <line
              x1="9"
              y1="6"
              x2="9"
              y2="314"
              stroke="#7b5c31"
              strokeWidth="1.6"
              strokeOpacity="0.7"
              filter="url(#titleInkTooth)"
            />
            <polygon points="9,0 13,6 9,12 5,6" fill="#c79345" stroke="#06070a" strokeWidth="1.4" />
            <polygon points="9,308 13,314 9,320 5,314" fill="#c79345" stroke="#06070a" strokeWidth="1.4" />
          </svg>

          {menuItems.map((item, idx) => {
            const isActive = activeIndex === idx;
            const staggerStyle = { animationDelay: `${0.08 + idx * 0.065}s` };

            if (item.isPrimary) {
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  type="button"
                  data-title-menu-item="true"
                  {...item.dataAttr}
                  style={staggerStyle}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onFocus={() => setActiveIndex(idx)}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    item.action();
                  }}
                  className="title-menu-stagger title-primary-banner group relative mb-2 flex h-[58px] w-full max-w-[320px] items-center justify-between overflow-hidden px-7 text-left focus:outline-none"
                >
                  {/* Hand-Inked Cinnabar Lacquer & Antique Brass Banner Plate */}
                  <svg
                    viewBox="0 0 320 58"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="cinnabarBannerFill" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#6c1c18" />
                        <stop offset="52%" stopColor="#892721" />
                        <stop offset="100%" stopColor="#4f1412" />
                      </linearGradient>
                      <pattern id="bannerHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
                        <line x1="0" y1="0" x2="0" y2="8" stroke="#06070a" strokeOpacity="0.22" strokeWidth="1.2" />
                      </pattern>
                    </defs>

                    <polygon
                      points="15,6 310,6 322,31 310,56 15,56 3,31"
                      fill="#040508"
                      fillOpacity="0.88"
                    />
                    <g filter="url(#titleInkTooth)">
                      <polygon
                        points="12,3 306,3 318,29 306,55 12,55 1,29"
                        fill="url(#cinnabarBannerFill)"
                        stroke="#06070a"
                        strokeWidth="2.6"
                      />
                      <polygon
                        points="12,3 306,3 318,29 306,55 12,55 1,29"
                        fill="url(#bannerHatch)"
                      />
                    </g>
                    <polygon
                      points="16,7.5 302,7.5 312,29 302,50.5 16,50.5 6.5,29"
                      fill="none"
                      stroke={isActive ? '#e8bd6d' : '#b7863f'}
                      strokeOpacity={isActive ? '0.95' : '0.7'}
                      strokeWidth="1.35"
                    />
                    <circle cx="19" cy="29" r="2.2" fill="#d8a85a" stroke="#06070a" strokeWidth="1" />
                    <circle cx="299" cy="29" r="2.2" fill="#d8a85a" stroke="#06070a" strokeWidth="1" />
                  </svg>

                  {/* Subtle Animated Gold Shimmer Sweep */}
                  <span
                    aria-hidden="true"
                    className="title-ribbon-shimmer pointer-events-none absolute inset-y-2 left-0 w-16 bg-gradient-to-r from-transparent via-[#f6d98c]/35 to-transparent"
                  />

                  <span className="relative z-10 flex items-center gap-3.5">
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:scale-110"
                      aria-hidden="true"
                    >
                      <path
                        d="M5 19 L18 6 M13 5 L19 5 L19 11"
                        fill="none"
                        stroke="#efd49d"
                        strokeWidth="2.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path d="M5.5 14.5 L9.5 18.5" stroke="#c89242" strokeWidth="2.3" strokeLinecap="round" />
                    </svg>
                    <span className="flex flex-col leading-none">
                      <span
                        className="font-calligraphy text-[29px] leading-none tracking-[0.18em] text-[#f8ecd4]"
                        style={{ textShadow: '0 2px 4px rgba(5, 6, 9, 0.96)' }}
                      >
                        {item.label}
                      </span>
                      {item.badge && (
                        <span className="mt-0.5 text-[11px] font-medium tracking-wider text-[#f3d49b]/90">
                          {item.badge}
                        </span>
                      )}
                    </span>
                  </span>

                  <span className="relative z-10 flex items-center gap-1.5" aria-hidden="true">
                    <span
                      className={`h-2.5 w-2.5 rotate-45 border border-[#06070a] transition-all duration-150 ${
                        isActive ? 'scale-110 bg-[#f4cb77]' : 'bg-[#c99546]'
                      }`}
                    />
                  </span>
                </button>
              );
            }

            return (
              <button
                key={item.id}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                type="button"
                data-title-menu-item="true"
                {...item.dataAttr}
                style={staggerStyle}
                onMouseEnter={() => setActiveIndex(idx)}
                onFocus={() => setActiveIndex(idx)}
                onClick={(e) => {
                  e.currentTarget.blur();
                  item.action();
                }}
                className={`title-menu-stagger title-slate-item group relative flex h-[46px] w-full max-w-[284px] items-center justify-between px-5 text-left transition-transform duration-150 focus:outline-none ${
                  isActive ? 'translate-x-2' : 'hover:translate-x-2'
                }`}
              >
                <svg
                  viewBox="0 0 284 46"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                  aria-hidden="true"
                >
                  <g filter="url(#titleInkTooth)">
                    <polygon
                      points="7,2 268,2 280,23 268,44 7,44 1,23"
                      fill={isActive ? '#2c273b' : '#1f2538'}
                      fillOpacity={isActive ? '0.96' : '0.88'}
                      stroke="#4a351c"
                      strokeWidth="2.2"
                    />
                  </g>
                  <polyline
                    points="10,5.5 265,5.5 275,23 265,40.5 10,40.5"
                    fill="none"
                    stroke={isActive ? '#e3b664' : '#8c6f46'}
                    strokeOpacity={isActive ? '0.9' : '0.52'}
                    strokeWidth="1.1"
                  />
                  {isActive && (
                    <polygon points="4,9 8,9 8,37 4,37" fill="#c89342" />
                  )}
                </svg>

                <span className="relative z-10 flex items-center gap-3.5">
                  <span
                    aria-hidden="true"
                    className={`h-2.5 w-2.5 rotate-45 border transition-all duration-150 ${
                      isActive
                        ? 'scale-110 border-[#06070a] bg-[#deb05f]'
                        : 'border-[#9e773e]/75 bg-[#191820] group-hover:bg-[#deb05f]'
                    }`}
                  />
                  <span
                    className={`font-brush text-[22px] leading-none tracking-[0.2em] transition-colors duration-150 ${
                      isActive ? 'text-[#fbf0d9]' : 'text-[#e2d6c0] group-hover:text-[#fbf0d9]'
                    }`}
                    style={{ textShadow: '0 2px 4px rgba(0, 0, 0, 0.96)' }}
                  >
                    {item.label}
                  </span>
                </span>

                <span
                  aria-hidden="true"
                  className={`relative z-10 text-xs font-bold tracking-widest text-[#d4a455] transition-all duration-150 ${
                    isActive
                      ? 'translate-x-0 opacity-95'
                      : '-translate-x-2 opacity-0 group-hover:translate-x-0 group-hover:opacity-80'
                  }`}
                >
                  ◆
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
