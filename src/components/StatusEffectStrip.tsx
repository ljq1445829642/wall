import React from 'react';
import { STATUS_EFFECT_MAP } from '../game/statusEffects';
import { ActiveStatusEffect, StatusEffectId } from '../game/types';

interface StatusEffectInkIconProps {
  id: StatusEffectId;
  className?: string;
}

/**
 * Hand-inked watercolor/gouache SVG emblems for combat debuffs.
 * Features thick #080a0e contour strokes and layered pigment fills matching RelicArtwork.
 */
export const StatusEffectInkIcon: React.FC<StatusEffectInkIconProps> = ({
  id,
  className = 'h-7 w-7',
}) => {
  if (id === 'frozen') {
    return (
      <svg viewBox="0 0 36 36" className={`${className} status-icon-frozen`} aria-hidden="true">
        {/* Jagged Ice Crystal Core */}
        <polygon
          points="18,3 24,11 31,14 25,21 26,31 18,26 10,31 11,21 5,14 12,11"
          fill="#6ba8de"
          stroke="#080a0e"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <polygon
          points="18,6 22,13 18,24 14,13"
          fill="#cbe8ff"
          stroke="#080a0e"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {/* Ink Frost Cross Ribs */}
        <path
          d="M18 5 L18 28 M9 15 L27 20 M27 15 L9 20"
          stroke="#080a0e"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="18" cy="17.5" r="2.1" fill="#ffffff" stroke="#080a0e" strokeWidth="1.2" />
      </svg>
    );
  }

  if (id === 'burning') {
    return (
      <div className="relative flex items-center justify-center">
        <span
          className="status-ember-spark pointer-events-none absolute -top-1 right-0.5 h-1.5 w-1.5 border border-[#080a0e] bg-[#f7d86a]"
          aria-hidden="true"
        />
        <svg viewBox="0 0 36 36" className={`${className} status-icon-burning`} aria-hidden="true">
          {/* Outer Crimson-Amber Flame */}
          <path
            d="M18 3 C21 9, 28 13, 27 21 C27 27, 23 32, 18 32 C12 32, 8 27, 9 20 C9 15, 13 12, 13 8 C15 10, 16 7, 18 3 Z"
            fill="#de5335"
            stroke="#080a0e"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Inner Gouache Core */}
          <path
            d="M18 12 C20 16, 23 19, 22 24 C22 28, 20 30, 18 30 C15 30, 13 27, 14 23 C14 19, 16 16, 18 12 Z"
            fill="#f5b84c"
            stroke="#080a0e"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Ink Hatch Strokes */}
          <path
            d="M12 24 L14 25 M22 22 L24 23"
            stroke="#080a0e"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  return (
    <svg viewBox="0 0 36 36" className={`${className} status-icon-stunned`} aria-hidden="true">
      {/* Cracked Brass Impact Star */}
      <polygon
        points="18,4 22,12 31,11 25,18 29,27 20,24 14,31 13,22 5,20 12,14 9,6"
        fill="#dfaa57"
        stroke="#080a0e"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <polygon
        points="18,10 21,16 26,18 20,21 18,26 15,20 10,18 15,15"
        fill="#d96b66"
        stroke="#080a0e"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
};

interface StatusEffectStripProps {
  effects: ActiveStatusEffect[];
}

/**
 * Hand-inked status debuff strip anchored above the HUD action controls.
 */
export const StatusEffectStrip: React.FC<StatusEffectStripProps> = ({ effects }) => {
  if (effects.length === 0) return null;

  return (
    <div
      data-testid="hud-status-effects"
      className="pointer-events-auto flex flex-wrap items-center justify-end gap-2"
      aria-live="polite"
    >
      {effects.map((eff) => {
        const def = STATUS_EFFECT_MAP[eff.id];
        if (!def) return null;
        const pct = Math.max(0, Math.min(1, eff.remaining / Math.max(0.1, eff.duration)));
        const burnUrgent = eff.id === 'burning' && eff.tickTimer <= 0.7;

        return (
          <div
            key={eff.id}
            data-status-id={eff.id}
            title={`${def.name}：${def.effectSummary}（剩余 ${eff.remaining.toFixed(1)}s）`}
            className="status-badge-enter relative flex items-center gap-2 border-2 border-[#080a0e] px-2.5 py-1.5"
            style={{
              backgroundColor: def.bgTint,
              backgroundImage:
                'repeating-linear-gradient(-45deg, rgba(255, 255, 255, 0.025) 0px, rgba(255, 255, 255, 0.025) 1px, transparent 1px, transparent 6px)',
              boxShadow: `inset 0 0 0 1px ${burnUrgent ? '#f7d86a' : def.borderTint}, 3px 3px 0 #07080c`,
            }}
          >
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center border border-[#080a0e] bg-[#0b0d14]/85"
              style={{ boxShadow: `inset 0 0 0 1px ${def.accent}66` }}
            >
              <StatusEffectInkIcon id={eff.id} className="h-6.5 w-6.5" />
            </div>

            <div className="min-w-[54px] leading-tight">
              <div className="flex items-baseline justify-between gap-1.5">
                <span
                  className="font-display text-xs font-bold tracking-wide"
                  style={{ color: def.accent }}
                >
                  {def.badgeText}
                </span>
                <span className="text-[11px] font-bold text-[#efe8d9] tabular-nums">
                  {eff.remaining.toFixed(1)}s
                </span>
              </div>
              <div className="mt-0.5 text-[10px] text-[#c7bfa8]">{def.effectSummary}</div>
              {/* Hand-inked countdown bar */}
              <div className="mt-1 h-1 w-full overflow-hidden border border-[#080a0e] bg-[#090b10]">
                <div
                  className="h-full origin-left transition-transform duration-100"
                  style={{
                    transform: `scaleX(${pct})`,
                    backgroundColor: def.accent,
                  }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
