import {
  ARENA_HEIGHT,
  ARENA_TOP_RAIL,
  ARENA_WALL_MARGIN,
  ARENA_WIDTH,
  BALL_BASE_SPEED,
  BALL_MAX_SPEED,
  BALL_RADIUS,
  CHARGE_MAX_TIME,
  CHARGE_RELEASE_THRESHOLD,
  DASH_COOLDOWN,
  DASH_DURATION,
  DASH_SPEED,
  DEATH_LINE_Y,
  LASER_COOLDOWN,
  LASER_DURATION,
  LASER_SPEED,
  MAX_LIVES,
  PADDLE_BASE_WIDTH,
  PADDLE_HEIGHT,
  PADDLE_KEY_SPEED,
  PADDLE_KEY_Y_SPEED,
  PADDLE_Y,
  PARRY_COOLDOWN,
  PARRY_DURATION,
  POWERUP_DROP_CHANCE,
  POWERUP_FALL_SPEED,
  POWERUP_RADIUS,
  SHIELD_DURATION,
  SWING_WINDOW_DURATION,
  WIDE_DURATION,
} from './constants';
import {
  computeChargeAimPreview,
  computeDynamicCameraTarget,
  createTimeDilationState,
  evaluateBossPhaseBreak,
  stepTimeDilation,
  TimeDilationState,
  triggerHitstop,
  triggerSlowMo,
} from './combatFeel';
import { ComboMeterTier, computeComboMeterState, evaluateComboTierTransition } from './comboMeter';
import { CURSE_MAP, rollRandomCurse } from './curses';
import { generateShopInventory, pickRandomEvent, resolveEventChoice } from './events';
import { applyMomentumGain, decayMomentum, evaluateComboMilestone, getMomentumTier } from './feedback';
import {
  computeDamageSplatterIntensity,
  InkSplatterKind,
  shouldTriggerClearSplatter,
} from './inkSplatter';
import { generateExpeditionMap, getNodeById, getReachableNodeIds, getRegionForRow } from './map';
import {
  checkDescentBreach,
  createEliteSiegeInitialBricks,
  createSiegeInitialBricks,
  createSiegeRowBricks,
  isTetrominoCleared,
  pushBricksUp,
  spawnSingleRandomTetromino,
  TETROMINO_DEFS,
} from './modes';
import {
  consumeFirstMissMercy,
  createFirstRunCoachState,
  FirstRunCoachState,
  getFirstRunCoachPrompt,
  stepFirstRunCoach,
} from './onboarding';
import {
  applyPowerUpMagnet,
  applyWallCollisions,
  attemptActivePaddleCatch,
  checkCircleRectCollision,
  checkParryDeflect,
  clamp,
  clampPaddlePosition,
  computeAimDirection,
  computeBallStrikeDamage,
  computeMovementBounds,
  countRemainingClearableBricks,
  enforceMinimumVerticalVelocity,
  findExplosiveChainTargets,
  getEffectivePaddleWidth,
  rollPowerUpKind,
  spawnMultiBalls,
  updateBossMovement,
  updateEnemyMovement,
} from './physics';
import { SeededPrng, StateHasher } from './prng';
import { RELIC_MAP, rollAvailableRelic } from './relics';
import { RenderState } from './renderer';
import { AUGMENT_MAP, computeRunModifiers, computeRunRankAndBonus, rollAugmentChoices } from './roguelike';
import { ActiveRunSave, ResumablePhase } from './runSave';
import {
  buildBossProjectiles,
  createBossShieldBricks,
  createEliteChampion,
  createEncounterLayout,
  createTutorialLayout,
  isBossStage,
  planBossTelegraph,
} from './stages';
import { applyStatusEffect, computeStatusMoveMultiplier, STATUS_EFFECT_MAP, stepStatusEffects } from './statusEffects';
import { getRegionChronicleByStage } from './story';
import {
  ActiveEventState,
  ActiveStatusEffect,
  AugmentId,
  Ball,
  BossEntity,
  Brick,
  BrickKind,
  CurseId,
  DamageSource,
  EnemyEntity,
  EnemyProjectile,
  ExpeditionMap,
  GameMode,
  GamePhase,
  HeroId,
  HudSnapshot,
  LaserBolt,
  MapNode,
  MetaState,
  Paddle,
  Particle,
  PowerUpDrop,
  PowerUpKind,
  RelicId,
  RoguelikeAugment,
  RunModifiers,
  ShopItem,
  StatusEffectId,
  VfxEvent,
} from './types';

export const FIXED_DT = 1 / 60;

export type AudioCueKind =
  | 'paddle_hit'
  | 'wall_hit'
  | 'brick_break'
  | 'explosion'
  | 'laser'
  | 'powerup'
  | 'parry'
  | 'block'
  | 'sword_wave'
  | 'boss_hit'
  | 'boss_telegraph'
  | 'boss_phase_break'
  | 'stage_clear'
  | 'life_lost'
  | 'curse'
  | 'milestone'
  | 'reward_spark';

export type SimEvent =
  | {
      type: 'audio';
      cue: AudioCueKind;
      x?: number;
      combo?: number;
      isHitOnly?: boolean;
      brickKind?: BrickKind;
      rallyCount?: number;
      charged?: boolean;
      powerUpKind?: PowerUpKind;
      tier?: number;
    }
  | { type: 'vfx'; event: VfxEvent }
  | { type: 'particles'; x: number; y: number; color: string; count: number; maxSpeed: number }
  | { type: 'popup'; x: number; y: number; text: string; color: string; isCrit: boolean }
  | { type: 'trauma'; amount: number }
  | { type: 'camera_kick'; dx: number; dz: number; roll: number; fovKick: number }
  | {
      type: 'hit_shake';
      payload: {
        target: 'brick' | 'steel' | 'explosion' | 'enemy' | 'boss';
        damage: number;
        hitX: number;
        hitY: number;
        isCrit: boolean;
        isCharged?: boolean;
        combo: number;
        destroyed?: boolean;
        killed?: boolean;
        fromChain?: boolean;
      };
    }
  | { type: 'hit_flash'; amount: number }
  | { type: 'hud_dirty'; force: boolean }
  | { type: 'persist_run' }
  | { type: 'clear_active_run' }
  | { type: 'sync_audio_mood' }
  | { type: 'focus_canvas' }
  | { type: 'run_end'; shardsEarned: number; stage: number; bossesDefeated: number };

export interface SimInputState {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  attackDown: boolean;
  attackJustPressed: boolean;
  attackJustReleased: boolean;
  parryHeld: boolean;
  parryJustPressed: boolean;
  dashJustPressed: boolean;
  dashDirX?: number;
  dashDirY?: number;
  paddleSensitivity?: number;
}

export const NEUTRAL_SIM_INPUT: SimInputState = {
  moveX: 0,
  moveY: 0,
  aimX: ARENA_WIDTH / 2,
  aimY: 360,
  attackDown: false,
  attackJustPressed: false,
  attackJustReleased: false,
  parryHeld: false,
  parryJustPressed: false,
  dashJustPressed: false,
  paddleSensitivity: 1,
};

export interface FloorTelemetryEntry {
  floor: number;
  nodeType: string;
  combatRule: string;
  enteredTick: number;
  exitedTick: number;
  cleared: boolean;
  diedHere: boolean;
}

export type DeathCause =
  | 'none'
  | 'ball_miss'
  | 'projectile'
  | 'dasher'
  | 'burn'
  | 'breach_death_line'
  | 'breach_crushed';

export interface SimRunTelemetry {
  damageBySource: Record<DamageSource, number>;
  augmentsOffered: Partial<Record<AugmentId, number>>;
  augmentsPicked: Partial<Record<AugmentId, number>>;
  relicsOffered: Partial<Record<RelicId, number>>;
  relicsPicked: Partial<Record<RelicId, number>>;
  cursesApplied: Partial<Record<CurseId, number>>;
  floorHistory: FloorTelemetryEntry[];
  deathCause: DeathCause;
  deathFloor: number;
}

export interface GameSimulationConfig {
  seed?: number;
  metaState: MetaState;
  bestScore?: number;
  language?: 'zh' | 'en';
  heroId?: HeroId;
  calamityLevel?: number;
  /** Optional rule overrides used for Phase 4 minimal balance prototypes */
  balanceOverrides?: SimBalanceOverrides;
  /** Skip accumulating unused audio/VFX events and cosmetic ball trails in headless batch simulation */
  headless?: boolean;
}

export interface SimBalanceOverrides {
  /** Prototype A: grant duelist +1 starter parryWindow or base width, or normalize hero baselines */
  heroBaselineMode?: 'live' | 'proto_rebalance';
  /** Prototype B: rework/buff underperforming augments/curses & curb dominant multi-ball stacking */
  augmentRebalanceMode?: 'live' | 'proto_rebalance';
  /** Prototype C: streamline expedition map pathing (cut low-leverage filler / sharpen floor pacing) */
  mapPacingMode?: 'live' | 'proto_streamlined';
}

function createEmptyDamageAttribution(): Record<DamageSource, number> {
  return {
    ball_passive: 0,
    ball_strike: 0,
    ball_charged: 0,
    melee_cleave: 0,
    laser_crossbow: 0,
    parry_deflect: 0,
    explosive_chain: 0,
    arcane_volley: 0,
    relic_lightning: 0,
  };
}

export class GameSimulation {
  public seed: number;
  private prng: SeededPrng;
  public tickCount = 0;
  public simTime = 0;
  private nextEntityId = 1;

  public language: 'zh' | 'en';
  public bestScore: number;
  public metaState: MetaState;
  public balanceOverrides: SimBalanceOverrides;

  // Run state
  public phase: GamePhase = 'title';
  public heroId: HeroId = 'vanguard';
  public modifiers: RunModifiers;
  public activeAugments: Partial<Record<AugmentId, number>> = {};
  public activeRelics: RelicId[] = [];
  public activeCurses: CurseId[] = [];
  public draftChoices: RoguelikeAugment[] = [];
  public expeditionMap: ExpeditionMap | null = null;
  public activeEvent: ActiveEventState | null = null;
  public seenEventIds: string[] = [];
  public shopItems: ShopItem[] = [];
  public campfireDone = false;
  public forgeBonusDamage = 0;
  public counterStrikeBonus = 0;
  public undyingUsed = false;

  public score = 0;
  public stage = 1;
  public calamityLevel = 0;
  public gameMode: GameMode = 'expedition';
  public endlessArcade = false;
  public siegeWave = 1;
  public siegeSpawnTimer = 0;
  public siegeWaveProgress = 0;
  public tetrisSpawnTimer = 0;
  public tetrisClearedCount = 0;
  public tetrisLaneCursor = 0;
  public encounterGoalCurrent = 0;
  public encounterGoalTarget = 0;
  public lineMarginPx = -1;
  public lives = 4;
  public maxLives = MAX_LIVES;
  public gold = 60;
  public combo = 0;
  public maxCombo = 0;
  public parriesCount = 0;
  public bricksCleared = 0;
  public enemiesDefeated = 0;
  public volatileCounter = 0;
  public bossesDefeated = 0;
  public shardsEarned = 0;
  public scoreBonusShards = 0;
  public runRank: 'S' | 'A' | 'B' | 'C' = 'C';
  public biomeIndex = 0;
  public regionName = '灰烬外城';
  public outcome: 'none' | 'victory' | 'defeat' = 'none';

  // Tutorial & Onboarding
  public isTutorial = false;
  public tutorialStep = 0;
  public tutorialMoveAccum = 0;
  public tutorialLabel = '';
  public coachState: FirstRunCoachState;

  // Combat & Feedback
  public momentum = 0;
  public momentumHoldTimer = 0;
  public feedbackFlashSeq = 0;
  public comboMeterTier: ComboMeterTier = 0;
  public comboBurstSeq = 0;
  public inkSplatterSeq = 0;
  public inkSplatterKind: InkSplatterKind = 'damage';
  public inkSplatterIntensity = 0;
  public timeDilation: TimeDilationState = createTimeDilationState();
  public stageBannerText = '';
  public stageBannerTimer = 0;
  public actionCalloutText = '';
  public actionCalloutTimer = 0;
  public stageAdvancePendingTimer = 0;
  public gameOverDelayTimer = 0;

  // Entities
  public paddle: Paddle;
  public balls: Ball[] = [];
  public bricks: Brick[] = [];
  public enemies: EnemyEntity[] = [];
  public enemyProjectiles: EnemyProjectile[] = [];
  public powerUps: PowerUpDrop[] = [];
  public lasers: LaserBolt[] = [];
  public boss: BossEntity | null = null;
  public statusEffects: ActiveStatusEffect[] = [];

  // Input-carried persistent state
  public aimX = ARENA_WIDTH / 2;
  public aimY = 360;
  private chargeElapsed = 0;
  private suppressChargeUntilRelease = false;
  private unswungCueCooldown = 0;
  private parryBufferTimer = 0;
  private dashBufferTimer = 0;
  private lastMoveDir = 1;
  private lastMoveDirY = 0;
  private swingComboStep = 0;

  // Telemetry & Output events
  public telemetry: SimRunTelemetry;
  private events: SimEvent[] = [];
  private activeFloorEntry: FloorTelemetryEntry | null = null;
  public readonly headless: boolean;

  constructor(config: GameSimulationConfig) {
    this.seed = (config.seed ?? 1) >>> 0 || 1;
    this.prng = new SeededPrng(this.seed);
    this.language = config.language ?? 'zh';
    this.bestScore = config.bestScore ?? 0;
    this.metaState = config.metaState;
    this.heroId = config.heroId ?? 'vanguard';
    this.calamityLevel = Math.max(0, Math.min(5, Math.round(config.calamityLevel ?? 0)));
    this.balanceOverrides = config.balanceOverrides ?? {};
    this.headless = Boolean(config.headless);
    this.modifiers = this.computeModifiers();
    this.coachState = createFirstRunCoachState({
      isTutorial: false,
      stage: 1,
      calamityLevel: this.calamityLevel,
    });
    this.telemetry = this.createEmptyTelemetry();
    this.paddle = this.createPaddle();
  }

  private createEmptyTelemetry(): SimRunTelemetry {
    return {
      damageBySource: createEmptyDamageAttribution(),
      augmentsOffered: {},
      augmentsPicked: {},
      relicsOffered: {},
      relicsPicked: {},
      cursesApplied: {},
      floorHistory: [],
      deathCause: 'none',
      deathFloor: 0,
    };
  }

  private nextId = (): number => {
    return this.nextEntityId++;
  };

  private rand = (): number => {
    return this.prng.next();
  };

  public drainEvents(): SimEvent[] {
    if (this.events.length === 0) return [];
    return this.events.splice(0);
  }

  private emit(ev: SimEvent): void {
    if (this.headless) return;
    this.events.push(ev);
  }

  private computeModifiers(): RunModifiers {
    const base = computeRunModifiers(
      this.activeAugments,
      this.metaState,
      this.activeRelics,
      this.forgeBonusDamage,
      this.activeCurses,
      this.heroId,
      this.calamityLevel
    );

    if (this.balanceOverrides.heroBaselineMode === 'proto_rebalance') {
      if (this.heroId === 'vanguard') {
        // Empirical fix: remove vanguard -20 reach penalty, give 6s starting shield & +6% speed
        base.moveRangeForwardBonus += 25;
        base.stageShieldSeconds += 6;
        base.moveSpeedScale *= 1.06;
      } else if (this.heroId === 'duelist') {
        // Empirical fix: ease narrow 0.96x paddle & fast 1.04x ball speed
        base.paddleWidthScale *= 1.06;
        base.guardDurationBonus += 0.1;
        base.ballSpeedScale = Math.max(0.96, base.ballSpeedScale - 0.04);
      } else if (this.heroId === 'arcanist') {
        // Empirical fix: trim excessive 10s free floor shield & 0.93x slow-ball safety on dominant arcanist
        base.stageShieldSeconds = Math.max(4, base.stageShieldSeconds - 6);
        base.ballSpeedScale = Math.min(1.0, base.ballSpeedScale + 0.04);
      }
    }

    if (this.balanceOverrides.augmentRebalanceMode === 'proto_rebalance') {
      // Rework Red-tier trap thorns_bulwark, buff weak picks counter_guard/ricochet_overdrive, cap twin_split snowball
      if ((this.activeAugments.thorns_bulwark ?? 0) > 0) {
        base.autoBlockChance = Math.min(0.85, base.autoBlockChance + 0.25);
        base.strikeDamageBonus += 1;
        base.guardDurationBonus += 0.12;
      }
      if ((this.activeAugments.counter_guard ?? 0) > 0) {
        base.strikeDamageBonus += 1;
        base.guardDurationBonus += 0.08;
      }
      if ((this.activeAugments.ricochet_overdrive ?? 0) > 0) {
        base.rallyDamageInterval = Math.max(1, base.rallyDamageInterval - 1);
      }
      if ((this.activeAugments.twin_split ?? 0) > 1) {
        base.extraStageBalls = Math.min(1, base.extraStageBalls);
      }
    }

    return base;
  }

  private recomputeModifiers(): void {
    this.modifiers = this.computeModifiers();
    this.paddle.baseWidth = Math.round(PADDLE_BASE_WIDTH * this.modifiers.paddleWidthScale);
  }

  private createPaddle(): Paddle {
    const baseW = Math.round(PADDLE_BASE_WIDTH * (this.modifiers?.paddleWidthScale ?? 1));
    return {
      x: ARENA_WIDTH / 2,
      y: PADDLE_Y,
      width: baseW,
      baseWidth: baseW,
      height: PADDLE_HEIGHT,
      vx: 0,
      vy: 0,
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
      dashDirY: 0,
      swingComboStep: 0,
      facingAngle: 0,
      aimX: ARENA_WIDTH / 2,
      aimY: 360,
      invulnTimer: 0,
      isCharging: false,
      chargeRatio: 0,
      lockedChargeRatio: 0,
    };
  }

  public createBall(stuck: boolean, offsetIndex = 0): Ball {
    const baseSpeed = Math.min(BALL_MAX_SPEED, BALL_BASE_SPEED + (this.stage - 1) * 14);
    const speed = Math.min(BALL_MAX_SPEED * 1.18, baseSpeed * (this.modifiers?.ballSpeedScale ?? 1));
    const spread =
      offsetIndex === 0
        ? this.rand() * 0.28 - 0.14
        : (offsetIndex % 2 === 0 ? 1 : -1) * 0.28 * Math.ceil(offsetIndex / 2);
    const angle = -Math.PI * 0.5 + spread;
    return {
      id: this.nextId(),
      x: this.paddle.x,
      y: (this.paddle?.y ?? PADDLE_Y) - BALL_RADIUS - 1,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: BALL_RADIUS,
      speed,
      stuckToPaddle: stuck,
      paddleOffset: offsetIndex === 0 ? 0 : (offsetIndex % 2 === 0 ? 1 : -1) * 16,
      charged: false,
      rallyCount: 0,
      trail: [],
    };
  }

  public startNewGame(options: {
    seed?: number;
    directStage?: number;
    mode?: GameMode;
    heroId?: HeroId;
    calamityLevel?: number;
    metaState?: MetaState;
  } = {}): void {
    if (options.seed !== undefined) {
      this.seed = (options.seed >>> 0) || 1;
    }
    this.prng = new SeededPrng(this.seed);
    this.tickCount = 0;
    this.simTime = 0;
    this.nextEntityId = 1;
    if (options.metaState) {
      this.metaState = options.metaState;
    }
    if (options.heroId) {
      this.heroId = options.heroId;
    }
    const mode = options.mode ?? 'expedition';
    const directStage = options.directStage ?? 0;
    this.calamityLevel = Math.max(0, Math.min(5, Math.round(options.calamityLevel ?? this.calamityLevel)));
    this.endlessArcade = mode === 'siege' || mode === 'tetris';
    this.gameMode = mode;
    this.activeAugments = {};
    this.activeRelics = [];
    this.activeCurses = [];
    this.draftChoices = [];
    this.seenEventIds = [];
    this.activeEvent = null;
    this.shopItems = [];
    this.campfireDone = false;
    this.forgeBonusDamage = 0;
    this.counterStrikeBonus = 0;
    this.undyingUsed = false;
    this.telemetry = this.createEmptyTelemetry();
    this.activeFloorEntry = null;
    this.events = [];

    this.modifiers = this.computeModifiers();
    this.isTutorial = false;
    this.tutorialStep = 0;
    this.tutorialMoveAccum = 0;
    this.tutorialLabel = '';
    this.biomeIndex = 0;
    this.regionName = getRegionForRow(0).name;
    this.score = 0;
    this.stage = Math.max(1, directStage || 1);
    this.coachState = createFirstRunCoachState({
      isTutorial: false,
      stage: this.stage,
      calamityLevel: this.calamityLevel,
    });
    this.siegeWave = 1;
    this.siegeSpawnTimer = 3.2;
    this.siegeWaveProgress = 0;
    this.tetrisSpawnTimer = 2.4;
    this.tetrisClearedCount = 0;
    this.tetrisLaneCursor = 0;
    this.encounterGoalCurrent = 0;
    this.encounterGoalTarget = 0;
    this.lineMarginPx = -1;
    this.lives = this.modifiers.startingLives;
    this.maxLives = Math.max(MAX_LIVES, this.lives);
    this.gold = 60;
    this.combo = 0;
    this.maxCombo = 0;
    this.parriesCount = 0;
    this.bricksCleared = 0;
    this.enemiesDefeated = 0;
    this.volatileCounter = 0;
    this.bossesDefeated = 0;
    this.shardsEarned = 0;
    this.scoreBonusShards = 0;
    this.runRank = 'C';
    this.outcome = 'none';
    this.momentum = 0;
    this.momentumHoldTimer = 0;
    this.feedbackFlashSeq = 0;
    this.comboMeterTier = 0;
    this.comboBurstSeq = 0;
    this.inkSplatterSeq = 0;
    this.inkSplatterIntensity = 0;
    this.timeDilation = createTimeDilationState();
    this.stageAdvancePendingTimer = 0;
    this.gameOverDelayTimer = 0;
    this.actionCalloutText = '';
    this.actionCalloutTimer = 0;
    this.statusEffects = [];
    this.resetInputTrackers();

    this.expeditionMap = generateExpeditionMap(1, this.rand);
    if (this.balanceOverrides.mapPacingMode === 'proto_streamlined' && this.expeditionMap) {
      // Prototype C: cut 0.75%-mortality Siege pinata nodes from Expedition & replace Row 6 duplicate campfire with pre-boss Elite
      for (const node of this.expeditionMap.nodes) {
        if ((node.type === 'combat' || node.type === 'elite') && node.combatRule === 'siege') {
          node.combatRule = 'standard';
          node.title = node.type === 'elite' ? '黑曜双子堡' : '熔岩裂谷';
          node.subtitle = node.type === 'elite' ? '精英守卫 · 必得遗物' : '标准破阵';
          node.hazardTag = node.type === 'elite' ? '精英守卫' : '标准破阵';
        }
        if (node.row === 6 && node.col === 1 && node.type === 'campfire') {
          node.type = 'elite';
          node.combatRule = 'standard';
          node.title = '终焉试炼卫队';
          node.subtitle = '战前精英 · 必得遗物';
          node.hazardTag = '精英守卫';
        }
      }
    }
    this.paddle = this.createPaddle();

    if (mode === 'siege') {
      this.loadSiegeEncounter();
      this.phase = 'playing';
    } else if (mode === 'tetris') {
      this.loadTetrisEncounter();
      this.phase = 'playing';
    } else if (directStage >= 1) {
      const targetRow = isBossStage(directStage) ? this.expeditionMap.rows - 1 : 0;
      const node = this.expeditionMap.nodes.find((n) => n.row === targetRow) ?? this.expeditionMap.nodes[0];
      if (node) {
        this.expeditionMap.currentNodeId = node.id;
        node.visited = true;
        const reg = getRegionForRow(node.row);
        this.biomeIndex = reg.id;
        this.regionName = reg.name;
      }
      this.loadCombatEncounter(directStage, isBossStage(directStage) ? 'boss' : 'combat', directStage);
      this.phase = 'playing';
    } else {
      this.emit({ type: 'clear_active_run' });
      this.phase = 'map';
      this.emit({ type: 'persist_run' });
    }

    this.emit({ type: 'hud_dirty', force: true });
    this.emit({ type: 'sync_audio_mood' });
  }

  public startTutorial(seed?: number): void {
    if (seed !== undefined) {
      this.seed = (seed >>> 0) || 1;
    }
    this.prng = new SeededPrng(this.seed);
    this.tickCount = 0;
    this.simTime = 0;
    this.nextEntityId = 1;
    this.resetInputTrackers();
    this.endlessArcade = false;
    this.gameMode = 'expedition';
    this.isTutorial = true;
    this.tutorialStep = 1;
    this.tutorialMoveAccum = 0;
    this.tutorialLabel = '步骤 1/4：WASD 自由走位，鼠标瞄准，左键或空格发球';
    this.coachState = createFirstRunCoachState({
      isTutorial: true,
      stage: 1,
      calamityLevel: 0,
    });
    this.biomeIndex = 0;
    this.regionName = '演武校准场';
    this.activeAugments = {};
    this.activeRelics = [];
    this.activeCurses = [];
    this.draftChoices = [];
    this.expeditionMap = null;
    this.score = 0;
    this.stage = 1;
    this.lives = 5;
    this.maxLives = 5;
    this.gold = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.parriesCount = 0;
    this.bricksCleared = 0;
    this.enemiesDefeated = 0;
    this.bossesDefeated = 0;
    this.shardsEarned = 0;
    this.scoreBonusShards = 0;
    this.runRank = 'A';
    this.outcome = 'none';
    this.momentum = 0;
    this.momentumHoldTimer = 0;
    this.feedbackFlashSeq = 0;
    this.comboMeterTier = 0;
    this.comboBurstSeq = 0;
    this.inkSplatterSeq = 0;
    this.inkSplatterIntensity = 0;
    this.timeDilation = createTimeDilationState();
    this.stageAdvancePendingTimer = 0;
    this.gameOverDelayTimer = 0;
    this.statusEffects = [];
    this.telemetry = this.createEmptyTelemetry();
    this.activeFloorEntry = null;

    this.modifiers = this.computeModifiers();
    this.paddle = this.createPaddle();
    this.loadTutorialStep(1);
    this.phase = 'playing';
    this.emit({ type: 'hud_dirty', force: true });
    this.emit({ type: 'sync_audio_mood' });
    this.emit({ type: 'focus_canvas' });
  }

  public restoreSavedRun(save: ActiveRunSave): void {
    this.resetInputTrackers();
    this.endlessArcade = false;
    this.isTutorial = false;
    this.tutorialStep = 0;
    this.gameMode = 'expedition';
    this.heroId = save.heroId;
    this.calamityLevel = save.calamityLevel ?? 0;
    this.stage = save.stage;
    this.biomeIndex = save.biomeIndex;
    this.regionName = save.regionName;
    this.lives = save.lives;
    this.maxLives = save.maxLives;
    this.gold = save.gold;
    this.score = save.score;
    this.shardsEarned = save.shardsEarned;
    this.forgeBonusDamage = save.forgeBonusDamage;
    this.bricksCleared = save.bricksCleared;
    this.enemiesDefeated = save.enemiesDefeated;
    this.bossesDefeated = save.bossesDefeated;
    this.maxCombo = save.maxCombo;
    this.parriesCount = save.parriesCount;
    this.undyingUsed = save.undyingUsed;
    this.activeAugments = { ...save.activeAugments };
    this.activeRelics = [...save.activeRelics];
    this.activeCurses = [...save.activeCurses];
    this.seenEventIds = [...save.seenEventIds];
    this.expeditionMap = {
      ...save.expeditionMap,
      nodes: save.expeditionMap.nodes.map((n) => ({ ...n, nextIds: [...n.nextIds] })),
      completedNodeIds: [...save.expeditionMap.completedNodeIds],
    };
    this.draftChoices = [...save.draftChoices];
    this.activeEvent = save.activeEvent ? { ...save.activeEvent } : null;
    this.shopItems = save.shopItems.map((s) => ({ ...s }));
    this.campfireDone = save.campfireDone;
    this.outcome = 'none';
    this.stageAdvancePendingTimer = 0;
    this.gameOverDelayTimer = 0;
    this.timeDilation = createTimeDilationState();
    this.momentum = 0;
    this.momentumHoldTimer = 0;
    this.combo = 0;
    this.comboMeterTier = 0;
    this.statusEffects = [];
    this.counterStrikeBonus = 0;
    this.coachState = createFirstRunCoachState({
      isTutorial: false,
      stage: save.stage,
      calamityLevel: this.calamityLevel,
    });

    this.recomputeModifiers();
    this.paddle = this.createPaddle();
    this.phase = save.phase;
    this.emit({ type: 'hud_dirty', force: true });
    this.emit({ type: 'sync_audio_mood' });
  }

  private resetInputTrackers(): void {
    this.aimX = ARENA_WIDTH / 2;
    this.aimY = 360;
    this.chargeElapsed = 0;
    this.suppressChargeUntilRelease = false;
    this.unswungCueCooldown = 0;
    this.parryBufferTimer = 0;
    this.dashBufferTimer = 0;
    this.lastMoveDir = 1;
    this.lastMoveDirY = 0;
    this.swingComboStep = 0;
    if (this.paddle) {
      this.paddle.isCharging = false;
      this.paddle.chargeRatio = 0;
    }
  }

  private closeFloorEntry(cleared: boolean, diedHere: boolean): void {
    if (this.activeFloorEntry) {
      this.activeFloorEntry.exitedTick = this.tickCount;
      this.activeFloorEntry.cleared = cleared;
      this.activeFloorEntry.diedHere = diedHere;
      this.telemetry.floorHistory.push(this.activeFloorEntry);
      this.activeFloorEntry = null;
    }
  }

  private recordAugmentOffered(choices: RoguelikeAugment[]): void {
    for (const aug of choices) {
      this.telemetry.augmentsOffered[aug.id] = (this.telemetry.augmentsOffered[aug.id] ?? 0) + 1;
    }
  }

  private recordAugmentPicked(augmentId: AugmentId): void {
    this.telemetry.augmentsPicked[augmentId] = (this.telemetry.augmentsPicked[augmentId] ?? 0) + 1;
  }

  private recordRelicAcquired(relicId: RelicId, countOffer = true): void {
    if (countOffer) {
      this.telemetry.relicsOffered[relicId] = (this.telemetry.relicsOffered[relicId] ?? 0) + 1;
    }
    this.telemetry.relicsPicked[relicId] = (this.telemetry.relicsPicked[relicId] ?? 0) + 1;
  }

  private recordCurseApplied(curseId: CurseId): void {
    this.telemetry.cursesApplied[curseId] = (this.telemetry.cursesApplied[curseId] ?? 0) + 1;
  }

  public selectMapNode(nodeId: string): boolean {
    if (this.phase !== 'map' || !this.expeditionMap) return false;
    const reachable = getReachableNodeIds(this.expeditionMap);
    if (!reachable.includes(nodeId)) return false;

    const node = getNodeById(this.expeditionMap, nodeId);
    if (!node) return false;

    this.expeditionMap.currentNodeId = node.id;
    node.visited = true;
    this.stage = node.row + 1;
    const region = getRegionForRow(node.row);
    this.biomeIndex = region.id;
    this.regionName = region.name;
    this.endlessArcade = false;
    this.stageAdvancePendingTimer = 0;

    if (node.type === 'combat' || node.type === 'elite') {
      const rule = node.combatRule ?? 'standard';
      const isElite = node.type === 'elite';
      this.activeFloorEntry = {
        floor: this.stage,
        nodeType: node.type,
        combatRule: rule,
        enteredTick: this.tickCount,
        exitedTick: this.tickCount,
        cleared: false,
        diedHere: false,
      };
      if (rule === 'siege') {
        this.gameMode = 'siege';
        this.siegeWave = Math.max(1, Math.ceil(this.stage / 2));
        this.siegeWaveProgress = 0;
        this.siegeSpawnTimer = 3.0;
        this.encounterGoalCurrent = 0;
        this.encounterGoalTarget = isElite ? 22 : 16;
        this.loadSiegeEncounter(node.title, isElite);
      } else if (rule === 'tetris') {
        this.gameMode = 'tetris';
        this.siegeWave = Math.max(1, Math.ceil(this.stage / 2));
        this.tetrisClearedCount = 0;
        this.tetrisSpawnTimer = 2.4;
        this.encounterGoalCurrent = 0;
        this.encounterGoalTarget = isElite ? 5 : 4;
        this.loadTetrisEncounter(node.title, isElite);
      } else {
        this.gameMode = 'expedition';
        this.encounterGoalCurrent = 0;
        this.encounterGoalTarget = 0;
        this.loadCombatEncounter(this.stage, node.type, node.encounterSeed, node.title);
      }
      this.phase = 'playing';
      this.emit({ type: 'focus_canvas' });
    } else if (node.type === 'boss') {
      this.activeFloorEntry = {
        floor: this.stage,
        nodeType: 'boss',
        combatRule: 'boss',
        enteredTick: this.tickCount,
        exitedTick: this.tickCount,
        cleared: false,
        diedHere: false,
      };
      this.gameMode = 'expedition';
      this.encounterGoalCurrent = 0;
      this.encounterGoalTarget = 0;
      this.loadCombatEncounter(this.stage, 'boss', node.encounterSeed, node.title);
      this.phase = 'playing';
      this.emit({ type: 'focus_canvas' });
    } else if (node.type === 'event') {
      if (this.activeRelics.includes('guild_seal')) {
        this.addGold(35);
      }
      this.activeEvent = pickRandomEvent(this.seenEventIds, this.rand);
      this.seenEventIds.push(this.activeEvent.id);
      this.phase = 'event';
    } else if (node.type === 'shop') {
      this.shopItems = generateShopInventory(
        this.activeRelics,
        this.activeAugments,
        this.modifiers.shopDiscount,
        this.rand
      );
      for (const item of this.shopItems) {
        if (item.kind === 'relic' && item.relicId) {
          this.telemetry.relicsOffered[item.relicId] = (this.telemetry.relicsOffered[item.relicId] ?? 0) + 1;
        } else if (item.kind === 'augment' && item.augmentId) {
          this.telemetry.augmentsOffered[item.augmentId] = (this.telemetry.augmentsOffered[item.augmentId] ?? 0) + 1;
        }
      }
      this.phase = 'shop';
    } else if (node.type === 'campfire') {
      this.campfireDone = false;
      this.phase = 'campfire';
    }

    this.emit({ type: 'sync_audio_mood' });
    this.emit({ type: 'persist_run' });
    this.emit({ type: 'hud_dirty', force: true });
    return true;
  }

  public chooseEventOption(choiceId: string): boolean {
    if (this.phase !== 'event' || !this.activeEvent || this.activeEvent.resolvedText) return false;
    this.emit({ type: 'audio', cue: 'powerup' });

    const res = resolveEventChoice(
      this.activeEvent.id,
      choiceId,
      this.activeRelics,
      this.activeAugments,
      this.rand
    );

    if (res.hpDelta !== 0) {
      this.lives = clamp(this.lives + res.hpDelta, 1, this.maxLives);
    }
    if (res.goldDelta !== 0) {
      this.gold = Math.max(0, this.gold + res.goldDelta);
    }
    if (res.shardsDelta > 0) {
      this.shardsEarned += res.shardsDelta;
    }
    if (res.forgeDamageDelta > 0) {
      this.forgeBonusDamage += res.forgeDamageDelta;
    }
    if (res.grantedRelicId && !this.activeRelics.includes(res.grantedRelicId)) {
      this.activeRelics = [...this.activeRelics, res.grantedRelicId];
      this.recordRelicAcquired(res.grantedRelicId, true);
    }
    if (res.grantedAugmentId) {
      this.activeAugments = {
        ...this.activeAugments,
        [res.grantedAugmentId]: (this.activeAugments[res.grantedAugmentId] ?? 0) + 1,
      };
      this.telemetry.augmentsOffered[res.grantedAugmentId] =
        (this.telemetry.augmentsOffered[res.grantedAugmentId] ?? 0) + 1;
      this.recordAugmentPicked(res.grantedAugmentId);
    }
    if (res.cleanseCurse) {
      this.cleanseOneCurse();
    }

    this.recomputeModifiers();
    this.activeEvent = {
      ...this.activeEvent,
      resolvedText: res.message,
    };
    this.emit({ type: 'persist_run' });
    this.emit({ type: 'hud_dirty', force: true });
    return true;
  }

  public finishEvent(): boolean {
    if (this.phase !== 'event') return false;
    this.completeCurrentMapNode();
    this.activeEvent = null;
    this.phase = 'map';
    this.emit({ type: 'sync_audio_mood' });
    this.emit({ type: 'persist_run' });
    this.emit({ type: 'hud_dirty', force: true });
    return true;
  }

  public buyShopItem(itemId: string): boolean {
    if (this.phase !== 'shop') return false;
    const item = this.shopItems.find((i) => i.id === itemId);
    if (!item || item.sold || this.gold < item.price) return false;
    if (item.kind === 'cleanse' && this.activeCurses.length === 0) return false;

    this.emit({ type: 'audio', cue: 'powerup' });
    this.gold -= item.price;
    item.sold = true;

    if (item.kind === 'relic' && item.relicId && !this.activeRelics.includes(item.relicId)) {
      this.activeRelics = [...this.activeRelics, item.relicId];
      this.recordRelicAcquired(item.relicId, false);
    } else if (item.kind === 'augment' && item.augmentId) {
      this.activeAugments = {
        ...this.activeAugments,
        [item.augmentId]: (this.activeAugments[item.augmentId] ?? 0) + 1,
      };
      this.recordAugmentPicked(item.augmentId);
    } else if (item.kind === 'heal') {
      this.lives = Math.min(this.maxLives, this.lives + 2);
    } else if (item.kind === 'forge') {
      this.forgeBonusDamage += 1;
    } else if (item.kind === 'cleanse') {
      this.cleanseOneCurse();
    }

    this.recomputeModifiers();
    this.shopItems = [...this.shopItems];
    this.emit({ type: 'persist_run' });
    this.emit({ type: 'hud_dirty', force: true });
    return true;
  }

  public leaveShop(): boolean {
    if (this.phase !== 'shop') return false;
    this.completeCurrentMapNode();
    this.shopItems = [];
    this.phase = 'map';
    this.emit({ type: 'sync_audio_mood' });
    this.emit({ type: 'persist_run' });
    this.emit({ type: 'hud_dirty', force: true });
    return true;
  }

  public chooseCampfireAction(action: 'rest' | 'forge' | 'meditate' | 'cleanse'): boolean {
    if (this.phase !== 'campfire' || this.campfireDone) return false;
    this.emit({ type: 'audio', cue: 'powerup' });

    if (action === 'rest') {
      this.lives = Math.min(this.maxLives, this.lives + 2);
      this.campfireDone = true;
      this.emit({ type: 'persist_run' });
      this.emit({ type: 'hud_dirty', force: true });
      return true;
    }

    if (action === 'forge') {
      this.forgeBonusDamage += 1;
      this.recomputeModifiers();
      this.campfireDone = true;
      this.emit({ type: 'persist_run' });
      this.emit({ type: 'hud_dirty', force: true });
      return true;
    }

    if (action === 'cleanse') {
      if (this.activeCurses.length === 0) return false;
      this.cleanseOneCurse();
      this.campfireDone = true;
      this.emit({ type: 'persist_run' });
      this.emit({ type: 'hud_dirty', force: true });
      return true;
    }

    this.campfireDone = true;
    const choices = rollAugmentChoices(this.activeAugments, 3, this.rand);
    if (choices.length > 0) {
      this.draftChoices = choices;
      this.recordAugmentOffered(choices);
      this.phase = 'draft';
      this.emit({ type: 'sync_audio_mood' });
    }
    this.emit({ type: 'persist_run' });
    this.emit({ type: 'hud_dirty', force: true });
    return true;
  }

  public leaveCampfire(): boolean {
    if (this.phase !== 'campfire') return false;
    this.completeCurrentMapNode();
    this.phase = 'map';
    this.emit({ type: 'sync_audio_mood' });
    this.emit({ type: 'persist_run' });
    this.emit({ type: 'hud_dirty', force: true });
    return true;
  }

  public selectAugment(augmentId: AugmentId): boolean {
    if (this.phase !== 'draft') return false;
    this.emit({ type: 'audio', cue: 'powerup' });

    this.activeAugments = {
      ...this.activeAugments,
      [augmentId]: (this.activeAugments[augmentId] ?? 0) + 1,
    };
    this.recordAugmentPicked(augmentId);
    this.recomputeModifiers();

    if (augmentId === 'repair_core') {
      this.lives = Math.min(this.maxLives, this.lives + 1);
      this.addGold(40);
    }

    this.draftChoices = [];
    if (!this.endlessArcade) {
      this.completeCurrentMapNode();
      this.phase = 'map';
      this.emit({ type: 'persist_run' });
    } else {
      this.phase = 'playing';
    }
    this.emit({ type: 'sync_audio_mood' });
    this.emit({ type: 'hud_dirty', force: true });
    return true;
  }

  public openDraftForPreview(preferredIds?: AugmentId[]): void {
    let choices =
      preferredIds && preferredIds.length > 0
        ? preferredIds
            .map((id) => AUGMENT_MAP[id])
            .filter((aug): aug is RoguelikeAugment => Boolean(aug))
            .slice(0, 3)
        : [];
    if (choices.length < 3) {
      const rolled = rollAugmentChoices(this.activeAugments, 3, this.rand, true);
      for (const aug of rolled) {
        if (choices.length >= 3) break;
        if (!choices.some((c) => c.id === aug.id)) {
          choices.push(aug);
        }
      }
    }
    if (choices.length > 0) {
      this.draftChoices = choices;
      this.recordAugmentOffered(choices);
      this.phase = 'draft';
      this.resetInputTrackers();
      this.emit({ type: 'sync_audio_mood' });
      this.emit({ type: 'hud_dirty', force: true });
    }
  }

  public grantRelic(relicId: RelicId): void {
    if (this.activeRelics.includes(relicId)) return;
    this.activeRelics = [...this.activeRelics, relicId];
    this.recordRelicAcquired(relicId, true);
    this.recomputeModifiers();
    this.emit({ type: 'hud_dirty', force: true });
  }

  public grantAugment(augmentId: AugmentId): void {
    this.activeAugments = {
      ...this.activeAugments,
      [augmentId]: (this.activeAugments[augmentId] ?? 0) + 1,
    };
    this.recordAugmentPicked(augmentId);
    this.recomputeModifiers();
    this.emit({ type: 'hud_dirty', force: true });
  }

  public applyCurse(curseId: CurseId): void {
    if (this.activeCurses.includes(curseId)) return;
    this.activeCurses = [...this.activeCurses, curseId];
    this.recordCurseApplied(curseId);
    this.recomputeModifiers();
    this.emit({ type: 'hud_dirty', force: true });
  }

  public grantPowerUp(kind: PowerUpKind): void {
    this.applyPowerUp(kind, this.paddle.x, this.paddle.y);
  }

  public applyStatusDebuff(id: StatusEffectId, duration?: number): void {
    if (id === 'stunned') {
      this.paddle.stunTimer = Math.max(this.paddle.stunTimer, duration ?? 0.9);
      this.paddle.isCharging = false;
      this.paddle.chargeRatio = 0;
      this.chargeElapsed = 0;
      this.emit({ type: 'hud_dirty', force: true });
      return;
    }
    this.statusEffects = applyStatusEffect(this.statusEffects, id, duration);
    const def = STATUS_EFFECT_MAP[id];
    if (def) {
      this.emit({ type: 'particles', x: this.paddle.x, y: this.paddle.y, color: def.accent, count: 10, maxSpeed: 160 });
      this.showCallout(`${def.name} · ${def.effectSummary}！`);
    }
    this.emit({ type: 'hud_dirty', force: true });
  }

  public triggerInkSplatter(kind: InkSplatterKind, intensity = 0.8): void {
    this.inkSplatterSeq += 1;
    this.inkSplatterKind = kind;
    this.inkSplatterIntensity = Math.max(0.45, Math.min(1, intensity));
    this.emit({ type: 'hud_dirty', force: true });
  }

  public setTestRally(rallyCount: number, comboCount = 0): void {
    if (this.balls.length > 0) {
      this.balls[0].rallyCount = Math.max(0, Math.floor(rallyCount));
    }
    this.combo = Math.max(0, Math.floor(comboCount));
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.emit({ type: 'hud_dirty', force: true });
  }

  public setSelectedHero(heroId: HeroId): void {
    this.heroId = heroId;
    this.recomputeModifiers();
    this.emit({ type: 'hud_dirty', force: true });
  }

  public updateMetaState(meta: MetaState): void {
    this.metaState = meta;
    this.recomputeModifiers();
    this.emit({ type: 'hud_dirty', force: true });
  }

  public setBestScore(score: number): void {
    if (score > this.bestScore) {
      this.bestScore = score;
      this.emit({ type: 'hud_dirty', force: true });
    }
  }

  public pauseGame(): boolean {
    if (this.phase !== 'playing') return false;
    this.resetInputTrackers();
    this.phase = 'paused';
    this.emit({ type: 'sync_audio_mood' });
    this.emit({ type: 'hud_dirty', force: true });
    return true;
  }

  public resumeGame(): boolean {
    if (this.phase !== 'paused') return false;
    this.resetInputTrackers();
    this.phase = 'playing';
    this.emit({ type: 'sync_audio_mood' });
    this.emit({ type: 'hud_dirty', force: true });
    return true;
  }

  public skipTutorial(): void {
    if (!this.isTutorial) return;
    this.isTutorial = false;
    this.tutorialStep = 0;
    this.returnToTitle();
  }

  public returnToTitle(): void {
    this.resetInputTrackers();
    this.timeDilation = createTimeDilationState();
    this.phase = 'title';
    this.outcome = 'none';
    this.draftChoices = [];
    this.expeditionMap = null;
    this.emit({ type: 'sync_audio_mood' });
    this.emit({ type: 'hud_dirty', force: true });
  }

  public triggerParry(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.paddle.stunTimer > 0) return false;
    if (this.paddle.parryCooldown > 0) {
      if (this.paddle.parryCooldown <= 0.25) {
        this.parryBufferTimer = 0.14;
      }
      return false;
    }
    this.parryBufferTimer = 0;
    this.paddle.parryTimer = PARRY_DURATION;
    this.paddle.guardTimer = Math.max(this.paddle.guardTimer, this.modifiers.guardDurationBonus);
    this.paddle.blockActive = true;
    this.paddle.parryCooldown = PARRY_COOLDOWN * this.modifiers.parryCooldownScale;
    this.paddle.squashX = 1.12;
    this.paddle.squashY = 1.25;
    this.coachState = stepFirstRunCoach(this.coachState, { usedChargeOrParry: true });
    this.emit({ type: 'audio', cue: 'block' });
    this.emit({ type: 'particles', x: this.paddle.x, y: this.paddle.y - 12, color: '#e09f3e', count: 10, maxSpeed: 210 });
    this.emitVfx('slash', this.paddle.x, this.paddle.y - 10, '#e09f3e', 2.8);
    return true;
  }

  public triggerDash(preferredDirX?: number, preferredDirY?: number): boolean {
    if (this.phase !== 'playing') return false;
    if (this.paddle.stunTimer > 0) return false;
    if (this.paddle.dashCooldown > 0) {
      if (this.paddle.dashCooldown <= 0.25) {
        this.dashBufferTimer = 0.14;
      }
      return false;
    }
    this.dashBufferTimer = 0;
    let dirX = preferredDirX ?? 0;
    let dirY = preferredDirY ?? 0;
    if (dirX === 0 && dirY === 0) {
      dirX = this.lastMoveDir;
      dirY = this.lastMoveDirY;
    }
    const mag = Math.hypot(dirX, dirY) || 1;
    dirX /= mag;
    dirY /= mag;

    this.paddle.dashDir = dirX;
    this.paddle.dashDirY = dirY;
    this.paddle.facingAngle = Math.atan2(dirX, -dirY) * 0.45;
    this.paddle.dashTimer = DASH_DURATION;
    this.paddle.dashCooldown = DASH_COOLDOWN * this.modifiers.dashCooldownScale;
    this.paddle.invulnTimer = DASH_DURATION + 0.09;
    this.paddle.squashX = 1.18;
    this.paddle.squashY = 0.84;
    this.emit({ type: 'audio', cue: 'sword_wave', x: this.paddle.x });
    this.emit({ type: 'particles', x: this.paddle.x, y: this.paddle.y, color: '#5b9bd5', count: 10, maxSpeed: 220 });
    const dashAngle = Math.atan2(dirX, -dirY);
    this.emitVfx('dash', this.paddle.x, this.paddle.y, '#5b9bd5', 1.0, dashAngle);
    return true;
  }

  private cleanseOneCurse(): void {
    if (this.activeCurses.length === 0) return;
    const removed = this.activeCurses[0];
    this.activeCurses = this.activeCurses.slice(1);
    this.recomputeModifiers();
    const def = CURSE_MAP[removed];
    if (def) {
      this.showCallout(`诅咒净化 · 【${def.name}】已驱散！`);
    }
  }

  private completeCurrentMapNode(): void {
    if (!this.expeditionMap || !this.expeditionMap.currentNodeId) return;
    if (!this.expeditionMap.completedNodeIds.includes(this.expeditionMap.currentNodeId)) {
      this.expeditionMap.completedNodeIds = [
        ...this.expeditionMap.completedNodeIds,
        this.expeditionMap.currentNodeId,
      ];
    }
  }

  private assignBrickSpawnTimers(bricks: Brick[]): void {
    bricks.forEach((b, idx) => {
      b.spawnTimer = 0.22 + (idx % 10) * 0.015;
    });
  }

  private loadCombatEncounter(
    stageNum: number,
    nodeType: MapNode['type'],
    seed: number,
    nodeTitle?: string
  ): void {
    this.stage = stageNum;
    this.momentum = 0;
    this.momentumHoldTimer = 0;
    const layout = createEncounterLayout(stageNum, this.nextId, nodeType, seed, this.calamityLevel, this.rand);
    this.bricks = layout.bricks;
    this.assignBrickSpawnTimers(this.bricks);
    this.enemies = layout.enemies;
    this.boss = layout.boss;
    this.powerUps = [];
    this.lasers = [];
    this.enemyProjectiles = [];
    this.statusEffects = [];
    this.counterStrikeBonus = 0;

    this.paddle.baseWidth = Math.round(PADDLE_BASE_WIDTH * this.modifiers.paddleWidthScale);
    this.paddle.width = this.paddle.baseWidth;
    this.paddle.x = ARENA_WIDTH / 2;
    this.paddle.y = PADDLE_Y;
    this.paddle.vx = 0;
    this.paddle.vy = 0;
    this.paddle.dashDir = 1;
    this.paddle.dashDirY = 0;
    this.paddle.swingComboStep = 0;
    this.paddle.facingAngle = 0;
    this.aimX = ARENA_WIDTH / 2;
    this.aimY = 360;
    this.paddle.aimX = this.aimX;
    this.paddle.aimY = this.aimY;
    this.paddle.stunTimer = 0;
    this.paddle.parryTimer = 0;
    this.paddle.guardTimer = 0;
    this.paddle.blockActive = false;
    this.paddle.attackCooldown = 0;
    this.paddle.swingTimer = 0;
    this.paddle.dashTimer = 0;
    this.paddle.isCharging = false;
    this.paddle.chargeRatio = 0;
    this.paddle.lockedChargeRatio = 0;
    this.paddle.momentumTier = 0;
    this.chargeElapsed = 0;
    this.paddle.shieldTimer = Math.max(this.paddle.shieldTimer, this.modifiers.stageShieldSeconds);

    const ballCount = 1 + this.modifiers.extraStageBalls;
    this.balls = [];
    for (let i = 0; i < ballCount; i++) {
      this.balls.push(this.createBall(true, i));
    }

    const isEn = this.language === 'en';
    if (this.boss) {
      const regionChronicle = getRegionChronicleByStage(stageNum, this.language);
      this.stageBannerText = isEn
        ? `Citadel Boss · ${regionChronicle.bossName}`
        : `终极领主战 · ${this.boss.name}`;
      this.showCallout(`${regionChronicle.bossName}: ${regionChronicle.bossTaunt}`, 3.2);
      this.emit({ type: 'audio', cue: 'boss_telegraph' });
    } else if (nodeType === 'elite') {
      this.stageBannerText = isEn
        ? `Elite Guard · ${nodeTitle ?? 'Citadel Bastion'}`
        : `精英守卫战 · ${nodeTitle ?? '秘境堡垒'}`;
      this.emit({ type: 'audio', cue: 'boss_telegraph' });
    } else {
      this.stageBannerText = isEn
        ? nodeTitle ? `${nodeTitle} · Floor ${stageNum}` : `Floor ${stageNum} · Prism Siege`
        : nodeTitle ? `${nodeTitle} · 第 ${stageNum} 层` : `第 ${stageNum} 层破阵`;
    }
    this.stageBannerTimer = 2.0;
  }

  private resetPaddleForArcadeMode(): void {
    this.powerUps = [];
    this.lasers = [];
    this.enemyProjectiles = [];
    this.enemies = [];
    this.boss = null;
    this.statusEffects = [];
    this.counterStrikeBonus = 0;
    this.momentum = 0;
    this.momentumHoldTimer = 0;

    this.paddle.baseWidth = Math.round(PADDLE_BASE_WIDTH * this.modifiers.paddleWidthScale);
    this.paddle.width = this.paddle.baseWidth;
    this.paddle.x = ARENA_WIDTH / 2;
    this.paddle.y = PADDLE_Y;
    this.paddle.vx = 0;
    this.paddle.vy = 0;
    this.paddle.dashDir = 1;
    this.paddle.dashDirY = 0;
    this.paddle.swingComboStep = 0;
    this.paddle.facingAngle = 0;
    this.aimX = ARENA_WIDTH / 2;
    this.aimY = 360;
    this.paddle.aimX = this.aimX;
    this.paddle.aimY = this.aimY;
    this.paddle.stunTimer = 0;
    this.paddle.parryTimer = 0;
    this.paddle.guardTimer = 0;
    this.paddle.blockActive = false;
    this.paddle.attackCooldown = 0;
    this.paddle.swingTimer = 0;
    this.paddle.dashTimer = 0;
    this.paddle.isCharging = false;
    this.paddle.chargeRatio = 0;
    this.paddle.lockedChargeRatio = 0;
    this.paddle.momentumTier = 0;
    this.chargeElapsed = 0;
    this.paddle.shieldTimer = Math.max(this.paddle.shieldTimer, this.modifiers.stageShieldSeconds);

    const ballCount = 1 + this.modifiers.extraStageBalls;
    this.balls = [];
    for (let i = 0; i < ballCount; i++) {
      this.balls.push(this.createBall(true, i));
    }
  }

  private loadSiegeEncounter(nodeTitle?: string, isElite = false): void {
    this.bricks = isElite
      ? createEliteSiegeInitialBricks(this.siegeWave, this.nextId, this.rand)
      : createSiegeInitialBricks(this.siegeWave, this.nextId, this.rand);
    this.assignBrickSpawnTimers(this.bricks);
    this.resetPaddleForArcadeMode();
    const isEn = this.language === 'en';
    if (isElite) {
      this.enemies.push(
        createEliteChampion(
          'turret',
          ARENA_WIDTH * 0.5,
          ARENA_TOP_RAIL + 54,
          this.stage,
          this.nextId,
          isEn ? 'Molten Cannon Warden' : '熔核魔炮统领',
          this.rand
        )
      );
      this.stageBannerText = isEn
        ? `Elite Siege · ${nodeTitle ?? 'Molten Rampart'}`
        : `精英压境 · ${nodeTitle ?? '熔核围城'}`;
    } else {
      this.stageBannerText = isEn
        ? nodeTitle ? `${nodeTitle} · Hold the Line` : 'Siege · Hold the Crimson Line'
        : nodeTitle ? `${nodeTitle} · 触线即死` : '绝境压境 · 触线即死';
    }
    this.stageBannerTimer = 2.0;
    this.emit({ type: 'audio', cue: 'boss_telegraph' });
  }

  private loadTetrisEncounter(nodeTitle?: string, isElite = false): void {
    const leftPiece = spawnSingleRandomTetromino(ARENA_TOP_RAIL + 32, this.siegeWave, this.nextId, this.rand, [0, 5]);
    const rightPiece = spawnSingleRandomTetromino(ARENA_TOP_RAIL + 32, this.siegeWave, this.nextId, this.rand, [6, 11]);
    this.bricks = [...leftPiece.bricks, ...rightPiece.bricks];
    this.assignBrickSpawnTimers(this.bricks);
    this.resetPaddleForArcadeMode();
    const isEn = this.language === 'en';
    if (isElite) {
      this.enemies.push(
        createEliteChampion(
          'obelisk',
          ARENA_WIDTH * 0.5,
          ARENA_TOP_RAIL + 54,
          this.stage,
          this.nextId,
          isEn ? 'Scourge Lich Commander' : '天谴巫妖督军',
          this.rand
        )
      );
      this.stageBannerText = isEn
        ? `Elite Blockfall · ${nodeTitle ?? 'Scourge Matrix'}`
        : `精英降临 · ${nodeTitle ?? '天谴矩阵'}`;
    } else {
      this.stageBannerText = isEn
        ? nodeTitle ? `${nodeTitle} · Full Clears Push Back` : 'Blockfall · Clear Formations'
        : nodeTitle ? `${nodeTitle} · 全消推退` : '方块降临 · 全消抗压';
    }
    this.stageBannerTimer = 2.0;
    this.emit({ type: 'audio', cue: 'boss_telegraph' });
  }

  private loadTutorialStep(step: number): void {
    this.tutorialStep = step;
    this.momentum = 0;
    this.momentumHoldTimer = 0;
    const layout = createTutorialLayout(step, this.nextId, this.rand);
    this.bricks = layout.bricks;
    this.assignBrickSpawnTimers(this.bricks);
    this.enemies = layout.enemies;
    this.boss = null;
    this.enemyProjectiles = [];
    this.powerUps = [];
    this.lasers = [];
    this.paddle.x = ARENA_WIDTH / 2;
    this.paddle.y = PADDLE_Y;
    this.paddle.vx = 0;
    this.paddle.vy = 0;
    this.paddle.swingComboStep = 0;
    this.paddle.facingAngle = 0;
    this.aimX = ARENA_WIDTH / 2;
    this.aimY = 360;
    this.paddle.aimX = this.aimX;
    this.paddle.aimY = this.aimY;
    this.paddle.stunTimer = 0;
    this.paddle.isCharging = false;
    this.paddle.chargeRatio = 0;
    this.chargeElapsed = 0;
    this.balls = [this.createBall(true, 0)];

    const isEn = this.language === 'en';
    if (step === 1) {
      this.tutorialLabel = isEn
        ? 'Step 1/4: WASD to move, Mouse to aim, LMB/Space to launch'
        : '步骤 1/4：WASD 自由走位，鼠标瞄准，左键/空格发球';
      this.stageBannerText = isEn ? 'Training · Move & Launch' : '演武 · 自由走位与发球';
    } else if (step === 2) {
      this.tutorialLabel = isEn
        ? 'Step 2/4: Press LMB/Space as the orb returns to shatter 3 blocks'
        : '步骤 2/4：光球落回时点击左键/空格，挥剑击碎 3 块石阵';
      this.stageBannerText = isEn ? 'Training · Active Strike' : '演武 · 挥剑接球';
    } else if (step === 3) {
      this.tutorialLabel = isEn
        ? 'Step 3/4: Hold LMB/Space to charge a heavy armor-piercing strike!'
        : '步骤 3/4：长按左键/空格蓄力，重击破甲！';
      this.stageBannerText = isEn ? 'Training · Charged Break' : '演武 · 蓄力破甲';
    } else {
      this.tutorialLabel = isEn
        ? 'Step 4/4: Press RMB/Shift to parry or strike down the gargoyle'
        : '步骤 4/4：按右键/Shift 盾反或挥剑击败石像鬼';
      this.stageBannerText = isEn ? 'Training · Parry Counter' : '演武 · 盾反破敌';
    }
    this.stageBannerTimer = 2.0;
    this.emit({ type: 'audio', cue: 'powerup' });
  }

  private emitVfx(
    kind: VfxEvent['kind'],
    x: number,
    y: number,
    color: string,
    scale?: number,
    angle?: number
  ): void {
    this.emit({ type: 'vfx', event: { kind, x, y, color, scale, angle } });
  }

  private recordBallTrail(ball: Ball): void {
    if (this.headless) return;
    ball.trail.unshift({ x: ball.x, y: ball.y });
    if (ball.trail.length > 14) {
      ball.trail.length = 14;
    }
  }

  /**
   * Advances simulation by exactly one fixed timestep (FIXED_DT = 1/60s).
   * Deterministic across Node headless simulation and browser WebGL engine.
   */
  public stepFixed(input: SimInputState): void {
    if (this.phase !== 'playing') return;

    const dt = FIXED_DT;
    this.tickCount += 1;
    this.simTime = this.tickCount * FIXED_DT;

    this.aimX = clamp(input.aimX, ARENA_WALL_MARGIN + 8, ARENA_WIDTH - ARENA_WALL_MARGIN - 8);
    this.aimY = clamp(input.aimY, ARENA_TOP_RAIL + 8, ARENA_HEIGHT - 12);
    this.paddle.aimX = this.aimX;
    this.paddle.aimY = this.aimY;

    if (this.stageBannerTimer > 0) {
      this.stageBannerTimer = Math.max(0, this.stageBannerTimer - dt);
    }
    if (this.actionCalloutTimer > 0) {
      this.actionCalloutTimer = Math.max(0, this.actionCalloutTimer - dt);
    }

    if (this.gameOverDelayTimer > 0) {
      this.gameOverDelayTimer -= dt;
      if (this.gameOverDelayTimer <= 0) {
        this.closeFloorEntry(false, true);
        this.emit({ type: 'clear_active_run' });
        this.phase = 'gameover';
        this.outcome = 'defeat';
        const rankSummary = computeRunRankAndBonus(this.score, this.stage, 'defeat');
        this.runRank = rankSummary.rank;
        this.scoreBonusShards = this.isTutorial ? 0 : rankSummary.scoreBonusShards;
        this.shardsEarned += this.scoreBonusShards;
        this.emit({
          type: 'run_end',
          shardsEarned: this.shardsEarned,
          stage: this.stage,
          bossesDefeated: this.bossesDefeated,
        });
        this.emit({ type: 'sync_audio_mood' });
        this.emit({ type: 'hud_dirty', force: true });
      }
      return;
    }

    this.paddle.hitFlash = Math.max(0, this.paddle.hitFlash - dt);
    this.paddle.squashX += (1 - this.paddle.squashX) * Math.min(1, dt * 16);
    this.paddle.squashY += (1 - this.paddle.squashY) * Math.min(1, dt * 16);
    for (const ball of this.balls) {
      if (ball.squash && ball.squash > 0) {
        ball.squash = Math.max(0, ball.squash - dt * 6.5);
      }
    }
    for (const b of this.bricks) {
      b.hitFlash = Math.max(0, b.hitFlash - dt);
      if (b.jolt && b.jolt > 0) b.jolt = Math.max(0, b.jolt - dt * 7.5);
      if (b.spawnTimer && b.spawnTimer > 0) b.spawnTimer = Math.max(0, b.spawnTimer - dt);
    }
    for (const e of this.enemies) {
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.jolt && e.jolt > 0) e.jolt = Math.max(0, e.jolt - dt * 7.0);
      if (e.recoilTimer && e.recoilTimer > 0) e.recoilTimer = Math.max(0, e.recoilTimer - dt);
    }
    if (this.boss) this.boss.hitFlash = Math.max(0, this.boss.hitFlash - dt);

    const dilation = stepTimeDilation(this.timeDilation, dt);
    this.timeDilation = dilation.nextState;
    if (dilation.inHitstop) {
      return;
    }
    const simDt = dilation.simDt;

    this.unswungCueCooldown = Math.max(0, this.unswungCueCooldown - simDt);
    this.parryBufferTimer = Math.max(0, this.parryBufferTimer - simDt);
    this.dashBufferTimer = Math.max(0, this.dashBufferTimer - simDt);
    this.paddle.laserTimer = Math.max(0, this.paddle.laserTimer - simDt);
    this.paddle.laserCooldown = Math.max(0, this.paddle.laserCooldown - simDt);
    this.paddle.attackCooldown = Math.max(0, this.paddle.attackCooldown - simDt);
    this.paddle.swingTimer = Math.max(0, this.paddle.swingTimer - simDt);
    this.paddle.wideTimer = Math.max(0, this.paddle.wideTimer - simDt);
    this.paddle.shieldTimer = Math.max(0, this.paddle.shieldTimer - simDt);
    this.paddle.stunTimer = Math.max(0, this.paddle.stunTimer - simDt);
    this.paddle.parryTimer = Math.max(0, this.paddle.parryTimer - simDt);
    this.paddle.parryCooldown = Math.max(0, this.paddle.parryCooldown - simDt);
    this.paddle.guardTimer = Math.max(0, this.paddle.guardTimer - simDt);
    this.paddle.dashTimer = Math.max(0, this.paddle.dashTimer - simDt);
    this.paddle.dashCooldown = Math.max(0, this.paddle.dashCooldown - simDt);
    this.paddle.invulnTimer = Math.max(0, this.paddle.invulnTimer - simDt);

    if (input.parryJustPressed) {
      this.triggerParry();
    } else if (this.parryBufferTimer > 0 && this.paddle.parryCooldown <= 0 && this.paddle.stunTimer <= 0) {
      this.triggerParry();
    }

    if (input.dashJustPressed) {
      const dx = input.dashDirX ?? (Math.abs(input.moveX) > 0.15 ? input.moveX : undefined);
      const dy = input.dashDirY ?? (Math.abs(input.moveY) > 0.15 ? input.moveY : undefined);
      this.triggerDash(dx, dy);
    } else if (this.dashBufferTimer > 0 && this.paddle.dashCooldown <= 0 && this.paddle.stunTimer <= 0) {
      this.triggerDash();
    }

    if (this.statusEffects.length > 0) {
      const stepped = stepStatusEffects(this.statusEffects, simDt);
      this.statusEffects = stepped.next;

      if (stepped.burnTicks > 0 && !this.isTutorial && this.paddle.shieldTimer <= 0 && this.paddle.invulnTimer <= 0) {
        for (let bt = 0; bt < stepped.burnTicks; bt++) {
          this.triggerBurnTickDamage();
        }
      }
    }

    this.paddle.blockActive =
      this.paddle.stunTimer <= 0 &&
      (this.paddle.parryTimer > 0 || this.paddle.guardTimer > 0 || input.parryHeld);

    const targetWidth = getEffectivePaddleWidth(this.paddle);
    this.paddle.width += (targetWidth - this.paddle.width) * Math.min(1, simDt * 14);

    const decayedMomentum = decayMomentum(this.momentum, simDt, this.momentumHoldTimer);
    this.momentum = decayedMomentum.nextMomentum;
    this.momentumHoldTimer = decayedMomentum.nextHoldTimer;
    const momentumMeta = getMomentumTier(this.momentum);
    this.paddle.momentumTier = momentumMeta.tier;

    const prevPaddleX = this.paddle.x;
    const prevPaddleY = this.paddle.y;
    const statusMoveMult = computeStatusMoveMultiplier(this.statusEffects);
    const sensitivity = input.paddleSensitivity ?? 1;
    const moveScale =
      this.modifiers.moveSpeedScale *
      statusMoveMult *
      sensitivity *
      momentumMeta.speedBonus *
      (this.paddle.blockActive && this.paddle.parryTimer <= 0 ? 0.62 : 1) *
      (this.paddle.isCharging ? 0.72 : 1);

    const moveBounds = computeMovementBounds(this.paddle.width, this.modifiers);
    const rawX = clamp(input.moveX, -1, 1);
    const rawY = clamp(input.moveY, -1, 1);
    const rawMag = Math.hypot(rawX, rawY);

    if (this.paddle.dashTimer > 0) {
      this.paddle.x += this.paddle.dashDir * DASH_SPEED * simDt;
      this.paddle.y += (this.paddle.dashDirY ?? 0) * DASH_SPEED * 0.85 * simDt;
      this.emit({ type: 'particles', x: this.paddle.x, y: this.paddle.y, color: '#5b9bd5', count: 1, maxSpeed: 90 });
    } else if (rawMag > 0.04) {
      const clampedMag = Math.min(1, rawMag);
      const nx = (rawX / rawMag) * clampedMag;
      const ny = (rawY / rawMag) * clampedMag;
      if (Math.abs(rawX) > 0.1) this.lastMoveDir = Math.sign(rawX);
      if (Math.abs(rawY) > 0.1) this.lastMoveDirY = Math.sign(rawY);
      this.paddle.x += nx * PADDLE_KEY_SPEED * moveScale * simDt;
      this.paddle.y += ny * PADDLE_KEY_Y_SPEED * moveScale * simDt;
    }
    clampPaddlePosition(this.paddle, moveBounds);
    this.paddle.vx = (this.paddle.x - prevPaddleX) / Math.max(0.0001, simDt);
    this.paddle.vy = (this.paddle.y - prevPaddleY) / Math.max(0.0001, simDt);

    const aimDx = this.aimX - this.paddle.x;
    const aimDy = this.aimY - this.paddle.y;
    const targetFacing = Math.hypot(aimDx, aimDy) > 4 ? Math.atan2(-aimDx, -aimDy) : 0;
    const prevFacing = this.paddle.facingAngle ?? 0;
    let facingDiff = targetFacing - prevFacing;
    while (facingDiff > Math.PI) facingDiff -= Math.PI * 2;
    while (facingDiff < -Math.PI) facingDiff += Math.PI * 2;
    this.paddle.facingAngle = prevFacing + facingDiff * Math.min(1, simDt * 18);

    const movedFrameDist = Math.hypot(this.paddle.x - prevPaddleX, this.paddle.y - prevPaddleY);
    if (this.coachState.active && movedFrameDist > 0.25) {
      this.coachState = stepFirstRunCoach(this.coachState, { movedDist: movedFrameDist });
    }
    if (this.isTutorial && this.tutorialStep === 1) {
      this.tutorialMoveAccum += movedFrameDist;
    }

    let launchedNow = false;
    if (input.attackJustPressed) {
      for (const ball of this.balls) {
        if (ball.stuckToPaddle) {
          ball.stuckToPaddle = false;
          const aim = computeAimDirection(this.paddle.x + ball.paddleOffset, ball.y, this.aimX, this.aimY);
          ball.vx = aim.dirX * ball.speed;
          ball.vy = aim.dirY * ball.speed;
          this.paddle.swingTimer = SWING_WINDOW_DURATION + this.modifiers.swingWindowBonus;
          this.swingComboStep = (this.swingComboStep + 1) % 3;
          this.paddle.swingComboStep = this.swingComboStep;
          this.paddle.lockedChargeRatio = 0;
          this.emit({ type: 'audio', cue: 'paddle_hit', rallyCount: 0, charged: false, x: ball.x });
          launchedNow = true;
        }
      }
      if (launchedNow) {
        this.suppressChargeUntilRelease = true;
      }
    }

    if (!launchedNow && input.attackJustPressed) {
      this.swingComboStep = (this.swingComboStep + 1) % 3;
      this.paddle.swingComboStep = this.swingComboStep;
      this.paddle.swingTimer = Math.max(
        this.paddle.swingTimer,
        SWING_WINDOW_DURATION + this.modifiers.swingWindowBonus
      );
      this.paddle.lockedChargeRatio = 0;
      this.chargeElapsed = simDt * this.modifiers.chargeSpeedScale * momentumMeta.chargeBonus;
      this.paddle.isCharging = true;
      this.paddle.chargeRatio = clamp(this.chargeElapsed / CHARGE_MAX_TIME, 0, 1);

      if (this.paddle.dashTimer > 0) {
        this.paddle.y = clamp(this.paddle.y - 24, moveBounds.minY, moveBounds.maxY);
        this.performMeleeCleave(2, 130);
      } else {
        this.performMeleeCleave(1, 108);
      }

      if (this.paddle.laserTimer > 0 && this.paddle.laserCooldown <= 0) {
        this.fireLasers();
      } else {
        this.emit({ type: 'audio', cue: 'sword_wave', x: this.paddle.x });
        this.emitVfx('slash', this.paddle.x, this.paddle.y - 10, '#e09f3e', 2.0);
      }
    } else if (!launchedNow && input.attackDown) {
      if (
        this.paddle.laserTimer > 0 &&
        this.paddle.laserCooldown <= 0 &&
        !this.balls.some((b) => b.stuckToPaddle)
      ) {
        this.fireLasers();
      }
      if (!this.suppressChargeUntilRelease && !this.balls.some((b) => b.stuckToPaddle)) {
        this.paddle.isCharging = true;
        this.chargeElapsed += simDt * this.modifiers.chargeSpeedScale * momentumMeta.chargeBonus;
        this.paddle.chargeRatio = clamp(this.chargeElapsed / CHARGE_MAX_TIME, 0, 1);
      }
    }

    if (input.attackJustReleased) {
      this.suppressChargeUntilRelease = false;
      if (this.paddle.isCharging) {
        if (this.paddle.chargeRatio >= CHARGE_RELEASE_THRESHOLD) {
          this.swingComboStep = (this.swingComboStep + 1) % 3;
          this.paddle.swingComboStep = this.swingComboStep;
          this.paddle.swingTimer = Math.max(
            this.paddle.swingTimer,
            SWING_WINDOW_DURATION + 0.08 + this.modifiers.swingWindowBonus
          );
          this.paddle.lockedChargeRatio = this.paddle.chargeRatio;
          this.coachState = stepFirstRunCoach(this.coachState, { usedChargeOrParry: true });
          this.performMeleeCleave(2 + Math.round(this.paddle.chargeRatio * 2), 145);
          this.emit({ type: 'audio', cue: 'sword_wave', x: this.paddle.x });
          this.emitVfx(
            'slash',
            this.paddle.x,
            this.paddle.y - 12,
            this.paddle.chargeRatio >= 0.75 ? '#fde047' : '#d8a557',
            2.9
          );
          if (this.heroId === 'arcanist' && this.paddle.lockedChargeRatio >= 0.75) {
            this.fireArcaneVolley();
          }
        }
        this.paddle.isCharging = false;
        this.paddle.chargeRatio = 0;
        this.chargeElapsed = 0;
      }
    }

    for (let i = this.bricks.length - 1; i >= 0; i--) {
      const b = this.bricks[i];
      if (b.dying) {
        b.deathTimer -= simDt;
        if (b.deathTimer <= 0) this.bricks.splice(i, 1);
        continue;
      }
      if (b.vx !== 0) {
        b.x += b.vx * simDt;
        if (b.x < b.minX) {
          b.x = b.minX;
          b.vx = Math.abs(b.vx);
        } else if (b.x > b.maxX) {
          b.x = b.maxX;
          b.vx = -Math.abs(b.vx);
        }
      }
    }

    this.stepBalls(simDt);
    this.stepLasers(simDt);
    this.stepPowerUps(simDt);
    this.stepEnemies(simDt);

    if (this.boss && this.boss.active) {
      this.stepBoss(simDt);
    }
    this.stepEnemyProjectiles(simDt);

    if ((this.gameMode === 'siege' || this.gameMode === 'tetris') && this.stageAdvancePendingTimer <= 0) {
      this.stepSiegeOrTetrisDescent(simDt);
    }

    if (this.stageAdvancePendingTimer > 0) {
      this.stageAdvancePendingTimer -= dt;
      if (this.stageAdvancePendingTimer <= 0) {
        if (this.isTutorial) {
          if (this.tutorialStep < 4) {
            this.loadTutorialStep(this.tutorialStep + 1);
            this.emit({ type: 'hud_dirty', force: true });
          } else {
            this.isTutorial = false;
            this.phase = 'victory';
            this.outcome = 'victory';
            this.runRank = 'S';
            this.scoreBonusShards = 0;
            this.shardsEarned = 40;
            this.emit({
              type: 'run_end',
              shardsEarned: this.shardsEarned,
              stage: 1,
              bossesDefeated: 0,
            });
            this.resetInputTrackers();
            this.emit({ type: 'sync_audio_mood' });
            this.emit({ type: 'hud_dirty', force: true });
          }
          return;
        }

        this.closeFloorEntry(true, false);
        const currentNode = getNodeById(this.expeditionMap, this.expeditionMap?.currentNodeId ?? null);
        if (this.boss || currentNode?.type === 'boss') {
          this.completeCurrentMapNode();
          this.emit({ type: 'clear_active_run' });
          this.phase = 'victory';
          this.outcome = 'victory';
          const rankSummary = computeRunRankAndBonus(this.score, this.stage, 'victory');
          this.runRank = rankSummary.rank;
          this.scoreBonusShards = rankSummary.scoreBonusShards;
          this.shardsEarned += this.scoreBonusShards;
          this.emit({
            type: 'run_end',
            shardsEarned: this.shardsEarned,
            stage: this.stage,
            bossesDefeated: this.bossesDefeated,
          });
          this.resetInputTrackers();
          this.emit({ type: 'sync_audio_mood' });
          this.emit({ type: 'hud_dirty', force: true });
          return;
        }

        const boostRarity = currentNode?.type === 'elite';
        const choices = rollAugmentChoices(this.activeAugments, 3, this.rand, boostRarity);
        if (choices.length > 0) {
          this.draftChoices = choices;
          this.recordAugmentOffered(choices);
          this.phase = 'draft';
          this.resetInputTrackers();
          this.emit({ type: 'sync_audio_mood' });
          this.emit({ type: 'persist_run' });
          this.emit({ type: 'hud_dirty', force: true });
        } else {
          this.completeCurrentMapNode();
          this.phase = 'map';
          this.emit({ type: 'sync_audio_mood' });
          this.emit({ type: 'persist_run' });
          this.emit({ type: 'hud_dirty', force: true });
        }
      }
      return;
    }

    let stageCleared = false;
    if (this.isTutorial) {
      if (this.tutorialStep === 1) {
        const ballLaunched = this.balls.some((b) => !b.stuckToPaddle);
        stageCleared = this.tutorialMoveAccum >= 60 && ballLaunched;
      } else if (this.tutorialStep === 2 || this.tutorialStep === 3) {
        stageCleared = countRemainingClearableBricks(this.bricks) === 0;
      } else {
        stageCleared = this.enemies.every((e) => e.dying) && this.enemies.length === 0;
      }
    } else if (this.gameMode === 'expedition') {
      const activeMonstersLeft = this.enemies.some((e) => !e.dying);
      stageCleared = this.boss
        ? !this.boss.active
        : countRemainingClearableBricks(this.bricks) === 0 && !activeMonstersLeft;
    } else if (!this.endlessArcade && this.encounterGoalTarget > 0) {
      stageCleared = this.encounterGoalCurrent >= this.encounterGoalTarget;
    }

    if (stageCleared) {
      this.emit({ type: 'audio', cue: 'stage_clear' });
      if (this.isTutorial) {
        const tutClear = shouldTriggerClearSplatter({
          isBoss: false,
          isElite: false,
          gameMode: this.gameMode,
          stage: this.stage,
          isTutorial: true,
          tutorialStep: this.tutorialStep,
        });
        if (tutClear.trigger) {
          this.inkSplatterSeq += 1;
          this.inkSplatterKind = 'clear';
          this.inkSplatterIntensity = tutClear.intensity;
        }
        this.stageAdvancePendingTimer = 0.55;
        this.stageBannerText =
          this.language === 'en'
            ? this.tutorialStep < 4 ? 'Drill Cleared' : 'Training Complete! +40 Star Shards'
            : this.tutorialStep < 4 ? '演武推进' : '演武通关！收获 +40 星髓';
        this.stageBannerTimer = 0.85;
        this.emit({ type: 'hud_dirty', force: true });
        return;
      }

      const currentNode = getNodeById(this.expeditionMap, this.expeditionMap?.currentNodeId ?? null);
      const isElite = currentNode?.type === 'elite';
      const clearSplatter = shouldTriggerClearSplatter({
        isBoss: Boolean(this.boss),
        isElite,
        gameMode: this.gameMode,
        stage: this.stage,
        isTutorial: false,
        tutorialStep: 0,
      });
      if (clearSplatter.trigger) {
        this.inkSplatterSeq += 1;
        this.inkSplatterKind = 'clear';
        this.inkSplatterIntensity = clearSplatter.intensity;
      }

      this.awardShards(this.boss ? 45 : isElite ? 28 : 16);
      this.addGold(this.boss ? 90 : isElite ? 65 : 35);

      if (isElite) {
        const preferredRelicTier =
          this.balanceOverrides.augmentRebalanceMode === 'proto_rebalance' ? undefined : 'rare';
        const relic =
          rollAvailableRelic(this.activeRelics, preferredRelicTier, this.rand) ??
          rollAvailableRelic(this.activeRelics, undefined, this.rand);
        if (relic && !this.activeRelics.includes(relic.id)) {
          this.activeRelics = [...this.activeRelics, relic.id];
          this.recordRelicAcquired(relic.id, true);
          this.recomputeModifiers();
          this.showCallout(this.language === 'en' ? `Relic Acquired · ${relic.name}` : `获得遗物 · ${relic.name}`);
        }
      }

      this.stageAdvancePendingTimer = 0.85;
      this.stageBannerText =
        this.language === 'en'
          ? this.boss ? 'Citadel Boss Vanquished' : 'Sector Cleared'
          : this.boss ? '领主已被击破' : '区域肃清';
      this.stageBannerTimer = 0.85;
      this.emit({ type: 'hud_dirty', force: true });
    }
  }

  private stepSiegeOrTetrisDescent(dt: number): void {
    if (this.gameOverDelayTimer > 0) return;

    if (this.gameMode === 'siege') {
      const descentSpeed = 12 + Math.min(26, (this.siegeWave - 1) * 2.2);
      for (const b of this.bricks) {
        if (!b.dying) b.y += descentSpeed * dt;
      }

      this.siegeSpawnTimer -= dt;
      let minTopY = 999;
      for (const b of this.bricks) {
        if (!b.dying && b.y < minTopY) minTopY = b.y;
      }
      if (this.siegeSpawnTimer <= 0 || countRemainingClearableBricks(this.bricks) === 0) {
        if (minTopY > ARENA_TOP_RAIL + 58 || minTopY === 999) {
          const freshRow = createSiegeRowBricks(ARENA_TOP_RAIL + 24, this.siegeWave, this.nextId, this.rand);
          this.assignBrickSpawnTimers(freshRow);
          this.bricks.push(...freshRow);
          this.siegeSpawnTimer = Math.max(1.8, 3.5 - this.siegeWave * 0.18);
        } else {
          this.siegeSpawnTimer = 0.45;
        }
      }
    } else if (this.gameMode === 'tetris') {
      const dropSpeed = 24 + Math.min(34, (this.siegeWave - 1) * 2.8);
      for (const b of this.bricks) {
        if (!b.dying) b.y += dropSpeed * dt;
      }

      const activeTetrominoIds = new Set<number>();
      for (const b of this.bricks) {
        if (!b.dying && b.tetrominoId !== undefined) {
          activeTetrominoIds.add(b.tetrominoId);
        }
      }

      this.tetrisSpawnTimer -= dt;
      if (this.tetrisSpawnTimer <= 0 || activeTetrominoIds.size < 2) {
        if (activeTetrominoIds.size < 4) {
          const laneRanges: Array<[number, number]> = [
            [0, 3],
            [4, 7],
            [8, 11],
          ];
          const range = laneRanges[this.tetrisLaneCursor % laneRanges.length];
          this.tetrisLaneCursor++;
          const spawned = spawnSingleRandomTetromino(
            ARENA_TOP_RAIL + 22,
            this.siegeWave,
            this.nextId,
            this.rand,
            range
          );
          this.assignBrickSpawnTimers(spawned.bricks);
          this.bricks.push(...spawned.bricks);
          this.tetrisSpawnTimer = Math.max(1.4, 2.7 - this.siegeWave * 0.16);
        } else {
          this.tetrisSpawnTimer = 0.6;
        }
      }
    }

    const breach = checkDescentBreach(this.bricks, this.paddle, DEATH_LINE_Y);
    this.lineMarginPx = breach.minMarginPx;

    if (breach.breached && breach.brick) {
      const bx = breach.brick.x + breach.brick.width * 0.5;
      const by = breach.brick.y + breach.brick.height * 0.5;
      this.emitVfx('breach', bx, by, '#dc2626', 1.4);
      this.emit({ type: 'particles', x: bx, y: by, color: '#dc2626', count: 32, maxSpeed: 340 });
      this.emit({ type: 'audio', cue: 'explosion' });
      this.emit({ type: 'audio', cue: 'life_lost' });
      this.emit({ type: 'trauma', amount: 0.95 });
      this.emit({ type: 'hit_flash', amount: 0.7 });
      this.lives = 0;
      this.combo = 0;
      this.inkSplatterSeq += 1;
      this.inkSplatterKind = 'damage';
      this.inkSplatterIntensity = computeDamageSplatterIntensity({ livesRemaining: 0, isBreach: true });
      this.paddle.laserTimer = 0;
      this.paddle.wideTimer = 0;
      this.telemetry.deathCause = breach.reason === 'crushed' ? 'breach_crushed' : 'breach_death_line';
      this.telemetry.deathFloor = this.stage;
      this.showCallout(breach.reason === 'crushed' ? '遭到重石压顶 · 战死阵前！' : '防线触及死线 · 破阵失败！');
      this.gameOverDelayTimer = 0.65;
      this.emit({ type: 'hud_dirty', force: true });
    }
  }

  private fireLasers(): void {
    this.paddle.laserCooldown = LASER_COOLDOWN * this.modifiers.laserCooldownScale;
    this.paddle.swingTimer = 0.14;
    const aim = computeAimDirection(this.paddle.x, this.paddle.y, this.aimX, this.aimY);
    const wingOffset = Math.min(34, this.paddle.width * 0.25);
    const perpX = -aim.dirY * wingOffset;
    const perpY = aim.dirX * wingOffset;
    const startX = this.paddle.x + aim.dirX * 14;
    const startY = this.paddle.y + aim.dirY * 14;
    this.lasers.push(
      {
        id: this.nextId(),
        x: startX - perpX,
        y: startY - perpY,
        vx: aim.dirX * LASER_SPEED,
        vy: aim.dirY * LASER_SPEED,
        width: 5,
        height: 16,
        damage: this.modifiers.laserDamage,
        source: 'laser_crossbow',
      },
      {
        id: this.nextId(),
        x: startX + perpX,
        y: startY + perpY,
        vx: aim.dirX * LASER_SPEED,
        vy: aim.dirY * LASER_SPEED,
        width: 5,
        height: 16,
        damage: this.modifiers.laserDamage,
        source: 'laser_crossbow',
      }
    );
    this.emit({ type: 'audio', cue: 'laser', x: this.paddle.x });
    this.emitVfx('slash', startX, startY, '#d9534f', 2.2);
    this.paddle.squashY = 0.88;
    this.paddle.squashX = 1.06;
  }

  private performMeleeCleave(damage: number, radius: number): void {
    const aimDx = this.aimX - this.paddle.x;
    const aimDy = this.aimY - this.paddle.y;
    const aimMag = Math.hypot(aimDx, aimDy) || 1;
    const cx = this.paddle.x + (aimDx / aimMag) * 42;
    const cy = this.paddle.y + (aimDy / aimMag) * 42;

    for (const brick of this.bricks) {
      if (brick.dying) continue;
      const bx = brick.x + brick.width * 0.5;
      const by = brick.y + brick.height * 0.5;
      if (Math.hypot(bx - cx, by - cy) <= radius + brick.width * 0.35) {
        this.damageBrick(brick, bx, by, damage, damage >= 3, damage >= 3, 'melee_cleave');
      }
    }

    for (const enemy of this.enemies) {
      if (enemy.dying) continue;
      if (Math.hypot(enemy.x - cx, enemy.y - cy) <= radius + enemy.width * 0.35) {
        this.damageEnemy(enemy, damage, enemy.x, enemy.y, damage >= 3, 'melee_cleave');
      }
    }

    for (let pi = this.enemyProjectiles.length - 1; pi >= 0; pi--) {
      const proj = this.enemyProjectiles[pi];
      if (proj.deflected) continue;
      if (Math.hypot(proj.x - cx, proj.y - cy) <= radius * 0.85) {
        this.enemyProjectiles.splice(pi, 1);
        this.emit({ type: 'particles', x: proj.x, y: proj.y, color: '#e8c891', count: 8, maxSpeed: 170 });
        this.addScore(35);
      }
    }
  }

  private fireArcaneVolley(): void {
    const aim = computeAimDirection(this.paddle.x, this.paddle.y, this.aimX, this.aimY);
    const perpX = -aim.dirY * 18;
    const perpY = aim.dirX * 18;
    for (const sign of [-1, 1]) {
      this.lasers.push({
        id: this.nextId(),
        x: this.paddle.x + aim.dirX * 16 + perpX * sign,
        y: this.paddle.y + aim.dirY * 16 + perpY * sign,
        vx: aim.dirX * LASER_SPEED * 1.05,
        vy: aim.dirY * LASER_SPEED * 1.05,
        width: 7,
        height: 18,
        damage: 2 + Math.floor(this.forgeBonusDamage / 2),
        source: 'arcane_volley',
      });
    }
    this.emit({ type: 'particles', x: this.paddle.x, y: this.paddle.y - 14, color: '#60a5fa', count: 12, maxSpeed: 220 });
  }

  private stepBalls(dt: number): void {
    const shieldActive = this.paddle.shieldTimer > 0;
    const subSteps = 2;
    const subDt = dt / subSteps;

    for (let i = this.balls.length - 1; i >= 0; i--) {
      const ball = this.balls[i];

      if (ball.stuckToPaddle) {
        ball.x = this.paddle.x + ball.paddleOffset;
        ball.y = this.paddle.y - ball.radius - 1;
        continue;
      }

      let lost = false;

      for (let s = 0; s < subSteps; s++) {
        ball.x += ball.vx * subDt;
        ball.y += ball.vy * subDt;
        if (s === subSteps - 1) {
          this.recordBallTrail(ball);
        }

        const wallRes = applyWallCollisions(ball, shieldActive);
        if (wallRes.hitWall) {
          ball.squash = 0.72;
          this.emit({ type: 'audio', cue: 'wall_hit', x: ball.x });
          this.emit({ type: 'particles', x: ball.x, y: ball.y, color: '#b08954', count: 5, maxSpeed: 165 });
          this.emitVfx('shatter', ball.x, ball.y, '#b08954', 0.55);
        } else if (wallRes.hitShield) {
          ball.rallyCount = 0;
          ball.squash = 0.9;
          this.emit({ type: 'audio', cue: 'block', x: ball.x });
          this.emit({ type: 'particles', x: ball.x, y: ball.y, color: '#9d6bc9', count: 12, maxSpeed: 230 });
          this.emitVfx('parry', ball.x, ball.y, '#9d6bc9', 0.95);
          this.emit({ type: 'trauma', amount: 0.22 });
        } else if (wallRes.lost) {
          lost = true;
          break;
        }

        const catchRes = attemptActivePaddleCatch(ball, this.paddle, this.modifiers.maxRallyStacks, true);
        if (catchRes.caught) {
          if (catchRes.mode === 'strike' || catchRes.mode === 'charged') {
            this.coachState = stepFirstRunCoach(this.coachState, {
              swungCatch: true,
              usedChargeOrParry: catchRes.mode === 'charged',
            });
          }
          this.combo = 0;
          this.paddle.squashX = 1.28;
          this.paddle.squashY = 0.68;
          this.paddle.hitFlash = 0.09;
          this.emit({ type: 'audio', cue: 'paddle_hit', rallyCount: ball.rallyCount, charged: ball.charged, x: ball.x });
          this.emit({
            type: 'camera_kick',
            dx: (ball.x - ARENA_WIDTH * 0.5) * 0.00045,
            dz: catchRes.mode === 'charged' ? 0.54 : 0.25,
            roll: catchRes.mode === 'charged' ? (ball.x < ARENA_WIDTH * 0.5 ? -0.02 : 0.02) : 0,
            fovKick: catchRes.mode === 'charged' ? 1.9 : 0.75,
          });
          if (catchRes.mode === 'charged') {
            this.timeDilation = triggerHitstop(this.timeDilation, 0.048);
            this.showCallout(`蓄力重击 ${Math.round(catchRes.chargeRatio * 100)}% · 破甲冲击`);
            this.emit({ type: 'particles', x: ball.x, y: this.paddle.y, color: '#fde047', count: 22, maxSpeed: 310 });
            this.emitVfx('parry', ball.x, this.paddle.y, '#fde047', 1.3);
            this.triggerInkSplatter('parry', 0.65);
            this.emit({ type: 'trauma', amount: 0.38 });
            this.grantMomentum(20, ball.x, this.paddle.y);
          } else if (catchRes.mode === 'strike') {
            this.timeDilation = triggerHitstop(this.timeDilation, 0.024);
            if (this.heroId === 'duelist' && ball.rallyCount >= 3) {
              ball.strikeDamageMult = Math.max(2, (ball.strikeDamageMult ?? 2) + 0.5);
              this.showCallout(`瞬步连斩 · ${ball.rallyCount}阶暴击`);
            } else if (ball.rallyCount >= 2) {
              this.showCallout(`主动挥击 · ${ball.rallyCount}阶爆发`);
            } else {
              this.showCallout('挥剑接球 · 剑气增幅');
            }
            this.emit({
              type: 'particles',
              x: ball.x,
              y: this.paddle.y,
              color: ball.rallyCount >= 3 ? '#e6512e' : '#e09f3e',
              count: 12 + ball.rallyCount,
              maxSpeed: 230,
            });
            this.emitVfx('slash', ball.x, this.paddle.y - 6, ball.rallyCount >= 3 ? '#e6512e' : '#e09f3e', 2.6);
            this.emit({ type: 'trauma', amount: 0.2 });
            this.grantMomentum(12, ball.x, this.paddle.y);
          } else {
            this.showCallout('重盾挡回');
            this.emit({ type: 'audio', cue: 'block', x: ball.x });
            this.emit({ type: 'particles', x: ball.x, y: this.paddle.y, color: '#719ac7', count: 10, maxSpeed: 185 });
            this.grantMomentum(8, ball.x, this.paddle.y);
          }
        } else if (catchRes.mode === 'unswung' && this.unswungCueCooldown <= 0) {
          this.unswungCueCooldown = 1.05;
          this.showCallout('需点击挥剑接球！');
        }

        if (ball.rallyCount >= 3 || ball.charged) {
          for (let pi = this.enemyProjectiles.length - 1; pi >= 0; pi--) {
            const proj = this.enemyProjectiles[pi];
            if (proj.deflected) continue;
            if (Math.hypot(ball.x - proj.x, ball.y - proj.y) <= ball.radius + proj.radius + 4) {
              this.enemyProjectiles.splice(pi, 1);
              this.emit({ type: 'particles', x: proj.x, y: proj.y, color: '#fde047', count: 12, maxSpeed: 220 });
              this.addScore(40);
            }
          }
        }

        const calcBallDmg = () => {
          const isCrit = this.rand() < this.modifiers.critChance;
          const damage = computeBallStrikeDamage({
            charged: ball.charged,
            strikeDamageMult: ball.strikeDamageMult ?? 1,
            rallyCount: ball.rallyCount ?? 0,
            rallyDamageInterval: this.modifiers.rallyDamageInterval,
            chargedBonusDamage: this.modifiers.chargedBonusDamage,
            strikeDamageBonus: this.modifiers.strikeDamageBonus,
            forgeBonusDamage: this.forgeBonusDamage,
            counterStrikeBonus: this.counterStrikeBonus,
            isCrit,
          });
          const dmgSource: DamageSource = ball.charged
            ? 'ball_charged'
            : (ball.strikeDamageMult ?? 1) >= 2
              ? 'ball_strike'
              : 'ball_passive';
          return { damage, isCrit, dmgSource };
        };

        for (const brick of this.bricks) {
          if (brick.dying) continue;
          const hit = checkCircleRectCollision(ball.x, ball.y, ball.radius, brick.x, brick.y, brick.width, brick.height);
          if (hit.collided) {
            const shouldPierce =
              (this.modifiers.pierceStandard && brick.kind === 'standard' && brick.hp <= 1) ||
              (ball.charged && brick.kind === 'standard');
            if (!shouldPierce) {
              if (hit.normalX !== 0) ball.vx = Math.abs(ball.vx) * hit.normalX;
              if (hit.normalY !== 0) ball.vy = Math.abs(ball.vy) * hit.normalY;
              enforceMinimumVerticalVelocity(ball);
            }
            ball.squash = 0.95;
            const { damage, isCrit, dmgSource } = calcBallDmg();
            const wasCharged = ball.charged;
            this.damageBrick(brick, ball.x, ball.y, damage, wasCharged, isCrit, dmgSource);
            if (wasCharged && (this.heroId === 'vanguard' || this.modifiers.crimsonCleave)) {
              for (const splashTarget of findExplosiveChainTargets(brick, this.bricks, 88)) {
                this.damageBrick(
                  splashTarget,
                  splashTarget.x + splashTarget.width * 0.5,
                  splashTarget.y + splashTarget.height * 0.5,
                  2,
                  false,
                  false,
                  'explosive_chain'
                );
              }
              this.emitVfx('explosion', ball.x, ball.y, '#de5b5b', 1.05);
            }
            ball.charged = false;
            ball.strikeDamageMult = 1;
            this.counterStrikeBonus = 0;
            break;
          }
        }

        for (const enemy of this.enemies) {
          if (enemy.dying) continue;
          const hit = checkCircleRectCollision(
            ball.x,
            ball.y,
            ball.radius,
            enemy.x - enemy.width * 0.5,
            enemy.y - enemy.height * 0.5,
            enemy.width,
            enemy.height
          );
          if (hit.collided) {
            if (hit.normalX !== 0) ball.vx = Math.abs(ball.vx) * hit.normalX;
            if (hit.normalY !== 0) ball.vy = Math.abs(ball.vy) * hit.normalY;
            enforceMinimumVerticalVelocity(ball);
            ball.squash = 1.05;
            const { damage, isCrit, dmgSource } = calcBallDmg();
            this.damageEnemy(enemy, damage, ball.x, ball.y, isCrit, dmgSource);
            ball.charged = false;
            ball.strikeDamageMult = 1;
            this.counterStrikeBonus = 0;
            break;
          }
        }

        if (this.boss && this.boss.active && !this.boss.dying) {
          const b = this.boss;
          const hit = checkCircleRectCollision(
            ball.x,
            ball.y,
            ball.radius,
            b.x - b.width * 0.5,
            b.y - b.height * 0.5,
            b.width,
            b.height
          );
          if (hit.collided) {
            if (hit.normalX !== 0) ball.vx = Math.abs(ball.vx) * hit.normalX;
            if (hit.normalY !== 0) ball.vy = Math.abs(ball.vy) * hit.normalY;
            enforceMinimumVerticalVelocity(ball);
            ball.squash = 1.1;
            const { damage, isCrit, dmgSource } = calcBallDmg();
            this.damageBoss(damage, ball.x, ball.y, isCrit, ball.charged, dmgSource);
            ball.charged = false;
            ball.strikeDamageMult = 1;
            this.counterStrikeBonus = 0;
          }
        }
      }

      if (lost) {
        this.balls.splice(i, 1);
      }
    }

    if (this.balls.length === 0 && this.stageAdvancePendingTimer <= 0 && this.gameOverDelayTimer <= 0) {
      if (this.isTutorial) {
        this.showCallout('演武保护 · 光球已重新充能');
        this.balls = [this.createBall(true, 0)];
        this.emit({ type: 'hud_dirty', force: true });
        return;
      }
      const mercy = consumeFirstMissMercy(this.coachState);
      if (mercy.triggered) {
        this.coachState = mercy.nextState;
        this.emit({ type: 'audio', cue: 'block' });
        this.emit({ type: 'particles', x: this.paddle.x, y: this.paddle.y, color: '#e8c468', count: 14, maxSpeed: 210 });
        this.showCallout(
          this.language === 'en'
            ? 'First-Volley Ward · Click LMB / Space as orb nears!'
            : '初阵庇护 · 需在光球落近时点击左键/空格挥剑接球！',
          2.8
        );
        this.balls = [this.createBall(true, 0)];
        this.emit({ type: 'hud_dirty', force: true });
        return;
      }
      const curse = rollRandomCurse(this.activeCurses, this.rand);
      this.activeCurses = [...this.activeCurses, curse.id];
      this.recordCurseApplied(curse.id);
      this.recomputeModifiers();
      this.handlePlayerHit(`漏接光球 · 染上诅咒【${curse.name}】！`, true, 'ball_miss');
      if (this.lives > 0 && this.gameOverDelayTimer <= 0) {
        this.balls = [this.createBall(true, 0)];
      }
    }
  }

  private damageBrick(
    brick: Brick,
    hitX: number,
    hitY: number,
    dmg = 1,
    canBreakSteel = false,
    isCrit = false,
    source: DamageSource = 'ball_passive'
  ): void {
    if (brick.kind === 'steel') {
      const heroCanBreakSteel =
        this.activeRelics.includes('shatter_maul') ||
        this.heroId === 'vanguard' ||
        this.modifiers.crimsonCleave;
      if (canBreakSteel && heroCanBreakSteel) {
        this.telemetry.damageBySource[source] += Math.max(1, dmg);
        brick.hp = 0;
        this.emit({ type: 'popup', x: hitX, y: hitY, text: '破铁!', color: '#fde047', isCrit: true });
        this.destroyBrick(brick, false, isCrit, dmg, true);
        return;
      }
      brick.hitFlash = 0.08;
      brick.jolt = 0.4;
      this.emit({ type: 'audio', cue: 'wall_hit', x: hitX });
      this.emit({ type: 'particles', x: hitX, y: hitY, color: '#94a3b8', count: 6, maxSpeed: 175 });
      this.emit({ type: 'popup', x: hitX, y: hitY, text: '坚铁', color: '#cbd5e1', isCrit: false });
      this.emit({
        type: 'hit_shake',
        payload: { target: 'steel', damage: dmg, hitX, hitY, isCrit, isCharged: canBreakSteel, combo: this.combo, destroyed: false },
      });
      return;
    }

    const applied = Math.min(brick.hp, Math.max(0, dmg));
    this.telemetry.damageBySource[source] += applied;

    brick.hp -= dmg;
    brick.hitFlash = 0.08;
    brick.jolt = isCrit ? 1.0 : dmg >= 3 ? 0.85 : 0.6;
    this.emit({
      type: 'popup',
      x: hitX,
      y: hitY,
      text: `-${dmg}${isCrit ? '!' : ''}`,
      color: isCrit ? '#fde047' : dmg >= 3 ? '#fbbf24' : '#f8fafc',
      isCrit,
    });

    if (brick.hp > 0) {
      this.emit({ type: 'audio', cue: 'brick_break', combo: this.combo, isHitOnly: true, brickKind: brick.kind, x: hitX });
      this.emit({ type: 'particles', x: hitX, y: hitY, color: dmg > 1 ? '#e09f3e' : brick.color, count: 8, maxSpeed: 200 });
      this.emit({
        type: 'hit_shake',
        payload: { target: 'brick', damage: dmg, hitX, hitY, isCrit, isCharged: canBreakSteel, combo: this.combo, destroyed: false },
      });
      return;
    }

    this.destroyBrick(brick, false, isCrit, dmg, canBreakSteel);
  }

  private destroyBrick(
    brick: Brick,
    fromChain = false,
    isCrit = false,
    dmg = 1,
    isCharged = false
  ): void {
    if (brick.dying) return;
    brick.dying = true;
    brick.deathTimer = 0.14;
    this.bricksCleared += 1;

    this.combo += 1;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    if (this.combo > 0 && this.combo % 6 === 0 && this.activeRelics.includes('thunder_prism')) {
      this.triggerThunderPrism();
    }

    const comboMult = 1 + Math.min(this.combo - 1, 12) * this.modifiers.comboStepBonus;
    const gained = Math.round(brick.points * comboMult * this.modifiers.scoreMultiplier);
    this.addScore(gained);

    if (brick.kind === 'armored' || brick.kind === 'explosive' || this.rand() < 0.35) {
      this.awardShards(brick.kind === 'standard' ? 1 : 3);
      this.addGold(brick.kind === 'standard' ? 2 : 5);
    }

    const cx = brick.x + brick.width * 0.5;
    const cy = brick.y + brick.height * 0.5;

    if (!fromChain) {
      this.grantMomentum(brick.kind === 'explosive' ? 12 : 6, cx, cy);
      this.checkAndAwardComboMilestone(cx, cy);
    }

    let triggerVolatile = false;
    if (!fromChain && this.modifiers.volatileInterval > 0) {
      this.volatileCounter += 1;
      if (this.volatileCounter >= this.modifiers.volatileInterval) {
        this.volatileCounter = 0;
        triggerVolatile = true;
      }
    }

    if (brick.kind === 'explosive' || triggerVolatile) {
      this.emit({ type: 'audio', cue: 'explosion', x: cx });
      this.emit({ type: 'particles', x: cx, y: cy, color: '#ea580c', count: 28, maxSpeed: 370 });
      this.emitVfx('explosion', cx, cy, '#ea580c', 1.25);
      this.emit({
        type: 'hit_shake',
        payload: { target: 'explosion', damage: dmg, hitX: cx, hitY: cy, isCrit, isCharged, combo: this.combo, destroyed: true, fromChain },
      });
      this.timeDilation = triggerHitstop(this.timeDilation, 0.068);
      this.emit({ type: 'hit_flash', amount: 0.42 });

      if (this.gameMode === 'siege' || this.gameMode === 'tetris') {
        pushBricksUp(this.bricks, 14);
      }

      const chainTargets = findExplosiveChainTargets(brick, this.bricks, 114);
      for (const target of chainTargets) {
        this.telemetry.damageBySource.explosive_chain += Math.min(target.hp, Math.max(1, target.hp));
        target.hp = 0;
        this.destroyBrick(target, true, false, dmg, false);
      }
      for (const e of this.enemies) {
        if (!e.dying && Math.hypot(e.x - cx, e.y - cy) <= 125) {
          this.damageEnemy(e, 2, e.x, e.y, false, 'explosive_chain');
        }
      }
    } else {
      this.emit({ type: 'audio', cue: 'brick_break', combo: this.combo, isHitOnly: false, brickKind: brick.kind, x: cx });
      this.emit({ type: 'particles', x: cx, y: cy, color: brick.color, count: 14, maxSpeed: 260 });
      this.emitVfx('shatter', cx, cy, brick.color, isCrit ? 1.3 : 1.08);
      this.emit({
        type: 'hit_shake',
        payload: { target: brick.kind === 'steel' ? 'steel' : 'brick', damage: dmg, hitX: cx, hitY: cy, isCrit, isCharged, combo: this.combo, destroyed: true, fromChain },
      });
      if (!fromChain) {
        this.timeDilation = triggerHitstop(this.timeDilation, isCrit ? 0.044 : 0.03);
      }
    }

    if (this.gameMode === 'siege') {
      this.encounterGoalCurrent += 1;
      if (this.endlessArcade) {
        this.siegeWaveProgress += 1;
        if (this.siegeWaveProgress >= 18) {
          this.siegeWaveProgress = 0;
          this.siegeWave += 1;
          this.stage = this.siegeWave;
          pushBricksUp(this.bricks, 28);
          this.awardShards(12);
          this.showCallout(`第 ${this.siegeWave} 波 · 防线回退`);
          const choices = rollAugmentChoices(this.activeAugments, 3, this.rand);
          if (choices.length > 0 && this.draftChoices.length === 0) {
            this.draftChoices = choices;
            this.recordAugmentOffered(choices);
            this.phase = 'draft';
            this.resetInputTrackers();
            this.emit({ type: 'sync_audio_mood' });
          }
        }
      }
    } else if (this.gameMode === 'tetris' && brick.tetrominoId !== undefined) {
      if (isTetrominoCleared(this.bricks, brick.tetrominoId)) {
        this.tetrisClearedCount += 1;
        this.encounterGoalCurrent += 1;
        this.addScore(Math.round(320 * this.modifiers.scoreMultiplier));
        this.awardShards(4);
        pushBricksUp(this.bricks, 18);
        const shapeName = brick.tetrominoShape ? TETROMINO_DEFS[brick.tetrominoShape].name : '方阵';
        this.emitVfx('line_clear', cx, cy, '#38bdf8', 1.1);
        this.emit({ type: 'audio', cue: 'stage_clear' });
        this.showCallout(`全消 ${shapeName}`);
        if (this.endlessArcade && this.tetrisClearedCount % 5 === 0) {
          this.siegeWave += 1;
          this.stage = this.siegeWave;
          const choices = rollAugmentChoices(this.activeAugments, 3, this.rand);
          if (choices.length > 0 && this.draftChoices.length === 0) {
            this.draftChoices = choices;
            this.recordAugmentOffered(choices);
            this.phase = 'draft';
            this.resetInputTrackers();
            this.emit({ type: 'sync_audio_mood' });
          }
        }
      }
    }

    if (this.rand() < POWERUP_DROP_CHANCE + this.modifiers.powerUpDropBonus) {
      const kind = rollPowerUpKind(this.lives, this.maxLives, this.rand);
      this.powerUps.push({
        id: this.nextId(),
        x: cx,
        y: cy,
        vy: POWERUP_FALL_SPEED,
        radius: POWERUP_RADIUS,
        kind,
        pulsePhase: this.rand() * Math.PI * 2,
      });
    }

    this.emit({ type: 'hud_dirty', force: true });
  }

  private triggerThunderPrism(): void {
    let strikes = 2;
    for (const enemy of this.enemies) {
      if (strikes <= 0) break;
      if (!enemy.dying) {
        this.damageEnemy(enemy, 2, enemy.x, enemy.y, false, 'relic_lightning');
        strikes--;
      }
    }
    for (const b of this.bricks) {
      if (strikes <= 0) break;
      if (!b.dying && b.kind !== 'steel') {
        this.damageBrick(b, b.x + b.width * 0.5, b.y + b.height * 0.5, 2, false, false, 'relic_lightning');
        strikes--;
      }
    }
    this.showCallout('雷鸣棱镜降雷！');
  }

  private damageEnemy(
    enemy: EnemyEntity,
    dmg: number,
    hitX: number,
    hitY: number,
    isCrit = false,
    source: DamageSource = 'ball_passive'
  ): void {
    if (enemy.dying) return;
    const applied = Math.min(enemy.hp, Math.max(0, dmg));
    this.telemetry.damageBySource[source] += applied;

    enemy.hp -= dmg;
    enemy.hitFlash = 0.11;
    enemy.jolt = isCrit ? 1.15 : 0.78;
    this.emit({ type: 'particles', x: hitX, y: hitY, color: '#d9534f', count: 12, maxSpeed: 240 });
    this.emitVfx('shatter', hitX, hitY, isCrit ? '#fde047' : '#d9534f', isCrit ? 1.35 : 1.0);
    this.emit({
      type: 'popup',
      x: hitX,
      y: hitY,
      text: `-${dmg}${isCrit ? '!' : ''}`,
      color: isCrit ? '#fde047' : '#fca5a5',
      isCrit,
    });

    if (enemy.hp <= 0) {
      enemy.dying = true;
      enemy.deathTimer = 0.28;
      this.enemiesDefeated += 1;
      this.addScore(Math.round(450 * this.modifiers.scoreMultiplier));
      this.addGold(16);
      this.awardShards(6);
      this.emit({ type: 'audio', cue: 'explosion', x: enemy.x });
      this.emit({ type: 'particles', x: enemy.x, y: enemy.y, color: '#e09f3e', count: 24, maxSpeed: 320 });
      this.emitVfx('explosion', enemy.x, enemy.y, '#e09f3e', 1.25);
      this.emit({
        type: 'hit_shake',
        payload: { target: 'enemy', damage: dmg, hitX, hitY, isCrit, combo: this.combo, killed: true },
      });
      this.timeDilation = triggerHitstop(this.timeDilation, 0.068);
      this.grantMomentum(18, enemy.x, enemy.y);

      if (this.enemiesDefeated % 2 === 0 && this.activeRelics.includes('crimson_chalice')) {
        this.lives = Math.min(this.maxLives, this.lives + 1);
        this.showCallout('嗜血圣杯 +1 生命！');
      }
    } else {
      this.emit({ type: 'audio', cue: 'boss_hit', x: hitX });
      this.emit({
        type: 'hit_shake',
        payload: { target: 'enemy', damage: dmg, hitX, hitY, isCrit, combo: this.combo, killed: false },
      });
      this.timeDilation = triggerHitstop(this.timeDilation, isCrit ? 0.048 : 0.032);
      this.grantMomentum(10, hitX, hitY);
    }
    this.emit({ type: 'hud_dirty', force: true });
  }

  private stepEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dying) {
        e.deathTimer -= dt;
        if (e.deathTimer <= 0) this.enemies.splice(i, 1);
        continue;
      }

      const action = updateEnemyMovement(e, this.paddle.x, dt, this.modifiers.enemyAttackCadenceScale);
      if (action === 'fire') {
        const projMult = this.modifiers.enemyProjSpeedScale;
        if (e.kind === 'turret') {
          e.recoilTimer = 0.22;
          const dx = this.paddle.x - e.x;
          const dy = Math.max(120, this.paddle.y - e.y);
          const mag = Math.hypot(dx, dy) || 1;
          const speed = 290 * projMult;
          this.enemyProjectiles.push({
            id: this.nextId(),
            x: e.x,
            y: e.y + e.height * 0.5,
            vx: (dx / mag) * speed,
            vy: (dy / mag) * speed,
            radius: 8,
            deflected: false,
            damage: 1,
            inflictsStatus: 'burning',
          });
          this.emit({ type: 'audio', cue: 'boss_telegraph' });
        } else if (e.kind === 'obelisk') {
          for (const spread of [-55, 55]) {
            this.enemyProjectiles.push({
              id: this.nextId(),
              x: e.x,
              y: e.y + e.height * 0.5,
              vx: spread * projMult,
              vy: 265 * projMult,
              radius: 8,
              deflected: false,
              damage: 1,
              inflictsStatus: 'frozen',
            });
          }
          this.emit({ type: 'audio', cue: 'boss_telegraph' });
        }
      }

      if (e.diving) {
        const hit = checkCircleRectCollision(
          e.x,
          e.y,
          e.width * 0.42,
          this.paddle.x - this.paddle.width * 0.5,
          this.paddle.y,
          this.paddle.width,
          this.paddle.height
        );
        if (hit.collided) {
          if (this.paddle.parryTimer > 0) {
            this.damageEnemy(e, 2, e.x, e.y, false, 'parry_deflect');
            e.vy = -380;
            this.parriesCount += 1;
            this.paddle.dashCooldown = 0;
            this.emit({ type: 'audio', cue: 'parry' });
            this.showCallout('盾反冲锋 · 冲刺重置！');
            this.grantMomentum(20, e.x, e.y);
            this.triggerCounterGuardIfOwned();
          } else if (this.paddle.invulnTimer > 0) {
            this.showCallout('极限闪避！');
          } else if (this.paddle.blockActive || this.rand() < this.modifiers.autoBlockChance) {
            e.vy = -360;
            this.paddle.swingTimer = 0.16;
            this.emit({ type: 'audio', cue: 'block' });
            this.emit({ type: 'particles', x: e.x, y: this.paddle.y, color: '#93c5fd', count: 14, maxSpeed: 210 });
            this.showCallout(this.paddle.blockActive ? '举盾挡下冲锋！' : '荆棘护甲反震！');
            this.triggerCounterGuardIfOwned();
          } else {
            e.vy = -360;
            this.handlePlayerHit('被狼骑撞伤！', false, 'dasher');
            if (this.gameOverDelayTimer > 0) return;
            this.applyStatusDebuff('frozen');
          }
        }
      }
    }
  }

  private stepLasers(dt: number): void {
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const l = this.lasers[i];
      l.x += (l.vx ?? 0) * dt;
      l.y += l.vy * dt;

      if (
        l.y + l.height < ARENA_TOP_RAIL ||
        l.x < ARENA_WALL_MARGIN ||
        l.x > ARENA_WIDTH - ARENA_WALL_MARGIN
      ) {
        this.lasers.splice(i, 1);
        continue;
      }

      const dmgSource: DamageSource = l.source ?? 'laser_crossbow';
      let hitSomething = false;
      for (const brick of this.bricks) {
        if (brick.dying) continue;
        if (
          l.x + l.width * 0.5 >= brick.x &&
          l.x - l.width * 0.5 <= brick.x + brick.width &&
          l.y <= brick.y + brick.height &&
          l.y + l.height >= brick.y
        ) {
          this.damageBrick(brick, l.x, l.y, l.damage, false, false, dmgSource);
          hitSomething = true;
          break;
        }
      }

      if (!hitSomething) {
        for (const enemy of this.enemies) {
          if (enemy.dying) continue;
          if (
            l.x >= enemy.x - enemy.width * 0.5 &&
            l.x <= enemy.x + enemy.width * 0.5 &&
            l.y <= enemy.y + enemy.height * 0.5 &&
            l.y + l.height >= enemy.y - enemy.height * 0.5
          ) {
            this.damageEnemy(enemy, l.damage, l.x, l.y, false, dmgSource);
            hitSomething = true;
            break;
          }
        }
      }

      if (!hitSomething && this.boss && this.boss.active && !this.boss.dying) {
        const b = this.boss;
        if (
          l.x >= b.x - b.width * 0.5 &&
          l.x <= b.x + b.width * 0.5 &&
          l.y <= b.y + b.height * 0.5 &&
          l.y + l.height >= b.y - b.height * 0.5
        ) {
          this.damageBoss(l.damage, l.x, l.y, false, false, dmgSource);
          hitSomething = true;
        }
      }

      if (hitSomething) {
        this.lasers.splice(i, 1);
      }
    }
  }

  private stepPowerUps(dt: number): void {
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const p = this.powerUps[i];
      const mag = applyPowerUpMagnet(p.x, p.y, this.paddle.x, this.paddle.y, this.modifiers.magnetStrength, dt);
      p.x += mag.vx;
      p.y += p.vy * dt + mag.vyBoost;

      if (p.y - p.radius > ARENA_HEIGHT) {
        this.powerUps.splice(i, 1);
        continue;
      }

      const hit = checkCircleRectCollision(
        p.x,
        p.y,
        p.radius,
        this.paddle.x - this.paddle.width * 0.5,
        this.paddle.y,
        this.paddle.width,
        this.paddle.height
      );

      if (hit.collided) {
        this.applyPowerUp(p.kind, p.x, p.y);
        this.powerUps.splice(i, 1);
      }
    }
  }

  private applyPowerUp(kind: PowerUpKind, x: number, y: number): void {
    this.emit({ type: 'audio', cue: 'powerup', powerUpKind: kind, x });
    const durScale = this.modifiers.powerUpDurationScale;
    this.emit({ type: 'particles', x, y, color: '#e09f3e', count: 16, maxSpeed: 250 });
    this.emitVfx('powerup', x, y, '#e09f3e');
    this.addScore(Math.round(150 * this.modifiers.scoreMultiplier));

    switch (kind) {
      case 'multiball':
        this.balls = spawnMultiBalls(this.balls, this.nextId);
        this.showCallout('星核裂变！');
        break;
      case 'laser':
        this.paddle.laserTimer = LASER_DURATION * durScale;
        this.paddle.laserCooldown = 0;
        this.showCallout('连弩矢匣装填 · 左键瞄准齐射！');
        break;
      case 'wide':
        this.paddle.wideTimer = WIDE_DURATION * durScale;
        this.showCallout('护壁展翼 · 阵台加宽！');
        break;
      case 'shield':
        this.paddle.shieldTimer = SHIELD_DURATION * durScale;
        this.showCallout('玄岩护壁展开！');
        break;
      case 'life':
        this.lives = Math.min(this.maxLives, this.lives + 1);
        this.showCallout('圣火愈伤 +1 生命');
        break;
    }

    this.emit({ type: 'hud_dirty', force: true });
  }

  private stepBoss(dt: number): void {
    const boss = this.boss;
    if (!boss || !boss.active) return;

    if (boss.dying) {
      boss.deathTimer -= dt;
      if (boss.deathTimer <= 0) {
        boss.active = false;
      }
      return;
    }

    if ((boss.staggerTimer ?? 0) > 0) {
      boss.staggerTimer = Math.max(0, (boss.staggerTimer ?? 0) - dt);
      return;
    }

    updateBossMovement(boss, dt);

    if (boss.telegraphTimer > 0) {
      boss.telegraphTimer -= dt;
      if (boss.telegraphTimer <= 0) {
        const spawned = buildBossProjectiles(
          boss,
          this.paddle.x,
          this.paddle.y,
          this.modifiers.enemyProjSpeedScale,
          this.nextId
        );
        if (spawned.length > 0) {
          this.enemyProjectiles.push(...spawned);
        }
        if (boss.pattern === 'barrier') {
          const remaining = countRemainingClearableBricks(this.bricks);
          if (remaining < 3) {
            const fresh = createBossShieldBricks(this.stage, boss.tier, this.nextId);
            this.assignBrickSpawnTimers(fresh);
            this.bricks = [...this.bricks, ...fresh];
          }
        }
        boss.telegraphTargetXs = [];
        boss.patternTimer = Math.max(1.5, 3.0 - boss.tier * 0.22);
      }
      return;
    }

    boss.patternTimer -= dt;
    if (boss.patternTimer <= 0) {
      const plan = planBossTelegraph(boss, this.paddle.x);
      boss.phaseIndex = (boss.phaseIndex + 1) % 3;
      boss.pattern = plan.pattern;
      boss.telegraphTargetXs = plan.targetXs;
      boss.telegraphTimer = plan.telegraphDuration;
      if (plan.calloutText) {
        this.showCallout(plan.calloutText);
      }
      this.emit({ type: 'audio', cue: 'boss_telegraph' });
    }
  }

  private stepEnemyProjectiles(dt: number): void {
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const p = this.enemyProjectiles[i];
      if (!p) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.y > ARENA_HEIGHT + 24 || p.y < ARENA_TOP_RAIL - 10) {
        this.enemyProjectiles.splice(i, 1);
        continue;
      }

      if (p.deflected) {
        let consumed = false;
        for (const enemy of this.enemies) {
          if (enemy.dying) continue;
          const hit = checkCircleRectCollision(
            p.x,
            p.y,
            p.radius + 4,
            enemy.x - enemy.width * 0.5,
            enemy.y - enemy.height * 0.5,
            enemy.width,
            enemy.height
          );
          if (hit.collided) {
            this.damageEnemy(enemy, p.damage, p.x, p.y, false, 'parry_deflect');
            consumed = true;
            break;
          }
        }
        if (!consumed && this.boss && this.boss.active && !this.boss.dying) {
          const b = this.boss;
          const hit = checkCircleRectCollision(
            p.x,
            p.y,
            p.radius + 4,
            b.x - b.width * 0.5,
            b.y - b.height * 0.5,
            b.width,
            b.height
          );
          if (hit.collided) {
            this.damageBoss(p.damage, p.x, p.y, false, false, 'parry_deflect');
            consumed = true;
          }
        }
        if (!consumed) {
          for (const brick of this.bricks) {
            if (brick.dying) continue;
            const hit = checkCircleRectCollision(p.x, p.y, p.radius, brick.x, brick.y, brick.width, brick.height);
            if (hit.collided) {
              this.damageBrick(brick, p.x, p.y, p.damage, true, false, 'parry_deflect');
              consumed = true;
              break;
            }
          }
        }
        if (consumed) {
          this.enemyProjectiles.splice(i, 1);
        }
        continue;
      }

      if (checkParryDeflect(p, this.paddle)) {
        this.parriesCount += 1;
        this.addScore(150);
        this.combo += 1;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        this.paddle.dashCooldown = 0;
        if (!this.isTutorial) {
          this.addGold(15);
          this.emit({ type: 'popup', x: p.x, y: p.y - 12, text: '+15G 盾反', color: '#f2ca77', isCrit: true });
        }
        this.emit({ type: 'audio', cue: 'parry', x: p.x });
        this.emit({ type: 'audio', cue: 'reward_spark' });
        this.emit({ type: 'particles', x: p.x, y: p.y, color: '#fde047', count: 16, maxSpeed: 260 });
        this.emitVfx('parry', p.x, p.y, '#fde047', 1.15);
        this.triggerInkSplatter('parry', 0.72);
        this.emit({ type: 'trauma', amount: 0.22 });
        this.timeDilation = triggerHitstop(this.timeDilation, 0.036);
        this.showCallout(this.isTutorial ? '完美盾反！' : '完美盾反 · +15金币 · 冲刺重置！');
        this.grantMomentum(24, p.x, p.y);
        this.checkAndAwardComboMilestone(p.x, p.y);
        if (this.activeRelics.includes('ember_horn')) {
          this.fireLasers();
        }
        this.triggerCounterGuardIfOwned();
        continue;
      }

      const hit = checkCircleRectCollision(
        p.x,
        p.y,
        p.radius,
        this.paddle.x - this.paddle.width * 0.5,
        this.paddle.y,
        this.paddle.width,
        this.paddle.height
      );

      if (hit.collided) {
        if (this.paddle.invulnTimer > 0) {
          this.showCallout('疾风闪避！');
          this.emit({ type: 'particles', x: p.x, y: p.y, color: '#5b9bd5', count: 8, maxSpeed: 170 });
        } else if (this.paddle.shieldTimer > 0) {
          this.emit({ type: 'particles', x: p.x, y: p.y, color: '#9d6bc9', count: 12, maxSpeed: 200 });
          this.emit({ type: 'audio', cue: 'block', x: p.x });
        } else if (this.paddle.blockActive || this.rand() < this.modifiers.autoBlockChance) {
          this.emit({ type: 'audio', cue: 'block', x: p.x });
          this.paddle.swingTimer = 0.14;
          this.emit({ type: 'particles', x: p.x, y: p.y, color: '#93c5fd', count: 14, maxSpeed: 220 });
          this.emit({ type: 'trauma', amount: 0.14 });
          this.showCallout(this.paddle.blockActive ? '举盾格挡！' : '荆棘格挡！');
          this.triggerCounterGuardIfOwned();
        } else {
          this.handlePlayerHit('中弹受创！', false, 'projectile');
          if (this.gameOverDelayTimer > 0 || this.enemyProjectiles.length === 0) {
            return;
          }
          if (p.inflictsStatus) {
            this.applyStatusDebuff(p.inflictsStatus);
          }
        }
        this.enemyProjectiles.splice(i, 1);
      }
    }
  }

  private triggerCounterGuardIfOwned(): void {
    if (!this.modifiers.counterWaveOnBlock) return;
    this.counterStrikeBonus += 2;
    this.lasers.push({
      id: this.nextId(),
      x: this.paddle.x,
      y: this.paddle.y - 16,
      vy: -LASER_SPEED,
      width: 10,
      height: 18,
      damage: 2,
      source: 'parry_deflect',
    });
    this.emit({ type: 'audio', cue: 'laser', x: this.paddle.x });
  }

  private damageBoss(
    dmg: number,
    hitX: number,
    hitY: number,
    isCrit = false,
    isCharged = false,
    source: DamageSource = 'ball_passive'
  ): void {
    const boss = this.boss;
    if (!boss || !boss.active || boss.dying) return;

    const isStaggered = (boss.staggerTimer ?? 0) > 0;
    const cappedBase = !isCharged && dmg <= 2 ? Math.min(dmg, 1) : dmg;
    const effectiveDmg = isStaggered
      ? Math.max(cappedBase + 1, Math.round(cappedBase * 1.55))
      : cappedBase;

    const applied = Math.min(boss.hp, Math.max(0, effectiveDmg));
    this.telemetry.damageBySource[source] += applied;

    boss.hp = Math.max(0, boss.hp - effectiveDmg);
    boss.hitFlash = 0.09;
    this.addScore(Math.round(180 * this.modifiers.scoreMultiplier));
    this.emit({ type: 'particles', x: hitX, y: hitY, color: isStaggered || effectiveDmg > 1 ? '#fde047' : '#e09f3e', count: 14, maxSpeed: 260 });
    this.emitVfx('boss_hit', hitX, hitY, isStaggered ? '#67e8f9' : effectiveDmg > 1 ? '#fde047' : '#e09f3e');
    this.emit({
      type: 'popup',
      x: hitX,
      y: hitY,
      text: `${isStaggered ? '破防 ' : ''}-${effectiveDmg}${isCrit || isStaggered ? '!' : ''}`,
      color: isStaggered ? '#67e8f9' : isCrit ? '#fde047' : '#fbbf24',
      isCrit: isCrit || isStaggered,
    });

    if (boss.hp <= 0) {
      boss.dying = true;
      boss.deathTimer = 0.95;
      boss.staggerTimer = 0;
      boss.telegraphTimer = 0;
      boss.telegraphTargetXs = [];
      this.bossesDefeated += 1;
      const bonus = Math.round(2500 * boss.tier * this.modifiers.scoreMultiplier);
      this.addScore(bonus);
      this.awardShards(28 * boss.tier);
      this.addGold(80);
      this.emit({ type: 'audio', cue: 'boss_phase_break', x: boss.x });
      this.emit({ type: 'audio', cue: 'explosion', x: boss.x });
      this.emitVfx('explosion', boss.x, boss.y, '#ea580c', 1.85);
      this.emit({
        type: 'hit_shake',
        payload: { target: 'boss', damage: effectiveDmg, hitX, hitY, isCrit, isCharged, combo: this.combo, killed: true },
      });
      this.timeDilation = triggerHitstop(this.timeDilation, 0.085);
      this.timeDilation = triggerSlowMo(this.timeDilation, 0.52, 0.24);
      this.emit({ type: 'hit_flash', amount: 0.65 });
      this.enemyProjectiles = [];
      this.grantMomentum(30, hitX, hitY);
      this.showCallout('领主破灭 · 终结一击！');
    } else {
      const phaseBreak = evaluateBossPhaseBreak({
        hp: boss.hp,
        maxHp: boss.maxHp,
        currentBreakCount: boss.phaseBreakCount ?? 0,
      });

      if (phaseBreak.broken) {
        boss.phaseBreakCount = phaseBreak.nextBreakCount;
        boss.staggerTimer = phaseBreak.staggerDuration;
        boss.telegraphTimer = 0;
        boss.telegraphTargetXs = [];
        boss.patternTimer = 1.25;
        this.enemyProjectiles = [];
        if (countRemainingClearableBricks(this.bricks) < 3) {
          const fresh = createBossShieldBricks(this.stage, boss.tier, this.nextId);
          this.assignBrickSpawnTimers(fresh);
          this.bricks = [...this.bricks, ...fresh];
        }
        this.emit({ type: 'audio', cue: 'boss_phase_break', x: boss.x });
        this.emit({ type: 'particles', x: boss.x, y: boss.y, color: '#67e8f9', count: 30, maxSpeed: 340 });
        this.emitVfx('explosion', boss.x, boss.y, '#67e8f9', 1.45);
        this.emit({ type: 'trauma', amount: 0.55 });
        this.emit({ type: 'hit_flash', amount: 0.35 });
        this.timeDilation = triggerHitstop(this.timeDilation, phaseBreak.hitstopSeconds);
        this.timeDilation = triggerSlowMo(this.timeDilation, phaseBreak.slowMoSeconds, phaseBreak.slowMoScale);
        this.inkSplatterSeq += 1;
        this.inkSplatterKind = 'clear';
        this.inkSplatterIntensity = 0.58;
        this.showCallout('领主破防硬直 · 重铸护盾阵！');
        this.grantMomentum(24, boss.x, boss.y);
      } else {
        this.emit({ type: 'audio', cue: 'boss_hit', x: hitX });
        this.emit({
          type: 'hit_shake',
          payload: { target: 'boss', damage: effectiveDmg, hitX, hitY, isCrit, isCharged, combo: this.combo, killed: false },
        });
        this.timeDilation = triggerHitstop(this.timeDilation, isCrit ? 0.052 : 0.036);
        this.grantMomentum(14, hitX, hitY);
      }
    }

    this.emit({ type: 'sync_audio_mood' });
    this.emit({ type: 'hud_dirty', force: true });
  }

  private triggerBurnTickDamage(): void {
    if (this.lives <= 0 || this.gameOverDelayTimer > 0) return;
    this.lives -= 1;
    this.inkSplatterSeq += 1;
    this.inkSplatterKind = 'damage';
    this.inkSplatterIntensity = computeDamageSplatterIntensity({
      livesRemaining: this.lives,
      isBurnTick: true,
    });
    this.emit({ type: 'audio', cue: 'life_lost' });
    this.emit({ type: 'trauma', amount: 0.28 });
    this.emit({ type: 'hit_flash', amount: 0.25 });
    this.paddle.hitFlash = 0.12;
    this.emit({ type: 'particles', x: this.paddle.x, y: this.paddle.y, color: '#ef6c44', count: 14, maxSpeed: 200 });
    this.emit({ type: 'popup', x: this.paddle.x, y: this.paddle.y - 24, text: '-1 灼烧', color: '#ef6c44', isCrit: true });
    this.showCallout('灼烧发作 · 生命 -1！');

    if (this.lives <= 0) {
      if (!this.undyingUsed && this.activeRelics.includes('undying_sigil')) {
        this.undyingUsed = true;
        this.lives = 2;
        this.statusEffects = [];
        this.paddle.shieldTimer = Math.max(this.paddle.shieldTimer, 8);
        this.showCallout('不屈残契触发 · 死里逃生！');
      } else {
        this.lives = 0;
        this.statusEffects = [];
        this.paddle.laserTimer = 0;
        this.paddle.wideTimer = 0;
        this.enemyProjectiles = [];
        this.telemetry.deathCause = 'burn';
        this.telemetry.deathFloor = this.stage;
        this.gameOverDelayTimer = 0.55;
      }
    }
    this.emit({ type: 'hud_dirty', force: true });
  }

  private handlePlayerHit(reasonText: string, isCurse = false, cause: DeathCause = 'projectile'): void {
    if (this.isTutorial) {
      this.emit({ type: 'audio', cue: 'block' });
      this.emit({ type: 'trauma', amount: 0.2 });
      this.paddle.hitFlash = 0.12;
      this.showCallout('演武保护 · 按【右键/Shift】可盾反格挡弹幕');
      this.emit({ type: 'hud_dirty', force: true });
      return;
    }

    this.lives -= 1;
    this.combo = 0;
    this.momentum = 0;
    this.momentumHoldTimer = 0;
    this.paddle.momentumTier = 0;
    this.inkSplatterSeq += 1;
    this.inkSplatterKind = 'damage';
    this.inkSplatterIntensity = computeDamageSplatterIntensity({ livesRemaining: this.lives });
    this.emit({ type: 'audio', cue: isCurse ? 'curse' : 'life_lost' });
    this.emit({ type: 'trauma', amount: 0.5 });
    this.emit({ type: 'hit_flash', amount: 0.45 });
    this.paddle.stunTimer = this.rand() < this.modifiers.fragileStunChance ? 1.2 : 0.7;
    this.paddle.hitFlash = 0.14;

    if (this.paddle.wideTimer > 0) {
      this.paddle.wideTimer = 0;
      this.showCallout(`${reasonText} · 护壁碎裂！`);
    } else {
      this.showCallout(reasonText);
    }

    if (this.lives <= 0) {
      if (!this.undyingUsed && this.activeRelics.includes('undying_sigil')) {
        this.undyingUsed = true;
        this.lives = 2;
        this.paddle.shieldTimer = Math.max(this.paddle.shieldTimer, 8);
        this.showCallout('不屈残契触发 · 死里逃生！');
        this.emit({ type: 'hud_dirty', force: true });
        return;
      }

      this.lives = 0;
      this.paddle.laserTimer = 0;
      this.paddle.wideTimer = 0;
      this.enemyProjectiles = [];
      this.telemetry.deathCause = cause;
      this.telemetry.deathFloor = this.stage;
      this.gameOverDelayTimer = 0.55;
      this.emit({ type: 'hud_dirty', force: true });
      return;
    }

    this.emit({ type: 'hud_dirty', force: true });
  }

  private grantMomentum(amount: number, sourceX?: number, sourceY?: number): void {
    if (amount <= 0) return;
    const res = applyMomentumGain(this.momentum, amount);
    this.momentum = res.nextMomentum;
    this.momentumHoldTimer = Math.max(this.momentumHoldTimer, 2.8);
    this.paddle.momentumTier = res.nextTier;

    if (res.tieredUp) {
      this.feedbackFlashSeq += 1;
      if (res.rewardGold > 0 && !this.isTutorial) {
        this.addGold(res.rewardGold);
      }
      if (res.resetDash) {
        this.paddle.dashCooldown = 0;
      }
      this.emit({ type: 'audio', cue: 'milestone', tier: res.nextTier });
      const bonusParts = [`战意突破 · ${res.tierLabel}`];
      if (res.rewardGold > 0 && !this.isTutorial) bonusParts.push(`+${res.rewardGold} 金币`);
      if (res.resetDash) bonusParts.push('冲刺就绪');
      this.showCallout(bonusParts.join(' · '));
      this.emit({
        type: 'popup',
        x: sourceX ?? this.paddle.x,
        y: sourceY ?? this.paddle.y - 26,
        text: `${res.tierLabel}!`,
        color: res.tierColor,
        isCrit: true,
      });
      this.emit({ type: 'particles', x: this.paddle.x, y: this.paddle.y, color: res.tierColor, count: 16, maxSpeed: 260 });
    }
  }

  private checkAndAwardComboMilestone(x: number, y: number): void {
    if (this.isTutorial) return;
    const reward = evaluateComboMilestone(this.combo, this.lives, this.maxLives);
    if (!reward.triggered) return;
    this.addGold(reward.goldBonus);
    if (reward.healOneLife) {
      this.lives = Math.min(this.maxLives, this.lives + 1);
    }
    this.feedbackFlashSeq += 1;
    this.emit({ type: 'audio', cue: 'reward_spark' });
    this.showCallout(reward.label);
    this.emit({ type: 'popup', x, y: y - 16, text: `+${reward.goldBonus}G`, color: '#f2ca77', isCrit: true });
  }

  private addScore(points: number): void {
    this.score += points;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }
  }

  private addGold(baseAmount: number): void {
    this.gold += Math.max(1, Math.round(baseAmount * this.modifiers.goldBonusScale));
  }

  private awardShards(baseAmount: number): void {
    const gained = Math.max(1, Math.round(baseAmount * this.modifiers.shardMultiplier));
    this.shardsEarned += gained;
  }

  private showCallout(text: string, duration = 1.25): void {
    this.actionCalloutText = text;
    this.actionCalloutTimer = duration;
  }

  public getComboMeterState(): { tier: ComboMeterTier; fill: number; label: string } {
    const maxBallRally = this.balls.reduce((acc, b) => Math.max(acc, b.rallyCount ?? 0), 0);
    const comboMeter = computeComboMeterState({
      maxBallRally,
      maxRallyStacks: this.modifiers.maxRallyStacks,
      combo: this.combo,
    });
    if (evaluateComboTierTransition(this.comboMeterTier, comboMeter.tier)) {
      this.comboBurstSeq += 1;
    }
    const tierChanged = comboMeter.tier !== this.comboMeterTier;
    this.comboMeterTier = comboMeter.tier;
    if (tierChanged) {
      this.emit({ type: 'sync_audio_mood' });
    }
    return { tier: comboMeter.tier, fill: comboMeter.fill, label: comboMeter.meta.label };
  }

  public buildRenderState(extras: {
    time: number;
    trauma: number;
    hitFlashScreen: number;
    particles: Particle[];
    highContrastProjectiles: boolean;
    camKick: { x: number; z: number; roll: number; fov: number };
    shakeOffset: { x: number; y: number; z: number; roll: number; fov: number };
    vfxEvents: VfxEvent[];
  }): RenderState {
    const deathLineActive = this.gameMode === 'siege' || this.gameMode === 'tetris';
    const danger =
      deathLineActive && this.lineMarginPx >= 0 ? clamp(1 - this.lineMarginPx / 150, 0, 1) : 0;
    const focusBall = this.balls.find((b) => !b.stuckToPaddle) ?? this.balls[0] ?? null;
    const chargeAimPoints =
      this.phase === 'playing'
        ? computeChargeAimPreview({ paddle: this.paddle, balls: this.balls })
        : [];
    const dynamicCamera = computeDynamicCameraTarget({
      paddleX: this.paddle.x,
      focusBallX: focusBall ? focusBall.x : null,
      isCharging: this.paddle.isCharging,
      chargeRatio: this.paddle.chargeRatio,
      comboTier: this.comboMeterTier,
      bossActive: Boolean(this.boss && this.boss.active),
      bossStaggered: Boolean(this.boss && (this.boss.staggerTimer ?? 0) > 0 && !this.boss.dying),
      bossDying: Boolean(this.boss && this.boss.dying),
      bossX: this.boss?.x,
    });
    const movementBounds = computeMovementBounds(this.paddle.width, this.modifiers);
    const hasRangeCurse =
      this.activeCurses.includes('lead_boots') || this.activeCurses.includes('heavy_atmosphere');
    const movementZoneState: 'normal' | 'expanded' | 'cursed' =
      hasRangeCurse &&
      (this.modifiers.moveRangeForwardBonus < 40 || this.modifiers.moveRangeSideBonus < 40)
        ? 'cursed'
        : this.modifiers.moveRangeForwardBonus >= 45 || this.modifiers.moveRangeSideBonus >= 45
          ? 'expanded'
          : hasRangeCurse
            ? 'cursed'
            : 'normal';

    return {
      time: extras.time,
      trauma: extras.trauma,
      hitFlashScreen: extras.hitFlashScreen,
      heroId: this.heroId,
      paddle: this.paddle,
      balls: this.balls,
      bricks: this.bricks,
      enemies: this.enemies,
      enemyProjectiles: this.enemyProjectiles,
      powerUps: this.powerUps,
      lasers: this.lasers,
      boss: this.boss,
      particles: extras.particles,
      isAttractMode: false,
      deathLineActive,
      deathLineDanger: danger,
      biomeIndex: this.biomeIndex,
      movementBounds,
      movementZoneState,
      chargeAimPoints,
      chargeRatio: this.paddle.chargeRatio,
      highContrastProjectiles: extras.highContrastProjectiles,
      dynamicCamera,
      camKick: extras.camKick,
      shakeOffset: extras.shakeOffset,
      vfxEvents: extras.vfxEvents,
    };
  }

  public buildSaveSnapshot(): ActiveRunSave | null {
    if (
      this.isTutorial ||
      this.endlessArcade ||
      this.gameMode !== 'expedition' ||
      !this.expeditionMap ||
      this.outcome !== 'none' ||
      this.phase === 'title' ||
      this.phase === 'gameover' ||
      this.phase === 'victory'
    ) {
      return null;
    }

    const completedSet = new Set(this.expeditionMap.completedNodeIds);
    let safePhase: ResumablePhase = 'map';
    let safeCurrentNodeId = this.expeditionMap.currentNodeId;
    const safeNodes = this.expeditionMap.nodes.map((n) => ({ ...n, nextIds: [...n.nextIds] }));

    if (
      this.phase === 'map' ||
      this.phase === 'draft' ||
      this.phase === 'event' ||
      this.phase === 'shop' ||
      this.phase === 'campfire'
    ) {
      safePhase = this.phase;
    } else {
      safePhase = 'map';
      safeCurrentNodeId =
        this.expeditionMap.completedNodeIds.length > 0
          ? this.expeditionMap.completedNodeIds[this.expeditionMap.completedNodeIds.length - 1]
          : null;
      for (const n of safeNodes) {
        n.visited = completedSet.has(n.id);
      }
    }

    return {
      version: 1,
      savedAt: '',
      heroId: this.heroId,
      gameMode: this.gameMode,
      calamityLevel: this.calamityLevel,
      stage: this.stage,
      biomeIndex: this.biomeIndex,
      regionName: this.regionName,
      lives: Math.max(1, this.lives),
      maxLives: this.maxLives,
      gold: this.gold,
      score: Math.round(this.score),
      shardsEarned: this.shardsEarned,
      forgeBonusDamage: this.forgeBonusDamage,
      bricksCleared: this.bricksCleared,
      enemiesDefeated: this.enemiesDefeated,
      bossesDefeated: this.bossesDefeated,
      maxCombo: this.maxCombo,
      parriesCount: this.parriesCount,
      undyingUsed: this.undyingUsed,
      activeAugments: { ...this.activeAugments },
      activeRelics: [...this.activeRelics],
      activeCurses: [...this.activeCurses],
      seenEventIds: [...this.seenEventIds],
      expeditionMap: {
        ...this.expeditionMap,
        currentNodeId: safeCurrentNodeId,
        nodes: safeNodes,
        completedNodeIds: [...this.expeditionMap.completedNodeIds],
      },
      phase: safePhase,
      draftChoices: [...this.draftChoices],
      activeEvent: this.activeEvent ? { ...this.activeEvent } : null,
      shopItems: this.shopItems.map((s) => ({ ...s })),
      campfireDone: this.campfireDone,
    };
  }

  public buildHudSnapshot(
    popups: Array<{ id: number; xPct: number; yPct: number; text: string; color: string; isCrit: boolean }>,
    padConnected: boolean,
    shownFps: number
  ): HudSnapshot {
    const laserQ = this.paddle.laserTimer > 0 ? Math.ceil(this.paddle.laserTimer * 10) / 10 : 0;
    const laserCdQ = this.paddle.laserCooldown > 0 ? Math.ceil(this.paddle.laserCooldown * 10) / 10 : 0;
    const laserCdMax = Number((LASER_COOLDOWN * this.modifiers.laserCooldownScale).toFixed(2));
    const wideQ = this.paddle.wideTimer > 0 ? Math.ceil(this.paddle.wideTimer * 10) / 10 : 0;
    const shieldQ = this.paddle.shieldTimer > 0 ? Math.ceil(this.paddle.shieldTimer * 10) / 10 : 0;
    const parryCdQ = this.paddle.parryCooldown > 0 ? Math.ceil(this.paddle.parryCooldown * 10) / 10 : 0;
    const dashCdQ = this.paddle.dashCooldown > 0 ? Math.ceil(this.paddle.dashCooldown * 10) / 10 : 0;
    const bannerVisible = this.stageBannerTimer > 0 ? 1 : 0;
    const calloutVisible = this.actionCalloutTimer > 0 ? 1 : 0;
    const ballStuck = this.balls.some((b) => b.stuckToPaddle);
    const isBoss = Boolean(this.boss && this.boss.active);
    const bossHp = Math.round(this.boss?.hp ?? 0);
    const bossMaxHp = Math.round(this.boss?.maxHp ?? 0);
    const score = Math.round(this.score);
    const bestScore = Math.round(this.bestScore);
    const currentNode = getNodeById(this.expeditionMap, this.expeditionMap?.currentNodeId ?? null);
    const maxBallRally = this.balls.reduce((acc, b) => Math.max(acc, b.rallyCount ?? 0), 0);
    const deathLineActive = this.gameMode === 'siege' || this.gameMode === 'tetris';
    const activeElites = this.enemies.filter((e) => e.isElite && !e.dying);
    const isEliteEncounter = currentNode?.type === 'elite' || activeElites.length > 0;
    const eliteLabel = activeElites[0]?.name ?? currentNode?.title ?? '精英守卫';
    const eliteHp = Math.round(activeElites.reduce((sum, e) => sum + e.hp, 0));
    const eliteMaxHp = Math.round(activeElites.reduce((sum, e) => sum + e.maxHp, 0));
    const chargeRatioQ = Number(this.paddle.chargeRatio.toFixed(2));

    const effectiveStatuses: ActiveStatusEffect[] = this.statusEffects.map((e) => ({
      ...e,
      remaining: Math.ceil(e.remaining * 10) / 10,
      tickTimer: Math.ceil(e.tickTimer * 10) / 10,
    }));
    if (this.paddle.stunTimer > 0 && !effectiveStatuses.some((e) => e.id === 'stunned')) {
      effectiveStatuses.push({
        id: 'stunned',
        remaining: Math.ceil(this.paddle.stunTimer * 10) / 10,
        duration: Math.max(0.9, this.paddle.stunTimer),
        tickTimer: 0,
      });
    }

    const momentumQ = Math.round(this.momentum);
    const momentumMeta = getMomentumTier(this.momentum);
    const comboMeter = this.getComboMeterState();

    const remainingBricks = countRemainingClearableBricks(this.bricks);
    const remainingEnemies = this.enemies.filter((e) => !e.dying).length;
    const isEn = this.language === 'en';
    let clearConditionText = '';
    let clearConditionDetail = '';
    if (this.isTutorial) {
      clearConditionText = isEn ? 'Complete Training Drills' : '完成演武校准步骤';
      clearConditionDetail = isEn ? `Step ${this.tutorialStep}/4` : `进度 ${this.tutorialStep}/4`;
    } else if (isBoss) {
      clearConditionText = isEn ? `Defeat [${this.boss?.name ?? 'Warden'}]` : `击破领主【${this.boss?.name ?? '首领'}】`;
      clearConditionDetail = isEn ? `HP ${bossHp}/${bossMaxHp}` : `剩余血量 ${bossHp}/${bossMaxHp}`;
    } else if (this.gameMode === 'siege' && this.encounterGoalTarget > 0) {
      clearConditionText = isEn ? `Break ${this.encounterGoalTarget} Blocks & Hold the Line` : `破除 ${this.encounterGoalTarget} 块阵石并守住死线`;
      clearConditionDetail = `${this.encounterGoalCurrent}/${this.encounterGoalTarget}`;
    } else if (this.gameMode === 'siege' && this.endlessArcade) {
      clearConditionText = isEn ? 'Endless Siege · Hold the Crimson Line' : '无尽压境波次 · 守住赤红死线';
      clearConditionDetail = isEn ? `Wave ${this.siegeWave} · Broken ${this.bricksCleared}` : `第 ${this.siegeWave} 波 · 已破 ${this.bricksCleared}`;
    } else if (this.gameMode === 'tetris' && this.encounterGoalTarget > 0) {
      clearConditionText = isEn ? `Clear ${this.encounterGoalTarget} Falling Formations` : `全消 ${this.encounterGoalTarget} 组降临方阵`;
      clearConditionDetail = `${this.encounterGoalCurrent}/${this.encounterGoalTarget}`;
    } else if (this.gameMode === 'tetris' && this.endlessArcade) {
      clearConditionText = isEn ? 'Endless Blockfall · Hold the Crimson Line' : '无尽方块阵 · 守住赤红死线';
      clearConditionDetail = isEn ? `Cleared ${this.tetrisClearedCount} Sets` : `已全消 ${this.tetrisClearedCount} 组`;
    } else {
      const parts: string[] = [];
      if (remainingBricks > 0) parts.push(isEn ? `Blocks ${remainingBricks}` : `剩余石阵 ${remainingBricks}`);
      if (remainingEnemies > 0) parts.push(isEn ? `Foes ${remainingEnemies}` : `魔物 ${remainingEnemies}`);
      clearConditionText = isEn
        ? remainingEnemies > 0 ? 'Clear Blocks & Defeat Guardians' : 'Shatter All Breakable Blocks'
        : remainingEnemies > 0 ? '清空可毁石阵并消灭魔物' : '击碎场内全部可毁石阵';
      clearConditionDetail = parts.length > 0 ? parts.join(' · ') : isEn ? 'Sector Nearly Clear' : '区域即将肃清';
    }

    const parryCdMax = Number((PARRY_COOLDOWN * this.modifiers.parryCooldownScale).toFixed(2));
    const dashCdMax = Number((DASH_COOLDOWN * this.modifiers.dashCooldownScale).toFixed(2));
    const coachPrompt = getFirstRunCoachPrompt(this.coachState, this.language, padConnected);
    const modeNodeTitle = this.isTutorial
      ? isEn ? 'Training Grounds' : '演武教学试炼'
      : currentNode?.title ??
        (this.gameMode === 'siege'
          ? isEn ? 'Crimson Siege' : '绝境压境'
          : this.gameMode === 'tetris'
            ? isEn ? 'Blockfall' : '方块降临'
            : isEn ? `Floor ${this.stage}` : `第 ${this.stage} 层`);

    return {
      phase: this.phase,
      score,
      bestScore,
      stage: this.stage,
      nodeTitle: modeNodeTitle,
      nodeHazard: currentNode?.hazardTag ?? '',
      biomeIndex: this.biomeIndex,
      regionName: this.regionName,
      scoreBonusShards: this.scoreBonusShards,
      runRank: this.runRank,
      isTutorial: this.isTutorial,
      tutorialStep: this.tutorialStep,
      tutorialLabel: this.tutorialLabel,
      momentum: momentumQ,
      momentumTier: momentumMeta.tier,
      momentumLabel: momentumMeta.label,
      feedbackFlashSeq: this.feedbackFlashSeq,
      comboMeterFill: comboMeter.fill,
      comboMeterTier: comboMeter.tier,
      comboMeterLabel: comboMeter.label,
      comboBurstSeq: this.comboBurstSeq,
      inkSplatterSeq: this.inkSplatterSeq,
      inkSplatterKind: this.inkSplatterKind,
      inkSplatterIntensity: this.inkSplatterIntensity,
      statusEffects: effectiveStatuses,
      popups,
      clearConditionText,
      clearConditionDetail,
      remainingBricks,
      remainingEnemies,
      calamityLevel: this.calamityLevel,
      gamepadConnected: padConnected,
      fps: shownFps,
      lives: this.lives,
      maxLives: this.maxLives,
      gold: this.gold,
      combo: this.combo,
      maxCombo: this.maxCombo,
      maxBallRally,
      parriesCount: this.parriesCount,
      shardsEarned: this.shardsEarned,
      totalShards: this.metaState.shards + this.shardsEarned,
      isBossStage: isBoss,
      bossName: this.boss?.name ?? '',
      bossHp,
      bossMaxHp,
      laserTime: laserQ,
      laserCooldown: laserCdQ,
      laserCooldownMax: laserCdMax,
      wideTime: wideQ,
      shieldTime: shieldQ,
      parryCooldown: parryCdQ,
      parryActive: this.paddle.parryTimer > 0,
      blockActive: this.paddle.blockActive,
      dashCooldown: dashCdQ,
      dashActive: this.paddle.dashTimer > 0,
      ballStuck,
      stageBannerText: this.stageBannerText,
      stageBannerTimer: bannerVisible,
      actionCalloutText: this.actionCalloutText,
      actionCalloutTimer: calloutVisible,
      outcome: this.outcome,
      bricksCleared: this.bricksCleared,
      enemiesDefeated: this.enemiesDefeated,
      bossesDefeated: this.bossesDefeated,
      activeAugments: { ...this.activeAugments },
      activeRelics: [...this.activeRelics],
      activeCurses: [...this.activeCurses],
      draftChoices: [...this.draftChoices],
      expeditionMap: this.expeditionMap
        ? {
            ...this.expeditionMap,
            nodes: this.expeditionMap.nodes.map((n) => ({ ...n })),
            completedNodeIds: [...this.expeditionMap.completedNodeIds],
          }
        : null,
      activeEvent: this.activeEvent ? { ...this.activeEvent } : null,
      shopItems: this.shopItems.map((s) => ({ ...s })),
      campfireDone: this.campfireDone,
      forgeBonusDamage: this.forgeBonusDamage,
      gameMode: this.gameMode,
      deathLineActive,
      lineMarginPx: this.lineMarginPx,
      siegeWave: this.siegeWave,
      tetrisClearedCount: this.tetrisClearedCount,
      encounterGoalCurrent: this.encounterGoalCurrent,
      encounterGoalTarget: this.encounterGoalTarget,
      heroId: this.heroId,
      chargeRatio: chargeRatioQ,
      isCharging: this.paddle.isCharging,
      isEliteEncounter,
      eliteLabel,
      eliteHp,
      eliteMaxHp,
      parryCooldownMax: parryCdMax,
      dashCooldownMax: dashCdMax,
      coachPrompt,
    };
  }

  /**
   * Computes a canonical 64-bit hex digest over all deterministic gameplay state.
   */
  public computeStateHash(): string {
    const h = new StateHasher();
    h.u32(this.seed)
      .u32(this.prng.getState())
      .u32(this.tickCount)
      .u32(this.nextEntityId)
      .str(this.phase)
      .str(this.outcome)
      .str(this.heroId)
      .str(this.gameMode)
      .u32(this.calamityLevel)
      .u32(this.stage)
      .u32(this.lives)
      .u32(this.maxLives)
      .u32(this.gold)
      .u32(Math.round(this.score))
      .u32(this.shardsEarned)
      .u32(this.combo)
      .u32(this.maxCombo)
      .f64(this.momentum)
      .u32(this.parriesCount)
      .u32(this.bricksCleared)
      .u32(this.enemiesDefeated)
      .u32(this.bossesDefeated)
      .u32(this.forgeBonusDamage)
      .u32(this.counterStrikeBonus)
      .bool(this.undyingUsed)
      .f64(this.stageAdvancePendingTimer)
      .f64(this.gameOverDelayTimer)
      .f64(this.paddle.x)
      .f64(this.paddle.y)
      .f64(this.paddle.vx)
      .f64(this.paddle.vy ?? 0)
      .f64(this.paddle.width)
      .f64(this.paddle.swingTimer)
      .f64(this.paddle.parryTimer)
      .f64(this.paddle.parryCooldown)
      .f64(this.paddle.dashTimer)
      .f64(this.paddle.dashCooldown)
      .f64(this.paddle.shieldTimer)
      .f64(this.paddle.laserTimer)
      .f64(this.paddle.wideTimer)
      .f64(this.paddle.stunTimer)
      .bool(this.paddle.isCharging)
      .f64(this.paddle.chargeRatio);

    h.u32(this.balls.length);
    for (const b of this.balls) {
      h.u32(b.id)
        .f64(b.x)
        .f64(b.y)
        .f64(b.vx)
        .f64(b.vy)
        .f64(b.speed)
        .bool(b.stuckToPaddle)
        .bool(b.charged)
        .u32(b.rallyCount);
    }

    h.u32(this.bricks.length);
    for (const br of this.bricks) {
      h.u32(br.id).f64(br.x).f64(br.y).u32(br.hp).str(br.kind).bool(br.dying);
    }

    h.u32(this.enemies.length);
    for (const e of this.enemies) {
      h.u32(e.id).f64(e.x).f64(e.y).u32(e.hp).f64(e.attackTimer).bool(e.diving).bool(e.dying);
    }

    h.u32(this.enemyProjectiles.length);
    for (const p of this.enemyProjectiles) {
      h.u32(p.id).f64(p.x).f64(p.y).f64(p.vx).f64(p.vy).bool(p.deflected);
    }

    h.u32(this.lasers.length);
    for (const l of this.lasers) {
      h.u32(l.id).f64(l.x).f64(l.y).u32(l.damage);
    }

    h.u32(this.powerUps.length);
    for (const pu of this.powerUps) {
      h.u32(pu.id).f64(pu.x).f64(pu.y).str(pu.kind);
    }

    if (this.boss) {
      h.bool(this.boss.active)
        .u32(this.boss.hp)
        .f64(this.boss.x)
        .f64(this.boss.y)
        .str(this.boss.pattern)
        .f64(this.boss.patternTimer)
        .f64(this.boss.telegraphTimer)
        .bool(this.boss.dying);
    } else {
      h.u32(0);
    }

    for (const [k, v] of Object.entries(this.activeAugments).sort(([a], [b]) => a.localeCompare(b))) {
      h.str(k).u32(v ?? 0);
    }
    for (const r of this.activeRelics) h.str(r);
    for (const c of this.activeCurses) h.str(c);
    if (this.expeditionMap) {
      h.str(this.expeditionMap.currentNodeId ?? '');
      for (const id of this.expeditionMap.completedNodeIds) h.str(id);
    }
    for (const [src, dmg] of Object.entries(this.telemetry.damageBySource).sort(([a], [b]) => a.localeCompare(b))) {
      h.str(src).u32(dmg);
    }

    return h.digest();
  }
}
