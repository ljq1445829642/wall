import {
  ACTIVE_STRIKE_SPEED_BOOST,
  ARENA_HEIGHT,
  ARENA_TOP_RAIL,
  ARENA_WALL_MARGIN,
  ARENA_WIDTH,
  BALL_MAX_SPEED,
  BASE_MOVE_MIN_Y,
  BASE_MOVE_SIDE_MARGIN,
  CHARGE_MAX_SPEED_BOOST,
  CHARGE_RELEASE_THRESHOLD,
  MAX_ACTIVE_BALLS,
  PADDLE_BASE_WIDTH,
  PADDLE_MAX_Y,
  PADDLE_MIN_Y,
  PADDLE_STUN_WIDTH,
  PADDLE_WIDE_WIDTH,
  RALLY_MAX_STACKS_BASE,
  RALLY_SPEED_STEP,
} from './constants';
import {
  Ball,
  BossEntity,
  Brick,
  EnemyEntity,
  EnemyProjectile,
  MovementBounds,
  Paddle,
  PowerUpKind,
  RunModifiers,
} from './types';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function getEffectivePaddleWidth(paddle: Paddle): number {
  const base = paddle.baseWidth || PADDLE_BASE_WIDTH;
  if (paddle.stunTimer > 0) return Math.round(base * (PADDLE_STUN_WIDTH / PADDLE_BASE_WIDTH));
  if (paddle.wideTimer > 0) return Math.round(base * (PADDLE_WIDE_WIDTH / PADDLE_BASE_WIDTH));
  return base;
}

export function computeMovementBounds(
  paddleWidth: number,
  modifiers?: Pick<RunModifiers, 'moveRangeForwardBonus' | 'moveRangeSideBonus'>
): MovementBounds {
  const half = paddleWidth * 0.5;
  const hardMinX = ARENA_WALL_MARGIN + half;
  const hardMaxX = ARENA_WIDTH - ARENA_WALL_MARGIN - half;
  const sideInset = clamp(BASE_MOVE_SIDE_MARGIN - (modifiers?.moveRangeSideBonus ?? 0), 0, 240);
  const minX = clamp(hardMinX + sideInset, hardMinX, ARENA_WIDTH * 0.5 - 120);
  const maxX = clamp(hardMaxX - sideInset, ARENA_WIDTH * 0.5 + 120, hardMaxX);
  const minY = clamp(
    BASE_MOVE_MIN_Y - (modifiers?.moveRangeForwardBonus ?? 0),
    PADDLE_MIN_Y,
    PADDLE_MAX_Y - 120
  );
  return {
    minX,
    maxX,
    minY,
    maxY: PADDLE_MAX_Y,
  };
}

export function clampPaddlePosition(paddle: Paddle, bounds?: MovementBounds): void {
  const half = paddle.width * 0.5;
  const hardMinX = ARENA_WALL_MARGIN + half;
  const hardMaxX = ARENA_WIDTH - ARENA_WALL_MARGIN - half;
  const minX = bounds ? Math.max(hardMinX, bounds.minX) : hardMinX;
  const maxX = bounds ? Math.min(hardMaxX, bounds.maxX) : hardMaxX;
  const minY = bounds ? bounds.minY : PADDLE_MIN_Y;
  const maxY = bounds ? bounds.maxY : PADDLE_MAX_Y;
  paddle.x = clamp(paddle.x, minX, maxX);
  paddle.y = clamp(paddle.y, minY, maxY);
}

export function computeAimDirection(
  fromX: number,
  fromY: number,
  aimX?: number,
  aimY?: number,
  fallbackAngle = 0
): { dirX: number; dirY: number; angleFromUp: number } {
  const maxAngle = Math.PI * 0.37;
  if (aimX === undefined || aimY === undefined) {
    const a = clamp(fallbackAngle, -maxAngle, maxAngle);
    return { dirX: Math.sin(a), dirY: -Math.cos(a), angleFromUp: a };
  }
  const dx = aimX - fromX;
  const dyUp = Math.min(-36, aimY - fromY);
  const rawAngle = Math.atan2(dx, -dyUp);
  const clampedAngle = clamp(rawAngle, -maxAngle, maxAngle);
  return {
    dirX: Math.sin(clampedAngle),
    dirY: -Math.cos(clampedAngle),
    angleFromUp: clampedAngle,
  };
}

export function enforceMinimumVerticalVelocity(ball: Ball): void {
  const minVy = ball.speed * 0.28;
  if (Math.abs(ball.vy) < minVy) {
    const signY = ball.vy >= 0 ? 1 : -1;
    const signX = ball.vx >= 0 ? 1 : -1;
    ball.vy = signY * minVy;
    const rem = Math.max(1, ball.speed * ball.speed - ball.vy * ball.vy);
    ball.vx = signX * Math.sqrt(rem);
  }
}

export interface PaddleCatchResult {
  caught: boolean;
  mode: 'none' | 'unswung' | 'guard' | 'strike' | 'charged';
  chargeRatio: number;
  damageMultiplier: number;
}

/**
 * Active Catch & Charge Strike physics:
 * Players must click/Space (swingTimer > 0) or Parry/Dash to strike the ball back with 2x–4x power and surged speed.
 * Holding Guard/Block catches defensively with reduced speed; hovering passively lets the ball slip past!
 */
export function attemptActivePaddleCatch(
  ball: Ball,
  paddle: Paddle,
  maxRallyStacks = RALLY_MAX_STACKS_BASE,
  requireActiveSwing = true
): PaddleCatchResult {
  const halfW = paddle.width * 0.5;
  const paddleTop = paddle.y - 4;
  const paddleBottom = paddle.y + paddle.height + 4;

  const withinX = ball.x + ball.radius >= paddle.x - halfW && ball.x - ball.radius <= paddle.x + halfW;
  const withinY = ball.y + ball.radius >= paddleTop && ball.y - ball.radius <= paddleBottom;

  if (!withinX || !withinY || ball.vy <= 0) {
    return { caught: false, mode: 'none', chargeRatio: 0, damageMultiplier: 1 };
  }

  const isSwing = paddle.swingTimer > 0;
  const isParryOrDash = paddle.parryTimer > 0 || paddle.dashTimer > 0;
  const isGuard = paddle.blockActive || paddle.shieldTimer > 0;

  if (requireActiveSwing && !isSwing && !isParryOrDash && !isGuard) {
    return { caught: false, mode: 'unswung', chargeRatio: 0, damageMultiplier: 1 };
  }

  const hasMouseAim = paddle.aimX !== undefined && paddle.aimY !== undefined;
  const rel = clamp((ball.x - paddle.x) / Math.max(1, halfW), -1, 1);
  const maxAngle = Math.PI * 0.37;
  const aimDir = hasMouseAim
    ? computeAimDirection(paddle.x, paddle.y, paddle.aimX, paddle.aimY)
    : null;
  const angle = aimDir ? aimDir.angleFromUp : rel * maxAngle;

  const lockedCharge = isSwing ? clamp(paddle.lockedChargeRatio ?? 0, 0, 1) : 0;
  const isChargedShot = isSwing && lockedCharge >= CHARGE_RELEASE_THRESHOLD;
  const isActionStrike = isSwing || isParryOrDash || (!requireActiveSwing && !isGuard);

  let mode: PaddleCatchResult['mode'] = 'guard';
  let damageMultiplier = 1;

  if (isChargedShot) {
    mode = 'charged';
    ball.charged = true;
    ball.rallyCount = Math.min(maxRallyStacks, (ball.rallyCount ?? 0) + 2);
    const boost = ACTIVE_STRIKE_SPEED_BOOST + (CHARGE_MAX_SPEED_BOOST - ACTIVE_STRIKE_SPEED_BOOST) * lockedCharge;
    ball.speed = Math.min(BALL_MAX_SPEED * 1.15, Math.max(ball.speed * 1.08, ball.speed * boost * 0.92));
    damageMultiplier = 2 + Math.round(lockedCharge * 2);
  } else if (isActionStrike) {
    mode = 'strike';
    ball.charged = isParryOrDash;
    ball.rallyCount = Math.min(maxRallyStacks, (ball.rallyCount ?? 0) + 1);
    const speedGain = ball.speed * RALLY_SPEED_STEP + (isParryOrDash ? 54 : 38);
    ball.speed = Math.min(BALL_MAX_SPEED, Math.max(ball.speed * ACTIVE_STRIKE_SPEED_BOOST * 0.88, ball.speed + speedGain));
    damageMultiplier = 2;
  } else {
    // Passive guard block deflects softly without offensive multiplier
    mode = 'guard';
    ball.charged = false;
    ball.speed = Math.max(380, ball.speed * 0.92);
    damageMultiplier = 1;
  }

  const vx = Math.sin(angle) * ball.speed + (hasMouseAim ? paddle.vx * 0.04 : paddle.vx * 0.14);
  const vy = -Math.cos(angle) * ball.speed;

  const mag = Math.hypot(vx, vy) || 1;
  ball.vx = (vx / mag) * ball.speed;
  ball.vy = (vy / mag) * ball.speed;
  enforceMinimumVerticalVelocity(ball);

  ball.strikeDamageMult = damageMultiplier;
  ball.squash = isChargedShot ? 1.55 : isActionStrike ? 1.35 : 1.15;
  ball.y = paddle.y - ball.radius - 0.5;
  return { caught: true, mode, chargeRatio: lockedCharge, damageMultiplier };
}

export interface BallDamageInput {
  charged: boolean;
  strikeDamageMult: number;
  rallyCount: number;
  rallyDamageInterval: number;
  chargedBonusDamage: number;
  strikeDamageBonus: number;
  forgeBonusDamage: number;
  counterStrikeBonus: number;
  isCrit: boolean;
}

/**
 * Disciplined additive + 1.5x crit damage formula so builds feel rewarding
 * without collapsing into 1-shotting bosses (bounded 1–14 per strike).
 */
export function computeBallStrikeDamage(input: BallDamageInput): number {
  const rallyBonus = Math.min(3, Math.floor((input.rallyCount ?? 0) / Math.max(1, input.rallyDamageInterval)));
  const forgeAdd = Math.min(2, Math.floor(input.forgeBonusDamage / 2));
  const counterAdd = input.counterStrikeBonus > 0 ? Math.min(3, input.counterStrikeBonus) : 0;

  let base: number;
  if (input.charged) {
    // Charged strikes hit hard (3 base + bounded bonuses = ~4..10)
    const chargeBonus = Math.min(4, Math.max(1, input.chargedBonusDamage));
    const heavyTier = input.strikeDamageMult >= 4 ? 1 : 0;
    base = 2 + chargeBonus + heavyTier + rallyBonus + counterAdd;
  } else if (input.strikeDamageMult >= 2) {
    // Active click/Space strike (~2..6)
    base = 2 + rallyBonus + Math.min(2, input.strikeDamageBonus) + forgeAdd + counterAdd;
  } else {
    // Passive guard block or post-brick ricochet
    base = 1 + Math.min(1, rallyBonus) + Math.min(1, forgeAdd) + counterAdd;
  }

  return input.isCrit ? Math.ceil(base * 1.5) : base;
}

/**
 * Legacy helper kept for attract-mode & deterministic angle tests.
 */
export function reflectBallOffPaddle(
  ball: Ball,
  paddle: Paddle,
  maxRallyStacks = RALLY_MAX_STACKS_BASE
): boolean {
  return attemptActivePaddleCatch(ball, paddle, maxRallyStacks, false).caught;
}

export interface RectHit {
  collided: boolean;
  normalX: number;
  normalY: number;
}

export function checkCircleRectCollision(
  cx: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): RectHit {
  const closestX = clamp(cx, rx, rx + rw);
  const closestY = clamp(cy, ry, ry + rh);
  const dx = cx - closestX;
  const dy = cy - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq > radius * radius) {
    return { collided: false, normalX: 0, normalY: 0 };
  }

  const overlapLeft = cx + radius - rx;
  const overlapRight = rx + rw - (cx - radius);
  const overlapTop = cy + radius - ry;
  const overlapBottom = ry + rh - (cy - radius);

  const minOverlapX = Math.min(overlapLeft, overlapRight);
  const minOverlapY = Math.min(overlapTop, overlapBottom);

  if (minOverlapX < minOverlapY) {
    return {
      collided: true,
      normalX: overlapLeft < overlapRight ? -1 : 1,
      normalY: 0,
    };
  }
  return {
    collided: true,
    normalX: 0,
    normalY: overlapTop < overlapBottom ? -1 : 1,
  };
}

export function applyWallCollisions(
  ball: Ball,
  shieldActive: boolean
): { hitWall: boolean; hitShield: boolean; lost: boolean } {
  let hitWall = false;
  let hitShield = false;
  let lost = false;

  const leftBound = ARENA_WALL_MARGIN + ball.radius;
  const rightBound = ARENA_WIDTH - ARENA_WALL_MARGIN - ball.radius;
  const topBound = ARENA_TOP_RAIL + ball.radius;

  if (ball.x < leftBound) {
    ball.x = leftBound;
    ball.vx = Math.abs(ball.vx);
    hitWall = true;
  } else if (ball.x > rightBound) {
    ball.x = rightBound;
    ball.vx = -Math.abs(ball.vx);
    hitWall = true;
  }

  if (ball.y < topBound) {
    ball.y = topBound;
    ball.vy = Math.abs(ball.vy);
    hitWall = true;
  }

  if (shieldActive && ball.y + ball.radius >= ARENA_HEIGHT - 14 && ball.vy > 0) {
    ball.y = ARENA_HEIGHT - 14 - ball.radius;
    ball.vy = -Math.abs(ball.vy);
    enforceMinimumVerticalVelocity(ball);
    hitShield = true;
  } else if (ball.y - ball.radius > ARENA_HEIGHT + 16) {
    lost = true;
  }

  return { hitWall, hitShield, lost };
}

export function spawnMultiBalls(
  balls: Ball[],
  nextId: () => number,
  maxBalls: number = MAX_ACTIVE_BALLS
): Ball[] {
  const result = [...balls];
  const active = balls.filter((b) => !b.stuckToPaddle);
  const sources = active.length > 0 ? active : balls;

  for (const src of sources) {
    if (result.length >= maxBalls) break;
    const baseAngle = Math.atan2(src.vy, src.vx);
    const offsets = [-0.38, 0.38];
    for (const offset of offsets) {
      if (result.length >= maxBalls) break;
      const angle = baseAngle + offset;
      const clone: Ball = {
        id: nextId(),
        x: src.x,
        y: src.y,
        vx: Math.cos(angle) * src.speed,
        vy: Math.sin(angle) * src.speed,
        radius: src.radius,
        speed: src.speed,
        stuckToPaddle: false,
        paddleOffset: 0,
        charged: src.charged,
        rallyCount: src.rallyCount ?? 0,
        trail: [],
      };
      enforceMinimumVerticalVelocity(clone);
      result.push(clone);
    }
  }
  return result;
}

export function findExplosiveChainTargets(origin: Brick, bricks: Brick[], radius = 96): Brick[] {
  const ox = origin.x + origin.width * 0.5;
  const oy = origin.y + origin.height * 0.5;
  return bricks.filter((b) => {
    if (b.id === origin.id || b.dying || b.kind === 'steel') return false;
    const bx = b.x + b.width * 0.5;
    const by = b.y + b.height * 0.5;
    return Math.hypot(bx - ox, by - oy) <= radius;
  });
}

export function rollPowerUpKind(lives: number, maxLives: number, rand: () => number = Math.random): PowerUpKind {
  const r = rand();
  if (lives < maxLives) {
    if (r < 0.08) return 'life';
    if (r < 0.15) return 'multiball'; // ~7% low drop rate
    if (r < 0.44) return 'laser';
    if (r < 0.73) return 'wide';
    return 'shield';
  }
  if (r < 0.07) return 'multiball'; // ~7% low drop rate
  if (r < 0.39) return 'laser';
  if (r < 0.71) return 'wide';
  return 'shield';
}

export function countRemainingClearableBricks(bricks: Brick[]): number {
  let count = 0;
  for (const b of bricks) {
    if (!b.dying && b.kind !== 'steel') count++;
  }
  return count;
}

export function applyPowerUpMagnet(
  dropX: number,
  dropY: number,
  paddleX: number,
  paddleY: number,
  magnetStrength: number,
  dt: number
): { vx: number; vyBoost: number } {
  if (magnetStrength <= 0) return { vx: 0, vyBoost: 0 };
  const dx = paddleX - dropX;
  const dy = paddleY - dropY;
  const dist = Math.hypot(dx, dy);
  if (dist > 340 || dist < 1) return { vx: 0, vyBoost: 0 };
  const pull = (1 - dist / 340) * magnetStrength;
  return {
    vx: (dx / dist) * pull * dt,
    vyBoost: Math.max(0, (dy / dist) * pull * 0.35 * dt),
  };
}

/**
 * Checks if an incoming enemy projectile hits the player's active Parry Shield Arc and reflects it upward.
 */
export function checkParryDeflect(proj: EnemyProjectile, paddle: Paddle): boolean {
  if (paddle.parryTimer <= 0 || proj.deflected) return false;
  const parryRadiusW = paddle.width * 0.66;
  const dx = proj.x - paddle.x;
  const dy = proj.y - (paddle.y - 6);
  if (Math.abs(dx) <= parryRadiusW && dy >= -36 && dy <= 28) {
    proj.deflected = true;
    proj.vy = -720;
    proj.vx = clamp(dx * 3.2, -260, 260);
    proj.damage = 3;
    return true;
  }
  return false;
}

/**
 * Updates monster patrol & dive movement; returns true when monster finishes telegraph and should execute attack.
 */
export function updateEnemyMovement(
  enemy: EnemyEntity,
  paddleX: number,
  dt: number,
  cadenceScale = 1
): 'none' | 'fire' | 'dive_start' {
  if (enemy.dying) return 'none';

  const half = enemy.width * 0.5;
  const minX = ARENA_WALL_MARGIN + 22 + half;
  const maxX = ARENA_WIDTH - ARENA_WALL_MARGIN - 22 - half;

  if (enemy.diving) {
    enemy.y += enemy.vy * dt;
    if (enemy.y > ARENA_HEIGHT - 88 && enemy.vy > 0) {
      enemy.vy = -340;
    } else if (enemy.vy < 0 && enemy.y <= enemy.baseY) {
      enemy.y = enemy.baseY;
      enemy.vy = 0;
      enemy.diving = false;
      enemy.attackTimer = 2.6 * cadenceScale;
    }
    return 'none';
  }

  if (enemy.telegraphTimer > 0) {
    enemy.telegraphTimer -= dt;
    if (enemy.telegraphTimer <= 0) {
      if (enemy.kind === 'dasher') {
        enemy.diving = true;
        enemy.vy = 420;
        return 'dive_start';
      }
      return 'fire';
    }
    return 'none';
  }

  enemy.x += enemy.vx * dt;
  if (enemy.x < minX) {
    enemy.x = minX;
    enemy.vx = Math.abs(enemy.vx);
  } else if (enemy.x > maxX) {
    enemy.x = maxX;
    enemy.vx = -Math.abs(enemy.vx);
  }

  enemy.attackTimer -= dt;
  if (enemy.attackTimer <= 0) {
    enemy.targetX = paddleX;
    enemy.telegraphTimer = enemy.kind === 'dasher' ? 0.72 : 0.6;
    enemy.attackTimer = (enemy.kind === 'obelisk' ? 3.1 : 2.5) * cadenceScale;
  }

  return 'none';
}

export function updateBossMovement(boss: BossEntity, dt: number): void {
  if (!boss.active || boss.dying) return;
  const half = boss.width * 0.5;
  const minX = ARENA_WALL_MARGIN + 24 + half;
  const maxX = ARENA_WIDTH - ARENA_WALL_MARGIN - 24 - half;

  if (boss.pattern === 'barrage' && boss.telegraphTimer > 0) {
    return;
  }

  boss.x += boss.vx * dt;
  if (boss.x < minX) {
    boss.x = minX;
    boss.vx = Math.abs(boss.vx);
  } else if (boss.x > maxX) {
    boss.x = maxX;
    boss.vx = -Math.abs(boss.vx);
  }
}
