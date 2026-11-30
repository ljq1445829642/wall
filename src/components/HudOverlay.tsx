import React from 'react';
import { Pause, Shield, Volume2, VolumeX, Wind } from 'lucide-react';
import { CURSE_MAP } from '../game/curses';
import { HERO_MAP } from '../game/heroes';
import { RELIC_MAP } from '../game/relics';
import { AUGMENT_MAP, RARITY_META } from '../game/roguelike';
import { AugmentId, HudSnapshot } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onParry: () => void;
  onDash: () => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  muted,
  onToggleMute,
  onPause,
  onParry,
  onDash,
}) => {
  const bossPct = hud.bossMaxHp > 0 ? Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100)) : 0;
  const elitePct = hud.eliteMaxHp > 0 ? Math.max(0, Math.min(100, (hud.eliteHp / hud.eliteMaxHp) * 100)) : 0;
  const activeAugList = Object.entries(hud.activeAugments) as Array<[AugmentId, number]>;
  const hasGoal = !hud.isBossStage && hud.encounterGoalTarget > 0;
  const hero = HERO_MAP[hud.heroId] ?? HERO_MAP.vanguard;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Quiet top perimeter strip */}
      <div className="mx-auto flex w-full max-w-[min(100%,calc(100vh*1.58))] items-center justify-between gap-4 px-5 pt-3">
        {/* Top-left: restrained parchment metrics */}
        <div className="flex items-baseline gap-5">
          <div>
            <div className="text-[10px] tracking-widest text-[#8c919e]">得分</div>
            <div
              data-testid="hud-score"
              className="text-xl font-bold leading-none text-[#e5e0d5] tabular-nums"
              style={{ textShadow: '0 2px 6px rgba(10,12,16,0.9)' }}
            >
              {hud.score.toLocaleString()}
            </div>
          </div>

          <div>
            <div className="text-[10px] tracking-widest text-[#8c919e]">关卡 · {hero.name}</div>
            <div
              data-testid="hud-stage"
              className="text-sm font-semibold leading-none text-[#d19a47] tabular-nums"
            >
              第 {hud.stage} 层
              <span className="hidden lg:inline text-xs font-normal text-[#a4a8b3] ml-1.5">
                {hud.nodeTitle}
              </span>
            </div>
          </div>

          <div>
            <div className="text-[10px] tracking-widest text-[#8c919e]">金币</div>
            <div data-testid="hud-gold" className="text-sm font-semibold leading-none text-[#cfc9bc] tabular-nums">
              {hud.gold}
            </div>
          </div>

          {hasGoal && (
            <div>
              <div className="text-[10px] tracking-widest text-[#8c919e]">
                {hud.gameMode === 'tetris' ? '全消' : '破阵'}
              </div>
              <div className="text-sm font-semibold leading-none text-[#d19a47] tabular-nums">
                {hud.encounterGoalCurrent}/{hud.encounterGoalTarget}
              </div>
            </div>
          )}

          {hud.deathLineActive && (
            <div>
              <div className="text-[10px] tracking-widest text-[#c9625d]">死线</div>
              <div
                data-testid="hud-death-margin"
                className={`text-sm font-semibold leading-none tabular-nums ${
                  hud.lineMarginPx >= 0 && hud.lineMarginPx <= 85
                    ? 'text-[#d96b66]'
                    : hud.lineMarginPx >= 0 && hud.lineMarginPx <= 165
                      ? 'text-[#d19a47]'
                      : 'text-[#b5b9c4]'
                }`}
              >
                {hud.lineMarginPx >= 0 ? `${hud.lineMarginPx}px` : '--'}
              </div>
            </div>
          )}

          {hud.combo >= 2 && (
            <div>
              <div className="text-[10px] tracking-widest text-[#8c919e]">连击</div>
              <div className="text-base font-bold leading-none text-[#d19a47] tabular-nums">
                {hud.combo}x
              </div>
            </div>
          )}

          {hud.maxBallRally >= 1 && (
            <div>
              <div className="text-[10px] tracking-widest text-[#8c919e]">蓄势</div>
              <div data-testid="hud-rally" className="text-sm font-semibold leading-none text-[#d8a557] tabular-nums">
                {hud.maxBallRally}阶
              </div>
            </div>
          )}
        </div>

        {/* Top-center: Boss or Elite Bar */}
        {hud.isBossStage ? (
          <div className="flex flex-1 max-w-xs flex-col items-center gap-1 px-2">
            <div className="flex w-full items-center justify-between text-[11px] font-medium">
              <span className="truncate text-[#d97772]">{hud.bossName}</span>
              <span className="text-[#c8c3b8] tabular-nums">
                {hud.bossHp}/{hud.bossMaxHp}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-sm border border-[#c9625d]/45 bg-[#12141b]">
              <div
                className="h-full bg-[#c9625d] transition-transform duration-150 origin-left"
                style={{ transform: `scaleX(${bossPct / 100})` }}
              />
            </div>
          </div>
        ) : hud.isEliteEncounter && hud.eliteMaxHp > 0 ? (
          <div data-testid="hud-elite-bar" className="flex flex-1 max-w-xs flex-col items-center gap-1 px-2">
            <div className="flex w-full items-center justify-between text-[11px] font-medium">
              <span className="truncate text-[#d8a557]">精英 · {hud.eliteLabel}</span>
              <span className="text-[#c8c3b8] tabular-nums">
                {hud.eliteHp}/{hud.eliteMaxHp}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-sm border border-[#c99345]/45 bg-[#12141b]">
              <div
                className="h-full bg-[#c99345] transition-transform duration-150 origin-left"
                style={{ transform: `scaleX(${elitePct / 100})` }}
              />
            </div>
          </div>
        ) : null}

        {/* Top-right: Active Buff Timers + HP Pips + Controls */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2.5 text-[11px] text-[#b5b9c4] tabular-nums">
            {hud.laserTime > 0 && <span>连弩 {hud.laserTime.toFixed(1)}s</span>}
            {hud.wideTime > 0 && <span>鸡腿 {hud.wideTime.toFixed(1)}s</span>}
            {hud.shieldTime > 0 && <span>底盾 {hud.shieldTime.toFixed(1)}s</span>}
          </div>

          <div className="flex items-center gap-1.5" aria-label={`生命: ${hud.lives}`}>
            {Array.from({ length: Math.max(3, hud.lives) }).map((_, idx) => {
              const filled = idx < hud.lives;
              return (
                <svg key={idx} viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                  <polygon
                    points="12,3 21,12 12,21 3,12"
                    fill={filled ? '#c99345' : '#141720'}
                    stroke={filled ? '#e8d4ad' : '#3a3f4d'}
                    strokeWidth="2"
                  />
                </svg>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? '开启音效 (M)' : '静音 (M)'}
              title="静音 (M)"
              className="flex h-8 w-8 items-center justify-center rounded border border-white/10 bg-[#141720]/85 text-[#c7c2b6] transition-colors hover:border-[#c99345]/60 hover:text-[#e5e0d5]"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="暂停游戏 (P)"
              title="暂停 (P / Esc)"
              className="flex h-8 w-8 items-center justify-center rounded border border-white/10 bg-[#141720]/85 text-[#c7c2b6] transition-colors hover:border-[#c99345]/60 hover:text-[#e5e0d5]"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Transient Stage Banner & Action Callouts */}
      <div className="mx-auto flex flex-col items-center gap-1 px-5 text-center">
        {hud.stageBannerTimer > 0 && hud.stageBannerText && (
          <div
            className="font-display text-2xl sm:text-3xl font-bold tracking-widest text-[#e8e2d5]"
            style={{ textShadow: '0 2px 14px rgba(10,12,16,0.95)' }}
          >
            {hud.stageBannerText}
          </div>
        )}
        {hud.actionCalloutTimer > 0 && hud.actionCalloutText && (
          <div
            data-testid="hud-callout"
            className="text-sm sm:text-base font-semibold tracking-wider text-[#d8a557]"
            style={{ textShadow: '0 2px 10px rgba(10,12,16,0.98)' }}
          >
            {hud.actionCalloutText}
          </div>
        )}
      </div>

      {/* Bottom Perimeter: Quiet Inventory Strip + Skill Buttons */}
      <div className="mx-auto flex w-full max-w-[min(100%,calc(100vh*1.58))] items-end justify-between gap-3 px-5 pb-3">
        <div className="hidden md:flex flex-wrap items-center gap-2 text-[11px] text-[#959aa6] max-w-md">
          {hud.activeRelics.map((id) => {
            const relic = RELIC_MAP[id];
            if (!relic) return null;
            return (
              <span
                key={id}
                title={`${relic.name}：${relic.summary}`}
                className="rounded border border-white/10 bg-[#141720]/80 px-2 py-0.5 text-[#d19a47]"
              >
                {relic.name}
              </span>
            );
          })}
          {activeAugList.map(([id, count]) => {
            const aug = AUGMENT_MAP[id];
            if (!aug) return null;
            const rarity = RARITY_META[aug.rarity];
            return (
              <span
                key={id}
                title={`${aug.name}：${aug.summary}`}
                style={{ borderColor: rarity.border, color: rarity.color }}
                className="rounded border bg-[#141720]/85 px-2 py-0.5"
              >
                {aug.name}
                {count > 1 ? ` ×${count}` : ''}
              </span>
            );
          })}
          {hud.activeCurses.map((cid, idx) => {
            const curse = CURSE_MAP[cid];
            if (!curse) return null;
            return (
              <span
                key={`${cid}-${idx}`}
                title={`${curse.name}：${curse.summary}`}
                className="rounded border border-[#c9625d]/30 bg-[#1c1316]/85 px-2 py-0.5 text-[#d97772]"
              >
                {curse.name}
              </span>
            );
          })}
        </div>

        <div className="mx-auto md:mx-0 flex flex-col items-center gap-1 text-center">
          {hud.isCharging && hud.chargeRatio > 0.04 && hud.phase === 'playing' && (
            <div data-testid="hud-charge-meter" className="flex items-center gap-2">
              <span className="text-[11px] font-semibold tracking-wider text-[#e8c891]">蓄力</span>
              <div className="h-2 w-28 overflow-hidden rounded-sm border border-white/15 bg-[#10131b]">
                <div
                  className="h-full origin-left transition-transform duration-75"
                  style={{
                    transform: `scaleX(${Math.min(1, hud.chargeRatio)})`,
                    backgroundColor:
                      hud.chargeRatio >= 0.85 ? '#de5b5b' : hud.chargeRatio >= 0.25 ? '#d8a557' : '#8c919e',
                  }}
                />
              </div>
              <span className="text-[11px] font-bold text-[#e5e0d5] tabular-nums w-8 text-left">
                {Math.round(hud.chargeRatio * 100)}%
              </span>
            </div>
          )}
          {hud.ballStuck && hud.phase === 'playing' && (
            <span
              className="text-xs tracking-widest text-[#d8d2c5]/75"
              style={{ textShadow: '0 1px 6px rgba(10,12,16,0.95)' }}
            >
              点击或空格挥剑接球 · 长按蓄力重击
            </span>
          )}
        </div>

        {/* Compact Action Skill Buttons */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            data-action-parry="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onParry();
            }}
            className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs transition-colors ${
              hud.parryActive
                ? 'border-[#d19a47] bg-[#d19a47]/20 text-[#ebe6da] font-semibold'
                : hud.blockActive
                  ? 'border-[#719ac7] bg-[#719ac7]/20 text-[#ebe6da] font-semibold'
                  : hud.parryCooldown <= 0
                    ? 'border-white/15 bg-[#141720]/90 text-[#d8d2c5] hover:border-[#c99345]/60'
                    : 'border-white/5 bg-[#0e1017]/85 text-[#666c7a]'
            }`}
          >
            <Shield className="h-3.5 w-3.5 text-[#c99345]" />
            <span>{hud.blockActive && !hud.parryActive ? '格挡中' : '盾反'}</span>
            <span className="text-[10px] text-[#8c919e] tabular-nums">
              {hud.parryActive
                ? '弹反'
                : hud.blockActive
                  ? '防御'
                  : hud.parryCooldown > 0
                    ? `${hud.parryCooldown.toFixed(1)}s`
                    : 'Shift'}
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-action-dash="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onDash();
            }}
            className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs transition-colors ${
              hud.dashActive
                ? 'border-[#719ac7] bg-[#719ac7]/20 text-[#ebe6da] font-semibold'
                : hud.dashCooldown <= 0
                  ? 'border-white/15 bg-[#141720]/90 text-[#d8d2c5] hover:border-[#719ac7]/60'
                  : 'border-white/5 bg-[#0e1017]/85 text-[#666c7a]'
            }`}
          >
            <Wind className="h-3.5 w-3.5 text-[#719ac7]" />
            <span>冲刺</span>
            <span className="text-[10px] text-[#8c919e] tabular-nums">
              {hud.dashActive ? '无敌' : hud.dashCooldown > 0 ? `${hud.dashCooldown.toFixed(1)}s` : 'W'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
