import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_HEIGHT,
  ARENA_TOP_RAIL,
  ARENA_WALL_MARGIN,
  ARENA_WIDTH,
  BALL_BASE_SPEED,
  DEATH_LINE_Y,
  PADDLE_BASE_WIDTH,
  PADDLE_HEIGHT,
  PADDLE_Y,
} from './constants';
import {
  checkDescentBreach,
  createEliteSiegeInitialBricks,
  createSiegeInitialBricks,
  createTetrominoBricks,
  isTetrominoCleared,
  pushBricksUp,
  TETROMINO_SHAPES,
} from './modes';
import {
  applyPowerUpMagnet,
  applyWallCollisions,
  attemptActivePaddleCatch,
  checkCircleRectCollision,
  checkParryDeflect,
  computeBallStrikeDamage,
  countRemainingClearableBricks,
  enforceMinimumVerticalVelocity,
  findExplosiveChainTargets,
  reflectBallOffPaddle,
  rollPowerUpKind,
  spawnMultiBalls,
  updateEnemyMovement,
} from './physics';
import { createEncounterLayout, createStageLayout, createTutorialLayout, isBossStage } from './stages';
import {
  loadLeaderboard,
  saveLeaderboardScore,
  sanitizeArcadeName,
  StorageLike,
} from './leaderboard';
import { HERO_CATALOG } from './heroes';
import { AUGMENT_CATALOG, computeRunModifiers, computeRunRankAndBonus, rollAugmentChoices } from './roguelike';
import {
  bankRunProgress,
  createDefaultMetaState,
  loadMetaState,
  purchaseMetaUpgrade,
} from './meta';
import { EXPEDITION_REGIONS, generateExpeditionMap, getReachableNodeIds, getRegionForRow } from './map';
import { resolveEventChoice, generateShopInventory } from './events';
import { RELIC_CATALOG, rollAvailableRelic } from './relics';
import { CURSE_CATALOG, rollRandomCurse } from './curses';
import {
  applyStatusEffect,
  computeStatusMoveMultiplier,
  FROZEN_MOVE_SCALE,
  stepStatusEffects,
} from './statusEffects';
import { computeDamageShakeParams, ScreenShakeController } from './screenShake';
import {
  computeExpeditionNodeCoords,
  computeRouteCurvePath,
  getRegionBandLayouts,
  MAP_VIEW_HEIGHT,
  MAP_VIEW_WIDTH,
} from './mapLayout';
import {
  clampSettings,
  DEFAULT_SETTINGS,
  getShakeScale,
  loadSettings,
  resetSettings,
  saveSettings,
} from './settings';
import {
  applyMomentumGain,
  decayMomentum,
  evaluateComboMilestone,
  getMomentumTier,
} from './feedback';
import {
  computeDamageSplatterIntensity,
  getInkSplatterPalette,
  shouldTriggerClearSplatter,
} from './inkSplatter';
import {
  COMBO_METER_TIERS,
  computeComboMeterState,
  evaluateComboTierTransition,
} from './comboMeter';
import { Ball, EnemyEntity, EnemyProjectile, Paddle } from './types';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

function makePaddle(x = ARENA_WIDTH / 2): Paddle {
  return {
    x,
    y: PADDLE_Y,
    width: PADDLE_BASE_WIDTH,
    baseWidth: PADDLE_BASE_WIDTH,
    height: PADDLE_HEIGHT,
    vx: 0,
    squashX: 1,
    squashY: 1,
    hitFlash: 0,
    laserTimer: 0,
    laserCooldown: 0,
    attackCooldown: 0,
    swingTimer: 0,
    wideTimer: 0,
    shieldTimer: 0,
    stunTimer: 0,
    parryTimer: 0,
    parryCooldown: 0,
    guardTimer: 0,
    blockActive: false,
    dashTimer: 0,
    dashCooldown: 0,
    dashDir: 1,
    invulnTimer: 0,
    isCharging: false,
    chargeRatio: 0,
    lockedChargeRatio: 0,
  };
}

function makeBall(overrides: Partial<Ball> = {}): Ball {
  return {
    id: 1,
    x: ARENA_WIDTH / 2,
    y: PADDLE_Y - 10,
    vx: 0,
    vy: BALL_BASE_SPEED,
    radius: 8,
    speed: BALL_BASE_SPEED,
    stuckToPaddle: false,
    paddleOffset: 0,
    charged: false,
    rallyCount: 0,
    trail: [],
    ...overrides,
  };
}

test('paddle reflection bounces upward, varies angle by contact offset, escalates rally speed, and charges on parry/dash', () => {
  const cx = ARENA_WIDTH / 2;
  const paddle = makePaddle(cx);

  const centerBall = makeBall({ x: cx, y: PADDLE_Y - 2, vy: 400 });
  const initialSpeed = centerBall.speed;
  assert.equal(reflectBallOffPaddle(centerBall, paddle), true);
  assert.ok(centerBall.vy < 0);
  assert.ok(Math.abs(centerBall.vx) < 5);
  assert.equal(centerBall.charged, false);
  assert.equal(centerBall.rallyCount, 1);
  assert.ok(centerBall.speed > initialSpeed);

  paddle.parryTimer = 0.2;
  const chargedBall = makeBall({ x: cx + 54, y: PADDLE_Y - 2, vy: 400, rallyCount: 2 });
  assert.equal(reflectBallOffPaddle(chargedBall, paddle, 10), true);
  assert.ok(chargedBall.vy < 0);
  assert.ok(chargedBall.vx > 200);
  assert.equal(chargedBall.charged, true);
  assert.equal(chargedBall.rallyCount, 3);
});

test('enforceMinimumVerticalVelocity prevents flat horizontal ball lock', () => {
  const ball = makeBall({ vx: 500, vy: 2, speed: 500 });
  enforceMinimumVerticalVelocity(ball);
  assert.ok(Math.abs(ball.vy) >= 500 * 0.28 - 0.1);
});

test('wall collisions bounce cleanly and shield saves bottom exit', () => {
  const leftBall = makeBall({ x: ARENA_WALL_MARGIN, y: 300, vx: -300, vy: -200 });
  const leftHit = applyWallCollisions(leftBall, false);
  assert.equal(leftHit.hitWall, true);
  assert.ok(leftBall.vx > 0);

  const topBall = makeBall({ x: 300, y: ARENA_TOP_RAIL, vx: 200, vy: -300 });
  const topHit = applyWallCollisions(topBall, false);
  assert.equal(topHit.hitWall, true);
  assert.ok(topBall.vy > 0);

  const shieldBall = makeBall({ x: 400, y: ARENA_HEIGHT - 10, vx: 150, vy: 320 });
  const saved = applyWallCollisions(shieldBall, true);
  assert.equal(saved.hitShield, true);
  assert.equal(saved.lost, false);
  assert.ok(shieldBall.vy < 0);

  const lostBall = makeBall({ x: 400, y: ARENA_HEIGHT + 30, vx: 0, vy: 320 });
  const lostRes = applyWallCollisions(lostBall, false);
  assert.equal(lostRes.lost, true);
});

test('multi-ball splits active balls up to cap without exceeding maxBalls', () => {
  let idCounter = 10;
  const nextId = () => idCounter++;
  const initial = [makeBall({ x: 400, y: 300, vx: 0, vy: -480 })];
  const splitOnce = spawnMultiBalls(initial, nextId, 9);
  assert.equal(splitOnce.length, 3);

  const splitTwice = spawnMultiBalls(splitOnce, nextId, 9);
  assert.equal(splitTwice.length, 9);

  const splitThrice = spawnMultiBalls(splitTwice, nextId, 9);
  assert.equal(splitThrice.length, 9);
});

test('circle-rect collision detects hit and returns proper bounce normal', () => {
  const hitBottom = checkCircleRectCollision(120, 130, 8, 100, 100, 60, 24);
  assert.equal(hitBottom.collided, true);
  assert.equal(hitBottom.normalY, 1);

  const miss = checkCircleRectCollision(300, 300, 8, 100, 100, 60, 24);
  assert.equal(miss.collided, false);
});

test('checkParryDeflect reflects hostile projectiles upward when parry window is active', () => {
  const cx = ARENA_WIDTH / 2;
  const paddle = makePaddle(cx);
  const proj: EnemyProjectile = {
    id: 1,
    x: cx + 12,
    y: PADDLE_Y - 10,
    vx: 10,
    vy: 280,
    radius: 7,
    deflected: false,
    damage: 1,
  };

  assert.equal(checkParryDeflect(proj, paddle), false);
  assert.equal(proj.deflected, false);

  paddle.parryTimer = 0.25;
  assert.equal(checkParryDeflect(proj, paddle), true);
  assert.equal(proj.deflected, true);
  assert.ok(proj.vy < -500);
  assert.equal(proj.damage, 3);
});

test('updateEnemyMovement transitions dasher from patrol to telegraph to dive', () => {
  const dasher: EnemyEntity = {
    id: 99,
    kind: 'dasher',
    name: '幽影冲锋者',
    x: 300,
    y: 250,
    baseY: 250,
    width: 44,
    height: 30,
    vx: 80,
    vy: 0,
    hp: 4,
    maxHp: 4,
    hitFlash: 0,
    attackTimer: 0.05,
    telegraphTimer: 0,
    targetX: 480,
    diving: false,
    shieldPulse: 0,
    dying: false,
    deathTimer: 0,
  };

  // Trigger telegraph
  assert.equal(updateEnemyMovement(dasher, 420, 0.1), 'none');
  assert.ok(dasher.telegraphTimer > 0);
  assert.equal(dasher.targetX, 420);

  // Finish telegraph -> start dive
  const event = updateEnemyMovement(dasher, 420, 1.0);
  assert.equal(event, 'dive_start');
  assert.equal(dasher.diving, true);
  assert.ok(dasher.vy > 0);
});

test('stages and encounters spawn bosses, active monsters, and brick layouts', () => {
  let id = 1;
  const nextId = () => id++;

  assert.equal(isBossStage(1), false);
  assert.equal(isBossStage(5), true);
  assert.equal(isBossStage(10), true);

  const s1 = createEncounterLayout(1, nextId, 'combat', 1);
  assert.equal(s1.boss, null);
  assert.ok(countRemainingClearableBricks(s1.bricks) > 15);
  assert.ok(s1.enemies.length >= 1);

  const elite = createEncounterLayout(3, nextId, 'elite', 42);
  assert.ok(elite.enemies.length >= 2);
  assert.equal(elite.boss, null);

  const s5 = createStageLayout(5, nextId);
  assert.ok(s5.boss !== null);
  assert.equal(s5.boss?.tier, 1);
  assert.ok((s5.boss?.maxHp ?? 0) >= 20);
});

test('explosive brick chain finds nearby breakable bricks and skips steel', () => {
  let id = 1;
  const nextId = () => id++;
  const layout = createStageLayout(4, nextId);
  const explosive = layout.bricks.find((b) => b.kind === 'explosive');
  assert.ok(explosive !== undefined);
  const targets = findExplosiveChainTargets(explosive, layout.bricks, 110);
  assert.ok(targets.length >= 2);
  assert.ok(targets.every((b) => b.kind !== 'steel'));
});

test('expedition map builds 8-row connected Spire graph reaching boss node', () => {
  const map = generateExpeditionMap(1);
  assert.equal(map.rows, 8);
  const initialReachable = getReachableNodeIds(map);
  assert.equal(initialReachable.length, 3);

  const bossNodes = map.nodes.filter((n) => n.type === 'boss');
  assert.equal(bossNodes.length, 1);
  assert.equal(bossNodes[0].row, 7);

  const row0Rules = new Set(
    map.nodes.filter((n) => n.row === 0).map((n) => n.combatRule)
  );
  assert.equal(row0Rules.size, 3);
  assert.ok(row0Rules.has('standard') && row0Rules.has('siege') && row0Rules.has('tetris'));
  assert.ok(
    map.nodes
      .filter((n) => n.type === 'combat' || n.type === 'elite')
      .every((n) => n.combatRule === 'standard' || n.combatRule === 'siege' || n.combatRule === 'tetris')
  );

  // Walk greedily through first reachable child to ensure every path reaches Boss
  let currId: string | null = initialReachable[0];
  let steps = 0;
  while (currId && steps < 10) {
    map.currentNodeId = currId;
    const nextIds = getReachableNodeIds(map);
    if (nextIds.length === 0) break;
    currId = nextIds[0];
    steps++;
  }
  assert.equal(currId, bossNodes[0].id);
});

test('events, relics, and shop inventory avoid owned duplicates and apply outcomes cleanly', () => {
  const owned = ['ember_horn', 'bronze_mirror'] as const;
  const rolled = rollAvailableRelic([...owned]);
  assert.ok(rolled !== null);
  assert.equal(owned.includes(rolled.id as typeof owned[number]), false);

  // Exhaust all relics returns null cleanly
  assert.equal(
    rollAvailableRelic(RELIC_CATALOG.map((r) => r.id)),
    null
  );

  const res = resolveEventChoice('crimson_altar', 'sacrifice_hp', [...owned], {});
  assert.equal(res.hpDelta, -1);
  assert.equal(res.shardsDelta, 20);
  assert.ok(res.grantedRelicId !== undefined);

  const shop = generateShopInventory([...owned], {}, 0.75);
  assert.ok(shop.length >= 4);
  assert.ok(shop.every((item) => item.price >= 15));
});

test('leaderboard loads seeded rivals, sanitizes Chinese & alphanumeric handles, and persists sorted top 10', () => {
  const storage = createMemoryStorage();
  const seeded = loadLeaderboard(storage);
  assert.equal(seeded.length, 5);
  assert.ok(seeded[0].score >= seeded[1].score);

  assert.equal(sanitizeArcadeName('  苍穹!@# '), '苍穹');
  assert.equal(sanitizeArcadeName('  ace!@# '), 'ACE');
  assert.equal(sanitizeArcadeName('   '), '');

  const invalid = saveLeaderboardScore({ name: '   ', score: 99999, stage: 9 }, storage);
  assert.equal(invalid.savedEntry, null);

  const saved = saveLeaderboardScore({ name: '苍穹', score: 25000, stage: 8, date: '2026-11-27' }, storage);
  assert.ok(saved.savedEntry !== null);
  assert.equal(saved.entries[0].name, '苍穹');
  assert.equal(saved.entries[0].score, 25000);

  const reloaded = loadLeaderboard(storage);
  assert.equal(reloaded[0].name, '苍穹');
  assert.equal(reloaded[0].score, 25000);
});

test('roguelike draft rolls 3 unique eligible augments and respects maxStacks', () => {
  const choices = rollAugmentChoices({ pierce_matrix: 1 }, 3);
  assert.equal(choices.length, 3);
  const ids = new Set(choices.map((c) => c.id));
  assert.equal(ids.size, 3);
  assert.equal(ids.has('pierce_matrix'), false);
});

test('computeRunModifiers combines meta upgrades, roguelike augments, relics, and forge bonus accurately', () => {
  const meta = createDefaultMetaState();
  meta.upgrades.hull_plating = 2; // +1 life
  meta.upgrades.magnetic_chassis = 2; // +16% paddle width
  meta.upgrades.reactor_core = 4; // +60% score, 2x laser dmg
  meta.upgrades.shard_harvester = 2; // +40% shards

  const mods = computeRunModifiers(
    { twin_split: 2, pierce_matrix: 1, crit_prism: 1, iron_bastion: 1, thorns_bulwark: 1, momentum_master: 1 },
    meta,
    ['shatter_maul', 'guild_seal', 'twin_satellites'],
    2,
    ['lead_boots', 'frenzy_enemies'],
    'vanguard'
  );
  assert.equal(mods.startingLives, 6); // 5 Vanguard base + 1 hull_plating Lv2
  assert.ok(Math.abs(mods.paddleWidthScale - 1.16 * 1.14) < 0.005);
  assert.equal(mods.extraStageBalls, 3); // 2 + 1 from twin_satellites
  assert.equal(mods.pierceStandard, true);
  assert.equal(mods.laserDamage, 2); // light crossbow stays restrained (1 + 1 reactor Lv4)
  assert.equal(mods.chargedBonusDamage, 7); // 2 base + 1 vanguard + 2 shatter_maul + 2 forge
  assert.equal(mods.shopDiscount, 0.75);
  assert.equal(mods.goldBonusScale, 1.3);
  assert.equal(mods.critChance, 0.25);
  assert.ok(Math.abs(mods.shardMultiplier - 1.4) < 0.001);
  assert.ok(mods.guardDurationBonus > 1.5);
  assert.equal(mods.autoBlockChance, 0.35);
  assert.equal(mods.maxRallyStacks, 10);
  assert.equal(mods.rallyDamageInterval, 1);
  assert.ok(mods.moveSpeedScale < 1);
  assert.ok(mods.enemyAttackCadenceScale < 1);
});

test('curses roll unowned curses first and whisper well cleanses curses', () => {
  const first = rollRandomCurse(['lead_boots', 'fragile_armor']);
  assert.notEqual(first.id, 'lead_boots');
  assert.notEqual(first.id, 'fragile_armor');
  assert.ok(CURSE_CATALOG.some((c) => c.id === first.id));

  const wellRes = resolveEventChoice('whispering_well', 'drink_well', [], {});
  assert.equal(wellRes.hpDelta, 2);
  assert.equal(wellRes.cleanseCurse, true);

  const s1 = createEncounterLayout(1, () => 1, 'combat', 1);
  assert.ok(s1.bricks.every((b) => b.hp >= 2));
});

test('meta-progression Armory purchases upgrades, deducts shards, and banks run progress', () => {
  const storage = createMemoryStorage();
  const initial = loadMetaState(storage);
  assert.equal(initial.shards, 120);

  const buy1 = purchaseMetaUpgrade(initial, 'magnetic_chassis', storage);
  assert.equal(buy1.purchased, true);
  assert.equal(buy1.nextState.upgrades.magnetic_chassis, 1);
  assert.equal(buy1.nextState.shards, 70);

  const buyFail = purchaseMetaUpgrade(buy1.nextState, 'magnetic_chassis', storage);
  assert.equal(buyFail.purchased, false);
  assert.equal(buyFail.nextState.upgrades.magnetic_chassis, 1);

  const banked = bankRunProgress(
    buy1.nextState,
    { shardsEarned: 85, stageReached: 5, bossesDefeated: 1 },
    storage
  );
  assert.equal(banked.shards, 155);
  assert.equal(banked.bestStage, 5);
  assert.equal(banked.totalBosses, 1);

  const reloaded = loadMetaState(storage);
  assert.equal(reloaded.shards, 155);
  assert.equal(reloaded.upgrades.magnetic_chassis, 1);
});

test('applyPowerUpMagnet pulls nearby drops horizontally toward paddle', () => {
  const pullRight = applyPowerUpMagnet(300, 480, 480, 594, 200, 0.05);
  assert.ok(pullRight.vx > 0);
  const noPull = applyPowerUpMagnet(300, 480, 480, 594, 0, 0.05);
  assert.equal(noPull.vx, 0);
});

test('tetromino builder generates all 7 shapes within grid bounds and detects full clear', () => {
  let id = 1;
  const nextId = () => id++;
  for (const shape of TETROMINO_SHAPES) {
    const pieces = createTetrominoBricks(shape, 8, 100, 1, 500 + id, nextId, 1);
    assert.equal(pieces.length, 4);
    assert.ok(pieces.every((b) => b.x >= ARENA_WALL_MARGIN && b.x + b.width <= ARENA_WIDTH - ARENA_WALL_MARGIN));
  }

  const tPiece = createTetrominoBricks('T', 3, 120, 1, 777, nextId, 0);
  assert.equal(isTetrominoCleared(tPiece, 777), false);
  for (const b of tPiece) b.dying = true;
  assert.equal(isTetrominoCleared(tPiece, 777), true);
});

test('checkDescentBreach detects death line touch and warrior crush accurately', () => {
  let id = 1;
  const nextId = () => id++;
  const paddle = makePaddle(480);
  const bricks = createSiegeInitialBricks(1, nextId);
  assert.ok(bricks.length >= 20);

  const safeRes = checkDescentBreach(bricks, paddle, DEATH_LINE_Y);
  assert.equal(safeRes.breached, false);
  assert.ok(safeRes.minMarginPx > 200);

  // Push bricks up respects minimum top rail ceiling
  pushBricksUp(bricks, 500);
  assert.ok(bricks.every((b) => b.y >= ARENA_TOP_RAIL + 22));

  // Cross crimson death line (触线)
  bricks[0].y = DEATH_LINE_Y - bricks[0].height + 2;
  bricks[0].x = 40; // away from paddle
  const lineRes = checkDescentBreach(bricks, paddle, DEATH_LINE_Y);
  assert.equal(lineRes.breached, true);
  assert.equal(lineRes.reason, 'death_line');

  // Crush warrior directly (压到)
  bricks[0].y = paddle.y - 4;
  bricks[0].x = paddle.x - 10;
  const crushRes = checkDescentBreach(bricks, paddle, DEATH_LINE_Y);
  assert.equal(crushRes.breached, true);
  assert.equal(crushRes.reason, 'crushed');
});

test('active click-to-catch requires swing/guard/parry and scales speed & power on strike and charge', () => {
  const cx = ARENA_WIDTH / 2;
  const paddle = makePaddle(cx);

  // Passive hovering without click/guard does NOT catch ball
  const missedBall = makeBall({ x: cx, y: PADDLE_Y - 1, vy: 420 });
  const unswung = attemptActivePaddleCatch(missedBall, paddle, 10, true);
  assert.equal(unswung.caught, false);
  assert.equal(unswung.mode, 'unswung');
  assert.ok(missedBall.vy > 0);

  // Active tap strike catches ball with 2x power and speed boost
  paddle.swingTimer = 0.2;
  paddle.lockedChargeRatio = 0;
  const strikeBall = makeBall({ x: cx, y: PADDLE_Y - 1, vy: 420 });
  const startSpeed = strikeBall.speed;
  const strikeRes = attemptActivePaddleCatch(strikeBall, paddle, 10, true);
  assert.equal(strikeRes.caught, true);
  assert.equal(strikeRes.mode, 'strike');
  assert.equal(strikeRes.damageMultiplier, 2);
  assert.ok(strikeBall.vy < 0);
  assert.ok(strikeBall.speed > startSpeed);

  // Charged swing catches ball with 4x power, charged=true, and stronger speed surge
  paddle.swingTimer = 0.25;
  paddle.lockedChargeRatio = 1.0;
  const chargeBall = makeBall({ x: cx, y: PADDLE_Y - 1, vy: 420 });
  const chargeRes = attemptActivePaddleCatch(chargeBall, paddle, 10, true);
  assert.equal(chargeRes.caught, true);
  assert.equal(chargeRes.mode, 'charged');
  assert.equal(chargeRes.damageMultiplier, 4);
  assert.equal(chargeBall.charged, true);
  assert.ok(chargeBall.speed > strikeBall.speed);
});

test('4-tier augment classification covers white/green/blue/red and elite drafts guarantee blue/red', () => {
  const tiers = new Set(AUGMENT_CATALOG.map((a) => a.rarity));
  assert.ok(tiers.has('white') && tiers.has('green') && tiers.has('blue') && tiers.has('red'));

  for (let i = 0; i < 15; i++) {
    const eliteDraft = rollAugmentChoices({}, 3, Math.random, true);
    assert.equal(eliteDraft.length, 3);
    assert.ok(eliteDraft.some((a) => a.rarity === 'blue' || a.rarity === 'red'));
  }
});

test('selectable heroes apply distinct stats and elite encounters spawn elite champions', () => {
  assert.equal(HERO_CATALOG.length, 3);
  const meta = createDefaultMetaState();
  const duelistMods = computeRunModifiers({}, meta, [], 0, [], 'duelist');
  const arcanistMods = computeRunModifiers({}, meta, [], 0, [], 'arcanist');
  assert.ok(duelistMods.moveSpeedScale > 1.15);
  assert.ok(duelistMods.chargeSpeedScale > 1.4);
  assert.ok(arcanistMods.stageShieldSeconds >= 10);
  assert.ok(arcanistMods.ballSpeedScale < 1);

  let id = 1;
  const nextId = () => id++;
  const eliteCombat = createEncounterLayout(3, nextId, 'elite', 99);
  assert.ok(eliteCombat.enemies.some((e) => e.isElite));
  assert.ok(eliteCombat.bricks.some((b) => b.kind === 'steel'));
  const eliteSiege = createEliteSiegeInitialBricks(2, nextId);
  assert.ok(eliteSiege.some((b) => b.kind === 'explosive'));
});

test('multiball power-up drop rate stays restrained below 12%', () => {
  let multiCount = 0;
  const samples = 2000;
  for (let i = 0; i < samples; i++) {
    const kind = rollPowerUpKind(4, 5, () => i / samples);
    if (kind === 'multiball') multiCount++;
  }
  const rate = multiCount / samples;
  assert.ok(rate >= 0.04 && rate <= 0.12, `Expected ~7% multiball drop rate, got ${(rate * 100).toFixed(1)}%`);
});

test('bounded strike damage formula stays disciplined and prevents runaway exponential scaling', () => {
  const passive = computeBallStrikeDamage({
    charged: false,
    strikeDamageMult: 1,
    rallyCount: 0,
    rallyDamageInterval: 2,
    chargedBonusDamage: 1,
    strikeDamageBonus: 0,
    forgeBonusDamage: 0,
    counterStrikeBonus: 0,
    isCrit: false,
  });
  const extremeChargedCrit = computeBallStrikeDamage({
    charged: true,
    strikeDamageMult: 4,
    rallyCount: 20,
    rallyDamageInterval: 1,
    chargedBonusDamage: 20,
    strikeDamageBonus: 10,
    forgeBonusDamage: 12,
    counterStrikeBonus: 10,
    isCrit: true,
  });
  assert.equal(passive, 1);
  assert.ok(extremeChargedCrit >= 10 && extremeChargedCrit <= 20);
});

test('score converts cleanly into bonus shards and run rank, and 4 regions map to all 8 rows', () => {
  const sVictory = computeRunRankAndBonus(9450, 8, 'victory');
  assert.equal(sVictory.rank, 'S');
  assert.equal(sVictory.scoreBonusShards, 21);

  const cDefeat = computeRunRankAndBonus(900, 1, 'defeat');
  assert.equal(cDefeat.rank, 'C');
  assert.equal(cDefeat.scoreBonusShards, 2);

  assert.equal(EXPEDITION_REGIONS.length, 4);
  assert.equal(getRegionForRow(0).name, '灰烬外城');
  assert.equal(getRegionForRow(3).name, '幽影回廊');
  assert.equal(getRegionForRow(5).name, '熔核圣殿');
  assert.equal(getRegionForRow(7).name, '渊墟王座');

  const map = generateExpeditionMap(2);
  assert.ok(map.nodes.every((n) => n.regionId !== undefined && n.regionId >= 0 && n.regionId <= 3 && Boolean(n.regionName)));
});

test('tutorial layouts generate distinct guided waves for steps 1..4', () => {
  let id = 1;
  const nextId = () => id++;
  const step1 = createTutorialLayout(1, nextId);
  assert.equal(step1.bricks.length, 6);
  assert.equal(step1.enemies.length, 0);

  const step3 = createTutorialLayout(3, nextId);
  assert.ok(step3.bricks.some((b) => b.kind === 'armored'));
  assert.ok(step3.bricks.some((b) => b.kind === 'explosive'));

  const step4 = createTutorialLayout(4, nextId);
  assert.equal(step4.enemies.length, 1);
});

test('status effects apply Frozen movement slow, tick Burning damage, and expire cleanly', () => {
  let active = applyStatusEffect([], 'frozen', 3.0);
  assert.equal(active.length, 1);
  assert.equal(computeStatusMoveMultiplier(active), FROZEN_MOVE_SCALE);

  active = applyStatusEffect(active, 'burning', 5.5);
  assert.equal(active.length, 2);

  // Advancing 2.6s should tick burning once (interval 2.5s) while keeping both active
  const step1 = stepStatusEffects(active, 2.6);
  assert.equal(step1.burnTicks, 1);
  assert.equal(step1.next.length, 2);
  assert.equal(computeStatusMoveMultiplier(step1.next), FROZEN_MOVE_SCALE);

  // Advancing another 0.5s expires frozen (3.0s) and leaves burning active
  const step2 = stepStatusEffects(step1.next, 0.5);
  assert.equal(step2.next.length, 1);
  assert.equal(step2.next[0].id, 'burning');
  assert.equal(computeStatusMoveMultiplier(step2.next), 1);

  // Advancing another 2.5s triggers second burn tick and expires burning
  const step3 = stepStatusEffects(step2.next, 2.5);
  assert.equal(step3.next.length, 0);
});

test('computeDamageShakeParams scales monotonically with damage and differentiates brick, steel, and boss hits', () => {
  const lightBrick = computeDamageShakeParams({ target: 'brick', damage: 1, destroyed: false });
  const heavyBrick = computeDamageShakeParams({ target: 'brick', damage: 8, destroyed: false });
  const shatteredBrick = computeDamageShakeParams({ target: 'brick', damage: 8, destroyed: true });
  assert.ok(heavyBrick.traumaDelta > lightBrick.traumaDelta);
  assert.ok(heavyBrick.fovKick > lightBrick.fovKick);
  assert.ok(Math.abs(heavyBrick.kickZ) > Math.abs(lightBrick.kickZ));
  assert.ok(shatteredBrick.traumaDelta > heavyBrick.traumaDelta);

  const steelClink = computeDamageShakeParams({ target: 'steel', damage: 2, destroyed: false });
  assert.ok(steelClink.traumaDelta >= 0.04 && steelClink.traumaDelta < heavyBrick.traumaDelta);

  const lightBoss = computeDamageShakeParams({ target: 'boss', damage: 2 });
  const heavyBoss = computeDamageShakeParams({ target: 'boss', damage: 12, isCrit: true, isCharged: true });
  assert.ok(lightBoss.traumaDelta > computeDamageShakeParams({ target: 'brick', damage: 2, destroyed: false }).traumaDelta);
  assert.ok(heavyBoss.traumaDelta > lightBoss.traumaDelta);
  assert.ok(heavyBoss.traumaDelta <= 1);

  const bossKill = computeDamageShakeParams({ target: 'boss', damage: 10, killed: true });
  assert.ok(bossKill.traumaDelta >= 0.8 && bossKill.traumaDelta <= 1);
});

test('ScreenShakeController applies directional hit recoil, smooth harmonic tremor, and decays cleanly to zero', () => {
  const shake = new ScreenShakeController();
  assert.equal(shake.getTrauma(), 0);

  // Hit on the right half of the arena kicks camera slightly left and adds trauma
  shake.triggerHitShake({
    target: 'brick',
    damage: 5,
    hitX: ARENA_WIDTH * 0.85,
    hitY: 320,
    destroyed: true,
  });
  assert.ok(shake.getTrauma() > 0.15);
  assert.ok(shake.getCameraKick().x < 0);

  shake.update(0.016);
  const offset = shake.sampleShakeOffset();
  assert.ok(Math.hypot(offset.x, offset.y, offset.z) > 0);
  assert.ok(offset.fov > 0);

  // Advancing 1.2s decays trauma and kicks back to zero
  for (let i = 0; i < 60; i++) {
    shake.update(0.02);
  }
  assert.equal(shake.getTrauma(), 0);
  const settled = shake.sampleShakeOffset();
  assert.equal(settled.x, 0);
  assert.equal(settled.y, 0);
  assert.equal(settled.z, 0);
  assert.equal(settled.fov, 0);
});

test('computeExpeditionNodeCoords separates columns organically and avoids region divider collisions', () => {
  const map = generateExpeditionMap(1);
  const coords = computeExpeditionNodeCoords(map.nodes, map.rows);
  assert.equal(coords.size, map.nodes.length);

  const bands = getRegionBandLayouts();
  assert.equal(bands.length, 4);
  const dividerYs = bands.map((b) => b.dividerAfterY).filter((y): y is number => y !== null);

  for (const node of map.nodes) {
    const pos = coords.get(node.id);
    assert.ok(pos !== undefined);
    // Keep left margin clear for region labels & keep inside canvas bounds
    assert.ok(pos.x >= 195 && pos.x <= MAP_VIEW_WIDTH - 60);
    assert.ok(pos.y >= 40 && pos.y <= MAP_VIEW_HEIGHT - 30);
    // No node sits directly on a region divider line
    for (const divY of dividerYs) {
      assert.ok(Math.abs(pos.y - divY) >= 22);
    }
  }

  // Same-row sibling nodes stay cleanly spaced apart horizontally
  for (let r = 0; r < map.rows; r++) {
    const rowCoords = map.nodes
      .filter((n) => n.row === r)
      .sort((a, b) => a.col - b.col)
      .map((n) => coords.get(n.id)!);
    for (let i = 1; i < rowCoords.length; i++) {
      assert.ok(rowCoords[i].x - rowCoords[i - 1].x >= 130);
    }
  }

  // Curved path string starts and ends cleanly on coordinates
  const firstNode = map.nodes[0];
  const nextNode = map.nodes.find((n) => n.id === firstNode.nextIds[0])!;
  const path = computeRouteCurvePath(coords.get(firstNode.id)!, coords.get(nextNode.id)!, 42);
  assert.ok(path.startsWith('M ') && path.includes(' Q '));
});

test('game settings clamp invalid bounds, persist to storage, reset cleanly, and map shake scale', () => {
  const storage = createMemoryStorage();
  const initial = loadSettings(storage);
  assert.deepEqual(initial, DEFAULT_SETTINGS);

  const clamped = clampSettings({
    quality: 'medium',
    shadows: false,
    bloom: false,
    screenShake: 'reduced',
    masterVolume: 2.5,
    muted: true,
    reverbEnabled: false,
    paddleSensitivity: 0.2,
  });
  assert.equal(clamped.quality, 'medium');
  assert.equal(clamped.shadows, false);
  assert.equal(clamped.bloom, false);
  assert.equal(clamped.screenShake, 'reduced');
  assert.equal(clamped.masterVolume, 1);
  assert.equal(clamped.muted, true);
  assert.equal(clamped.reverbEnabled, false);
  assert.equal(clamped.paddleSensitivity, 0.7);

  saveSettings(clamped, storage);
  const reloaded = loadSettings(storage);
  assert.deepEqual(reloaded, clamped);

  const reset = resetSettings(storage);
  assert.deepEqual(reset, DEFAULT_SETTINGS);

  assert.equal(getShakeScale('standard'), 1.0);
  assert.equal(getShakeScale('reduced'), 0.45);
  assert.equal(getShakeScale('off'), 0);
});

test('combat momentum tiers, tier-up bonuses, decay hold, and combo milestones reward positive play', () => {
  assert.equal(getMomentumTier(0).tier, 0);
  assert.equal(getMomentumTier(25).tier, 1);
  assert.equal(getMomentumTier(55).tier, 2);
  assert.equal(getMomentumTier(82).tier, 3);

  const up1 = applyMomentumGain(18, 12); // -> 30 (Tier 0 -> 1)
  assert.equal(up1.tieredUp, true);
  assert.equal(up1.nextTier, 1);
  assert.equal(up1.rewardGold, 12);
  assert.equal(up1.resetDash, false);

  const up2 = applyMomentumGain(50, 12); // -> 62 (Tier 1 -> 2)
  assert.equal(up2.tieredUp, true);
  assert.equal(up2.nextTier, 2);
  assert.equal(up2.rewardGold, 24);
  assert.equal(up2.resetDash, true);

  const held = decayMomentum(62, 1.0, 2.0);
  assert.equal(held.nextMomentum, 62);
  assert.equal(held.nextHoldTimer, 1.0);

  const decayed = decayMomentum(62, 1.0, 0);
  assert.ok(decayed.nextMomentum < 62);

  const noMilestone = evaluateComboMilestone(4, 3, 5);
  assert.equal(noMilestone.triggered, false);

  const combo5 = evaluateComboMilestone(5, 3, 5);
  assert.equal(combo5.triggered, true);
  assert.equal(combo5.goldBonus, 14);
  assert.equal(combo5.healOneLife, false);

  const combo15Wounded = evaluateComboMilestone(15, 3, 5);
  assert.equal(combo15Wounded.triggered, true);
  assert.equal(combo15Wounded.healOneLife, true);
  assert.ok(combo15Wounded.goldBonus >= 24);

  const combo15Full = evaluateComboMilestone(15, 5, 5);
  assert.equal(combo15Full.triggered, true);
  assert.equal(combo15Full.healOneLife, false);
});

test('ink splatter triggers scale with damage severity and difficult clear encounters', () => {
  const burn = computeDamageSplatterIntensity({ livesRemaining: 4, isBurnTick: true });
  const hit = computeDamageSplatterIntensity({ livesRemaining: 3 });
  const lowHpHit = computeDamageSplatterIntensity({ livesRemaining: 1 });
  const breach = computeDamageSplatterIntensity({ livesRemaining: 0, isBreach: true });
  assert.ok(burn < hit);
  assert.ok(hit < lowHpHit);
  assert.equal(breach, 1.0);

  const easyStage1 = shouldTriggerClearSplatter({
    isBoss: false,
    isElite: false,
    gameMode: 'expedition',
    stage: 1,
    isTutorial: false,
    tutorialStep: 0,
  });
  assert.equal(easyStage1.trigger, false);

  const stage3 = shouldTriggerClearSplatter({
    isBoss: false,
    isElite: false,
    gameMode: 'expedition',
    stage: 3,
    isTutorial: false,
    tutorialStep: 0,
  });
  const elite = shouldTriggerClearSplatter({
    isBoss: false,
    isElite: true,
    gameMode: 'expedition',
    stage: 1,
    isTutorial: false,
    tutorialStep: 0,
  });
  const boss = shouldTriggerClearSplatter({
    isBoss: true,
    isElite: false,
    gameMode: 'expedition',
    stage: 5,
    isTutorial: false,
    tutorialStep: 0,
  });
  assert.equal(stage3.trigger, true);
  assert.equal(elite.trigger, true);
  assert.equal(boss.trigger, true);
  assert.ok(boss.intensity > elite.intensity && elite.intensity > stage3.intensity);

  const dmgPalette = getInkSplatterPalette('damage');
  const clearPalette = getInkSplatterPalette('clear');
  assert.notEqual(dmgPalette.accent, clearPalette.accent);
  assert.ok(dmgPalette.durationMs > 500 && clearPalette.durationMs > 500);
});

test('combo meter fills monotonically with ball rallies, tightens pulse tempo per tier, and triggers burst only on tier-ups', () => {
  const dormant = computeComboMeterState({ maxBallRally: 0, maxRallyStacks: 6, combo: 0 });
  assert.equal(dormant.fill, 0);
  assert.equal(dormant.tier, 0);
  assert.equal(dormant.meta.pulseDurationMs, 0);

  const primed = computeComboMeterState({ maxBallRally: 0, maxRallyStacks: 6, combo: 3 });
  assert.ok(primed.fill > 0 && primed.fill < 0.16);
  assert.equal(primed.tier, 0);

  const tier1 = computeComboMeterState({ maxBallRally: 1, maxRallyStacks: 6, combo: 2 });
  const tier2 = computeComboMeterState({ maxBallRally: 3, maxRallyStacks: 6, combo: 5 });
  const tier3 = computeComboMeterState({ maxBallRally: 5, maxRallyStacks: 6, combo: 9 });
  const maxed = computeComboMeterState({ maxBallRally: 6, maxRallyStacks: 6, combo: 12 });

  assert.equal(tier1.tier, 1);
  assert.equal(tier2.tier, 2);
  assert.equal(tier3.tier, 3);
  assert.equal(maxed.tier, 3);
  assert.equal(maxed.fill, 1);

  assert.ok(tier1.fill < tier2.fill && tier2.fill < tier3.fill && tier3.fill <= maxed.fill);
  assert.ok(
    COMBO_METER_TIERS[1].pulseDurationMs > COMBO_METER_TIERS[2].pulseDurationMs &&
      COMBO_METER_TIERS[2].pulseDurationMs > COMBO_METER_TIERS[3].pulseDurationMs
  );

  assert.equal(evaluateComboTierTransition(0, 1), true);
  assert.equal(evaluateComboTierTransition(1, 2), true);
  assert.equal(evaluateComboTierTransition(2, 3), true);
  assert.equal(evaluateComboTierTransition(2, 2), false);
  assert.equal(evaluateComboTierTransition(3, 0), false);
});




