import React, { useEffect, useState } from 'react';
import { ComboMeterTier, getComboMeterTierMeta } from '../game/comboMeter';

interface ComboMeterProps {
  fill: number;
  tier: ComboMeterTier;
  label: string;
  rallyCount: number;
  comboCount: number;
  burstSeq: number;
}

const BURST_SPARK_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export const ComboMeter: React.FC<ComboMeterProps> = ({
  fill,
  tier,
  label,
  rallyCount,
  comboCount,
  burstSeq,
}) => {
  const [activeBurstSeq, setActiveBurstSeq] = useState(0);

  useEffect(() => {
    if (burstSeq <= 0) {
      setActiveBurstSeq(0);
      return;
    }
    setActiveBurstSeq(burstSeq);
    const timer = window.setTimeout(() => {
      setActiveBurstSeq((curr) => (curr === burstSeq ? 0 : curr));
    }, 540);
    return () => window.clearTimeout(timer);
  }, [burstSeq]);

  const meta = getComboMeterTierMeta(tier);
  const clampedFill = Math.max(0, Math.min(1, Number.isFinite(fill) ? fill : 0));
  const isBursting = activeBurstSeq > 0;
  const pulseClass =
    tier === 3
      ? 'combo-pulse-t3'
      : tier === 2
        ? 'combo-pulse-t2'
        : tier === 1
          ? 'combo-pulse-t1'
          : '';

  return (
    <div
      data-testid="hud-combo-meter"
      data-combo-tier={tier}
      data-combo-burst={burstSeq}
      data-burst-active={isBursting ? 'true' : 'false'}
      aria-label={`连返节奏 ${label} ${Math.round(clampedFill * 100)}%`}
      className={`pointer-events-none relative select-none ${isBursting ? 'combo-tier-burst' : ''}`}
    >
      {/* Tier-Up Burst Shockwave & Ink Sparks */}
      {isBursting && (
        <div
          key={`burst-${activeBurstSeq}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
        >
          <span
            className="combo-burst-ring absolute -inset-2 border-2"
            style={{ borderColor: meta.accent }}
          />
          {BURST_SPARK_ANGLES.map((deg, idx) => (
            <span
              key={deg}
              className="combo-burst-spark absolute h-2 w-2 border border-[#080a0e]"
              style={
                {
                  backgroundColor: idx % 2 === 0 ? meta.accent : '#f5d482',
                  '--spark-tx': `${Math.round(Math.cos((deg * Math.PI) / 180) * (idx % 2 === 0 ? 74 : 52))}px`,
                  '--spark-ty': `${Math.round(Math.sin((deg * Math.PI) / 180) * (idx % 2 === 0 ? 34 : 26))}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Hand-Inked Bronze & Iron Meter Chassis */}
      <div
        className="relative flex w-[212px] sm:w-[248px] items-center gap-2.5 border-2 border-[#080a0e] px-2.5 py-1.5"
        style={{
          backgroundColor: 'rgba(14, 17, 25, 0.9)',
          backgroundImage:
            'repeating-linear-gradient(-45deg, rgba(212, 168, 92, 0.03) 0px, rgba(212, 168, 92, 0.03) 1px, transparent 1px, transparent 6px)',
          boxShadow:
            tier >= 1
              ? `inset 0 0 0 1px ${meta.accent}55, 0 0 14px ${meta.glow}, 3px 4px 0 rgba(7, 8, 12, 0.92)`
              : 'inset 0 0 0 1px rgba(210, 166, 94, 0.24), 3px 4px 0 rgba(7, 8, 12, 0.9)',
        }}
      >
        {/* Rhythmic Pulsing Seal Core */}
        <div className="relative flex h-7 w-7 shrink-0 items-center justify-center">
          {tier >= 1 && (
            <span
              aria-hidden="true"
              className={`absolute inset-0 border-2 rotate-45 ${pulseClass}`}
              style={{ borderColor: meta.accent }}
            />
          )}
          <div
            className={`relative flex h-5 w-5 rotate-45 items-center justify-center border-2 border-[#080a0e] ${
              tier >= 1 ? pulseClass : ''
            }`}
            style={{
              backgroundColor: tier >= 1 ? meta.accent : '#242936',
            }}
          >
            <span className="-rotate-45 font-display text-[10px] font-black leading-none text-[#080a0e]">
              {meta.roman}
            </span>
          </div>
        </div>

        {/* Center Bar & Tabular Readout */}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2 text-[10px] leading-none">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span
                className="font-display text-xs font-bold tracking-wider"
                style={{ color: meta.accent }}
              >
                {label}
              </span>
              {rallyCount >= 1 && (
                <span className="text-[10px] font-bold text-[#e6dfd0] tabular-nums whitespace-nowrap">
                  {rallyCount}阶连返
                </span>
              )}
            </div>
            <span className="font-bold text-[#cfc8b8] tabular-nums whitespace-nowrap">
              {comboCount >= 2 ? `${comboCount}×` : `${Math.round(clampedFill * 100)}%`}
            </span>
          </div>

          {/* Rhythmic Ink-Brush Meter Track */}
          <div className="relative mt-1.5 h-2.5 w-full overflow-hidden border border-[#080a0e] bg-[#090b11]">
            {/* Fill Bar */}
            <div
              className="h-full origin-left transition-transform duration-150 ease-out"
              style={{
                transform: `scaleX(${Math.max(0.015, clampedFill)})`,
                backgroundColor: meta.accent,
              }}
            />

            {/* Compositor-Only Rhythmic Pulse Sheen */}
            {tier >= 1 && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 origin-left ${pulseClass}`}
                style={{
                  transform: `scaleX(${Math.max(0.015, clampedFill)})`,
                  background: 'linear-gradient(90deg, transparent 0%, rgba(255, 246, 214, 0.52) 100%)',
                }}
              />
            )}

            {/* Tier Threshold Notches (16%, 48%, 80%) */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-[16%] w-[1.5px] bg-[#080a0e]/85"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-[48%] w-[1.5px] bg-[#080a0e]/85"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-[80%] w-[1.5px] bg-[#080a0e]/85"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
