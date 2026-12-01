import React from 'react';
import { RelicDef, RelicId } from '../game/types';

export const RELIC_RARITY_LABELS: Record<RelicDef['rarity'], { label: string; color: string }> = {
  common: { label: '凡品遗物', color: '#8ab4e6' },
  rare: { label: '秘宝遗物', color: '#e6b25c' },
  boss: { label: '镇渊圣物', color: '#e67872' },
};

interface RelicInkIconProps {
  relicId: RelicId;
  className?: string;
}

/**
 * Hand-inked watercolor/gouache SVG emblems for all 10 expedition relics.
 * Uses thick #080a0e contour strokes, matte pigment fills, and subtle ink hatch lines.
 */
export const RelicInkIcon: React.FC<RelicInkIconProps> = ({ relicId, className = 'h-7 w-7' }) => {
  switch (relicId) {
    case 'ember_horn':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          {/* Demon Horn */}
          <path
            d="M8 29 C11 25, 14 21, 15 15 C16 10, 21 6, 27 5 C24 11, 24 18, 20 24 C17 28, 12 30, 8 29 Z"
            fill="#c95b3c"
            stroke="#080a0e"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M15 24 C17 20, 20 14, 24 8"
            fill="none"
            stroke="#f4c77b"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M13 21 L18 22 M15 17 L20 18 M18 13 L22 14"
            stroke="#080a0e"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          {/* Flame lick */}
          <path
            d="M22 28 C25 25, 29 24, 28 19 C31 22, 31 27, 26 30 Z"
            fill="#e8a748"
            stroke="#080a0e"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'bronze_mirror':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          {/* Octagonal Bronze Mirror */}
          <polygon
            points="13,5 23,5 30,12 30,22 23,29 13,29 6,22 6,12"
            fill="#b89054"
            stroke="#080a0e"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="17" r="7.2" fill="#d9c69e" stroke="#080a0e" strokeWidth="1.8" />
          <path
            d="M14.5 14.5 C16.5 12, 20.5 12.5, 21.5 15.5 C22.5 18.5, 19.5 21.5, 16.5 20.5"
            fill="none"
            stroke="#080a0e"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <rect x="16" y="29" width="4" height="4" rx="1" fill="#7c5d34" stroke="#080a0e" strokeWidth="1.6" />
        </svg>
      );

    case 'star_compass':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <circle cx="18" cy="19" r="11" fill="#46688e" stroke="#080a0e" strokeWidth="2.1" />
          <circle cx="18" cy="6.5" r="2.3" fill="#cf9642" stroke="#080a0e" strokeWidth="1.6" />
          <circle cx="18" cy="19" r="7.5" fill="#1e2b3c" stroke="#d8a557" strokeWidth="1.3" />
          {/* 4-point Compass Star */}
          <polygon
            points="18,10 20.3,16.7 27,19 20.3,21.3 18,28 15.7,21.3 9,19 15.7,16.7"
            fill="#e5c88e"
            stroke="#080a0e"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="19" r="1.8" fill="#c95954" stroke="#080a0e" strokeWidth="1.2" />
        </svg>
      );

    case 'shatter_maul':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          {/* Handle */}
          <path
            d="M10 28 L20 18"
            stroke="#7d5939"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path
            d="M10 28 L20 18"
            stroke="#080a0e"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Heavy Hammer Head */}
          <polygon
            points="13,10 21,6 30,15 24,23 14,15"
            fill="#a44d49"
            stroke="#080a0e"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Impact Cracks */}
          <path
            d="M18 11 L22 14 L25 12 M26 24 L29 27 M23 27 L25 30"
            fill="none"
            stroke="#f0d39c"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'crimson_chalice':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          {/* Goblet Cup */}
          <path
            d="M9 9 L27 9 L25 18 C24 22, 12 22, 11 18 Z"
            fill="#b8485b"
            stroke="#080a0e"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Stem & Base */}
          <path
            d="M18 21 L18 28 M12 29 L24 29"
            stroke="#cf9642"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M12 30 L24 30"
            stroke="#080a0e"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Blood Crest Overflow */}
          <path
            d="M12 9 C14 5, 17 7, 18 4 C20 7, 23 6, 24 9"
            fill="#e06576"
            stroke="#080a0e"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <line x1="14" y1="13" x2="15" y2="17" stroke="#f6c7cf" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'twin_satellites':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <ellipse
            cx="18"
            cy="18"
            rx="12.5"
            ry="6.5"
            transform="rotate(-28 18 18)"
            fill="none"
            stroke="#d8a557"
            strokeWidth="1.6"
            strokeDasharray="3 2.5"
          />
          <circle cx="12" cy="14" r="5.5" fill="#6b96c9" stroke="#080a0e" strokeWidth="2.1" />
          <circle cx="24" cy="22" r="5.5" fill="#d49646" stroke="#080a0e" strokeWidth="2.1" />
          <circle cx="10.5" cy="12.5" r="1.4" fill="#eef4ff" />
          <circle cx="22.5" cy="20.5" r="1.4" fill="#fff2d2" />
        </svg>
      );

    case 'thunder_prism':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <polygon
            points="18,4 30,27 6,27"
            fill="#886eb0"
            stroke="#080a0e"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <polygon
            points="18,4 18,27 6,27"
            fill="#69528f"
            opacity="0.55"
          />
          {/* Lightning Bolt */}
          <polyline
            points="19,10 15,18 20,18 16,25"
            fill="none"
            stroke="#f7de7e"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'guild_seal':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          {/* Ribbon Tails */}
          <polygon points="12,22 9,31 15,28 18,31 18,22" fill="#a83e3a" stroke="#080a0e" strokeWidth="1.7" strokeLinejoin="round" />
          <polygon points="24,22 27,31 21,28 18,31 18,22" fill="#8b312d" stroke="#080a0e" strokeWidth="1.7" strokeLinejoin="round" />
          {/* Wax Seal */}
          <circle cx="18" cy="15" r="9.5" fill="#d19a47" stroke="#080a0e" strokeWidth="2.1" />
          <circle cx="18" cy="15" r="6" fill="#e6be77" stroke="#080a0e" strokeWidth="1.4" />
          <path d="M15 15 L18 11 L21 15 L18 19 Z" fill="#a83e3a" stroke="#080a0e" strokeWidth="1.2" />
        </svg>
      );

    case 'undying_sigil':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <polygon
            points="18,4 29,12 25,29 11,29 7,12"
            fill="#4d8f72"
            stroke="#080a0e"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Golden Crack Binding */}
          <polyline
            points="18,6 15,15 21,19 17,28"
            fill="none"
            stroke="#f0d39c"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="17" r="3" fill="#efe8d9" stroke="#080a0e" strokeWidth="1.5" />
        </svg>
      );

    case 'arcane_cell':
    default:
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect
            x="7"
            y="10"
            width="22"
            height="18"
            rx="2.5"
            fill="#5673a8"
            stroke="#080a0e"
            strokeWidth="2.1"
          />
          <path d="M7 16 L29 16" stroke="#080a0e" strokeWidth="1.9" />
          <polygon
            points="18,6 23,11 18,15 13,11"
            fill="#9ec7ff"
            stroke="#080a0e"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <rect x="15" y="18" width="6" height="5" fill="#e5c88e" stroke="#080a0e" strokeWidth="1.5" />
        </svg>
      );
  }
};

export interface RelicScrollCardProps {
  relic: RelicDef;
  wrapperClassName?: string;
  bodyClassName?: string;
  medallionRef?: React.RefObject<HTMLDivElement | null>;
  hideMedallionIcon?: boolean;
}

/**
 * Hand-inked aged parchment scroll card with bronze-capped wooden rollers and crimson seal.
 * Zero backdrop-blur (compliant with WebGL HUD clarity & performance).
 */
export const RelicScrollCard: React.FC<RelicScrollCardProps> = ({
  relic,
  wrapperClassName = 'relic-scroll-unroll',
  bodyClassName = 'relic-scroll-body',
  medallionRef,
  hideMedallionIcon = false,
}) => {
  const rarityMeta = RELIC_RARITY_LABELS[relic.rarity];

  return (
    <div className={`${wrapperClassName} relative w-full max-w-[440px]`}>
      {/* Top Wooden & Bronze Scroll Roller */}
      <div
        className="relative z-10 mx-auto flex h-3.5 w-[103%] -ml-[1.5%] items-center justify-between border-2 border-[#080a0e]"
        style={{
          background: 'linear-gradient(180deg, #8e6739 0%, #5c3e1f 65%, #3d2812 100%)',
          boxShadow: '0 3px 0 rgba(7,8,12,0.85)',
        }}
      >
        <span className="h-4.5 w-3 -ml-1 border-2 border-[#080a0e] bg-[#d19a47]" />
        <span className="h-[1px] flex-1 bg-[#f4dfb6]/35 mx-1" />
        <span className="h-4.5 w-3 -mr-1 border-2 border-[#080a0e] bg-[#d19a47]" />
      </div>

      {/* Semi-transparent Hand-Inked Parchment Body */}
      <div
        className={`${bodyClassName} mx-1 border-x-2 border-[#080a0e] px-5 py-3.5`}
        style={{
          backgroundColor: 'rgba(26, 21, 16, 0.86)',
          backgroundImage:
            'repeating-linear-gradient(-45deg, rgba(232, 200, 145, 0.03) 0px, rgba(232, 200, 145, 0.03) 1px, transparent 1px, transparent 8px)',
          boxShadow:
            'inset 0 0 0 1px rgba(210, 166, 94, 0.36), 6px 8px 0 rgba(7, 8, 12, 0.72)',
        }}
      >
        <div className="flex items-center gap-3.5">
          {/* Hand-drawn Inked Relic Medallion */}
          <div
            ref={medallionRef}
            className="relative flex h-13 w-13 shrink-0 items-center justify-center border-2 border-[#080a0e]"
            style={{
              backgroundColor: 'rgba(13, 15, 22, 0.88)',
              boxShadow: `inset 0 0 0 1px ${relic.accent}, 3px 3px 0 rgba(7,8,12,0.85)`,
            }}
          >
            {!hideMedallionIcon && <RelicInkIcon relicId={relic.id} className="h-9 w-9" />}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="border border-[#080a0e] bg-[#9c3232] px-1.5 py-0.5 text-[10px] font-bold tracking-widest text-[#f7eedc]">
                新获遗物
              </span>
              <span
                className="text-[11px] font-semibold tracking-wider"
                style={{ color: rarityMeta.color }}
              >
                {rarityMeta.label}
              </span>
            </div>

            <div className="mt-1 font-brush text-2xl leading-none tracking-wider text-[#f3e6cf]">
              {relic.name}
            </div>
            <div className="mt-1 text-xs leading-snug text-[#d6cebf]">
              {relic.summary}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Wooden & Bronze Scroll Roller */}
      <div
        className="relic-scroll-bottom-roller relative z-10 mx-auto flex h-3.5 w-[103%] -ml-[1.5%] items-center justify-between border-2 border-[#080a0e]"
        style={{
          background: 'linear-gradient(180deg, #8e6739 0%, #5c3e1f 65%, #3d2812 100%)',
          boxShadow: '0 4px 0 rgba(7,8,12,0.85)',
        }}
      >
        <span className="h-4.5 w-3 -ml-1 border-2 border-[#080a0e] bg-[#d19a47]" />
        <span className="h-[1px] flex-1 bg-[#f4dfb6]/35 mx-1" />
        <span className="h-4.5 w-3 -mr-1 border-2 border-[#080a0e] bg-[#d19a47]" />
      </div>
    </div>
  );
};

interface RelicScrollBannerProps {
  relic: RelicDef;
}

/**
 * Semi-transparent unrolling parchment scroll popup shown outside combat (event/shop/map).
 */
export const RelicScrollBanner: React.FC<RelicScrollBannerProps> = ({ relic }) => {
  return (
    <div
      data-testid="relic-scroll-banner"
      className="pointer-events-none fixed inset-x-0 top-14 z-45 flex justify-center px-4"
      aria-live="polite"
    >
      <RelicScrollCard relic={relic} />
    </div>
  );
};
