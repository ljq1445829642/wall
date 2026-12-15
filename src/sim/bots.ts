import {
  ARENA_HEIGHT,
  ARENA_TOP_RAIL,
  ARENA_WALL_MARGIN,
  ARENA_WIDTH,
  BALL_RADIUS,
  PADDLE_Y,
} from '../game/constants';
import { getReachableNodeIds } from '../game/map';
import { createDefaultMetaState } from '../game/meta';
import { clamp, countRemainingClearableBricks } from '../game/physics';
import { SeededPrng } from '../game/prng';
import {
  DeathCause,
  FIXED_DT,
  FloorTelemetryEntry,
  GameSimulation,
  NEUTRAL_SIM_INPUT,
  SimBalanceOverrides,
  SimInputState,
} from '../game/simCore';
import {
  AugmentId,
  Ball,
  CurseId,
  DamageSource,
  HeroId,
  MapNode,
  MetaState,
  RelicId,
  RoguelikeAugment,
} from '../game/types';

export type BotTier = 'random' | 'greedy' | 'good';

export interface BotSkillProfile {
  aimErrorPx: number;
  reactionDelayTicks: number;
  parrySkillChance: number;
  dashUseChance: number;
}

export const DEFAULT_GOOD_PROFILE: BotSkillProfile = {
  aimErrorPx: 18,
  reactionDelayTicks: 5,
  parrySkillChance: 0.82,
  dashUseChance: 0.78,
};

export interface SimRunSummary {
  seed: number;
  bot: BotTier;
  heroId: HeroId;
  calamityLevel: number;
  won: boolean;
  maxFloorReached: number;
  durationSec: number;
  ticks: number;
  score: number;
  deathCause: DeathCause;
  deathFloor: number;
  finalAugments: Partial<Record<AugmentId, number>>;
  finalRelics: RelicId[];
  finalCurses: CurseId[];
  augmentsOffered: Partial<Record<AugmentId, number>>;
  augmentsPicked: Partial<Record<AugmentId, number>>;
  relicsOffered: Partial<Record<RelicId, number>>;
  relicsPicked: Partial<Record<RelicId, number>>;
  cursesApplied: Partial<Record<CurseId, number>>;
  damageBySource: Record<DamageSource, number>;
  floorHistory: FloorTelemetryEntry[];
}

interface ObservationFrame {
  balls: Array<{ x: number; y: number; vx: number; vy: number; stuckToPaddle: boolean; radius: number }>;
  projectiles: Array<{ x: number; y: number; vy: number; deflected: boolean }>;
  enemies: Array<{ x: number; y: number; diving: boolean; isElite?: boolean }>;
  boss: { x: number; y: number; hp: number } | null;
  targetBrick: { x: number; y: number } | null;
}

const GREEDY_AUGMENT_PRIORITY: AugmentId[] = [
  'twin_split',
  'crimson_cleave',
  'pierce_matrix',
  'volatile_shards',
  'crit_prism',
  'plasma_capacitor',
  'counter_guard',
  'swift_charge',
  'hyper_velocity',
  'momentum_master',
  'magnetic_rails',
  'repair_core',
  'ricochet_overdrive',
  'thorns_bulwark',
  'iron_bastion',
  'aegis_recharge',
];

const GOOD_AUGMENT_PRIORITY: AugmentId[] = [
  'pierce_matrix',
  'twin_split',
  'crit_prism',
  'crimson_cleave',
  'volatile_shards',
  'counter_guard',
  'swift_charge',
  'plasma_capacitor',
  'momentum_master',
  'hyper_velocity',
  'magnetic_rails',
  'thorns_bulwark',
  'ricochet_overdrive',
  'iron_bastion',
  'aegis_recharge',
  'repair_core',
];

function gaussianApprox(prng: SeededPrng): number {
  // Sum of 3 uniforms minus 1.5 -> mean 0, std ~0.5 -> scale to ~N(0,1)
  return (prng.next() + prng.next() + prng.next() - 1.5) * 2;
}

function predictBallInterceptX(
  ball: { x: number; y: number; vx: number; vy: number; radius: number },
  targetY: number
): number {
  if (ball.vy <= 12) return ball.x;
  const dt = clamp((targetY - ball.y) / ball.vy, 0, 2.2);
  let predX = ball.x + ball.vx * dt;
  const minX = ARENA_WALL_MARGIN + (ball.radius || BALL_RADIUS);
  const maxX = ARENA_WIDTH - ARENA_WALL_MARGIN - (ball.radius || BALL_RADIUS);
  const span = maxX - minX;
  if (span <= 0) return ARENA_WIDTH / 2;
  // Reflect off vertical walls cleanly
  let rel = predX - minX;
  const period = span * 2;
  rel = ((rel % period) + period) % period;
  if (rel > span) rel = period - rel;
  predX = minX + rel;
  return predX;
}

function pickObservationTarget(sim: GameSimulation): { x: number; y: number } | null {
  if (sim.boss && sim.boss.active && !sim.boss.dying) {
    return { x: sim.boss.x, y: sim.boss.y };
  }
  const activeEnemy = sim.enemies.find((e) => !e.dying);
  if (activeEnemy) {
    return { x: activeEnemy.x, y: activeEnemy.y };
  }
  let bestBrick: { x: number; y: number; score: number } | null = null;
  for (const b of sim.bricks) {
    if (b.dying || b.kind === 'steel') continue;
    const score =
      (b.kind === 'explosive' ? 200 : b.kind === 'moving' ? 120 : b.kind === 'armored' ? 80 : 40) +
      b.y * 0.25;
    if (!bestBrick || score > bestBrick.score) {
      bestBrick = { x: b.x + b.width * 0.5, y: b.y + b.height * 0.5, score };
    }
  }
  return bestBrick ? { x: bestBrick.x, y: bestBrick.y } : null;
}

function captureObservation(sim: GameSimulation): ObservationFrame {
  return {
    balls: sim.balls.map((b) => ({
      x: b.x,
      y: b.y,
      vx: b.vx,
      vy: b.vy,
      stuckToPaddle: b.stuckToPaddle,
      radius: b.radius,
    })),
    projectiles: sim.enemyProjectiles.map((p) => ({
      x: p.x,
      y: p.y,
      vy: p.vy,
      deflected: p.deflected,
    })),
    enemies: sim.enemies
      .filter((e) => !e.dying)
      .map((e) => ({ x: e.x, y: e.y, diving: e.diving, isElite: e.isElite })),
    boss: sim.boss && sim.boss.active ? { x: sim.boss.x, y: sim.boss.y, hp: sim.boss.hp } : null,
    targetBrick: pickObservationTarget(sim),
  };
}

function chooseMapNodeForBot(
  sim: GameSimulation,
  bot: BotTier,
  prng: SeededPrng
): string | null {
  if (!sim.expeditionMap) return null;
  const reachable = getReachableNodeIds(sim.expeditionMap);
  if (reachable.length === 0) return null;
  if (bot === 'random') {
    return prng.pick(reachable);
  }
  const nodes = reachable
    .map((id) => sim.expeditionMap!.nodes.find((n) => n.id === id))
    .filter((n): n is MapNode => Boolean(n));

  nodes.sort((a, b) => {
    const scoreNode = (n: MapNode): number => {
      if (n.type === 'boss') return 1000;
      if (bot === 'greedy') {
        if (n.type === 'elite') return 90;
        if (n.type === 'combat') return n.combatRule === 'standard' ? 75 : 65;
        if (n.type === 'shop') return sim.gold >= 90 ? 70 : 15;
        if (n.type === 'campfire') return sim.lives <= 2 ? 85 : 30;
        return 45;
      }
      // good bot route heuristic
      if (n.type === 'campfire') {
        if (sim.lives <= 2 || sim.activeCurses.length > 0) return 96;
        return 52;
      }
      if (n.type === 'shop') {
        if (sim.gold >= 110) return 88;
        return 20;
      }
      if (n.type === 'elite') {
        return sim.lives >= 3 ? 92 : 40;
      }
      if (n.type === 'event') return 64;
      return n.combatRule === 'standard' ? 76 : 68;
    };
    return scoreNode(b) - scoreNode(a);
  });

  return nodes[0]?.id ?? reachable[0];
}

function chooseAugmentForBot(
  sim: GameSimulation,
  bot: BotTier,
  prng: SeededPrng
): AugmentId | null {
  if (sim.draftChoices.length === 0) return null;
  if (bot === 'random') {
    return prng.pick(sim.draftChoices).id;
  }

  const rarityBonus: Record<RoguelikeAugment['rarity'], number> = {
    red: 28,
    blue: 18,
    green: 9,
    white: 3,
  };
  const priorityList = bot === 'greedy' ? GREEDY_AUGMENT_PRIORITY : GOOD_AUGMENT_PRIORITY;

  let best = sim.draftChoices[0];
  let bestScore = -1e9;
  for (const aug of sim.draftChoices) {
    const idx = priorityList.indexOf(aug.id);
    let score = (idx >= 0 ? (priorityList.length - idx) * 4 : 0) + rarityBonus[aug.rarity];
    if (aug.id === 'repair_core') {
      if (sim.lives <= 2) score += 85;
      else if (sim.lives >= sim.maxLives) score -= 25;
    }
    if (bot === 'good' && aug.id === 'iron_bastion' && sim.calamityLevel >= 3) {
      score += 18;
    }
    if (score > bestScore) {
      bestScore = score;
      best = aug;
    }
  }
  return best.id;
}

function handleNonCombatPhase(
  sim: GameSimulation,
  bot: BotTier,
  prng: SeededPrng
): boolean {
  switch (sim.phase) {
    case 'map': {
      const nodeId = chooseMapNodeForBot(sim, bot, prng);
      if (!nodeId) return false;
      return sim.selectMapNode(nodeId);
    }
    case 'draft': {
      const augId = chooseAugmentForBot(sim, bot, prng);
      if (!augId) return false;
      return sim.selectAugment(augId);
    }
    case 'event': {
      const ev = sim.activeEvent;
      if (!ev) return false;
      if (!ev.resolvedText && ev.choices.length > 0) {
        if (bot === 'random') {
          const ch = prng.pick(ev.choices);
          sim.chooseEventOption(ch.id);
        } else {
          // Prefer safe value / cleanse / forge / relic when healthy
          const preferred =
            ev.choices.find((c) => sim.activeCurses.length > 0 && c.id.includes('well')) ??
            ev.choices.find((c) => sim.lives >= 3 && (c.id.includes('sacrifice') || c.id.includes('forge'))) ??
            ev.choices[0];
          sim.chooseEventOption(preferred.id);
        }
      }
      return sim.finishEvent();
    }
    case 'shop': {
      if (bot === 'random') {
        const affordable = sim.shopItems.filter(
          (i) => !i.sold && sim.gold >= i.price && (i.kind !== 'cleanse' || sim.activeCurses.length > 0)
        );
        if (affordable.length > 0 && prng.next() < 0.7) {
          sim.buyShopItem(prng.pick(affordable).id);
        }
      } else {
        // Buy priority items greedily / smartly
        for (const item of sim.shopItems) {
          if (item.sold || sim.gold < item.price) continue;
          if (item.kind === 'cleanse' && sim.activeCurses.length === 0) continue;
          if (item.kind === 'heal' && sim.lives >= sim.maxLives) continue;
          if (
            item.kind === 'relic' ||
            item.kind === 'augment' ||
            (item.kind === 'cleanse' && sim.activeCurses.length > 0) ||
            (item.kind === 'heal' && sim.lives <= 3) ||
            item.kind === 'forge'
          ) {
            sim.buyShopItem(item.id);
          }
        }
      }
      return sim.leaveShop();
    }
    case 'campfire': {
      if (!sim.campfireDone) {
        if (bot === 'random') {
          const actions: Array<'rest' | 'forge' | 'meditate' | 'cleanse'> =
            sim.activeCurses.length > 0
              ? ['rest', 'forge', 'meditate', 'cleanse']
              : ['rest', 'forge', 'meditate'];
          sim.chooseCampfireAction(prng.pick(actions));
        } else if (sim.activeCurses.length > 0 && (bot === 'good' || sim.lives >= 3)) {
          sim.chooseCampfireAction('cleanse');
        } else if (sim.lives <= 2 || (bot === 'good' && sim.lives < sim.maxLives - 1)) {
          sim.chooseCampfireAction('rest');
        } else if (bot === 'good') {
          sim.chooseCampfireAction('meditate');
        } else {
          sim.chooseCampfireAction('forge');
        }
      }
      if (sim.phase === 'campfire') {
        return sim.leaveCampfire();
      }
      return true;
    }
    default:
      return false;
  }
}

export function simulateSingleRun(params: {
  seed: number;
  heroId: HeroId;
  calamityLevel: number;
  bot: BotTier;
  goodProfile?: BotSkillProfile;
  metaState?: MetaState;
  balanceOverrides?: SimBalanceOverrides;
  maxTotalTicks?: number;
}): SimRunSummary {
  const { seed, heroId, calamityLevel, bot } = params;
  const profile = params.goodProfile ?? DEFAULT_GOOD_PROFILE;
  const metaState = params.metaState ?? createDefaultMetaState();
  const botPrng = new SeededPrng((seed ^ 0x9e3779b9) >>> 0 || 1);

  const sim = new GameSimulation({
    seed,
    metaState,
    heroId,
    calamityLevel,
    balanceOverrides: params.balanceOverrides,
    headless: true,
  });

  sim.startNewGame({
    seed,
    directStage: 0,
    mode: 'expedition',
    heroId,
    calamityLevel,
    metaState,
  });

  const maxTotalTicks = params.maxTotalTicks ?? 60 * 600;
  let randomMoveX = 0;
  let randomMoveY = 0;
  let randomAimX = ARENA_WIDTH / 2;
  let randomAimY = 240;
  let randomNextRetargetTick = 0;
  let randomHoldAttack = false;

  const obsQueue: ObservationFrame[] = [];
  let maxFloorReached = 1;
  let wasCharging = false;
  let prevAttackDown = false;
  let guardSteps = 0;
  let simTicksUsed = 0;

  while (
    sim.phase !== 'victory' &&
    sim.phase !== 'gameover' &&
    sim.tickCount < maxTotalTicks &&
    guardSteps < maxTotalTicks + 256
  ) {
    guardSteps++;
    if (sim.stage > maxFloorReached) {
      maxFloorReached = sim.stage;
    }

    if (sim.phase !== 'playing') {
      obsQueue.length = 0;
      wasCharging = false;
      prevAttackDown = false;
      const handled = handleNonCombatPhase(sim, bot, botPrng);
      if (!handled) break;
      continue;
    }

    const input: SimInputState = { ...NEUTRAL_SIM_INPUT };
    const hasStuckBall = sim.balls.some((b) => b.stuckToPaddle);

    if (bot === 'random') {
      if (sim.tickCount >= randomNextRetargetTick) {
        randomNextRetargetTick = sim.tickCount + 8 + botPrng.nextInt(15);
        randomMoveX = botPrng.nextRange(-1, 1);
        randomMoveY = botPrng.nextRange(-0.5, 0.5);
        randomAimX = botPrng.nextRange(ARENA_WALL_MARGIN + 20, ARENA_WIDTH - ARENA_WALL_MARGIN - 20);
        randomAimY = botPrng.nextRange(ARENA_TOP_RAIL + 30, 420);
        randomHoldAttack = botPrng.next() < 0.42;
      }
      input.moveX = randomMoveX;
      input.moveY = randomMoveY;
      input.aimX = randomAimX;
      input.aimY = randomAimY;
      input.attackJustPressed = hasStuckBall || botPrng.next() < 0.08;
      input.attackDown = randomHoldAttack;
      input.attackJustReleased = prevAttackDown && !randomHoldAttack;
      input.parryJustPressed = botPrng.next() < 0.02;
      input.dashJustPressed = botPrng.next() < 0.015;
    } else if (bot === 'greedy') {
      // Greedy bot: chase lowest active ball horizontally, naive center aim on nearest target, tap swing at paddle height
      let trackBall: (typeof sim.balls)[number] | null = null;
      let ballNearPaddle = false;
      for (const b of sim.balls) {
        if (b.stuckToPaddle) continue;
        if (!trackBall || b.y > trackBall.y) trackBall = b;
        if (
          b.vy > 0 &&
          b.y >= sim.paddle.y - 68 &&
          b.y <= sim.paddle.y + 18 &&
          Math.abs(b.x - sim.paddle.x) <= sim.paddle.width * 0.65
        ) {
          ballNearPaddle = true;
        }
      }
      const targetX = trackBall ? trackBall.x : ARENA_WIDTH / 2;
      const dx = targetX - sim.paddle.x;
      input.moveX = Math.abs(dx) > 6 ? clamp(dx / 18, -1, 1) : 0;
      const dy = PADDLE_Y - sim.paddle.y;
      input.moveY = Math.abs(dy) > 6 ? clamp(dy / 24, -1, 1) : 0;

      const aimTgt = pickObservationTarget(sim) ?? (sim.boss ? { x: sim.boss.x, y: sim.boss.y } : { x: ARENA_WIDTH / 2, y: 220 });
      input.aimX = clamp(aimTgt.x, ARENA_WALL_MARGIN + 10, ARENA_WIDTH - ARENA_WALL_MARGIN - 10);
      input.aimY = clamp(aimTgt.y, ARENA_TOP_RAIL + 10, ARENA_HEIGHT - 16);

      if (hasStuckBall || (ballNearPaddle && sim.paddle.swingTimer <= 0.06)) {
        input.attackJustPressed = true;
      }
      // Fire laser passively if laser buff active
      if (!hasStuckBall && sim.paddle.laserTimer > 0) {
        input.attackDown = true;
      }
    } else {
      const currentObs = captureObservation(sim);
      obsQueue.push(currentObs);
      const delayLen = Math.max(0, profile.reactionDelayTicks);
      while (obsQueue.length > delayLen + 1) {
        obsQueue.shift();
      }
      const obs = obsQueue[0] ?? currentObs;

      // Parameterized 'good' bot: delayed observation + aim error + predictive intercept + parry/guard + dash + charged strike
      let threatBall: (typeof obs.balls)[number] | null = null;
      let highestThreat = -1e9;
      let activeBallCount = 0;
      for (const b of obs.balls) {
        if (b.stuckToPaddle) continue;
        activeBallCount++;
        const threat = b.y + (b.vy > 0 ? 240 : 0);
        if (threat > highestThreat) {
          highestThreat = threat;
          threatBall = b;
        }
      }

      let desiredY =
        obs.boss && activeBallCount > 0 && threatBall && threatBall.vy < 0
          ? PADDLE_Y - 36
          : PADDLE_Y - 6;
      let desiredX = ARENA_WIDTH / 2;
      if (threatBall) {
        const predAtBase = predictBallInterceptX(threatBall, desiredY);
        // Step forward moderately if trajectory angles toward side-wall dead zone
        if (threatBall.vy > 0 && (predAtBase < 175 || predAtBase > ARENA_WIDTH - 175)) {
          desiredY = Math.max(920, PADDLE_Y - 135);
          desiredX = predictBallInterceptX(threatBall, desiredY);
        } else {
          desiredX =
            threatBall.vy > 0
              ? predAtBase
              : threatBall.x * 0.62 + ARENA_WIDTH * 0.19;
        }
      }

      // Dodge nearby incoming projectiles when ball is not immediately threatening
      const ballImminent =
        threatBall !== null && threatBall.vy > 0 && threatBall.y > sim.paddle.y - 240;
      const incomingProj = obs.projectiles.find(
        (p) =>
          !p.deflected &&
          p.vy > 0 &&
          p.y >= sim.paddle.y - 220 &&
          p.y <= sim.paddle.y + 18 &&
          Math.abs(p.x - sim.paddle.x) <= sim.paddle.width * 0.68
      );

      if (incomingProj && !ballImminent && sim.paddle.parryCooldown > 0.12) {
        const dodgeDir = incomingProj.x >= sim.paddle.x ? -1 : 1;
        desiredX = clamp(sim.paddle.x + dodgeDir * 115, 190, ARENA_WIDTH - 190);
      }

      const dx = desiredX - sim.paddle.x;
      const dy = desiredY - sim.paddle.y;
      input.moveX = Math.abs(dx) > 4 ? clamp(dx / 15, -1, 1) : 0;
      input.moveY = Math.abs(dy) > 4 ? clamp(dy / 15, -1, 1) : 0;

      // Dash recovery if ball is dropping fast and paddle is out of position
      if (
        threatBall &&
        threatBall.vy > 120 &&
        threatBall.y > sim.paddle.y - 280 &&
        Math.abs(dx) > Math.max(90, sim.paddle.width * 0.6) &&
        sim.paddle.dashCooldown <= 0 &&
        botPrng.next() < profile.dashUseChance
      ) {
        input.dashJustPressed = true;
        input.dashDirX = Math.sign(dx);
        input.dashDirY = 0;
      }

      // Predictive projectile parry or guard fallback
      const dangerProj = obs.projectiles.some(
        (p) =>
          !p.deflected &&
          p.vy > 0 &&
          p.y >= sim.paddle.y - 60 &&
          p.y <= sim.paddle.y + 18 &&
          Math.abs(p.x - sim.paddle.x) <= sim.paddle.width * 0.66
      );
      if (dangerProj && sim.paddle.parryCooldown <= 0 && botPrng.next() < profile.parrySkillChance) {
        input.parryJustPressed = true;
      } else if (dangerProj && sim.paddle.parryCooldown > 0) {
        input.parryHeld = true;
      }

      // Aiming with realistic human Gaussian jitter
      const rawAim = obs.boss ?? obs.enemies[0] ?? obs.targetBrick ?? { x: ARENA_WIDTH / 2, y: 200 };
      const errX = gaussianApprox(botPrng) * profile.aimErrorPx;
      const errY = gaussianApprox(botPrng) * (profile.aimErrorPx * 0.65);
      input.aimX = clamp(rawAim.x + errX, ARENA_WALL_MARGIN + 10, ARENA_WIDTH - ARENA_WALL_MARGIN - 10);
      input.aimY = clamp(rawAim.y + errY, ARENA_TOP_RAIL + 10, ARENA_HEIGHT - 16);

      // Predictive catch timing accounting for reaction delay (SWING_WINDOW_DURATION = 0.30s)
      let catchUrgent = false;
      let ballSafeToCharge = !hasStuckBall && activeBallCount > 0;
      for (const b of obs.balls) {
        if (b.stuckToPaddle) continue;
        if (b.vy > 0) {
          const timeToPaddle = (sim.paddle.y - b.y) / Math.max(90, b.vy);
          const predX = predictBallInterceptX(b, sim.paddle.y);
          if (
            (timeToPaddle >= -0.05 && timeToPaddle <= 0.22 && Math.abs(predX - sim.paddle.x) <= sim.paddle.width * 0.9) ||
            (b.y >= sim.paddle.y - 90 && b.y <= sim.paddle.y + 22 && Math.abs(b.x - sim.paddle.x) <= sim.paddle.width * 0.85)
          ) {
            catchUrgent = true;
          }
          if (b.y >= sim.paddle.y - 260) {
            ballSafeToCharge = false;
          }
        }
      }

      if (hasStuckBall) {
        input.attackJustPressed = true;
      } else if (catchUrgent) {
        if (wasCharging && sim.paddle.chargeRatio >= 0.22) {
          input.attackJustReleased = true;
          input.attackDown = false;
        } else if (sim.paddle.swingTimer <= 0.14) {
          if (wasCharging) input.attackJustReleased = true;
          input.attackJustPressed = true;
          input.attackDown = true;
        } else if (wasCharging) {
          input.attackJustReleased = true;
          input.attackDown = false;
        }
      } else if (ballSafeToCharge) {
        if (!prevAttackDown && !wasCharging && sim.paddle.swingTimer <= 0.04) {
          input.attackJustPressed = true;
        }
        input.attackDown = true;
      } else if (wasCharging) {
        input.attackDown = true;
      }

      // Periodically swing/melee diving dasher enemies close to paddle
      if (
        !hasStuckBall &&
        obs.enemies.some((e) => e.diving && Math.hypot(e.x - sim.paddle.x, e.y - sim.paddle.y) < 115) &&
        sim.paddle.swingTimer <= 0.08
      ) {
        input.attackJustPressed = true;
      }
    }

    wasCharging = sim.paddle.isCharging;
    prevAttackDown = input.attackDown;

    sim.stepFixed(input);
    simTicksUsed++;
    // Safety bailout if single combat stalls endlessly (e.g. random bot bouncing on unbreakable steel with 0 velocity)
    if (simTicksUsed >= maxTotalTicks) break;
  }

  return {
    seed,
    bot,
    heroId,
    calamityLevel,
    won: sim.phase === 'victory' && sim.outcome === 'victory',
    maxFloorReached: Math.max(maxFloorReached, sim.stage),
    durationSec: Number((sim.tickCount * FIXED_DT).toFixed(2)),
    ticks: sim.tickCount,
    score: Math.round(sim.score),
    deathCause: sim.telemetry.deathCause,
    deathFloor: sim.telemetry.deathFloor,
    finalAugments: { ...sim.activeAugments },
    finalRelics: [...sim.activeRelics],
    finalCurses: [...sim.activeCurses],
    augmentsOffered: { ...sim.telemetry.augmentsOffered },
    augmentsPicked: { ...sim.telemetry.augmentsPicked },
    relicsOffered: { ...sim.telemetry.relicsOffered },
    relicsPicked: { ...sim.telemetry.relicsPicked },
    cursesApplied: { ...sim.telemetry.cursesApplied },
    damageBySource: { ...sim.telemetry.damageBySource },
    floorHistory: [...sim.telemetry.floorHistory],
  };
}
