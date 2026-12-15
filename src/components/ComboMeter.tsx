import React, { useEffect, useState } from 'react';
import { ComboMeterTier, getComboMeterTierMeta } from '../game/comboMeter';
import { AppLanguage } from '../game/settings';

interface ComboMeterProps {
  fill: number;
  tier: ComboMeterTier;
  label: string;
  rallyCount: number;
  comboCount: number;
  burstSeq: number;
  momentum?: number;
  momentumTier?: 0 | 1 | 2 | 3;
  momentumLabel?: string;
  language?: AppLanguage;
}

const BURST_SPARK_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export const ComboMeter: React.FC<ComboMeterProps> = ({
  fill,
  tier,
  label,
  rallyCount,
  comboCount,
  burstSeq,
  momentum = 0,
  momentumTier = 0,
  momentumLabel = '蓄势',
  language = 'zh',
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
  const clampedMomentum = Math.max(0, Math.min(1, (Number.isFinite(momentum) ? momentum : 0) / 100));
  const isBursting = activeBurstSeq > 0;
  const pulseClass =
    tier === 3
      ? 'combo-pulse-t3'
      : tier === 2
        ? 'combo-pulse-t2'
        : tier === 1
          ? 'combo-pulse-t1'
          : '';
  const rallyText = language === 'en' ? `${rallyCount}x Rally` : `${rallyCount}阶连返`;
  const ariaTitle = language === 'en' ? 'Resonance Crest' : '剑意星盘';
  const momentumColor =
    momentumTier >= 3
      ? '#ef6c57'
      : momentumTier === 2
        ? '#e8b45c'
        : momentumTier === 1
          ? '#6ec49c'
          : '#8a92a6';

  const ringRadius = 15;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - clampedMomentum);

  return (
    <div
      data-testid="hud-combo-meter"
      data-combo-tier={tier}
      data-combo-burst={burstSeq}
      data-burst-active={isBursting ? 'true' : 'false'}
      aria-label={`${ariaTitle} ${label} ${Math.round(clampedFill * 100)}%`}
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
            className="combo-burst-ring absolute -inset-2 rounded-full border-2"
            style={{ borderColor: meta.accent }}
          />
          {BURST_SPARK_ANGLES.map((deg, idx) => (
            <span
              key={deg}
              className="combo-burst-spark absolute h-2 w-2 rounded-full border border-[#3a2614]"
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

      {/* Unified Sculpted Astrolabe Resonance Crest (Consolidates Rally, Combo & Momentum) */}
      <div
        className="relative flex w-[248px] sm:w-[286px] 2xl:w-[328px] items-center gap-3 rounded-full border border-[#7d5b32] px-3.5 py-2"
        style={{
          background:
            'linear-gradient(155deg, rgba(34, 41, 61, 0.94) 0%, rgba(22, 27, 42, 0.96) 100%)',
          boxShadow:
            tier >= 1
              ? `inset 0 1px 0 rgba(255, 232, 182, 0.24), inset 0 0 0 1px ${meta.accent}55, 0 0 18px ${meta.glow}, 0 8px 18px rgba(10, 12, 20, 0.62)`
              : 'inset 0 1px 0 rgba(255, 232, 182, 0.18), inset 0 0 0 1px rgba(210, 166, 94, 0.22), 0 8px 18px rgba(10, 12, 20, 0.56)',
        }}
      >
        {/* Left Astrolabe Dial Medallion (Momentum Ring + Rally Tier Core) */}
        <div
          data-testid="hud-momentum"
          className="relative flex h-10 w-10 shrink-0 items-center justify-center"
          title={`${language === 'en' ? 'Spirit' : '战意'} · ${momentumLabel}`}
        >
          <svg viewBox="0 0 40 40" className="h-10 w-10 -rotate-90" aria-hidden="true">
            <circle
              cx="20"
              cy="20"
              r={ringRadius}
              fill="#192033"
              stroke="#4d3922"
              strokeWidth="3"
            />
            <circle
              cx="20"
              cy="20"
              r={ringRadius}
              fill="none"
              stroke={momentumColor}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
              className="transition-all duration-150"
            />
          </svg>
          <div
            className={`absolute flex h-5 w-5 rotate-45 items-center justify-center rounded-sm border border-[#3a2715] ${
              tier >= 1 ? pulseClass : ''
            }`}
            style={{
              backgroundColor: tier >= 1 ? meta.accent : '#2f3750',
            }}
          >
            <span className="-rotate-45 font-display text-[10px] font-black leading-none text-[#16120c]">
              {meta.roman}
            </span>
          </div>
        </div>

        {/* Center Unified Rhythm Track & Tabular Telemetry */}
        <div className="min-w-0 flex-1 pr-1">
          <div className="flex items-baseline justify-between gap-2 text-[10px] 2xl:text-[11px] leading-none">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span
                className="font-display text-xs 2xl:text-sm font-bold tracking-wider"
                style={{ color: meta.accent }}
              >
                {label}
              </span>
              {rallyCount >= 1 && (
                <span
                  data-testid="hud-rally"
                  className="text-[10px] 2xl:text-[11px] font-bold text-[#f2bc6b] tabular-nums whitespace-nowrap"
                >
                  {rallyText}
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-1.5 whitespace-nowrap tabular-nums">
              <span className="text-[10px] font-semibold" style={{ color: momentumColor }}>
                {momentumLabel === label
                  ? language === 'en'
                    ? 'Spirit'
                    : '战意'
                  : momentumLabel}
              </span>
              <span className="font-bold text-[#e6dfd0]">
                {comboCount >= 2 ? `${comboCount}×` : `${Math.round(momentum)}%`}
              </span>
            </div>
          </div>

          <div className="relative mt-1.5 h-2.5 w-full overflow-hidden rounded-full border border-[#4a3721] bg-[#171d2c]">
            <div
              className="h-full origin-left rounded-full transition-transform duration-150 ease-out"
              style={{
                transform: `scaleX(${Math.max(0.02, clampedFill)})`,
                backgroundColor: meta.accent,
              }}
            />
            {tier >= 1 && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 origin-left ${pulseClass}`}
                style={{
                  transform: `scaleX(${Math.max(0.02, clampedFill)})`,
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(255, 246, 214, 0.52) 100%)',
                }}
              />
            )}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-[16%] w-[1.5px] bg-[#141926]/85"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-[48%] w-[1.5px] bg-[#141926]/85"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-[80%] w-[1.5px] bg-[#141926]/85"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
