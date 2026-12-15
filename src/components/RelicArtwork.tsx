import React, { useEffect, useState } from 'react';
import { getRelicTooltipContent, RELIC_RARITY_INK_META } from '../game/relics';
import { RARITY_META } from '../game/roguelike';
import { StatusEffectDef } from '../game/statusEffects';
import { AugmentInkArt } from './AugmentInkArt';
import {
  ActiveStatusEffect,
  AugmentId,
  AugmentRarity,
  CurseDef,
  CurseId,
  RelicDef,
  RelicId,
  RoguelikeAugment,
} from '../game/types';

export const RELIC_RARITY_LABELS: Record<RelicDef['rarity'], { label: string; color: string }> = {
  common: { label: RELIC_RARITY_INK_META.common.label, color: RELIC_RARITY_INK_META.common.darkTextColor },
  rare: { label: RELIC_RARITY_INK_META.rare.label, color: RELIC_RARITY_INK_META.rare.darkTextColor },
  boss: { label: RELIC_RARITY_INK_META.boss.label, color: RELIC_RARITY_INK_META.boss.darkTextColor },
};

export type TooltipPointerSide = 'left' | 'top' | 'bottom' | 'right';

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

interface AugmentRuneBadgeIconProps {
  augmentId?: AugmentId;
  rarity: AugmentRarity;
  className?: string;
}

/**
 * Hand-inked arcane rune emblem for augments, colored by forged bronze/jade/azure/crimson rarity.
 */
export const AugmentRuneBadgeIcon: React.FC<AugmentRuneBadgeIconProps> = ({
  augmentId,
  rarity,
  className = 'h-4 w-4',
}) => {
  if (augmentId) {
    return <AugmentInkArt augmentId={augmentId} className={className} />;
  }

  const palette: Record<AugmentRarity, { fill: string; highlight: string }> = {
    white: { fill: '#cfa052', highlight: '#f7dca4' },
    green: { fill: '#4ea87b', highlight: '#a8e8c4' },
    blue: { fill: '#4e91cc', highlight: '#b8dcff' },
    red: { fill: '#cf5353', highlight: '#ffc2b8' },
  };
  const { fill, highlight } = palette[rarity];

  if (rarity === 'red') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <polygon
          points="12,2 14.8,8.6 22,9.4 16.5,14.2 18.2,21.5 12,17.6 5.8,21.5 7.5,14.2 2,9.4 9.2,8.6"
          fill={fill}
          stroke="#080a0e"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="2.6" fill={highlight} stroke="#080a0e" strokeWidth="1.2" />
      </svg>
    );
  }

  if (rarity === 'blue') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <polygon
          points="12,2 20,12 12,22 4,12"
          fill={fill}
          stroke="#080a0e"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <polygon
          points="12,6 16,12 12,18 8,12"
          fill={highlight}
          stroke="#080a0e"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  if (rarity === 'green') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <polygon
          points="12,2.5 20.5,8.5 17.5,19.5 6.5,19.5 3.5,8.5"
          fill={fill}
          stroke="#080a0e"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M12 7 L15 13 L12 16 L9 13 Z" fill={highlight} stroke="#080a0e" strokeWidth="1.2" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="7,3.5 17,3.5 21,12 17,20.5 7,20.5 3,12"
        fill={fill}
        stroke="#080a0e"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3.2" fill={highlight} stroke="#080a0e" strokeWidth="1.3" />
    </svg>
  );
};

interface CurseSigilIconProps {
  curseId: CurseId;
  className?: string;
}

/**
 * Bespoke hand-inked chromatic curse sigils (crimson/violet/ochre/cobalt wax seals — zero plain white text).
 */
export const CurseSigilIcon: React.FC<CurseSigilIconProps> = ({
  curseId,
  className = 'h-4 w-4',
}) => {
  switch (curseId) {
    case 'lead_boots':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M8 4 H15 V13 L20 16 V20 H6 V12 L8 10 Z"
            fill="#d95f43"
            stroke="#080a0e"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M7 15 H19" stroke="#f7c8a6" strokeWidth="1.4" />
          <circle cx="9.5" cy="8.5" r="1.4" fill="#f7c8a6" stroke="#080a0e" strokeWidth="1" />
        </svg>
      );
    case 'fragile_armor':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <polygon
            points="12,3 20,6.5 18,15.5 12,21 6,15.5 4,6.5"
            fill="#d64a6c"
            stroke="#080a0e"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <polyline
            points="13,5 10,11 14,13 11,19"
            fill="none"
            stroke="#ffd4df"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'frenzy_enemies':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M5 6 C7 10, 8 11, 12 10 C16 11, 17 10, 19 6 C20 12, 18 18, 12 21 C6 18, 4 12, 5 6 Z"
            fill="#9b4cc4"
            stroke="#080a0e"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <ellipse cx="12" cy="14" rx="4.2" ry="2.4" fill="#f5c9ff" stroke="#080a0e" strokeWidth="1.3" />
          <circle cx="12" cy="14" r="1.3" fill="#080a0e" />
        </svg>
      );
    case 'greedy_tax':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="#cf8636" stroke="#080a0e" strokeWidth="2" />
          <rect x="9.5" y="9.5" width="5" height="5" fill="#221208" stroke="#f7deb0" strokeWidth="1.2" />
          <path d="M5 19 L19 5" stroke="#080a0e" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'heavy_atmosphere':
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="#476cb8" stroke="#080a0e" strokeWidth="2" />
          <path
            d="M7 11 C9 8, 15 8, 17 12 C15 16, 9 16, 8 12"
            fill="none"
            stroke="#cfe3ff"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="12" cy="12" r="2" fill="#cfe3ff" stroke="#080a0e" strokeWidth="1.2" />
        </svg>
      );
  }
};

interface ParchmentTooltipShellProps {
  id?: string;
  testId?: string;
  dataAttrs?: Record<string, string | undefined>;
  pointerSide?: TooltipPointerSide;
  pointerOffsetPx?: number;
  className?: string;
  style?: React.CSSProperties;
  accentInkColor: string;
  sealColor: string;
  badgeLabel: string;
  stampLabel: string;
  title: string;
  description: string;
  footerText?: string;
  variant?: 'parchment' | 'curse';
}

export const ParchmentTooltipShell: React.FC<ParchmentTooltipShellProps> = ({
  id,
  testId,
  dataAttrs,
  pointerSide = 'left',
  pointerOffsetPx = 18,
  className = '',
  style,
  accentInkColor,
  sealColor,
  badgeLabel,
  stampLabel,
  title,
  description,
  footerText,
  variant = 'parchment',
}) => {
  const isCurse = variant === 'curse';
  const bgGradient = isCurse
    ? 'linear-gradient(166deg, #edd6c3 0%, #dfb89b 58%, #ca9577 100%)'
    : 'linear-gradient(166deg, #f3e4c3 0%, #e7d3a7 58%, #d4ba86 100%)';

  const caretClassAndStyle = (() => {
    switch (pointerSide) {
      case 'top':
        return {
          cls: 'absolute -top-[7px] h-3 w-3 rotate-45 border-l-2 border-t-2 border-[#1b1109]',
          bg: isCurse ? '#ebd1bc' : '#f1e2c0',
          pos: { left: `${pointerOffsetPx}px` } as React.CSSProperties,
        };
      case 'bottom':
        return {
          cls: 'absolute -bottom-[7px] h-3 w-3 rotate-45 border-b-2 border-r-2 border-[#1b1109]',
          bg: isCurse ? '#ce9b7f' : '#d8bf8b',
          pos: { left: `${pointerOffsetPx}px` } as React.CSSProperties,
        };
      case 'right':
        return {
          cls: 'absolute -right-[7px] h-3 w-3 rotate-45 border-r-2 border-t-2 border-[#1b1109]',
          bg: isCurse ? '#e2bea3' : '#e8d4a7',
          pos: { top: `${pointerOffsetPx}px` } as React.CSSProperties,
        };
      case 'left':
      default:
        return {
          cls: 'absolute -left-[7px] h-3 w-3 rotate-45 border-b-2 border-l-2 border-[#1b1109]',
          bg: isCurse ? '#e6c5ac' : '#ebd8ad',
          pos: { top: `${pointerOffsetPx}px` } as React.CSSProperties,
        };
    }
  })();

  return (
    <div
      id={id}
      role="tooltip"
      data-testid={testId}
      {...dataAttrs}
      className={`relic-tooltip-enter pointer-events-none relative w-[232px] rounded-xl border-2 border-[#4d3219] px-3.5 py-2.5 text-left ${className}`}
      style={{
        background: bgGradient,
        backgroundImage: `repeating-linear-gradient(-45deg, rgba(84, 52, 24, 0.036) 0px, rgba(84, 52, 24, 0.036) 1px, transparent 1px, transparent 7px), ${bgGradient}`,
        boxShadow: isCurse
          ? 'inset 0 0 0 1px rgba(132, 36, 36, 0.42), inset 0 0 18px rgba(122, 34, 34, 0.16), 0 8px 20px rgba(14, 10, 8, 0.72)'
          : 'inset 0 0 0 1px rgba(102, 66, 30, 0.36), inset 0 0 18px rgba(118, 76, 34, 0.16), 0 8px 20px rgba(14, 10, 8, 0.72)',
        ...style,
      }}
    >
      <span
        aria-hidden="true"
        className={caretClassAndStyle.cls}
        style={{ backgroundColor: caretClassAndStyle.bg, ...caretClassAndStyle.pos }}
      />

      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-1.5 top-1.5 h-2 w-2 border-r border-t border-[#3b2412]/40"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1.5 right-1.5 h-2 w-2 border-b border-r border-[#3b2412]/40"
      />

      <div className="flex items-center justify-between gap-2">
        <span
          className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.18em]"
          style={{ color: accentInkColor }}
        >
          <span
            aria-hidden="true"
            className="inline-block h-1.5 w-1.5 rotate-45 border border-[#1b1109]"
            style={{ backgroundColor: sealColor }}
          />
          {badgeLabel}
        </span>
        <span
          aria-hidden="true"
          className="text-[10px] tracking-widest text-[#6b4827]/78 font-serif"
        >
          {stampLabel}
        </span>
      </div>

      <div className="mt-0.5 font-brush text-[21px] leading-tight tracking-wider text-[#1e1108]">
        {title}
      </div>

      <div
        aria-hidden="true"
        className="my-1.5 h-[1px] w-full"
        style={{
          background:
            'linear-gradient(90deg, rgba(46, 26, 12, 0.55) 0%, rgba(46, 26, 12, 0.25) 68%, transparent 100%)',
        }}
      />

      <p className="text-xs font-medium leading-relaxed text-[#382212]">
        {description}
      </p>

      {footerText && (
        <div
          className="mt-1.5 border-t border-[#4b2d15]/20 pt-1 text-[10px] font-bold tracking-wider"
          style={{ color: accentInkColor }}
        >
          {footerText}
        </div>
      )}
    </div>
  );
};

export interface RelicParchmentTooltipProps {
  relic: RelicDef;
  id?: string;
  testId?: string;
  pointerSide?: TooltipPointerSide;
  pointerOffsetPx?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Hand-inked aged parchment tooltip displaying relic rarity, calligraphic name, and effect summary.
 * Zero backdrop-blur; uses layered parchment tones, brush ink borders, and crisp directional caret.
 */
export const RelicParchmentTooltip: React.FC<RelicParchmentTooltipProps> = ({
  relic,
  id,
  testId = 'relic-tooltip',
  pointerSide = 'left',
  pointerOffsetPx = 18,
  className = '',
  style,
}) => {
  const content = getRelicTooltipContent(relic.id) ?? {
    id: relic.id,
    name: relic.name,
    rarity: relic.rarity,
    rarityLabel: RELIC_RARITY_INK_META[relic.rarity].label,
    summary: relic.summary,
    accent: relic.accent,
    inkColor: RELIC_RARITY_INK_META[relic.rarity].parchmentInkColor,
    sealColor: RELIC_RARITY_INK_META[relic.rarity].sealColor,
  };

  return (
    <ParchmentTooltipShell
      id={id}
      testId={testId}
      dataAttrs={{ 'data-relic-id': relic.id }}
      pointerSide={pointerSide}
      pointerOffsetPx={pointerOffsetPx}
      className={className}
      style={style}
      accentInkColor={content.inkColor}
      sealColor={content.sealColor}
      badgeLabel={content.rarityLabel}
      stampLabel="印记"
      title={content.name}
      description={content.summary}
    />
  );
};

const AUGMENT_PARCHMENT_INK: Record<AugmentRarity, { inkColor: string; sealColor: string }> = {
  white: { inkColor: '#7a4b14', sealColor: '#b57b2c' },
  green: { inkColor: '#1f5c3e', sealColor: '#3f8f65' },
  blue: { inkColor: '#1e4a7a', sealColor: '#4482c4' },
  red: { inkColor: '#8c1f24', sealColor: '#bf363b' },
};

export interface AugmentParchmentTooltipProps {
  augment: RoguelikeAugment;
  count?: number;
  id?: string;
  testId?: string;
  pointerSide?: TooltipPointerSide;
  pointerOffsetPx?: number;
  className?: string;
  style?: React.CSSProperties;
}

export const AugmentParchmentTooltip: React.FC<AugmentParchmentTooltipProps> = ({
  augment,
  count = 1,
  id,
  testId = 'augment-tooltip',
  pointerSide = 'bottom',
  pointerOffsetPx = 20,
  className = '',
  style,
}) => {
  const rarity = RARITY_META[augment.rarity];
  const ink = AUGMENT_PARCHMENT_INK[augment.rarity];
  return (
    <ParchmentTooltipShell
      id={id}
      testId={testId}
      dataAttrs={{ 'data-augment-id': augment.id }}
      pointerSide={pointerSide}
      pointerOffsetPx={pointerOffsetPx}
      className={className}
      style={style}
      accentInkColor={ink.inkColor}
      sealColor={ink.sealColor}
      badgeLabel={`${rarity.label}秘术`}
      stampLabel="铭刻"
      title={augment.name}
      description={augment.summary}
      footerText={`当前层数 ${count} / ${augment.maxStacks}`}
    />
  );
};

export interface CurseParchmentTooltipProps {
  curse: CurseDef;
  id?: string;
  testId?: string;
  pointerSide?: TooltipPointerSide;
  pointerOffsetPx?: number;
  className?: string;
  style?: React.CSSProperties;
}

export const CurseParchmentTooltip: React.FC<CurseParchmentTooltipProps> = ({
  curse,
  id,
  testId = 'curse-tooltip',
  pointerSide = 'bottom',
  pointerOffsetPx = 20,
  className = '',
  style,
}) => (
  <ParchmentTooltipShell
    id={id}
    testId={testId}
    dataAttrs={{ 'data-curse-id': curse.id }}
    pointerSide={pointerSide}
    pointerOffsetPx={pointerOffsetPx}
    className={className}
    style={style}
    variant="curse"
    accentInkColor="#7c1d24"
    sealColor={curse.sealColor}
    badgeLabel="渊墟厄咒"
    stampLabel="忌印"
    title={curse.name}
    description={curse.summary}
    footerText="可于篝火或黑市泉水净化"
  />
);

export interface StatusParchmentTooltipProps {
  status: ActiveStatusEffect;
  def: StatusEffectDef;
  id?: string;
  testId?: string;
  pointerSide?: TooltipPointerSide;
  pointerOffsetPx?: number;
  className?: string;
  style?: React.CSSProperties;
}

export const StatusParchmentTooltip: React.FC<StatusParchmentTooltipProps> = ({
  status,
  def,
  id,
  testId = 'status-tooltip',
  pointerSide = 'bottom',
  pointerOffsetPx = 176,
  className = '',
  style,
}) => (
  <ParchmentTooltipShell
    id={id}
    testId={testId}
    dataAttrs={{ 'data-status-id': status.id }}
    pointerSide={pointerSide}
    pointerOffsetPx={pointerOffsetPx}
    className={className}
    style={style}
    accentInkColor={status.id === 'burning' ? '#8c2817' : status.id === 'frozen' ? '#1c4d7a' : '#734a14'}
    sealColor={def.accent}
    badgeLabel="战局减益"
    stampLabel="状态"
    title={def.name}
    description={def.effectSummary}
    footerText={`剩余 ${status.remaining.toFixed(1)} 秒`}
  />
);

export interface ActionParchmentTooltipProps {
  label: string;
  shortcut?: string;
  id?: string;
  testId?: string;
  pointerSide?: TooltipPointerSide;
  pointerOffsetPx?: number;
  className?: string;
}

export const ActionParchmentTooltip: React.FC<ActionParchmentTooltipProps> = ({
  label,
  shortcut,
  id,
  testId = 'action-tooltip',
  pointerSide = 'top',
  pointerOffsetPx = 104,
  className = '',
}) => (
  <div
    id={id}
    role="tooltip"
    data-testid={testId}
    className={`relic-tooltip-enter pointer-events-none relative whitespace-nowrap rounded-lg border border-[#4d3219] px-3 py-1 text-left ${className}`}
    style={{
      background: 'linear-gradient(166deg, #f3e4c3 0%, #e7d3a7 58%, #d4ba86 100%)',
      boxShadow:
        'inset 0 0 0 1px rgba(102, 66, 30, 0.36), 0 6px 16px rgba(14, 10, 8, 0.68)',
    }}
  >
    {pointerSide === 'top' && (
      <span
        aria-hidden="true"
        className="absolute -top-[6px] h-2.5 w-2.5 rotate-45 border-l-2 border-t-2 border-[#1b1109] bg-[#f1e2c0]"
        style={{ left: `${pointerOffsetPx}px` }}
      />
    )}
    <span className="font-display text-xs font-bold tracking-wider text-[#1e1108]">{label}</span>
    {shortcut && (
      <span className="ml-1.5 text-[10px] font-bold tracking-wider text-[#6e4522]">{shortcut}</span>
    )}
  </div>
);

export interface RelicScrollCardProps {
  relic: RelicDef;
  wrapperClassName?: string;
  bodyClassName?: string;
  medallionRef?: React.RefObject<HTMLDivElement | null>;
  hideMedallionIcon?: boolean;
  enableIconTooltip?: boolean;
  tooltipTestId?: string;
  pauseRollAnimation?: boolean;
  onIconHoverChange?: (hovered: boolean) => void;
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
  enableIconTooltip = false,
  tooltipTestId = 'relic-scroll-tooltip',
  pauseRollAnimation = false,
  onIconHoverChange,
}) => {
  const rarityMeta = RELIC_RARITY_LABELS[relic.rarity];
  const [iconHovered, setIconHovered] = useState(false);

  const canShowTooltip = enableIconTooltip && !hideMedallionIcon;
  const tooltipId = `relic-scroll-tooltip-${relic.id}`;

  const setHoverState = (next: boolean) => {
    setIconHovered(next);
    onIconHoverChange?.(next);
  };

  return (
    <div
      className={`${wrapperClassName} relative w-full max-w-[440px]`}
      style={pauseRollAnimation ? { animationPlayState: 'paused' } : undefined}
    >
      {/* Top Wooden & Bronze Scroll Roller */}
      <div
        className="relative z-10 mx-auto flex h-3.5 w-[103%] -ml-[1.5%] items-center justify-between rounded-full border border-[#3a2412]"
        style={{
          background: 'linear-gradient(180deg, #9a7040 0%, #644321 65%, #422a13 100%)',
          boxShadow: '0 4px 10px rgba(12, 9, 6, 0.65)',
        }}
      >
        <span className="h-4.5 w-3 -ml-1 rounded-full border border-[#3a2412] bg-[#d6a04c]" />
        <span className="h-[1px] flex-1 bg-[#f4dfb6]/35 mx-1" />
        <span className="h-4.5 w-3 -mr-1 rounded-full border border-[#3a2412] bg-[#d6a04c]" />
      </div>

      {/* Warm Burnished Parchment & Walnut Body */}
      <div
        className={`${bodyClassName} mx-1 rounded-b-lg border-x border-[#593b1f] px-5 py-3.5`}
        style={{
          backgroundColor: 'rgba(42, 32, 23, 0.94)',
          backgroundImage:
            'repeating-linear-gradient(-45deg, rgba(232, 200, 145, 0.038) 0px, rgba(232, 200, 145, 0.038) 1px, transparent 1px, transparent 8px)',
          boxShadow:
            'inset 0 0 0 1px rgba(214, 170, 98, 0.38), 0 12px 26px rgba(10, 8, 6, 0.68)',
          ...(pauseRollAnimation ? { animationPlayState: 'paused' as const } : {}),
        }}
      >
        <div className="flex items-center gap-3.5">
          {/* Hand-drawn Inked Relic Medallion */}
          <div
            ref={medallionRef}
            data-testid={canShowTooltip ? 'relic-scroll-icon' : undefined}
            data-relic-id={relic.id}
            tabIndex={canShowTooltip ? 0 : undefined}
            aria-label={canShowTooltip ? `${relic.name}：${relic.summary}` : undefined}
            aria-describedby={canShowTooltip && iconHovered ? tooltipId : undefined}
            onMouseEnter={canShowTooltip ? () => setHoverState(true) : undefined}
            onMouseLeave={canShowTooltip ? () => setHoverState(false) : undefined}
            onFocus={canShowTooltip ? () => setHoverState(true) : undefined}
            onBlur={canShowTooltip ? () => setHoverState(false) : undefined}
            className={`relative flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border border-[#5e4122] transition-transform ${
              canShowTooltip
                ? 'pointer-events-auto cursor-help hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e8c891]'
                : ''
            }`}
            style={{
              backgroundColor: 'rgba(28, 33, 49, 0.92)',
              boxShadow:
                canShowTooltip && iconHovered
                  ? `inset 0 0 0 1px #f7de7e, 0 0 0 1px ${relic.accent}, 0 4px 10px rgba(10, 8, 6, 0.65)`
                  : `inset 0 0 0 1px ${relic.accent}, 0 4px 10px rgba(10, 8, 6, 0.65)`,
            }}
          >
            {!hideMedallionIcon && <RelicInkIcon relicId={relic.id} className="h-9 w-9" />}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="rounded-md border border-[#521a16] bg-[#9c3232] px-2 py-0.5 text-[10px] font-bold tracking-widest text-[#f7eedc]">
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
        className="relic-scroll-bottom-roller relative z-10 mx-auto flex h-3.5 w-[103%] -ml-[1.5%] items-center justify-between rounded-full border border-[#3a2412]"
        style={{
          background: 'linear-gradient(180deg, #9a7040 0%, #644321 65%, #422a13 100%)',
          boxShadow: '0 6px 12px rgba(12, 9, 6, 0.7)',
        }}
      >
        <span className="h-4.5 w-3 -ml-1 rounded-full border border-[#3a2412] bg-[#d6a04c]" />
        <span className="h-[1px] flex-1 bg-[#f4dfb6]/35 mx-1" />
        <span className="h-4.5 w-3 -mr-1 rounded-full border border-[#3a2412] bg-[#d6a04c]" />
      </div>

      {/* Floating Hand-Inked Parchment Tooltip anchored outside overflow:hidden scroll body */}
      {canShowTooltip && iconHovered && (
        <div className="pointer-events-none absolute left-3 top-[calc(100%+10px)] z-50">
          <RelicParchmentTooltip
            id={tooltipId}
            testId={tooltipTestId}
            relic={relic}
            pointerSide="top"
            pointerOffsetPx={30}
          />
        </div>
      )}
    </div>
  );
};

interface RelicScrollBannerProps {
  relic: RelicDef;
  onTooltipHoverChange?: (hovered: boolean) => void;
}

/**
 * Semi-transparent unrolling parchment scroll popup shown outside combat (event/shop/map).
 */
export const RelicScrollBanner: React.FC<RelicScrollBannerProps> = ({
  relic,
  onTooltipHoverChange,
}) => {
  const [isIconHovered, setIsIconHovered] = useState(false);
  const [unrollSettled, setUnrollSettled] = useState(false);

  useEffect(() => {
    setUnrollSettled(false);
    const timer = window.setTimeout(() => {
      setUnrollSettled(true);
    }, 620);
    return () => window.clearTimeout(timer);
  }, [relic.id]);

  const shouldPause = isIconHovered && unrollSettled;

  useEffect(() => {
    onTooltipHoverChange?.(shouldPause);
    return () => {
      onTooltipHoverChange?.(false);
    };
  }, [shouldPause, onTooltipHoverChange]);

  return (
    <div
      data-testid="relic-scroll-banner"
      className="pointer-events-none fixed inset-x-0 top-14 z-50 flex justify-center px-4"
      aria-live="polite"
    >
      <RelicScrollCard
        relic={relic}
        enableIconTooltip
        tooltipTestId="relic-scroll-tooltip"
        pauseRollAnimation={shouldPause}
        onIconHoverChange={setIsIconHovered}
      />
    </div>
  );
};
