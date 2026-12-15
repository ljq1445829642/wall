import {
  ARENA_TOP_RAIL,
  ARENA_WALL_MARGIN,
  ARENA_WIDTH,
  BALL_RADIUS,
  CHARGE_RELEASE_THRESHOLD,
} from './constants';
import { computeAimDirection } from './physics';
import { Ball, GamePhase, Paddle } from './types';

export interface TimeDilationState {
  hitstopTimer: number;
  slowMoTimer: number;
  slowMoDuration: number;
  slowMoScale: number;
}

export function createTimeDilationState(): TimeDilationState {
  return {
    hitstopTimer: 0,
    slowMoTimer: 0,
    slowMoDuration: 0,
    slowMoScale: 1,
  };
}

export function triggerHitstop(
  state: TimeDilationState,
  seconds: number
): TimeDilationState {
  return {
    ...state,
    hitstopTimer: Math.max(state.hitstopTimer, Math.max(0, seconds)),
  };
}

export function triggerSlowMo(
  state: TimeDilationState,
  durationSeconds: number,
  scale = 0.25
): TimeDilationState {
  const safeDuration = Math.max(0.05, durationSeconds);
  const safeScale = Math.max(0.1, Math.min(1, scale));
  return {
    ...state,
    slowMoTimer: Math.max(state.slowMoTimer, safeDuration),
    slowMoDuration: Math.max(state.slowMoDuration, safeDuration),
    slowMoScale: state.slowMoTimer > 0 ? Math.min(state.slowMoScale, safeScale) : safeScale,
  };
}

export function stepTimeDilation(
  state: TimeDilationState,
  rawDt: number
): {
  simDt: number;
  vfxDt: number;
  timeScale: number;
  inHitstop: boolean;
  inSlowMo: boolean;
  nextState: TimeDilationState;
} {
  const dt = Math.max(0, rawDt);
  if (state.hitstopTimer > 0) {
    const nextHitstop = Math.max(0, state.hitstopTimer - dt);
    return {
      simDt: 0,
      vfxDt: dt,
      timeScale: 0,
      inHitstop: true,
      inSlowMo: state.slowMoTimer > 0,
      nextState: {
        ...state,
        hitstopTimer: nextHitstop,
      },
    };
  }

  if (state.slowMoTimer > 0 && state.slowMoDuration > 0) {
    const nextSlowMo = Math.max(0, state.slowMoTimer - dt);
    const remainingRatio = nextSlowMo / state.slowMoDuration;
    // Hold deep slow-mo for first 65%, then smoothly ease back to 1.0x over final 35%
    const ramp =
      remainingRatio > 0.35
        ? state.slowMoScale
        : state.slowMoScale + (1 - state.slowMoScale) * (1 - remainingRatio / 0.35);
    const timeScale = Math.max(0.1, Math.min(1, ramp));
    return {
      simDt: dt * timeScale,
      vfxDt: dt * Math.max(0.45, timeScale),
      timeScale,
      inHitstop: false,
      inSlowMo: nextSlowMo > 0,
      nextState: {
        hitstopTimer: 0,
        slowMoTimer: nextSlowMo,
        slowMoDuration: nextSlowMo > 0 ? state.slowMoDuration : 0,
        slowMoScale: nextSlowMo > 0 ? state.slowMoScale : 1,
      },
    };
  }

  return {
    simDt: dt,
    vfxDt: dt,
    timeScale: 1,
    inHitstop: false,
    inSlowMo: false,
    nextState: {
      hitstopTimer: 0,
      slowMoTimer: 0,
      slowMoDuration: 0,
      slowMoScale: 1,
    },
  };
}

export interface AimPoint {
  x: number;
  y: number;
}

/**
 * Predicts the outgoing charged-strike trajectory with up to 1 arena-wall bounce,
 * matching attemptActivePaddleCatch reflection math so players can aim bank shots.
 */
export function computeChargeAimPreview(params: {
  paddle: Pick<Paddle, 'x' | 'y' | 'width' | 'vx' | 'isCharging' | 'chargeRatio' | 'aimX' | 'aimY'>;
  balls: Array<Pick<Ball, 'x' | 'y' | 'vx' | 'vy' | 'radius' | 'stuckToPaddle' | 'paddleOffset'>>;
  arenaWidth?: number;
  wallMargin?: number;
  topRail?: number;
  maxLength?: number;
}): AimPoint[] {
  const {
    paddle,
    balls,
    arenaWidth = ARENA_WIDTH,
    wallMargin = ARENA_WALL_MARGIN,
    topRail = ARENA_TOP_RAIL,
    maxLength = 540,
  } = params;

  const stuckBall = balls.find((b) => b.stuckToPaddle);
  if (!paddle.isCharging && !stuckBall) return [];
  if (paddle.isCharging && paddle.chargeRatio < 0.06 && !stuckBall) return [];

  const halfW = Math.max(1, paddle.width * 0.5);
  let originX = paddle.x;
  const originY = paddle.y - BALL_RADIUS - 2;
  let dirX = 0;
  let dirY = -1;
  const hasMouseAim = paddle.aimX !== undefined && paddle.aimY !== undefined;

  if (stuckBall) {
    originX = paddle.x + stuckBall.paddleOffset;
    if (hasMouseAim) {
      const aim = computeAimDirection(originX, originY, paddle.aimX, paddle.aimY);
      dirX = aim.dirX;
      dirY = aim.dirY;
    } else {
      const nudge = Math.max(
        -0.42,
        Math.min(0.42, paddle.vx * 0.00045 + stuckBall.paddleOffset * 0.014)
      );
      const angle = -Math.PI * 0.5 + nudge;
      dirX = Math.cos(angle);
      dirY = Math.sin(angle);
    }
  } else if (hasMouseAim) {
    const aim = computeAimDirection(originX, originY, paddle.aimX, paddle.aimY);
    dirX = aim.dirX;
    dirY = aim.dirY;
  } else {
    // Prefer nearest descending ball above the paddle for live bank-shot aiming
    let targetBall: (typeof balls)[number] | null = null;
    let bestY = -Infinity;
    for (const b of balls) {
      if (!b.stuckToPaddle && b.vy > 0 && b.y <= paddle.y + 8 && b.y > bestY) {
        bestY = b.y;
        targetBall = b;
      }
    }

    if (targetBall) {
      const timeToPaddle = Math.max(0, (originY - targetBall.y) / Math.max(60, targetBall.vy));
      const predictedX = Math.max(
        wallMargin + BALL_RADIUS,
        Math.min(arenaWidth - wallMargin - BALL_RADIUS, targetBall.x + targetBall.vx * Math.min(0.28, timeToPaddle))
      );
      const rel = Math.max(-1, Math.min(1, (predictedX - paddle.x) / halfW));
      const angle = rel * Math.PI * 0.37;
      const vx = Math.sin(angle) + paddle.vx * 0.00024;
      const vy = -Math.cos(angle);
      const mag = Math.hypot(vx, vy) || 1;
      dirX = vx / mag;
      dirY = vy / mag;
      originX = paddle.x + rel * halfW * 0.65;
    } else {
      const nudge = Math.max(-0.4, Math.min(0.4, paddle.vx * 0.00055));
      const angle = -Math.PI * 0.5 + nudge;
      dirX = Math.cos(angle);
      dirY = Math.sin(angle);
    }
  }

  // Ensure upward slope
  if (dirY > -0.25) {
    dirY = -0.25;
    const mag = Math.hypot(dirX, dirY) || 1;
    dirX /= mag;
    dirY /= mag;
  }

  const leftBound = wallMargin + BALL_RADIUS;
  const rightBound = arenaWidth - wallMargin - BALL_RADIUS;
  const topBound = topRail + BALL_RADIUS + 18;
  const reachFactor =
    paddle.isCharging && paddle.chargeRatio >= CHARGE_RELEASE_THRESHOLD
      ? 1.0
      : 0.62 + paddle.chargeRatio * 0.38;
  let remainingLen = maxLength * reachFactor;

  const points: AimPoint[] = [{ x: originX, y: originY }];
  let cx = originX;
  let cy = originY;

  // Trace up to 2 segments (1 wall bounce)
  for (let seg = 0; seg < 2 && remainingLen > 8; seg++) {
    let tWall = remainingLen;
    let hitSide = false;

    if (dirX < -0.001) {
      const tLeft = (leftBound - cx) / dirX;
      if (tLeft > 1 && tLeft < tWall) {
        tWall = tLeft;
        hitSide = true;
      }
    } else if (dirX > 0.001) {
      const tRight = (rightBound - cx) / dirX;
      if (tRight > 1 && tRight < tWall) {
        tWall = tRight;
        hitSide = true;
      }
    }

    if (dirY < -0.001) {
      const tTop = (topBound - cy) / dirY;
      if (tTop > 1 && tTop < tWall) {
        tWall = tTop;
        hitSide = false;
      }
    }

    const nx = cx + dirX * tWall;
    const ny = cy + dirY * tWall;
    points.push({ x: nx, y: ny });
    remainingLen -= tWall;

    if (!hitSide || ny <= topBound + 1) break;
    cx = nx;
    cy = ny;
    dirX = -dirX;
  }

  return points;
}

export interface BossPhaseBreakResult {
  broken: boolean;
  nextBreakCount: number;
  staggerDuration: number;
  hitstopSeconds: number;
  slowMoSeconds: number;
  slowMoScale: number;
}

/**
 * Checks whether Boss HP crossed a 66% or 33% threshold to trigger a dramatic armor-break stagger.
 */
export function evaluateBossPhaseBreak(params: {
  hp: number;
  maxHp: number;
  currentBreakCount: number;
}): BossPhaseBreakResult {
  const { hp, maxHp, currentBreakCount } = params;
  if (hp <= 0 || maxHp <= 0) {
    return {
      broken: false,
      nextBreakCount: currentBreakCount,
      staggerDuration: 0,
      hitstopSeconds: 0,
      slowMoSeconds: 0,
      slowMoScale: 1,
    };
  }

  const ratio = hp / maxHp;
  const targetBreaks = ratio <= 0.34 ? 2 : ratio <= 0.67 ? 1 : 0;
  if (targetBreaks > currentBreakCount) {
    return {
      broken: true,
      nextBreakCount: targetBreaks,
      staggerDuration: 2.35,
      hitstopSeconds: 0.075,
      slowMoSeconds: 0.36,
      slowMoScale: 0.26,
    };
  }

  return {
    broken: false,
    nextBreakCount: currentBreakCount,
    staggerDuration: 0,
    hitstopSeconds: 0,
    slowMoSeconds: 0,
    slowMoScale: 1,
  };
}

export interface DynamicCameraTarget {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  lookX: number;
  lookZ: number;
  fovDelta: number;
}

export function computeDynamicCameraTarget(params: {
  paddleX: number;
  focusBallX: number | null;
  isCharging: boolean;
  chargeRatio: number;
  comboTier: 0 | 1 | 2 | 3;
  bossActive: boolean;
  bossStaggered: boolean;
  bossDying: boolean;
  bossX?: number;
}): DynamicCameraTarget {
  const {
    paddleX,
    focusBallX,
    isCharging,
    chargeRatio,
    comboTier,
    bossActive,
    bossStaggered,
    bossDying,
    bossX = ARENA_WIDTH * 0.5,
  } = params;

  const normPaddle = (paddleX - ARENA_WIDTH * 0.5) / (ARENA_WIDTH * 0.5);
  const normBall =
    focusBallX !== null ? (focusBallX - ARENA_WIDTH * 0.5) / (ARENA_WIDTH * 0.5) : normPaddle;

  let offsetX = normPaddle * 0.42 + normBall * 0.22;
  let offsetY = 0;
  let offsetZ = 0;
  let lookX = normPaddle * 0.22 + normBall * 0.14;
  let lookZ = 0;
  let fovDelta = comboTier >= 3 ? 1.25 : comboTier === 2 ? 0.55 : 0;

  if (isCharging && chargeRatio > 0.06) {
    const c = Math.max(0, Math.min(1, chargeRatio));
    offsetY -= c * 0.55;
    offsetZ += c * 0.48;
    lookZ += c * 0.38;
    fovDelta -= c * 2.6;
  }

  if (bossActive && (bossDying || bossStaggered)) {
    const normBoss = (bossX - ARENA_WIDTH * 0.5) / (ARENA_WIDTH * 0.5);
    const weight = bossDying ? 1.0 : 0.72;
    offsetX = normBoss * 0.65 * weight;
    lookX = normBoss * 0.45 * weight;
    offsetY -= 0.75 * weight;
    offsetZ -= 1.05 * weight;
    lookZ -= 1.65 * weight;
    fovDelta -= 4.2 * weight;
  }

  return {
    offsetX,
    offsetY,
    offsetZ,
    lookX,
    lookZ,
    fovDelta,
  };
}

const MAJOR_MODAL_PHASES = new Set<GamePhase>([
  'title',
  'map',
  'playing',
  'event',
  'shop',
  'campfire',
  'victory',
  'gameover',
]);

/**
 * Triggers an ink-wash curtain transition across real scene boundaries while avoiding
 * redundant flashes on pause/resume or overlay modal close.
 */
export function shouldTriggerInkTransition(
  prevPhase: GamePhase | null,
  nextPhase: GamePhase
): boolean {
  if (!prevPhase || prevPhase === nextPhase) return false;
  if (
    (prevPhase === 'playing' && nextPhase === 'paused') ||
    (prevPhase === 'paused' && nextPhase === 'playing')
  ) {
    return false;
  }
  if (prevPhase === 'playing' && nextPhase === 'draft') {
    return false;
  }
  return MAJOR_MODAL_PHASES.has(nextPhase) || prevPhase === 'draft';
}
