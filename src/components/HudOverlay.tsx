import React from 'react';
import { Pause, Shield, Volume2, VolumeX, Wind } from 'lucide-react';
import { CURSE_MAP } from '../game/curses';
import { RELIC_MAP } from '../game/relics';
import { AUGMENT_MAP } from '../game/roguelike';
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
  const activeAugList = Object.entries(hud.activeAugments) as Array<[AugmentId, number]>;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Compact top perimeter HUD strip */}
      <div className="mx-auto flex w-full max-w-[min(100%,calc(100vh*1.58))] items-center justify-between gap-4 px-5 pt-2.5">
        {/* Top-left: Score, Node/Stage, Gold, Shards, Combo */}
        <div className="flex items-baseline gap-4 sm:gap-5">
          <div>
            <div className="text-[10px] font-mono font-bold tracking-widest text-slate-400">得分</div>
            <div
              data-testid="hud-score"
              className="font-mono text-2xl font-bold leading-none text-slate-50 tabular-nums"
              style={{ textShadow: '0 2px 6px rgba(11,13,20,0.95)' }}
            >
              {hud.score.toLocaleString()}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-mono font-bold tracking-widest text-slate-400">关卡</div>
            <div
              data-testid="hud-stage"
              className="font-mono text-base sm:text-lg font-bold leading-none text-amber-300 tabular-nums"
            >
              第 {hud.stage} 层
              <span className="hidden lg:inline text-xs font-normal text-slate-300 ml-1.5">
                {hud.nodeTitle}
              </span>
            </div>
          </div>

          <div>
            <div className="text-[10px] font-mono font-bold tracking-widest text-slate-400">金币</div>
            <div data-testid="hud-gold" className="font-mono text-base font-bold leading-none text-amber-200 tabular-nums">
              {hud.gold}
            </div>
          </div>

          <div className="hidden sm:block">
            <div className="text-[10px] font-mono font-bold tracking-widest text-slate-400">星髓</div>
            <div
              data-testid="hud-shards"
              className="font-mono text-base font-bold leading-none text-sky-300 tabular-nums"
            >
              +{hud.shardsEarned}
            </div>
          </div>

          {hud.combo >= 2 && (
            <div>
              <div className="text-[10px] font-mono font-bold tracking-widest text-orange-400">连击</div>
              <div className="font-mono text-lg font-bold leading-none text-orange-300 tabular-nums">
                {hud.combo}x
              </div>
            </div>
          )}

          {hud.maxBallRally >= 1 && (
            <div>
              <div className="text-[10px] font-mono font-bold tracking-widest text-rose-400">蓄势</div>
              <div
                data-testid="hud-rally"
                className="font-mono text-lg font-bold leading-none text-amber-300 tabular-nums"
              >
                {hud.maxBallRally}阶
              </div>
            </div>
          )}
        </div>

        {/* Top-center: Boss Integrity Bar */}
        {hud.isBossStage && (
          <div className="flex flex-1 max-w-xs flex-col items-center gap-1 px-2">
            <div className="flex w-full items-center justify-between text-[11px] font-mono font-bold">
              <span className="truncate text-rose-300">{hud.bossName}</span>
              <span className="text-slate-200 tabular-nums">
                {hud.bossHp}/{hud.bossMaxHp}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-sm border border-rose-500/60 bg-[#111521]">
              <div
                className="h-full bg-rose-500 transition-transform duration-150 origin-left"
                style={{ transform: `scaleX(${bossPct / 100})` }}
              />
            </div>
          </div>
        )}

        {/* Top-right: Active Buffs, HP Diamonds, Utility Controls */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2.5 font-mono text-xs font-bold tabular-nums">
            {hud.laserTime > 0 && (
              <span className="text-rose-400">连弩 {hud.laserTime.toFixed(1)}s</span>
            )}
            {hud.wideTime > 0 && (
              <span className="text-amber-300">鸡腿 {hud.wideTime.toFixed(1)}s</span>
            )}
            {hud.shieldTime > 0 && (
              <span className="text-violet-300">底盾 {hud.shieldTime.toFixed(1)}s</span>
            )}
          </div>

          <div className="flex items-center gap-1.5" aria-label={`生命: ${hud.lives}`}>
            {Array.from({ length: Math.max(3, hud.lives) }).map((_, idx) => {
              const filled = idx < hud.lives;
              return (
                <svg key={idx} viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                  <polygon
                    points="12,3 21,12 12,21 3,12"
                    fill={filled ? '#e09f3e' : '#111521'}
                    stroke={filled ? '#fef3c7' : '#334155'}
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
              className="flex h-8 w-8 items-center justify-center rounded border border-slate-700/90 bg-[#111521]/90 text-slate-200 transition-colors hover:border-amber-400 hover:text-amber-300"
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
              className="flex h-8 w-8 items-center justify-center rounded border border-slate-700/90 bg-[#111521]/90 text-slate-200 transition-colors hover:border-amber-400 hover:text-amber-300"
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
            className="font-display text-2xl sm:text-3xl font-bold tracking-widest text-amber-100"
            style={{ textShadow: '0 2px 14px rgba(11,13,20,0.95)' }}
          >
            {hud.stageBannerText}
          </div>
        )}
        {hud.actionCalloutTimer > 0 && hud.actionCalloutText && (
          <div
            data-testid="hud-callout"
            className="font-display text-base sm:text-lg font-bold tracking-wider text-amber-300"
            style={{ textShadow: '0 2px 10px rgba(11,13,20,0.98)' }}
          >
            {hud.actionCalloutText}
          </div>
        )}
      </div>

      {/* Bottom Perimeter: Relics/Modules + Action Skill Controls + Launch Prompt */}
      <div className="mx-auto flex w-full max-w-[min(100%,calc(100vh*1.58))] items-end justify-between gap-3 px-5 pb-3">
        <div className="hidden md:flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-300 max-w-md">
          {hud.activeRelics.map((id) => {
            const relic = RELIC_MAP[id];
            if (!relic) return null;
            return (
              <span key={id} title={relic.summary} style={{ color: relic.accent }}>
                【{relic.name}】
              </span>
            );
          })}
          {activeAugList.map(([id, count]) => {
            const aug = AUGMENT_MAP[id];
            if (!aug) return null;
            return (
              <span key={id} title={aug.summary} style={{ color: aug.accent }}>
                {aug.name}
                {count > 1 ? `×${count}` : ''}
              </span>
            );
          })}
          {hud.activeCurses.map((cid, idx) => {
            const curse = CURSE_MAP[cid];
            if (!curse) return null;
            return (
              <span key={`${cid}-${idx}`} title={curse.summary} className="text-rose-400 font-semibold">
                诅咒:{curse.name}
              </span>
            );
          })}
        </div>

        <div className="mx-auto md:mx-0 text-center">
          {hud.ballStuck && hud.phase === 'playing' && (
            <span
              className="font-mono text-xs tracking-wider text-amber-300"
              style={{ textShadow: '0 1px 6px rgba(11,13,20,0.98)' }}
            >
              按 空格 或点击战场发射光球
            </span>
          )}
        </div>

        {/* Interactive Action-Adventure Skill Buttons (Parry/Block + Dash) */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            data-action-parry="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onParry();
            }}
            className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 font-mono text-xs transition-colors ${
              hud.parryActive
                ? 'border-amber-300 bg-amber-400/25 text-amber-200 font-bold'
                : hud.blockActive
                  ? 'border-sky-300 bg-sky-500/25 text-sky-200 font-bold'
                  : hud.parryCooldown <= 0
                    ? 'border-amber-500/60 bg-[#111521]/92 text-amber-200 hover:border-amber-300'
                    : 'border-slate-800 bg-[#0b0d14]/85 text-slate-500'
            }`}
          >
            <Shield className="h-3.5 w-3.5 text-amber-400" />
            <span>{hud.blockActive && !hud.parryActive ? '举盾格挡' : '盾反 / 格挡'}</span>
            <span className="text-[10px] opacity-85">
              {hud.parryActive
                ? '弹反中'
                : hud.blockActive
                  ? '防御中'
                  : hud.parryCooldown > 0
                    ? `${hud.parryCooldown.toFixed(1)}s`
                    : 'Shift/右键/Q'}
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
            className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 font-mono text-xs transition-colors ${
              hud.dashActive
                ? 'border-sky-300 bg-sky-400/25 text-sky-200 font-bold'
                : hud.dashCooldown <= 0
                  ? 'border-sky-500/60 bg-[#111521]/92 text-sky-200 hover:border-sky-300'
                  : 'border-slate-800 bg-[#0b0d14]/85 text-slate-500'
            }`}
          >
            <Wind className="h-3.5 w-3.5 text-sky-400" />
            <span>冲刺</span>
            <span className="text-[10px] opacity-85">
              {hud.dashActive ? '无敌中' : hud.dashCooldown > 0 ? `${hud.dashCooldown.toFixed(1)}s` : 'W/↑'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
