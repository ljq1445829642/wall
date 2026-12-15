import React, { useState } from 'react';
import { AppLanguage } from '../game/settings';
import { STATUS_EFFECT_MAP } from '../game/statusEffects';
import { ActiveStatusEffect, StatusEffectId } from '../game/types';
import { StatusParchmentTooltip } from './RelicArtwork';

interface StatusEffectInkIconProps {
  id: StatusEffectId;
  className?: string;
}

/**
 * Hand-inked watercolor/gouache SVG emblems for combat debuffs.
 */
export const StatusEffectInkIcon: React.FC<StatusEffectInkIconProps> = ({
  id,
  className = 'h-7 w-7',
}) => {
  if (id === 'frozen') {
    return (
      <svg viewBox="0 0 36 36" className={`${className} status-icon-frozen`} aria-hidden="true">
        <polygon
          points="18,3 24,11 31,14 25,21 26,31 18,26 10,31 11,21 5,14 12,11"
          fill="#6ba8de"
          stroke="#131926"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <polygon
          points="18,6 22,13 18,24 14,13"
          fill="#cbe8ff"
          stroke="#131926"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M18 5 L18 28 M9 15 L27 20 M27 15 L9 20"
          stroke="#131926"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="18" cy="17.5" r="2.1" fill="#ffffff" stroke="#131926" strokeWidth="1.2" />
      </svg>
    );
  }

  if (id === 'burning') {
    return (
      <div className="relative flex items-center justify-center">
        <span
          className="status-ember-spark pointer-events-none absolute -top-1 right-0.5 h-1.5 w-1.5 rounded-full border border-[#2a170c] bg-[#f7d86a]"
          aria-hidden="true"
        />
        <svg viewBox="0 0 36 36" className={`${className} status-icon-burning`} aria-hidden="true">
          <path
            d="M18 3 C21 9, 28 13, 27 21 C27 27, 23 32, 18 32 C12 32, 8 27, 9 20 C9 15, 13 12, 13 8 C15 10, 16 7, 18 3 Z"
            fill="#de5335"
            stroke="#22120a"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M18 12 C20 16, 23 19, 22 24 C22 28, 20 30, 18 30 C15 30, 13 27, 14 23 C14 19, 16 16, 18 12 Z"
            fill="#f5b84c"
            stroke="#22120a"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M12 24 L14 25 M22 22 L24 23"
            stroke="#22120a"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  return (
    <svg viewBox="0 0 36 36" className={`${className} status-icon-stunned`} aria-hidden="true">
      <polygon
        points="18,4 22,12 31,11 25,18 29,27 20,24 14,31 13,22 5,20 12,14 9,6"
        fill="#dfaa57"
        stroke="#22170a"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <polygon
        points="18,10 21,16 26,18 20,21 18,26 15,20 10,18 15,15"
        fill="#d96b66"
        stroke="#22170a"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
};

interface StatusEffectStripProps {
  effects: ActiveStatusEffect[];
  language?: AppLanguage;
}

/**
 * Hand-inked status debuff strip anchored above the HUD action controls.
 */
export const StatusEffectStrip: React.FC<StatusEffectStripProps> = ({
  effects,
  language = 'zh',
}) => {
  const [hoveredId, setHoveredId] = useState<StatusEffectId | null>(null);

  if (effects.length === 0) return null;

  const hoveredEffect = hoveredId ? effects.find((e) => e.id === hoveredId) ?? null : null;
  const hoveredDef = hoveredEffect ? STATUS_EFFECT_MAP[hoveredEffect.id] : null;

  return (
    <div
      data-testid="hud-status-effects"
      className="pointer-events-auto relative flex flex-wrap items-center justify-end gap-2"
      aria-live="polite"
    >
      {effects.map((eff) => {
        const def = STATUS_EFFECT_MAP[eff.id];
        if (!def) return null;
        const pct = Math.max(0, Math.min(1, eff.remaining / Math.max(0.1, eff.duration)));
        const burnUrgent = eff.id === 'burning' && eff.tickTimer <= 0.7;
        const isHovered = hoveredId === eff.id;

        return (
          <button
            key={eff.id}
            type="button"
            tabIndex={-1}
            data-status-id={eff.id}
            aria-label={
              language === 'en'
                ? `${def.name}: ${def.effectSummary} (${eff.remaining.toFixed(1)}s remaining)`
                : `${def.name}：${def.effectSummary}（剩余 ${eff.remaining.toFixed(1)} 秒）`
            }
            aria-describedby={isHovered ? `hud-status-tooltip-${eff.id}` : undefined}
            onMouseEnter={() => setHoveredId(eff.id)}
            onMouseLeave={() => setHoveredId((prev) => (prev === eff.id ? null : prev))}
            onFocus={() => setHoveredId(eff.id)}
            onBlur={() => setHoveredId((prev) => (prev === eff.id ? null : prev))}
            onClick={(e) => e.currentTarget.blur()}
            className="status-badge-enter relative flex cursor-help items-center gap-2 rounded-xl border border-[#5c4329] px-2.5 py-1.5 text-left transition-transform hover:-translate-y-0.5"
            style={{
              backgroundColor: def.bgTint,
              backgroundImage:
                'repeating-linear-gradient(-45deg, rgba(255, 255, 255, 0.025) 0px, rgba(255, 255, 255, 0.025) 1px, transparent 1px, transparent 6px)',
              boxShadow: isHovered
                ? `inset 0 0 0 1px #f7de7e, 0 0 0 1px ${def.accent}, 0 6px 14px rgba(14, 18, 30, 0.7)`
                : `inset 0 0 0 1px ${burnUrgent ? '#f7d86a' : def.borderTint}, 0 4px 12px rgba(14, 18, 30, 0.62)`,
            }}
          >
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#523d28] bg-[#1c2335]/90"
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
              <div className="mt-0.5 text-[10px] text-[#d4cbb8]">{def.effectSummary}</div>
              {/* Sculpted countdown bar */}
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full border border-[#443322] bg-[#192030]">
                <div
                  className="h-full origin-left rounded-full transition-transform duration-100"
                  style={{
                    transform: `scaleX(${pct})`,
                    backgroundColor: def.accent,
                  }}
                />
              </div>
            </div>
          </button>
        );
      })}

      {hoveredEffect && hoveredDef && (
        <div className="pointer-events-none absolute bottom-[calc(100%+10px)] right-0 z-50">
          <StatusParchmentTooltip
            id={`hud-status-tooltip-${hoveredEffect.id}`}
            testId="status-tooltip"
            status={hoveredEffect}
            def={hoveredDef}
            pointerSide="bottom"
            pointerOffsetPx={178}
          />
        </div>
      )}
    </div>
  );
};
