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
  computeAimDirection,
  computeBallStrikeDamage,
  computeMovementBounds,
  countRemainingClearableBricks,
  enforceMinimumVerticalVelocity,
  findExplosiveChainTargets,
  reflectBallOffPaddle,
  rollPowerUpKind,
  spawnMultiBalls,
  updateEnemyMovement,
} from './physics';
import {
  buildBossProjectiles,
  createEncounterLayout,
  createStageLayout,
  createTutorialLayout,
  isBossStage,
  planBossTelegraph,
} from './stages';
import {
  loadLeaderboard,
  saveLeaderboardScore,
  sanitizeArcadeName,
  StorageLike,
} from './leaderboard';
import { getHeroDisplay, HERO_CATALOG } from './heroes';
import {
  AUGMENT_ARCHETYPE_META,
  AUGMENT_CATALOG,
  computeRunModifiers,
  computeRunRankAndBonus,
  countOwnedArchetypeStacks,
  rollAugmentChoices,
} from './roguelike';
import {
  bankRunProgress,
  createDefaultMetaState,
  loadMetaState,
  META_STORAGE_KEY,
  purchaseMetaUpgrade,
} from './meta';
import { EXPEDITION_REGIONS, generateExpeditionMap, getReachableNodeIds, getRegionForRow } from './map';
import { resolveEventChoice, generateShopInventory } from './events';
import {
  computeBackpackTooltipRowOffset,
  getRelicTooltipContent,
  RELIC_CATALOG,
  RELIC_RARITY_INK_META,
  rollAvailableRelic,
} from './relics';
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
  formatKeyCodeLabel,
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
import {
  BASE_MOVE_MIN_Y,
  LASER_COOLDOWN,
  PADDLE_MAX_Y,
  PADDLE_MIN_Y,
} from './constants';
import { clampPaddlePosition } from './physics';
import {
  computeChargeAimPreview,
  computeDynamicCameraTarget,
  createTimeDilationState,
  evaluateBossPhaseBreak,
  shouldTriggerInkTransition,
  stepTimeDilation,
  triggerHitstop,
  triggerSlowMo,
} from './combatFeel';
import { computeStereoPan, resolveBgmMood } from './audio';
import { RARITY_META } from './roguelike';
import {
  clearActiveRun,
  getSavedRunSummary,
  loadActiveRun,
  saveActiveRun,
} from './runSave';
import { getI18nCatalogs, I18nKey, t } from './i18n';
import {
  clearRunHistory,
  HISTORY_STORAGE_KEY,
  loadRunHistory,
  MAX_HISTORY_ENTRIES,
  recordRunHistory,
} from './history';
import { CALAMITY_TIERS, getCalamityConfig } from './calamity';
import { computeCodexMastery, matchesCodexQuery } from './codexFilter';
import {
  ACHIEVEMENT_CATALOG,
  evaluateAchievements,
  loadAchievements,
} from './achievements';
import {
  applyRadialDeadzone,
  computeRightStickAimTarget,
  EMPTY_GAMEPAD_SNAPSHOT,
  pollPrimaryGamepad,
  stepGamepadEdges,
} from './gamepad';
import {
  buildEpilogueChronicle,
  getAllRegionChronicles,
  getHeroStoryProfile,
  getPrologueBeat,
  getRegionChronicleByStage,
  loadStoryProgress,
  recordStoryMilestone,
  STORY_STORAGE_KEY,
} from './story';
import {
  consumeFirstMissMercy,
  createFirstRunCoachState,
  getFirstRunCoachPrompt,
  stepFirstRunCoach,
} from './onboarding';
import {
  importSaveBackup,
  SAVE_BUNDLE_FORMAT,
  serializeSaveBackup,
} from './saveBackup';
import { ReplayFile, ReplayRecorder, runReplay } from './replay';
import { FIXED_DT, GameSimulation, NEUTRAL_SIM_INPUT } from './simCore';
import { shannonEntropyBits, wilson95CI } from '../sim/metrics';
import { Ball, EnemyEntity, EnemyProjectile, HudSnapshot, Paddle } from './types';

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
    musicVolume: -0.4,
    muted: true,
    musicEnabled: false,
    reverbEnabled: false,
    paddleSensitivity: 0.2,
    fpsLimit: 60,
    highContrastProjectiles: true,
    showFps: true,
    language: 'en',
    keyBindings: {
      parry: 'KeyF',
      dash: 'KeyW', // Protected movement key falls back to default
      pause: 'KeyO',
    },
  });
  assert.equal(clamped.quality, 'medium');
  assert.equal(clamped.shadows, false);
  assert.equal(clamped.bloom, false);
  assert.equal(clamped.screenShake, 'reduced');
  assert.equal(clamped.masterVolume, 1);
  assert.equal(clamped.musicVolume, 0);
  assert.equal(clamped.muted, true);
  assert.equal(clamped.musicEnabled, false);
  assert.equal(clamped.reverbEnabled, false);
  assert.equal(DEFAULT_SETTINGS.musicEnabled, true);
  assert.equal(DEFAULT_SETTINGS.musicVolume, 0.78);
  assert.equal(clamped.paddleSensitivity, 0.7);
  assert.equal(clamped.fpsLimit, 60);
  assert.equal(clamped.highContrastProjectiles, true);
  assert.equal(clamped.showFps, true);
  assert.equal(clamped.language, 'en');
  assert.equal(clamped.keyBindings.parry, 'KeyF');
  assert.equal(clamped.keyBindings.dash, 'KeyK');
  assert.equal(clamped.keyBindings.pause, 'KeyO');

  assert.equal(formatKeyCodeLabel('ShiftLeft'), 'Shift');
  assert.equal(formatKeyCodeLabel('KeyF'), 'F');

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

test('relic tooltip helpers resolve name, summary, rarity parchment ink, flight suppression, and backpack row offset', () => {
  assert.equal(getRelicTooltipContent(null), null);
  assert.equal(getRelicTooltipContent('ember_horn', { isInFlight: true }), null);

  for (const relic of RELIC_CATALOG) {
    const content = getRelicTooltipContent(relic.id);
    assert.ok(content !== null);
    assert.equal(content.name, relic.name);
    assert.equal(content.summary, relic.summary);
    assert.equal(content.rarityLabel, RELIC_RARITY_INK_META[relic.rarity].label);
    assert.ok(content.inkColor.startsWith('#'));
  }

  const row0 = computeBackpackTooltipRowOffset(0, 4);
  const row0Col3 = computeBackpackTooltipRowOffset(3, 4);
  const row1 = computeBackpackTooltipRowOffset(5, 4);
  assert.equal(row0.row, 0);
  assert.equal(row0.col, 0);
  assert.equal(row0Col3.row, 0);
  assert.equal(row0Col3.col, 3);
  assert.equal(row0.topPx, row0Col3.topPx);
  assert.equal(row1.row, 1);
  assert.equal(row1.col, 1);
  assert.ok(row1.topPx > row0.topPx);
  assert.ok(row0.caretTopPx >= 14);
});

test('combatFeel handles hitstop freeze, slow-mo ramp, charge aim bounce, boss phase breaks, dynamic camera, and ink transitions', () => {
  let dilation = createTimeDilationState();
  dilation = triggerHitstop(dilation, 0.05);
  dilation = triggerSlowMo(dilation, 0.2, 0.25);

  const frozen = stepTimeDilation(dilation, 0.02);
  assert.equal(frozen.inHitstop, true);
  assert.equal(frozen.simDt, 0);

  const hitstopDrain = stepTimeDilation(frozen.nextState, 0.04);
  assert.equal(hitstopDrain.nextState.hitstopTimer, 0);

  const postHitstop = stepTimeDilation(hitstopDrain.nextState, 0.04);
  assert.equal(postHitstop.inHitstop, false);
  assert.equal(postHitstop.inSlowMo, true);
  assert.ok(postHitstop.simDt > 0 && postHitstop.simDt < 0.04);

  const paddle = makePaddle(ARENA_WIDTH - 90);
  paddle.isCharging = true;
  paddle.chargeRatio = 0.85;
  paddle.vx = 680;
  const aimPts = computeChargeAimPreview({
    paddle,
    balls: [makeBall({ x: paddle.x + 35, y: PADDLE_Y - 120, vy: 280 })],
  });
  assert.ok(aimPts.length >= 2);
  assert.ok(aimPts[aimPts.length - 1].y < aimPts[0].y);

  const break1 = evaluateBossPhaseBreak({ hp: 74, maxHp: 115, currentBreakCount: 0 });
  assert.equal(break1.broken, true);
  assert.equal(break1.nextBreakCount, 1);
  assert.ok(break1.staggerDuration > 1.5);

  const noBreak = evaluateBossPhaseBreak({ hp: 60, maxHp: 115, currentBreakCount: 1 });
  assert.equal(noBreak.broken, false);

  const break2 = evaluateBossPhaseBreak({ hp: 36, maxHp: 115, currentBreakCount: 1 });
  assert.equal(break2.broken, true);
  assert.equal(break2.nextBreakCount, 2);

  const bossCam = computeDynamicCameraTarget({
    paddleX: ARENA_WIDTH / 2,
    focusBallX: ARENA_WIDTH / 2,
    isCharging: false,
    chargeRatio: 0,
    comboTier: 3,
    bossActive: true,
    bossStaggered: true,
    bossDying: false,
    bossX: 400,
  });
  assert.ok(bossCam.fovDelta < 0);

  assert.equal(shouldTriggerInkTransition('playing', 'paused'), false);
  assert.equal(shouldTriggerInkTransition('paused', 'playing'), false);
  assert.equal(shouldTriggerInkTransition('playing', 'draft'), false);
  assert.equal(shouldTriggerInkTransition('map', 'playing'), true);
  assert.equal(shouldTriggerInkTransition('title', 'map'), true);
});

test('audio helpers compute spatial stereo pan and adaptive BGM mood across encounter phases', () => {
  assert.equal(computeStereoPan(ARENA_WIDTH / 2), 0);
  assert.ok(computeStereoPan(0) < -0.7);
  assert.ok(computeStereoPan(ARENA_WIDTH) > 0.7);

  assert.equal(
    resolveBgmMood({ phase: 'title', comboTier: 0, isBossStage: false }),
    'title'
  );
  assert.equal(
    resolveBgmMood({ phase: 'map', comboTier: 0, isBossStage: false }),
    'map'
  );
  assert.equal(
    resolveBgmMood({ phase: 'playing', comboTier: 0, isBossStage: false }),
    'combat_low'
  );
  assert.equal(
    resolveBgmMood({ phase: 'playing', comboTier: 2, isBossStage: false }),
    'combat_high'
  );
  assert.equal(
    resolveBgmMood({ phase: 'playing', comboTier: 0, isBossStage: true, bossHpRatio: 0.9 }),
    'boss'
  );
  assert.equal(
    resolveBgmMood({ phase: 'playing', comboTier: 0, isBossStage: true, bossHpRatio: 0.35 }),
    'boss_frenzy'
  );
  assert.equal(
    resolveBgmMood({ phase: 'playing', comboTier: 2, isBossStage: false, isPausedOrMuted: true }),
    'silent'
  );
});

test('2D paddle movement clamps within PADDLE_MIN_Y..PADDLE_MAX_Y and Boss has durable HP', () => {
  const paddle = makePaddle(ARENA_WIDTH / 2);
  paddle.y = 100;
  clampPaddlePosition(paddle);
  assert.equal(paddle.y, PADDLE_MIN_Y);

  paddle.y = ARENA_HEIGHT + 200;
  clampPaddlePosition(paddle);
  assert.equal(paddle.y, PADDLE_MAX_Y);

  let id = 1;
  const bossStage = createEncounterLayout(5, () => id++, 'boss', 1);
  assert.ok(bossStage.boss !== null);
  assert.ok(bossStage.boss.maxHp >= 115);
});

test('all 16 augments and 5 curses use distinct chromatic bronze/ink seals rather than plain white text', () => {
  assert.equal(AUGMENT_CATALOG.length, 16);
  assert.notEqual(RARITY_META.white.color.toLowerCase(), '#ffffff');
  for (const aug of AUGMENT_CATALOG) {
    assert.notEqual(aug.accent.toLowerCase(), '#ffffff');
    assert.notEqual(aug.accent.toLowerCase(), '#d4d8e0');
  }

  assert.equal(CURSE_CATALOG.length, 5);
  const curseColors = new Set(CURSE_CATALOG.map((c) => c.accent));
  assert.equal(curseColors.size, 5);
  for (const curse of CURSE_CATALOG) {
    assert.ok(curse.sealColor.startsWith('#'));
    assert.ok(curse.bgTint.startsWith('#'));
    assert.notEqual(curse.accent.toLowerCase(), '#ffffff');
  }
});

test('configurable movement bounds shrink under curses, expand with agility builds, and clamp paddle position', () => {
  const meta = createDefaultMetaState();
  const baseMods = computeRunModifiers({}, meta, [], 0, [], 'vanguard');
  const cursedMods = computeRunModifiers({}, meta, [], 0, ['lead_boots', 'heavy_atmosphere'], 'vanguard');
  const agileMods = computeRunModifiers(
    { hyper_velocity: 1, momentum_master: 1 },
    meta,
    ['star_compass'],
    0,
    [],
    'duelist'
  );

  const baseBounds = computeMovementBounds(PADDLE_BASE_WIDTH, baseMods);
  const cursedBounds = computeMovementBounds(PADDLE_BASE_WIDTH, cursedMods);
  const agileBounds = computeMovementBounds(PADDLE_BASE_WIDTH, agileMods);

  assert.ok(cursedBounds.minY > baseBounds.minY, 'curses should pull forward boundary back');
  assert.ok(cursedBounds.minX > baseBounds.minX && cursedBounds.maxX < baseBounds.maxX, 'curses should narrow horizontal reach');
  assert.ok(agileBounds.minY < baseBounds.minY && agileBounds.minY >= PADDLE_MIN_Y, 'agility build should expand forward reach');
  assert.ok(agileBounds.minX < baseBounds.minX && agileBounds.maxX > baseBounds.maxX, 'agility build should widen horizontal reach');
  assert.ok(baseBounds.minY >= BASE_MOVE_MIN_Y - 100);

  const paddle = makePaddle(ARENA_WIDTH / 2);
  paddle.x = ARENA_WALL_MARGIN + 20;
  paddle.y = PADDLE_MIN_Y;
  clampPaddlePosition(paddle, cursedBounds);
  assert.equal(paddle.x, cursedBounds.minX);
  assert.equal(paddle.y, cursedBounds.minY);
});

test('mouse aiming steers ball strikes, charge preview, and upward projectile vectors while crossbow uses restrained cooldown', () => {
  assert.ok(LASER_COOLDOWN >= 0.85);

  const aimLeft = computeAimDirection(600, 1000, 220, 420);
  assert.ok(aimLeft.dirX < -0.35 && aimLeft.dirY < -0.4);

  const aimDownwardClamped = computeAimDirection(600, 900, 950, 1080);
  assert.ok(aimDownwardClamped.dirX > 0 && aimDownwardClamped.dirY < -0.2);

  const paddle = makePaddle(620);
  paddle.swingTimer = 0.22;
  paddle.aimX = 240;
  paddle.aimY = 380;
  const ball = makeBall({ x: 620, y: PADDLE_Y - 2, vy: 400 });
  const catchRes = attemptActivePaddleCatch(ball, paddle, 10, true);
  assert.equal(catchRes.caught, true);
  assert.ok(ball.vx < -140, 'striking ball while aiming left should direct ball leftward');
  assert.ok(ball.vy < 0);

  paddle.isCharging = true;
  paddle.chargeRatio = 0.85;
  const preview = computeChargeAimPreview({
    paddle,
    balls: [makeBall({ x: 620, y: PADDLE_Y - 90, vy: 280 })],
  });
  assert.ok(preview.length >= 2);
  assert.ok(preview[1].x < preview[0].x, 'charge aim preview should point toward left mouse reticle');
});

test('runSave persists expedition progress, validates corrupted payloads, and clears cleanly', () => {
  const storage = createMemoryStorage();
  const map = generateExpeditionMap(1);
  saveActiveRun(
    {
      version: 1,
      savedAt: '2026-12-02T12:00:00Z',
      heroId: 'duelist',
      gameMode: 'expedition',
      calamityLevel: 2,
      stage: 3,
      biomeIndex: 1,
      regionName: '熔岩回廊',
      lives: 3,
      maxLives: 5,
      gold: 145,
      score: 4820,
      shardsEarned: 34,
      forgeBonusDamage: 1,
      bricksCleared: 42,
      enemiesDefeated: 4,
      bossesDefeated: 0,
      maxCombo: 9,
      parriesCount: 3,
      undyingUsed: false,
      activeAugments: { crit_prism: 1 },
      activeRelics: ['star_compass'],
      activeCurses: [],
      seenEventIds: [],
      expeditionMap: map,
      phase: 'map',
      draftChoices: [],
      activeEvent: null,
      shopItems: [],
      campfireDone: false,
    },
    storage
  );

  const loaded = loadActiveRun(storage);
  assert.ok(loaded !== null);
  assert.equal(loaded.heroId, 'duelist');
  assert.equal(loaded.stage, 3);
  assert.equal(loaded.gold, 145);
  assert.equal(loaded.calamityLevel, 2);

  const summary = getSavedRunSummary(loaded);
  assert.equal(summary.stage, 3);
  assert.equal(summary.regionName, '熔岩回廊');

  clearActiveRun(storage);
  assert.equal(loadActiveRun(storage), null);

  storage.setItem('prism_breaker_active_run_v1', '{bad-json');
  assert.equal(loadActiveRun(storage), null);
});

test('calamity tiers Lv.0-5 scale enemy speed, brick/boss durability, bounds, and shard multiplier', () => {
  assert.equal(CALAMITY_TIERS.length, 6);
  assert.equal(getCalamityConfig(99).level, 5);
  assert.equal(getCalamityConfig(-3).level, 0);

  const meta = createDefaultMetaState();
  const lv0 = computeRunModifiers({}, meta, [], 0, [], 'vanguard', 0);
  const lv3 = computeRunModifiers({}, meta, [], 0, [], 'vanguard', 3);
  const lv5 = computeRunModifiers({}, meta, [], 0, [], 'vanguard', 5);

  assert.equal(lv0.calamityLevel, 0);
  assert.equal(lv0.enemyProjSpeedScale, 1);
  assert.ok(lv3.moveRangeForwardBonus < lv0.moveRangeForwardBonus);
  assert.ok(lv5.shardMultiplier >= 2.0);
  assert.ok(lv5.enemyAttackCadenceScale < lv0.enemyAttackCadenceScale);
  assert.ok(lv5.enemyProjSpeedScale > lv0.enemyProjSpeedScale);

  const bossLv0 = createEncounterLayout(5, () => 1, 'boss', 0, 0).boss;
  const bossLv5 = createEncounterLayout(5, () => 1, 'boss', 0, 5).boss;
  assert.ok(bossLv0 && bossLv5 && bossLv5.maxHp > bossLv0.maxHp);
});

test('boss tiers 1, 2, and 3+ plan distinct signature telegraphs and projectile behaviors', () => {
  let id = 1;
  const nextId = () => id++;

  const t1 = createEncounterLayout(5, nextId, 'boss', 0, 0).boss!;
  const t2 = createEncounterLayout(10, nextId, 'boss', 0, 0).boss!;
  const t3 = createEncounterLayout(15, nextId, 'boss', 0, 0).boss!;

  t1.phaseIndex = 2; // nextPhase = 0 (patrol)
  const p1 = planBossTelegraph(t1, 760);
  t1.pattern = p1.pattern;
  t1.telegraphTargetXs = p1.targetXs;
  const v1 = buildBossProjectiles(t1, 760, PADDLE_Y, 1, nextId);
  assert.equal(v1.length, 2);
  assert.equal(v1[0].vx, 0);
  assert.equal(v1[0].inflictsStatus, 'frozen');

  t2.phaseIndex = 2;
  const p2 = planBossTelegraph(t2, 760);
  t2.pattern = p2.pattern;
  t2.telegraphTargetXs = p2.targetXs;
  const v2 = buildBossProjectiles(t2, 760, PADDLE_Y, 1, nextId);
  assert.equal(v2.length, 3);
  assert.ok(v2[0].vx > 0 && v2[2].vx < 0, 'Tier 2 cross-diagonal magma blades should cross flanks');
  assert.equal(v2[0].inflictsStatus, 'burning');

  t3.phaseIndex = 2;
  const p3 = planBossTelegraph(t3, 820);
  assert.ok(p3.targetXs.some((tx) => Math.abs(tx - 820) <= 50), 'Tier 3+ hunter salvo should lock near playerX');
  t3.pattern = p3.pattern;
  t3.telegraphTargetXs = p3.targetXs;
  const v3 = buildBossProjectiles(t3, 820, PADDLE_Y, 1, nextId);
  assert.equal(v3.length, 3);
  assert.ok(v3.every((proj) => proj.vx > 0), 'Hunter meteor salvo should aim toward rightward player');
});

test('achievements evaluate combat milestones, ignore tutorial runs, and persist cleanly', () => {
  const storage = createMemoryStorage();
  assert.equal(ACHIEVEMENT_CATALOG.length, 12);

  const emptyState = loadAchievements(storage);
  assert.equal(Object.keys(emptyState.unlocked).length, 0);

  const baseHud: HudSnapshot = {
    phase: 'playing',
    score: 5000,
    bestScore: 5000,
    stage: 5,
    biomeIndex: 2,
    regionName: '熔核圣殿',
    nodeTitle: '终极领主',
    nodeHazard: '',
    lives: 3,
    maxLives: 5,
    gold: 100,
    combo: 16,
    maxCombo: 16,
    maxBallRally: 4,
    parriesCount: 5,
    shardsEarned: 30,
    scoreBonusShards: 10,
    runRank: 'A',
    totalShards: 150,
    isBossStage: true,
    bossName: '渊墟巨像',
    bossHp: 0,
    bossMaxHp: 115,
    laserTime: 0,
    laserCooldown: 0,
    laserCooldownMax: 0.95,
    wideTime: 0,
    shieldTime: 0,
    parryCooldown: 0,
    parryActive: false,
    blockActive: false,
    dashCooldown: 0,
    dashActive: false,
    ballStuck: false,
    stageBannerText: '',
    stageBannerTimer: 0,
    actionCalloutText: '',
    actionCalloutTimer: 0,
    outcome: 'victory',
    bricksCleared: 55,
    enemiesDefeated: 6,
    bossesDefeated: 1,
    activeAugments: { twin_split: 2, pierce_matrix: 1, crit_prism: 2 },
    activeRelics: ['ember_horn', 'bronze_mirror', 'star_compass', 'shatter_maul'],
    activeCurses: ['lead_boots'],
    draftChoices: [],
    expeditionMap: null,
    activeEvent: null,
    shopItems: [],
    campfireDone: false,
    forgeBonusDamage: 0,
    gameMode: 'expedition',
    deathLineActive: false,
    lineMarginPx: -1,
    siegeWave: 1,
    tetrisClearedCount: 0,
    encounterGoalCurrent: 0,
    encounterGoalTarget: 0,
    heroId: 'duelist',
    chargeRatio: 0,
    isCharging: false,
    isEliteEncounter: false,
    eliteLabel: '',
    eliteHp: 0,
    eliteMaxHp: 0,
    isTutorial: true,
    tutorialStep: 1,
    tutorialLabel: '',
    momentum: 0,
    momentumTier: 0,
    momentumLabel: '蓄势',
    feedbackFlashSeq: 0,
    comboMeterFill: 0,
    comboMeterTier: 0,
    comboMeterLabel: '蓄势',
    comboBurstSeq: 0,
    inkSplatterSeq: 0,
    inkSplatterKind: 'clear',
    inkSplatterIntensity: 0,
    statusEffects: [],
    popups: [],
    calamityLevel: 2,
  };

  // Tutorial mode should not unlock achievements
  const tutEval = evaluateAchievements(emptyState, baseHud, storage);
  assert.equal(tutEval.newlyUnlocked.length, 0);

  // Real expedition victory unlocks matching achievements and persists
  const realEval = evaluateAchievements(emptyState, { ...baseHud, isTutorial: false }, storage);
  assert.ok(realEval.newlyUnlocked.some((a) => a.id === 'first_parry'));
  assert.ok(realEval.newlyUnlocked.some((a) => a.id === 'parry_master'));
  assert.ok(realEval.newlyUnlocked.some((a) => a.id === 'expedition_victory'));
  assert.ok(realEval.newlyUnlocked.some((a) => a.id === 'calamity_2'));
  assert.ok(realEval.newlyUnlocked.some((a) => a.id === 'cursed_victor'));

  const reloaded = loadAchievements(storage);
  assert.ok(Boolean(reloaded.unlocked.expedition_victory));
  assert.ok(reloaded.heroesPlayed.includes('duelist'));
});

test('gamepad deadzone, right-stick 360 aim targeting, D-pad fallback, and edge detection work cleanly', () => {
  assert.deepEqual(applyRadialDeadzone(0.08, -0.05, 0.18), { x: 0, y: 0 });
  const outer = applyRadialDeadzone(0.9, 0.9, 0.18);
  assert.ok(Math.hypot(outer.x, outer.y) <= 1.0001 && outer.x > 0.6 && outer.y > 0.6);

  const aimUpLeft = computeRightStickAimTarget(600, 900, -0.7, -0.7, 260);
  assert.ok(aimUpLeft.x < 600 && aimUpLeft.y < 900);

  const snap = pollPrimaryGamepad([
    {
      connected: true,
      id: 'Steam Deck Virtual Controller',
      axes: [0.05, 0.02, 0.8, -0.4],
      buttons: Array.from({ length: 16 }, (_, idx) => ({
        pressed: idx === 0 || idx === 14, // A + D-pad Left
        value: idx === 0 || idx === 14 ? 1 : 0,
      })),
    },
  ]);
  assert.equal(snap.connected, true);
  assert.equal(snap.moveX, -1);
  assert.ok(snap.aimX > 0.5 && snap.aimY < 0);
  assert.equal(snap.attackHeld, true);

  const edgesDown = stepGamepadEdges(EMPTY_GAMEPAD_SNAPSHOT, snap);
  assert.equal(edgesDown.attackPressed, true);
  assert.equal(edgesDown.attackReleased, false);

  const edgesUp = stepGamepadEdges(snap, EMPTY_GAMEPAD_SNAPSHOT);
  assert.equal(edgesUp.attackPressed, false);
  assert.equal(edgesUp.attackReleased, true);
});

test('i18n catalogs maintain 100% key parity and distinct non-empty zh/en translations', () => {
  const { zh, en } = getI18nCatalogs();
  const zhKeys = Object.keys(zh) as I18nKey[];
  const enKeys = Object.keys(en) as I18nKey[];
  assert.equal(zhKeys.length, enKeys.length);
  for (const key of zhKeys) {
    assert.ok(zh[key] && zh[key].trim().length > 0, `Missing zh key: ${key}`);
    assert.ok(en[key] && en[key].trim().length > 0, `Missing en key: ${key}`);
  }
  assert.equal(t('zh', 'startGame'), '开始游戏');
  assert.equal(t('en', 'startGame'), 'Embark');
  assert.equal(t('en', 'parryLabel'), 'Parry');
});

test('run history ledger records newest-first runs, caps at 10 entries, and tolerates bad JSON', () => {
  const storage = createMemoryStorage();
  assert.deepEqual(loadRunHistory(storage), []);

  for (let i = 1; i <= 12; i++) {
    recordRunHistory(
      {
        id: `r-${i}`,
        heroId: i % 2 === 0 ? 'duelist' : 'vanguard',
        mode: 'expedition',
        calamityLevel: i % 6,
        outcome: i === 12 ? 'victory' : 'defeat',
        stage: i,
        score: i * 1000,
        maxCombo: i + 3,
        parriesCount: i,
        shardsEarned: i * 5,
        relicCount: 2,
      },
      storage
    );
  }

  const list = loadRunHistory(storage);
  assert.equal(list.length, MAX_HISTORY_ENTRIES);
  assert.equal(list[0].id, 'r-12');
  assert.equal(list[0].outcome, 'victory');
  assert.equal(list[9].id, 'r-3');

  clearRunHistory(storage);
  assert.deepEqual(loadRunHistory(storage), []);

  storage.setItem(HISTORY_STORAGE_KEY, '{corrupt');
  assert.deepEqual(loadRunHistory(storage), []);
});

test('parry ink splatter returns golden rapid palette and codexFilter matches queries and mastery', () => {
  const parryPalette = getInkSplatterPalette('parry');
  assert.equal(parryPalette.highlight, '#fde047');
  assert.ok(parryPalette.durationMs < 700);

  assert.equal(matchesCodexQuery('', '铁壁圣骑', '重盾'), true);
  assert.equal(matchesCodexQuery('  parry ', 'Blade Dance', 'Extended parry arc'), true);
  assert.equal(matchesCodexQuery('不存在的词', '烈焰号角', '激光'), false);

  const mastery = computeCodexMastery({
    unlockedAchievements: 6,
    totalAchievements: 12,
    heroesPlayed: 2,
    totalHeroes: 3,
  });
  assert.equal(mastery.completed, 8);
  assert.equal(mastery.total, 15);
  assert.equal(mastery.pct, 53);
});

test('story module provides bilingual prologue, hero profiles, regional chronicles, and epilogues', () => {
  const zhPrologue = getPrologueBeat('zh');
  const enPrologue = getPrologueBeat('en');
  assert.equal(zhPrologue.id, 'prologue');
  assert.equal(enPrologue.id, 'prologue');
  assert.equal(zhPrologue.paragraphs.length, 3);
  assert.equal(enPrologue.paragraphs.length, 3);
  assert.ok(zhPrologue.title.length > 0 && enPrologue.title.length > 0);

  for (const heroId of ['vanguard', 'duelist', 'arcanist'] as const) {
    const zhHero = getHeroStoryProfile(heroId, 'zh');
    const enHero = getHeroStoryProfile(heroId, 'en');
    assert.equal(zhHero.heroId, heroId);
    assert.equal(enHero.heroId, heroId);
    assert.ok(zhHero.oath.length > 0 && enHero.oath.length > 0);
  }

  const zhRegions = getAllRegionChronicles('zh');
  const enRegions = getAllRegionChronicles('en');
  assert.equal(zhRegions.length, 4);
  assert.equal(enRegions.length, 4);
  assert.equal(getRegionChronicleByStage(1, 'zh').regionId, 'ash_outskirts');
  assert.equal(getRegionChronicleByStage(4, 'zh').regionId, 'shadow_cloister');
  assert.equal(getRegionChronicleByStage(5, 'en').regionId, 'molten_sanctum');
  assert.equal(getRegionChronicleByStage(8, 'en').regionId, 'abyssal_throne');

  const victoryZh = buildEpilogueChronicle(
    {
      heroId: 'vanguard',
      outcome: 'victory',
      stage: 8,
      score: 42000,
      parriesCount: 14,
      calamityLevel: 2,
      gameMode: 'expedition',
    },
    'zh'
  );
  const defeatEn = buildEpilogueChronicle(
    {
      heroId: 'duelist',
      outcome: 'defeat',
      stage: 5,
      score: 12500,
      parriesCount: 6,
      calamityLevel: 0,
      gameMode: 'expedition',
    },
    'en'
  );
  assert.ok(victoryZh.title.includes('凯旋'));
  assert.ok(victoryZh.paragraphs.some((p) => p.includes('14')));
  assert.ok(defeatEn.title.includes('Molten Sanctum'));
  assert.ok(defeatEn.paragraphs.some((p) => p.includes('12,500')));
});

test('story progress tracks prologue, regional unlocks, boss kills, and handles corrupted storage', () => {
  const storage = createMemoryStorage();
  storage.setItem(STORY_STORAGE_KEY, '{not-valid-json');
  const initial = loadStoryProgress(storage);
  assert.equal(initial.seenPrologue, false);
  assert.deepEqual(initial.unlockedRegions, ['ash_outskirts']);
  assert.deepEqual(initial.defeatedBosses, []);
  assert.equal(initial.victories, 0);

  const afterPrologue = recordStoryMilestone(initial, { seenPrologue: true, stageReached: 1 }, storage);
  assert.equal(afterPrologue.seenPrologue, true);

  const afterStage3 = recordStoryMilestone(afterPrologue, { stageReached: 3 }, storage);
  assert.ok(afterStage3.unlockedRegions.includes('shadow_cloister'));

  const afterBoss5 = recordStoryMilestone(
    afterStage3,
    { stageReached: 5, bossDefeated: true },
    storage
  );
  assert.ok(afterBoss5.unlockedRegions.includes('molten_sanctum'));
  assert.ok(afterBoss5.defeatedBosses.includes('forge_colossus'));

  const afterVictory = recordStoryMilestone(
    afterBoss5,
    { stageReached: 8, outcome: 'victory' },
    storage
  );
  assert.equal(afterVictory.victories, 1);
  assert.ok(afterVictory.unlockedRegions.includes('abyssal_throne'));
  assert.ok(afterVictory.defeatedBosses.includes('abyssal_colossus'));

  const reloaded = loadStoryProgress(storage);
  assert.deepEqual(reloaded, afterVictory);
});

test('first-run onboarding coach progresses through 3 live combat steps and grants one-time first-miss mercy only on Stage 1 normal', () => {
  // Disabled in tutorial, stage >= 2, or calamity >= 1
  assert.equal(
    createFirstRunCoachState({ isTutorial: true, stage: 1, calamityLevel: 0 }).active,
    false
  );
  assert.equal(
    createFirstRunCoachState({ isTutorial: false, stage: 2, calamityLevel: 0 }).active,
    false
  );
  assert.equal(
    createFirstRunCoachState({ isTutorial: false, stage: 1, calamityLevel: 1 }).mercyShieldAvailable,
    false
  );

  // Enabled cleanly on fresh Stage 1 Calamity 0
  let coach = createFirstRunCoachState({ isTutorial: false, stage: 1, calamityLevel: 0 });
  assert.equal(coach.active, true);
  assert.equal(coach.mercyShieldAvailable, true);

  // Step 1: move prompt
  const p1 = getFirstRunCoachPrompt(coach, 'zh', false);
  assert.equal(p1.active, true);
  assert.equal(p1.stepIndex, 1);
  assert.equal(p1.keyHint, 'W A S D');

  // Multi-frame realistic WASD steps accumulate cleanly to cross the 40px threshold
  coach = stepFirstRunCoach(coach, { movedDist: 10 });
  coach = stepFirstRunCoach(coach, { movedDist: 10 });
  assert.equal(coach.moved, false);
  coach = stepFirstRunCoach(coach, { movedDist: 22 });
  assert.equal(coach.moved, true);
  assert.equal(coach.mercyShieldAvailable, true);
  const p2 = getFirstRunCoachPrompt(coach, 'en', true);
  assert.equal(p2.stepIndex, 2);
  assert.equal(p2.keyHint, 'A / RT');

  // First-miss mercy fires exactly once before first catch, then clears
  const mercy1 = consumeFirstMissMercy(coach);
  assert.equal(mercy1.triggered, true);
  assert.equal(mercy1.nextState.mercyShieldAvailable, false);
  const mercy2 = consumeFirstMissMercy(mercy1.nextState);
  assert.equal(mercy2.triggered, false);

  // Active swing-catch advances to Step 3 and also clears mercy
  coach = stepFirstRunCoach(coach, { swungCatch: true });
  assert.equal(coach.swungCatch, true);
  assert.equal(coach.mercyShieldAvailable, false);
  assert.equal(getFirstRunCoachPrompt(coach, 'zh', false).stepIndex, 3);

  // Charge or parry completes onboarding coach and hides prompt
  coach = stepFirstRunCoach(coach, { usedChargeOrParry: true });
  assert.equal(coach.active, false);
  assert.equal(getFirstRunCoachPrompt(coach, 'zh', false).active, false);
});

test('all 16 augments have valid archetype tags and countOwnedArchetypeStacks tallies resonance stacks', () => {
  for (const aug of AUGMENT_CATALOG) {
    assert.ok(aug.archetype && aug.archetype in AUGMENT_ARCHETYPE_META, `Missing archetype on ${aug.id}`);
  }
  const owned = { crit_prism: 2, volatile_shards: 1, iron_bastion: 1 } as const;
  assert.equal(countOwnedArchetypeStacks(owned, 'strike'), 3);
  assert.equal(countOwnedArchetypeStacks(owned, 'defense'), 1);
  assert.equal(countOwnedArchetypeStacks(owned, 'arcane'), 0);
});

test('saveBackup exports versioned save state, imports into fresh storage with settings sanitization, and rejects corrupt files', () => {
  const srcStorage = createMemoryStorage();
  const meta = bankRunProgress(createDefaultMetaState(), {
    shardsEarned: 120,
    stageReached: 6,
    bossesDefeated: 2,
  });
  srcStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
  saveSettings({ ...DEFAULT_SETTINGS, language: 'en', musicVolume: 0.42 }, srcStorage);
  recordRunHistory(
    {
      id: 'backup-run-1',
      heroId: 'duelist',
      mode: 'expedition',
      calamityLevel: 1,
      outcome: 'victory',
      stage: 8,
      score: 18500,
      maxCombo: 11,
      parriesCount: 9,
      shardsEarned: 55,
      relicCount: 3,
    },
    srcStorage
  );

  const exportedJson = serializeSaveBackup(srcStorage);
  const parsed = JSON.parse(exportedJson);
  assert.equal(parsed.format, SAVE_BUNDLE_FORMAT);

  const dstStorage = createMemoryStorage();
  const imported = importSaveBackup(exportedJson, dstStorage);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.restoredKeys, 3);
  }
  assert.equal(loadMetaState(dstStorage).shards, meta.shards);
  assert.equal(loadSettings(dstStorage).language, 'en');
  assert.equal(loadSettings(dstStorage).musicVolume, 0.42);
  assert.equal(loadRunHistory(dstStorage)[0].id, 'backup-run-1');

  assert.deepEqual(importSaveBackup('{broken', dstStorage), { ok: false, reason: 'invalid_json' });
  assert.deepEqual(importSaveBackup('{"format":"wrong","data":{}}', dstStorage), {
    ok: false,
    reason: 'invalid_format',
  });
  assert.deepEqual(importSaveBackup(JSON.stringify({ format: SAVE_BUNDLE_FORMAT, data: {} }), dstStorage), {
    ok: false,
    reason: 'empty_payload',
  });
});

test('getHeroDisplay returns distinct bilingual hero dossiers and campfire forge/meditate copy matches mechanics', () => {
  const zhVanguard = getHeroDisplay('vanguard', 'zh');
  const enVanguard = getHeroDisplay('vanguard', 'en');
  assert.equal(zhVanguard.name, '凯恩');
  assert.equal(enVanguard.name, 'Kael');
  assert.ok(zhVanguard.domainLabel.length > 0 && enVanguard.domainLabel.length > 0);
  assert.ok(zhVanguard.signatureLabel.length > 0 && enVanguard.signatureLabel.length > 0);

  assert.ok(t('zh', 'campSmithDetail').includes('+1'));
  assert.ok(t('en', 'campSmithDetail').includes('+1'));
  assert.ok(t('zh', 'campMeditateDetail').includes('秘术'));
  assert.ok(t('en', 'campMeditateDetail').includes('Arcana'));
});

test('deterministic replay reproduces bit-identical state hashes across double run and headless mode', () => {
  const meta = createDefaultMetaState();
  const recorder = new ReplayRecorder();
  const simLive = new GameSimulation({ seed: 777123, metaState: meta, heroId: 'duelist', calamityLevel: 2, headless: false });
  simLive.startNewGame({ seed: 777123, directStage: 0, mode: 'expedition', heroId: 'duelist', calamityLevel: 2 });
  recorder.reset({
    seed: simLive.seed,
    heroId: simLive.heroId,
    gameMode: simLive.gameMode,
    calamityLevel: simLive.calamityLevel,
    directStage: 0,
    language: simLive.language,
    metaState: meta,
  });

  const firstNodeId = getReachableNodeIds(simLive.expeditionMap!)[0];
  recorder.recordAction({ tick: simLive.tickCount, type: 'selectMapNode', nodeId: firstNodeId });
  assert.equal(simLive.selectMapNode(firstNodeId), true);

  for (let i = 1; i <= 420 && simLive.phase === 'playing'; i++) {
    const input = {
      ...NEUTRAL_SIM_INPUT,
      moveX: Math.sin(i * 0.08) * 0.85,
      moveY: Math.cos(i * 0.05) * 0.35,
      aimX: 480 + Math.sin(i * 0.1) * 180,
      aimY: 210,
      attackJustPressed: i === 1 || i % 37 === 0,
      attackDown: i % 40 >= 10 && i % 40 <= 25,
      attackJustReleased: i % 40 === 26,
      parryJustPressed: i % 75 === 0,
      dashJustPressed: i % 95 === 0,
    };
    const nextTick = simLive.tickCount + 1;
    simLive.stepFixed(input);
    simLive.drainEvents();
    recorder.recordStepInput(nextTick, input);
  }

  const expectedHash = simLive.computeStateHash();
  const replay: ReplayFile = recorder.exportReplay(expectedHash);

  const runA = runReplay(replay);
  const runB = runReplay(replay);
  assert.equal(runA.finalHash, expectedHash);
  assert.equal(runB.finalHash, expectedHash);
  assert.deepEqual(runA.stageHashes, runB.stageHashes);

  // Headless GameSimulation must yield bit-identical state hash to event-emitting mode
  const simHeadless = new GameSimulation({ seed: 777123, metaState: meta, heroId: 'duelist', calamityLevel: 2, headless: true });
  simHeadless.startNewGame({ seed: 777123, directStage: 0, mode: 'expedition', heroId: 'duelist', calamityLevel: 2 });
  simHeadless.selectMapNode(firstNodeId);
  for (let i = 1; i <= 420 && simHeadless.phase === 'playing'; i++) {
    simHeadless.stepFixed({
      ...NEUTRAL_SIM_INPUT,
      moveX: Math.sin(i * 0.08) * 0.85,
      moveY: Math.cos(i * 0.05) * 0.35,
      aimX: 480 + Math.sin(i * 0.1) * 180,
      aimY: 210,
      attackJustPressed: i === 1 || i % 37 === 0,
      attackDown: i % 40 >= 10 && i % 40 <= 25,
      attackJustReleased: i % 40 === 26,
      parryJustPressed: i % 75 === 0,
      dashJustPressed: i % 95 === 0,
    });
  }
  assert.equal(simHeadless.computeStateHash(), expectedHash);

  // Changing seed alters state hash deterministically
  const diffSeedReplay: ReplayFile = { ...replay, seed: 777124 };
  assert.notEqual(runReplay(diffSeedReplay).finalHash, expectedHash);
});

test('adversarial QA: rejects out-of-phase actions, forged map hops, double shop buys, and extreme input vectors', () => {
  const sim = new GameSimulation({ seed: 1337, metaState: createDefaultMetaState(), headless: true });
  sim.startNewGame({ seed: 1337, directStage: 0, mode: 'expedition', heroId: 'vanguard', calamityLevel: 5 });

  // Attempt skipping straight to boss node on row 7 from start -> rejected!
  const bossNode = sim.expeditionMap!.nodes.find((n) => n.type === 'boss')!;
  assert.equal(sim.selectMapNode(bossNode.id), false);
  assert.equal(sim.selectMapNode('forged_node_id'), false);
  assert.equal(sim.selectAugment('twin_split'), false);
  assert.equal(sim.buyShopItem('forged_item'), false);

  // Enter valid row 0 node and step with extreme out-of-bounds inputs
  const firstNode = getReachableNodeIds(sim.expeditionMap!)[0];
  assert.equal(sim.selectMapNode(firstNode), true);
  for (let t = 0; t < 180 && sim.phase === 'playing'; t++) {
    sim.stepFixed({
      moveX: t % 2 === 0 ? 9999 : -9999,
      moveY: t % 3 === 0 ? 9999 : -9999,
      aimX: t % 2 === 0 ? -50000 : 50000,
      aimY: -50000,
      attackDown: true,
      attackJustPressed: t === 0,
      attackJustReleased: false,
      parryHeld: false,
      parryJustPressed: false,
      dashJustPressed: true,
    });
  }
  assert.ok(Number.isFinite(sim.paddle.x) && Number.isFinite(sim.paddle.y));
  assert.ok(sim.paddle.x >= ARENA_WALL_MARGIN && sim.paddle.x <= ARENA_WIDTH - ARENA_WALL_MARGIN);
  assert.ok(sim.balls.every((b) => Number.isFinite(b.x) && Number.isFinite(b.y)));

  // Fixed dt constant must stay exactly 1/60s
  assert.equal(FIXED_DT, 1 / 60);
});

test('wilson95CI and shannonEntropyBits compute calibrated intervals and distribution entropy accurately', () => {
  const ci = wilson95CI(50, 100);
  assert.equal(ci.rate, 0.5);
  assert.ok(ci.lower > 0.39 && ci.lower < 0.41);
  assert.ok(ci.upper > 0.59 && ci.upper < 0.61);

  const uniform = shannonEntropyBits({ a: 25, b: 25, c: 25, d: 25 });
  assert.equal(uniform.entropyBits, 2);
  assert.equal(uniform.evenness, 1);

  const degenerate = shannonEntropyBits({ a: 100, b: 0, c: 0, d: 0 });
  assert.equal(degenerate.entropyBits, 0);
});
