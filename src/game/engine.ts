import { ArcadeAudio } from './audio';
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
  LIGHT_ATTACK_COOLDOWN,
  MAX_LIVES,
  PADDLE_BASE_WIDTH,
  PADDLE_HEIGHT,
  PADDLE_KEY_SPEED,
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
import { CURSE_MAP, rollRandomCurse } from './curses';
import { generateShopInventory, pickRandomEvent, resolveEventChoice } from './events';
import { HERO_MAP } from './heroes';
import { generateExpeditionMap, getNodeById, getReachableNodeIds, getRegionForRow } from './map';
import {
  applyPowerUpMagnet,
  applyWallCollisions,
  attemptActivePaddleCatch,
  checkCircleRectCollision,
  checkParryDeflect,
  clamp,
  clampPaddlePosition,
  computeBallStrikeDamage,
  countRemainingClearableBricks,
  enforceMinimumVerticalVelocity,
  findExplosiveChainTargets,
  getEffectivePaddleWidth,
  reflectBallOffPaddle,
  rollPowerUpKind,
  spawnMultiBalls,
  updateBossMovement,
  updateEnemyMovement,
} from './physics';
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
import { RELIC_MAP, rollAvailableRelic } from './relics';
import { ThreeArenaRenderer } from './renderer3d';
import { computeRunModifiers, computeRunRankAndBonus, rollAugmentChoices } from './roguelike';
import { ScreenShakeController } from './screenShake';
import { GameSettings, getShakeScale, loadSettings, saveSettings } from './settings';
import { applyMomentumGain, decayMomentum, evaluateComboMilestone, getMomentumTier } from './feedback';
import {
  ComboMeterTier,
  computeComboMeterState,
  evaluateComboTierTransition,
} from './comboMeter';
import {
  computeDamageSplatterIntensity,
  InkSplatterKind,
  shouldTriggerClearSplatter,
} from './inkSplatter';
import {
  createBossShieldBricks,
  createEliteChampion,
  createEncounterLayout,
  createStageLayout,
  createTutorialLayout,
  isBossStage,
} from './stages';
import {
  applyStatusEffect,
  computeStatusMoveMultiplier,
  STATUS_EFFECT_MAP,
  stepStatusEffects,
} from './statusEffects';
import {
  ActiveEventState,
  ActiveStatusEffect,
  AugmentId,
  Ball,
  BossEntity,
  Brick,
  CurseId,
  DamagePopup,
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

const PARTICLE_POOL_SIZE = 400;

export class PrismBreakerEngine {
  private mountEl: HTMLElement;
  private renderer: ThreeArenaRenderer;
  public audio: ArcadeAudio;
  private onHudChange: (snapshot: HudSnapshot) => void;
  private onMuteSync: (muted: boolean) => void;
  private onRunEnd: (result: { shardsEarned: number; stage: number; bossesDefeated: number }) => void;

  private frameHandle: number | null = null;
  private isTimeoutHandle = false;
  private destroyed = false;

  private resizeObserver: ResizeObserver | null = null;
  private lastFrameMs = 0;
  private elapsedTime = 0;
  private nextEntityId = 1;

  // Game & Adventure Expedition state
  private phase: GamePhase = 'title';
  private heroId: HeroId = 'vanguard';
  private metaState: MetaState;
  private modifiers: RunModifiers;
  private activeAugments: Partial<Record<AugmentId, number>> = {};
  private activeRelics: RelicId[] = [];
  private activeCurses: CurseId[] = [];
  private draftChoices: RoguelikeAugment[] = [];
  private expeditionMap: ExpeditionMap | null = null;
  private activeEvent: ActiveEventState | null = null;
  private seenEventIds: string[] = [];
  private shopItems: ShopItem[] = [];
  private campfireDone = false;
  private forgeBonusDamage = 0;
  private counterStrikeBonus = 0;
  private undyingUsed = false;

  private score = 0;
  private bestScore = 0;
  private stage = 1;
  private gameMode: GameMode = 'expedition';
  private endlessArcade = false;
  private siegeWave = 1;
  private siegeSpawnTimer = 0;
  private siegeWaveProgress = 0;
  private tetrisSpawnTimer = 0;
  private tetrisClearedCount = 0;
  private tetrisLaneCursor = 0;
  private encounterGoalCurrent = 0;
  private encounterGoalTarget = 0;
  private lineMarginPx = -1;
  private lives = 4;
  private maxLives = MAX_LIVES;
  private gold = 60;
  private combo = 0;
  private maxCombo = 0;
  private parriesCount = 0;
  private bricksCleared = 0;
  private enemiesDefeated = 0;
  private volatileCounter = 0;
  private bossesDefeated = 0;
  private shardsEarned = 0;
  private scoreBonusShards = 0;
  private runRank: 'S' | 'A' | 'B' | 'C' = 'C';
  private biomeIndex = 0;
  private regionName = '灰烬外城';
  private outcome: 'none' | 'victory' | 'defeat' = 'none';

  // Tutorial state
  private isTutorial = false;
  private tutorialStep = 0;
  private tutorialMoveAccum = 0;
  private tutorialLabel = '';

  // Juice, settings & positive feedback state
  private settings: GameSettings = loadSettings();
  private screenShake = new ScreenShakeController();
  private momentum = 0;
  private momentumHoldTimer = 0;
  private feedbackFlashSeq = 0;
  private comboMeterTier: ComboMeterTier = 0;
  private comboBurstSeq = 0;
  private inkSplatterSeq = 0;
  private inkSplatterKind: InkSplatterKind = 'damage';
  private inkSplatterIntensity = 0;
  private hitstopTimer = 0;
  private hitFlashScreen = 0;
  private popups: Array<DamagePopup & { age: number; maxAge: number }> = [];
  private stageBannerText = '';
  private stageBannerTimer = 0;
  private actionCalloutText = '';
  private actionCalloutTimer = 0;
  private stageAdvancePendingTimer = 0;
  private gameOverDelayTimer = 0;
  private lastHudPushTime = 0;
  private lastHudKey = '';
  private needsStaticRepaint = true;

  // Entities
  private paddle: Paddle;
  private balls: Ball[] = [];
  private bricks: Brick[] = [];
  private enemies: EnemyEntity[] = [];
  private enemyProjectiles: EnemyProjectile[] = [];
  private powerUps: PowerUpDrop[] = [];
  private lasers: LaserBolt[] = [];
  private boss: BossEntity | null = null;
  private statusEffects: ActiveStatusEffect[] = [];

  // Zero-GC 3D particle pool & shader VFX queue
  private particles: Particle[] = [];
  private particleCursor = 0;
  private pendingVfxEvents: VfxEvent[] = [];

  // Input hub
  private heldKeys = new Set<string>();
  private justPressedKeys = new Set<string>();
  private pointerActive = false;
  private pointerTargetX = ARENA_WIDTH / 2;
  private pointerDown = false;
  private pointerRightDown = false;
  private pointerJustClicked = false;
  private attackJustReleased = false;
  private chargeElapsed = 0;
  private suppressChargeUntilRelease = false;
  private unswungCueCooldown = 0;
  private lastMoveDir = 1;

  // Attract-mode demo state
  private attractBricks: Brick[] = [];
  private attractBall: Ball;
  private attractPaddle: Paddle;

  constructor(
    mountEl: HTMLElement,
    initialBestScore: number,
    initialMeta: MetaState,
    onHudChange: (snapshot: HudSnapshot) => void,
    onMuteSync: (muted: boolean) => void,
    onRunEnd: (result: { shardsEarned: number; stage: number; bossesDefeated: number }) => void
  ) {
    this.mountEl = mountEl;
    this.bestScore = initialBestScore;
    this.metaState = initialMeta;
    this.modifiers = computeRunModifiers({}, initialMeta, [], 0);
    this.onHudChange = onHudChange;
    this.onMuteSync = onMuteSync;
    this.onRunEnd = onRunEnd;

    this.renderer = new ThreeArenaRenderer(mountEl);
    this.audio = new ArcadeAudio();
    this.applySettingsToSystems();

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 1,
        color: '#e09f3e',
        life: 0,
        maxLife: 0.4,
        drag: 0.95,
      });
    }

    this.paddle = this.createPaddle();
    this.attractPaddle = this.createPaddle();
    this.attractBall = this.createBall(false, 0);
    this.setupAttractMode();
  }

  private nextId = (): number => {
    return this.nextEntityId++;
  };

  private createPaddle(): Paddle {
    const baseW = Math.round(PADDLE_BASE_WIDTH * (this.modifiers?.paddleWidthScale ?? 1));
    return {
      x: ARENA_WIDTH / 2,
      y: PADDLE_Y,
      width: baseW,
      baseWidth: baseW,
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

  private createBall(stuck: boolean, offsetIndex = 0): Ball {
    const baseSpeed = Math.min(BALL_MAX_SPEED, BALL_BASE_SPEED + (this.stage - 1) * 18);
    const speed = Math.min(BALL_MAX_SPEED * 1.25, baseSpeed * (this.modifiers?.ballSpeedScale ?? 1));
    const spread =
      offsetIndex === 0
        ? Math.random() * 0.28 - 0.14
        : (offsetIndex % 2 === 0 ? 1 : -1) * 0.28 * Math.ceil(offsetIndex / 2);
    const angle = -Math.PI * 0.5 + spread;
    return {
      id: this.nextId(),
      x: this.paddle.x,
      y: PADDLE_Y - BALL_RADIUS - 1,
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

  private setupAttractMode(): void {
    const layout = createStageLayout(1, this.nextId);
    this.attractBricks = layout.bricks;
    this.attractPaddle = this.createPaddle();
    this.attractBall = {
      id: this.nextId(),
      x: ARENA_WIDTH * 0.42,
      y: 420,
      vx: 260,
      vy: -340,
      radius: BALL_RADIUS,
      speed: 428,
      stuckToPaddle: false,
      paddleOffset: 0,
      charged: false,
      rallyCount: 0,
      trail: [],
    };
  }

  public mount(): void {
    this.bindEvents();
    this.handleResize();
    this.applySettingsToSystems();
    this.syncBodyState();
    this.pushHudSnapshot(true);
    this.renderCurrentScene();
    this.lastFrameMs = performance.now();
    this.scheduleNextTick();
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.frameHandle !== null) {
      if (this.isTimeoutHandle) {
        clearTimeout(this.frameHandle);
      } else {
        cancelAnimationFrame(this.frameHandle);
      }
      this.frameHandle = null;
    }
    this.unbindEvents();
    this.renderer.dispose();
  }

  public getCanvas(): HTMLCanvasElement {
    return this.renderer.getCanvas();
  }

  public getSettings(): GameSettings {
    return { ...this.settings };
  }

  public updateSettings(next: GameSettings): GameSettings {
    this.settings = saveSettings(next);
    this.applySettingsToSystems();
    this.needsStaticRepaint = true;
    return { ...this.settings };
  }

  private applySettingsToSystems(): void {
    this.audio.applyAudioSettings({
      masterVolume: this.settings.masterVolume,
      muted: this.settings.muted,
      reverbEnabled: this.settings.reverbEnabled,
    });
    this.onMuteSync(this.settings.muted);
    this.renderer.applyGraphicsSettings(this.settings);
    this.screenShake.setIntensityScale(getShakeScale(this.settings.screenShake));
  }

  public updateMetaState(meta: MetaState): void {
    this.metaState = meta;
    this.modifiers = computeRunModifiers(
      this.activeAugments,
      meta,
      this.activeRelics,
      this.forgeBonusDamage,
      this.activeCurses,
      this.heroId
    );
    this.pushHudSnapshot(true);
  }

  public setBestScore(score: number): void {
    if (score > this.bestScore) {
      this.bestScore = score;
      this.pushHudSnapshot(true);
    }
  }

  public setSelectedHero(heroId: HeroId): void {
    this.heroId = heroId;
    this.recomputeModifiers();
    this.needsStaticRepaint = true;
    this.pushHudSnapshot(true);
  }

  /**
   * Starts a fresh Action-Adventure Expedition!
   * When directStage is passed (e.g. ?autostart=1 or ?stage=5), enters combat directly for instant play;
   * otherwise opens the Slay-the-Spire branching Expedition Map so the player plans their route.
   */
  public startNewGame(
    directStage = 0,
    fromUserGesture = true,
    mode: GameMode = 'expedition',
    heroId?: HeroId
  ): void {
    if (fromUserGesture) {
      this.audio.unlock();
    }
    this.clearInputs();
    if (heroId) {
      this.heroId = heroId;
    }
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

    this.modifiers = computeRunModifiers(
      this.activeAugments,
      this.metaState,
      this.activeRelics,
      this.forgeBonusDamage,
      this.activeCurses,
      this.heroId
    );

    this.isTutorial = false;
    this.tutorialStep = 0;
    this.tutorialMoveAccum = 0;
    this.tutorialLabel = '';
    this.biomeIndex = 0;
    this.regionName = getRegionForRow(0).name;
    this.score = 0;
    this.stage = Math.max(1, directStage || 1);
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
    this.screenShake.reset();
    this.momentum = 0;
    this.momentumHoldTimer = 0;
    this.feedbackFlashSeq = 0;
    this.comboMeterTier = 0;
    this.comboBurstSeq = 0;
    this.inkSplatterSeq = 0;
    this.inkSplatterIntensity = 0;
    this.hitstopTimer = 0;
    this.hitFlashScreen = 0;
    this.popups = [];
    this.stageAdvancePendingTimer = 0;
    this.gameOverDelayTimer = 0;
    this.actionCalloutText = '';
    this.actionCalloutTimer = 0;
    this.pendingVfxEvents = [];
    this.statusEffects = [];
    this.clearPools();

    this.expeditionMap = generateExpeditionMap(1);
    this.paddle = this.createPaddle();

    if (mode === 'siege') {
      this.loadSiegeEncounter();
      this.phase = 'playing';
    } else if (mode === 'tetris') {
      this.loadTetrisEncounter();
      this.phase = 'playing';
    } else if (directStage >= 1) {
      // Auto-select matching row node for direct URL testing (?autostart=1 / ?stage=5)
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
      this.phase = 'map';
    }

    this.needsStaticRepaint = true;
    this.syncBodyState();
    this.pushHudSnapshot(true);
    this.renderCurrentScene();
  }

  public startTutorial(fromUserGesture = true): void {
    if (fromUserGesture) {
      this.audio.unlock();
    }
    this.clearInputs();
    this.endlessArcade = false;
    this.gameMode = 'expedition';
    this.isTutorial = true;
    this.tutorialStep = 1;
    this.tutorialMoveAccum = 0;
    this.tutorialLabel = '步骤 1/4：左右走位，点击左键或空格发球';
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
    this.screenShake.reset();
    this.momentum = 0;
    this.momentumHoldTimer = 0;
    this.feedbackFlashSeq = 0;
    this.comboMeterTier = 0;
    this.comboBurstSeq = 0;
    this.inkSplatterSeq = 0;
    this.inkSplatterIntensity = 0;
    this.hitstopTimer = 0;
    this.hitFlashScreen = 0;
    this.popups = [];
    this.stageAdvancePendingTimer = 0;
    this.gameOverDelayTimer = 0;
    this.pendingVfxEvents = [];
    this.statusEffects = [];
    this.clearPools();

    this.modifiers = computeRunModifiers({}, this.metaState, [], 0, [], this.heroId);
    this.paddle = this.createPaddle();
    this.loadTutorialStep(1);
    this.phase = 'playing';
    this.needsStaticRepaint = true;
    this.syncBodyState();
    this.pushHudSnapshot(true);
    this.renderCurrentScene();
    this.getCanvas().focus();
  }

  public skipTutorial(): void {
    if (!this.isTutorial) return;
    this.isTutorial = false;
    this.tutorialStep = 0;
    this.returnToTitle();
  }

  private loadTutorialStep(step: number): void {
    this.tutorialStep = step;
    this.momentum = 0;
    this.momentumHoldTimer = 0;
    const layout = createTutorialLayout(step, this.nextId);
    this.bricks = layout.bricks;
    this.assignBrickSpawnTimers(this.bricks);
    this.enemies = layout.enemies;
    this.boss = null;
    this.enemyProjectiles = [];
    this.powerUps = [];
    this.lasers = [];
    this.paddle.x = ARENA_WIDTH / 2;
    this.paddle.stunTimer = 0;
    this.paddle.isCharging = false;
    this.paddle.chargeRatio = 0;
    this.chargeElapsed = 0;
    this.balls = [this.createBall(true, 0)];

    if (step === 1) {
      this.tutorialLabel = '步骤 1/4：A/D 或鼠标移动，左键/空格发球';
      this.stageBannerText = '演武 · 走位与发球';
    } else if (step === 2) {
      this.tutorialLabel = '步骤 2/4：光球落回时点击左键/空格，挥剑击碎 3 块石阵';
      this.stageBannerText = '演武 · 挥剑接球';
    } else if (step === 3) {
      this.tutorialLabel = '步骤 3/4：长按左键/空格蓄力，重击破甲！';
      this.stageBannerText = '演武 · 蓄力破甲';
    } else {
      this.tutorialLabel = '步骤 4/4：按右键/Shift 盾反或挥剑击败石像鬼';
      this.stageBannerText = '演武 · 盾反破敌';
    }
    this.stageBannerTimer = 2.0;
    this.audio.playPowerUp();
  }

  public selectMapNode(nodeId: string): void {
    if (this.phase !== 'map' || !this.expeditionMap) return;
    const reachable = getReachableNodeIds(this.expeditionMap);
    if (!reachable.includes(nodeId)) return;

    const node = getNodeById(this.expeditionMap, nodeId);
    if (!node) return;

    this.audio.unlock();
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
      this.getCanvas().focus();
    } else if (node.type === 'boss') {
      this.gameMode = 'expedition';
      this.encounterGoalCurrent = 0;
      this.encounterGoalTarget = 0;
      this.loadCombatEncounter(this.stage, 'boss', node.encounterSeed, node.title);
      this.phase = 'playing';
      this.getCanvas().focus();
    } else if (node.type === 'event') {
      if (this.activeRelics.includes('guild_seal')) {
        this.addGold(35);
      }
      this.activeEvent = pickRandomEvent(this.seenEventIds);
      this.seenEventIds.push(this.activeEvent.id);
      this.phase = 'event';
    } else if (node.type === 'shop') {
      this.shopItems = generateShopInventory(
        this.activeRelics,
        this.activeAugments,
        this.modifiers.shopDiscount
      );
      this.phase = 'shop';
    } else if (node.type === 'campfire') {
      this.campfireDone = false;
      this.phase = 'campfire';
    }

    this.needsStaticRepaint = true;
    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  public chooseEventOption(choiceId: string): void {
    if (this.phase !== 'event' || !this.activeEvent || this.activeEvent.resolvedText) return;
    this.audio.unlock();
    this.audio.playPowerUp();

    const res = resolveEventChoice(
      this.activeEvent.id,
      choiceId,
      this.activeRelics,
      this.activeAugments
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
    }
    if (res.grantedAugmentId) {
      this.activeAugments = {
        ...this.activeAugments,
        [res.grantedAugmentId]: (this.activeAugments[res.grantedAugmentId] ?? 0) + 1,
      };
    }
    if (res.cleanseCurse) {
      this.cleanseOneCurse();
    }

    this.recomputeModifiers();
    this.activeEvent = {
      ...this.activeEvent,
      resolvedText: res.message,
    };
    this.pushHudSnapshot(true);
  }

  public finishEvent(): void {
    if (this.phase !== 'event') return;
    this.completeCurrentMapNode();
    this.activeEvent = null;
    this.phase = 'map';
    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  public buyShopItem(itemId: string): void {
    if (this.phase !== 'shop') return;
    const item = this.shopItems.find((i) => i.id === itemId);
    if (!item || item.sold || this.gold < item.price) return;
    if (item.kind === 'cleanse' && this.activeCurses.length === 0) return;

    this.audio.unlock();
    this.audio.playPowerUp();
    this.gold -= item.price;
    item.sold = true;

    if (item.kind === 'relic' && item.relicId && !this.activeRelics.includes(item.relicId)) {
      this.activeRelics = [...this.activeRelics, item.relicId];
    } else if (item.kind === 'augment' && item.augmentId) {
      this.activeAugments = {
        ...this.activeAugments,
        [item.augmentId]: (this.activeAugments[item.augmentId] ?? 0) + 1,
      };
    } else if (item.kind === 'heal') {
      this.lives = Math.min(this.maxLives, this.lives + 2);
    } else if (item.kind === 'forge') {
      this.forgeBonusDamage += 1;
    } else if (item.kind === 'cleanse') {
      this.cleanseOneCurse();
    }

    this.recomputeModifiers();
    this.shopItems = [...this.shopItems];
    this.pushHudSnapshot(true);
  }

  public grantRelic(relicId: RelicId): void {
    if (this.activeRelics.includes(relicId)) return;
    this.activeRelics = [...this.activeRelics, relicId];
    this.recomputeModifiers();
    this.pushHudSnapshot(true);
  }

  public applyStatusDebuff(id: StatusEffectId, duration?: number): void {
    if (id === 'stunned') {
      this.paddle.stunTimer = Math.max(this.paddle.stunTimer, duration ?? 0.9);
      this.pushHudSnapshot(true);
      return;
    }
    this.statusEffects = applyStatusEffect(this.statusEffects, id, duration);
    const def = STATUS_EFFECT_MAP[id];
    if (def) {
      this.spawnParticles(this.paddle.x, this.paddle.y, def.accent, 10, 160);
      this.showCallout(`${def.name} · ${def.effectSummary}！`);
    }
    this.pushHudSnapshot(true);
  }

  public triggerInkSplatter(kind: InkSplatterKind, intensity = 0.8): void {
    this.inkSplatterSeq += 1;
    this.inkSplatterKind = kind;
    this.inkSplatterIntensity = Math.max(0.45, Math.min(1, intensity));
    this.pushHudSnapshot(true);
  }

  public setTestRally(rallyCount: number, comboCount = 0): void {
    if (this.balls.length > 0) {
      this.balls[0].rallyCount = Math.max(0, Math.floor(rallyCount));
    }
    this.combo = Math.max(0, Math.floor(comboCount));
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.pushHudSnapshot(true);
  }

  public leaveShop(): void {
    if (this.phase !== 'shop') return;
    this.completeCurrentMapNode();
    this.shopItems = [];
    this.phase = 'map';
    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  public chooseCampfireAction(action: 'rest' | 'forge' | 'meditate' | 'cleanse'): void {
    if (this.phase !== 'campfire' || this.campfireDone) return;
    this.audio.unlock();
    this.audio.playPowerUp();

    if (action === 'rest') {
      this.lives = Math.min(this.maxLives, this.lives + 2);
      this.campfireDone = true;
      this.pushHudSnapshot(true);
      return;
    }

    if (action === 'forge') {
      this.forgeBonusDamage += 1;
      this.recomputeModifiers();
      this.campfireDone = true;
      this.pushHudSnapshot(true);
      return;
    }

    if (action === 'cleanse') {
      if (this.activeCurses.length === 0) return;
      this.cleanseOneCurse();
      this.campfireDone = true;
      this.pushHudSnapshot(true);
      return;
    }

    // Meditate triggers an immediate Augment Draft!
    this.campfireDone = true;
    const choices = rollAugmentChoices(this.activeAugments, 3);
    if (choices.length > 0) {
      this.draftChoices = choices;
      this.phase = 'draft';
      this.syncBodyState();
    }
    this.pushHudSnapshot(true);
  }

  public leaveCampfire(): void {
    if (this.phase !== 'campfire') return;
    this.completeCurrentMapNode();
    this.phase = 'map';
    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  public selectAugment(augmentId: AugmentId): void {
    if (this.phase !== 'draft') return;
    this.audio.unlock();
    this.audio.playPowerUp();

    this.activeAugments = {
      ...this.activeAugments,
      [augmentId]: (this.activeAugments[augmentId] ?? 0) + 1,
    };
    this.recomputeModifiers();

    if (augmentId === 'repair_core') {
      this.lives = Math.min(this.maxLives, this.lives + 1);
      this.addGold(40);
    }

    this.draftChoices = [];
    if (!this.endlessArcade) {
      this.completeCurrentMapNode();
      this.phase = 'map';
    } else {
      this.phase = 'playing';
    }
    this.needsStaticRepaint = true;
    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  public triggerParry(): void {
    if (this.phase !== 'playing') return;
    if (this.paddle.parryCooldown > 0 || this.paddle.stunTimer > 0) return;
    this.audio.unlock();
    this.paddle.parryTimer = PARRY_DURATION;
    this.paddle.guardTimer = Math.max(this.paddle.guardTimer, this.modifiers.guardDurationBonus);
    this.paddle.blockActive = true;
    this.paddle.parryCooldown = PARRY_COOLDOWN * this.modifiers.parryCooldownScale;
    this.paddle.squashX = 1.12;
    this.paddle.squashY = 1.25;
    this.audio.playBlock();
    this.spawnParticles(this.paddle.x, this.paddle.y - 12, '#e09f3e', 10, 210);
    this.emitVfx('slash', this.paddle.x, this.paddle.y - 10, '#e09f3e', 2.8);
  }

  public triggerDash(preferredDir?: number): void {
    if (this.phase !== 'playing') return;
    if (this.paddle.dashCooldown > 0 || this.paddle.stunTimer > 0) return;
    this.audio.unlock();
    const moveLeft = this.heldKeys.has('ArrowLeft') || this.heldKeys.has('KeyA');
    const moveRight = this.heldKeys.has('ArrowRight') || this.heldKeys.has('KeyD');
    const dir = preferredDir ?? (moveRight ? 1 : moveLeft ? -1 : this.lastMoveDir);
    this.paddle.dashDir = dir >= 0 ? 1 : -1;
    this.paddle.dashTimer = DASH_DURATION;
    this.paddle.dashCooldown = DASH_COOLDOWN * this.modifiers.dashCooldownScale;
    this.paddle.invulnTimer = DASH_DURATION + 0.08;
    this.audio.playSwordWave();
    this.spawnParticles(this.paddle.x, this.paddle.y, '#5b9bd5', 10, 220);
    this.emitVfx('dash', this.paddle.x, this.paddle.y, '#5b9bd5');
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.clearInputs();
    this.phase = 'paused';
    this.needsStaticRepaint = true;
    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.clearInputs();
    this.phase = 'playing';
    this.needsStaticRepaint = true;
    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  public returnToTitle(): void {
    this.clearInputs();
    this.clearPools();
    this.screenShake.reset();
    this.hitstopTimer = 0;
    this.hitFlashScreen = 0;
    this.phase = 'title';
    this.outcome = 'none';
    this.draftChoices = [];
    this.expeditionMap = null;
    this.setupAttractMode();
    this.needsStaticRepaint = true;
    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  public toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    this.settings = saveSettings({ ...this.settings, muted });
    this.onMuteSync(muted);
    return muted;
  }

  private recomputeModifiers(): void {
    this.modifiers = computeRunModifiers(
      this.activeAugments,
      this.metaState,
      this.activeRelics,
      this.forgeBonusDamage,
      this.activeCurses,
      this.heroId
    );
    this.paddle.baseWidth = Math.round(PADDLE_BASE_WIDTH * this.modifiers.paddleWidthScale);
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
    const layout = createEncounterLayout(stageNum, this.nextId, nodeType, seed);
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
    this.paddle.vx = 0;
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

    if (this.boss) {
      this.stageBannerText = `终极领主战 · ${this.boss.name}`;
      this.audio.playBossTelegraph();
    } else if (nodeType === 'elite') {
      this.stageBannerText = `精英守卫战 · ${nodeTitle ?? '秘境堡垒'}`;
      this.audio.playBossTelegraph();
    } else {
      this.stageBannerText = nodeTitle ? `${nodeTitle} · 第 ${stageNum} 层` : `第 ${stageNum} 层破阵`;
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
    this.paddle.vx = 0;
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
      ? createEliteSiegeInitialBricks(this.siegeWave, this.nextId)
      : createSiegeInitialBricks(this.siegeWave, this.nextId);
    this.assignBrickSpawnTimers(this.bricks);
    this.resetPaddleForArcadeMode();
    if (isElite) {
      this.enemies.push(
        createEliteChampion('turret', ARENA_WIDTH * 0.5, ARENA_TOP_RAIL + 54, this.stage, this.nextId, '熔核魔炮统领')
      );
      this.stageBannerText = `精英压境 · ${nodeTitle ?? '熔核围城'}`;
    } else {
      this.stageBannerText = nodeTitle ? `${nodeTitle} · 触线即死` : '绝境压境 · 触线即死';
    }
    this.stageBannerTimer = 2.0;
    this.audio.playBossTelegraph();
  }

  private loadTetrisEncounter(nodeTitle?: string, isElite = false): void {
    const leftPiece = spawnSingleRandomTetromino(ARENA_TOP_RAIL + 32, this.siegeWave, this.nextId, Math.random, [0, 5]);
    const rightPiece = spawnSingleRandomTetromino(ARENA_TOP_RAIL + 32, this.siegeWave, this.nextId, Math.random, [6, 11]);
    this.bricks = [...leftPiece.bricks, ...rightPiece.bricks];
    this.assignBrickSpawnTimers(this.bricks);
    this.resetPaddleForArcadeMode();
    if (isElite) {
      this.enemies.push(
        createEliteChampion('obelisk', ARENA_WIDTH * 0.5, ARENA_TOP_RAIL + 54, this.stage, this.nextId, '天谴巫妖督军')
      );
      this.stageBannerText = `精英降临 · ${nodeTitle ?? '天谴矩阵'}`;
    } else {
      this.stageBannerText = nodeTitle ? `${nodeTitle} · 全消推退` : '方块降临 · 全消抗压';
    }
    this.stageBannerTimer = 2.0;
    this.audio.playBossTelegraph();
  }

  private emitVfx(
    kind: VfxEvent['kind'],
    x: number,
    y: number,
    color: string,
    scale?: number,
    angle?: number
  ): void {
    this.pendingVfxEvents.push({ kind, x, y, color, scale, angle });
  }

  private recordBallTrail(ball: Ball): void {
    ball.trail.unshift({ x: ball.x, y: ball.y });
    if (ball.trail.length > 14) {
      ball.trail.length = 14;
    }
  }

  private clearPools(): void {
    for (const p of this.particles) p.active = false;
  }

  private clearInputs(): void {
    this.heldKeys.clear();
    this.justPressedKeys.clear();
    this.pointerDown = false;
    this.pointerRightDown = false;
    this.pointerJustClicked = false;
    this.attackJustReleased = false;
    this.chargeElapsed = 0;
    this.suppressChargeUntilRelease = false;
    if (this.paddle) {
      this.paddle.isCharging = false;
      this.paddle.chargeRatio = 0;
    }
  }

  private syncBodyState(): void {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = this.phase;
    }
  }

  private bindEvents(): void {
    const canvas = this.renderer.getCanvas();
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('pointerup', this.onPointerUp);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.mountEl);
    }
    window.addEventListener('resize', this.handleResize);
  }

  private unbindEvents(): void {
    const canvas = this.renderer.getCanvas();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('pointerup', this.onPointerUp);

    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.handleResize);
  }

  private handleResize = (): void => {
    const width = this.mountEl.clientWidth || window.innerWidth;
    const height = this.mountEl.clientHeight || window.innerHeight;
    this.renderer.resize(Math.max(1, width), Math.max(1, height));
    this.needsStaticRepaint = true;
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.phase === 'playing') {
      e.preventDefault();
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    this.pointerActive = true;
    const nextX = this.renderer.screenToWorldX(e.clientX, e.clientY);
    if (Math.abs(nextX - this.pointerTargetX) > 2) {
      this.lastMoveDir = nextX >= this.pointerTargetX ? 1 : -1;
    }
    this.pointerTargetX = nextX;
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (e.button === 2) {
      e.preventDefault();
      this.pointerRightDown = true;
      this.triggerParry();
      return;
    }
    this.pointerActive = true;
    this.pointerTargetX = this.renderer.screenToWorldX(e.clientX, e.clientY);
    this.pointerDown = true;
    this.pointerJustClicked = true;
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.button === 2) {
      this.pointerRightDown = false;
    } else {
      if (this.pointerDown) {
        this.attackJustReleased = true;
      }
      this.pointerDown = false;
    }
  };

  private onWindowBlur = (): void => {
    this.clearInputs();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      return;
    }

    this.audio.unlock();

    if (
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'ArrowUp' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }

    if (!this.heldKeys.has(e.code)) {
      this.justPressedKeys.add(e.code);
    }
    this.heldKeys.add(e.code);

    if (
      this.phase === 'playing' &&
      (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE' || e.code === 'KeyJ' || e.code === 'KeyQ')
    ) {
      this.triggerParry();
      return;
    }
    if (this.phase === 'playing' && (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'KeyK')) {
      this.triggerDash();
      return;
    }
    if (this.phase === 'playing' && (e.code === 'Escape' || e.code === 'KeyP' || e.key === 'p' || e.key === 'P')) {
      this.pauseGame();
      return;
    }
    if (this.phase === 'paused' && (e.code === 'Escape' || e.code === 'KeyP' || e.key === 'p' || e.key === 'P')) {
      this.resumeGame();
      return;
    }
    if (e.code === 'KeyM' || e.key === 'm' || e.key === 'M') {
      this.toggleMute();
      return;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'Space' && this.heldKeys.has('Space')) {
      this.attackJustReleased = true;
    }
    this.heldKeys.delete(e.code);
  };

  private scheduleNextTick(): void {
    if (this.destroyed) return;
    if (this.renderer.isSoftwareGl) {
      this.isTimeoutHandle = true;
      this.frameHandle = this.renderer.afterDraw(() => this.loop(performance.now()));
    } else {
      this.isTimeoutHandle = false;
      this.frameHandle = requestAnimationFrame(this.loop);
    }
  }

  private loop = (nowMs: number): void => {
    if (this.destroyed) return;
    const rawDt = Math.max(0, (nowMs - this.lastFrameMs) / 1000);
    this.lastFrameMs = nowMs;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedTime += dt;

    this.screenShake.update(dt);
    this.hitFlashScreen = Math.max(0, this.hitFlashScreen - dt * 4.5);
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.age += dt;
      pop.yPct -= dt * 7.5;
      if (pop.age >= pop.maxAge) {
        this.popups.splice(i, 1);
      }
    }
    this.updateParticles(dt);

    if (this.phase === 'title') {
      this.stepAttractMode(dt);
      const events = this.pendingVfxEvents.splice(0);
      this.renderer.render({
        time: this.elapsedTime,
        trauma: 0,
        hitFlashScreen: 0,
        heroId: this.heroId,
        paddle: this.attractPaddle,
        balls: [this.attractBall],
        bricks: this.attractBricks,
        enemies: [],
        enemyProjectiles: [],
        powerUps: [],
        lasers: [],
        boss: null,
        particles: this.particles,
        isAttractMode: true,
        deathLineActive: false,
        deathLineDanger: 0,
        biomeIndex: 0,
        camKick: { x: 0, z: 0, roll: 0, fov: 0 },
        shakeOffset: { x: 0, y: 0, z: 0, roll: 0, fov: 0 },
        vfxEvents: events,
      });
    } else {
      if (this.phase === 'playing') {
        this.stepPlaying(dt);
        this.needsStaticRepaint = true;
      }

      if (this.phase === 'playing' || this.needsStaticRepaint) {
        this.needsStaticRepaint = false;
        const events = this.pendingVfxEvents.splice(0);
        const deathLineActive = this.gameMode === 'siege' || this.gameMode === 'tetris';
        const danger =
          deathLineActive && this.lineMarginPx >= 0
            ? clamp(1 - this.lineMarginPx / 150, 0, 1)
            : 0;
        this.renderer.render({
          time: this.elapsedTime,
          trauma: this.screenShake.getTrauma(),
          hitFlashScreen: this.hitFlashScreen,
          heroId: this.heroId,
          paddle: this.paddle,
          balls: this.balls,
          bricks: this.bricks,
          enemies: this.enemies,
          enemyProjectiles: this.enemyProjectiles,
          powerUps: this.powerUps,
          lasers: this.lasers,
          boss: this.boss,
          particles: this.particles,
          isAttractMode: false,
          deathLineActive,
          deathLineDanger: danger,
          biomeIndex: this.biomeIndex,
          camKick: this.screenShake.getCameraKick(),
          shakeOffset: this.screenShake.sampleShakeOffset(),
          vfxEvents: events,
        });
      }

      const hudInterval = this.paddle.isCharging ? 0.05 : 0.1;
      if (this.elapsedTime - this.lastHudPushTime >= hudInterval) {
        this.pushHudSnapshot(false);
      }
    }

    this.justPressedKeys.clear();
    this.pointerJustClicked = false;
    this.attackJustReleased = false;
    this.scheduleNextTick();
  };

  private renderCurrentScene(): void {
    if (this.destroyed) return;
    const events = this.pendingVfxEvents.splice(0);
    if (this.phase === 'title') {
      this.renderer.render({
        time: this.elapsedTime,
        trauma: 0,
        hitFlashScreen: 0,
        heroId: this.heroId,
        paddle: this.attractPaddle,
        balls: [this.attractBall],
        bricks: this.attractBricks,
        enemies: [],
        enemyProjectiles: [],
        powerUps: [],
        lasers: [],
        boss: null,
        particles: this.particles,
        isAttractMode: true,
        deathLineActive: false,
        deathLineDanger: 0,
        biomeIndex: 0,
        camKick: { x: 0, z: 0, roll: 0, fov: 0 },
        shakeOffset: { x: 0, y: 0, z: 0, roll: 0, fov: 0 },
        vfxEvents: events,
      });
    } else {
      this.needsStaticRepaint = false;
      const deathLineActive = this.gameMode === 'siege' || this.gameMode === 'tetris';
      const danger =
        deathLineActive && this.lineMarginPx >= 0
          ? clamp(1 - this.lineMarginPx / 150, 0, 1)
          : 0;
      this.renderer.render({
        time: this.elapsedTime,
        trauma: this.screenShake.getTrauma(),
        hitFlashScreen: this.hitFlashScreen,
        heroId: this.heroId,
        paddle: this.paddle,
        balls: this.balls,
        bricks: this.bricks,
        enemies: this.enemies,
        enemyProjectiles: this.enemyProjectiles,
        powerUps: this.powerUps,
        lasers: this.lasers,
        boss: this.boss,
        particles: this.particles,
        isAttractMode: false,
        deathLineActive,
        deathLineDanger: danger,
        biomeIndex: this.biomeIndex,
        camKick: this.screenShake.getCameraKick(),
        shakeOffset: this.screenShake.sampleShakeOffset(),
        vfxEvents: events,
      });
    }
  }

  private stepAttractMode(dt: number): void {
    const ball = this.attractBall;
    const paddle = this.attractPaddle;

    const targetX = clamp(ball.x + Math.sin(this.elapsedTime * 1.4) * 26, 90, ARENA_WIDTH - 90);
    paddle.x += (targetX - paddle.x) * Math.min(1, dt * 8);
    clampPaddlePosition(paddle);

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    this.recordBallTrail(ball);

    const wall = applyWallCollisions(ball, true);
    if (wall.hitWall || wall.hitShield) {
      this.spawnParticles(ball.x, ball.y, '#e09f3e', 4, 140);
    }

    reflectBallOffPaddle(ball, paddle);

    for (const b of this.attractBricks) {
      if (b.dying) continue;
      const hit = checkCircleRectCollision(ball.x, ball.y, ball.radius, b.x, b.y, b.width, b.height);
      if (hit.collided) {
        if (hit.normalX !== 0) ball.vx = Math.abs(ball.vx) * hit.normalX;
        if (hit.normalY !== 0) ball.vy = Math.abs(ball.vy) * hit.normalY;
        b.hitFlash = 0.08;
        this.spawnParticles(ball.x, ball.y, b.color, 6, 160);
        this.emitVfx('shatter', ball.x, ball.y, b.color, 0.75);
        break;
      }
    }
    for (const b of this.attractBricks) {
      b.hitFlash = Math.max(0, b.hitFlash - dt);
    }
  }

  private stepPlaying(dt: number): void {
    if (this.stageBannerTimer > 0) {
      this.stageBannerTimer = Math.max(0, this.stageBannerTimer - dt);
    }
    if (this.actionCalloutTimer > 0) {
      this.actionCalloutTimer = Math.max(0, this.actionCalloutTimer - dt);
    }

    if (this.gameOverDelayTimer > 0) {
      this.gameOverDelayTimer -= dt;
      if (this.gameOverDelayTimer <= 0) {
        this.phase = 'gameover';
        this.outcome = 'defeat';
        const rankSummary = computeRunRankAndBonus(this.score, this.stage, 'defeat');
        this.runRank = rankSummary.rank;
        this.scoreBonusShards = this.isTutorial ? 0 : rankSummary.scoreBonusShards;
        this.shardsEarned += this.scoreBonusShards;
        this.needsStaticRepaint = true;
        this.onRunEnd({
          shardsEarned: this.shardsEarned,
          stage: this.stage,
          bossesDefeated: this.bossesDefeated,
        });
        this.syncBodyState();
        this.pushHudSnapshot(true);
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

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    this.unswungCueCooldown = Math.max(0, this.unswungCueCooldown - dt);
    this.paddle.laserTimer = Math.max(0, this.paddle.laserTimer - dt);
    this.paddle.laserCooldown = Math.max(0, this.paddle.laserCooldown - dt);
    this.paddle.attackCooldown = Math.max(0, this.paddle.attackCooldown - dt);
    this.paddle.swingTimer = Math.max(0, this.paddle.swingTimer - dt);
    this.paddle.wideTimer = Math.max(0, this.paddle.wideTimer - dt);
    this.paddle.shieldTimer = Math.max(0, this.paddle.shieldTimer - dt);
    this.paddle.stunTimer = Math.max(0, this.paddle.stunTimer - dt);
    this.paddle.parryTimer = Math.max(0, this.paddle.parryTimer - dt);
    this.paddle.parryCooldown = Math.max(0, this.paddle.parryCooldown - dt);
    this.paddle.guardTimer = Math.max(0, this.paddle.guardTimer - dt);
    this.paddle.dashTimer = Math.max(0, this.paddle.dashTimer - dt);
    this.paddle.dashCooldown = Math.max(0, this.paddle.dashCooldown - dt);
    this.paddle.invulnTimer = Math.max(0, this.paddle.invulnTimer - dt);

    if (this.statusEffects.length > 0) {
      const stepped = stepStatusEffects(this.statusEffects, dt);
      this.statusEffects = stepped.next;

      if (stepped.burnTicks > 0 && !this.isTutorial && this.paddle.shieldTimer <= 0 && this.paddle.invulnTimer <= 0) {
        for (let bt = 0; bt < stepped.burnTicks; bt++) {
          this.triggerBurnTickDamage();
        }
      }

      if (this.statusEffects.some((e) => e.id === 'frozen') && Math.random() < dt * 7) {
        this.spawnParticles(this.paddle.x, this.paddle.y, '#78b8f0', 1, 75);
      }
      if (this.statusEffects.some((e) => e.id === 'burning') && Math.random() < dt * 9) {
        this.spawnParticles(this.paddle.x, this.paddle.y, '#ef6c44', 1, 95);
      }
    }

    const blockHeld =
      this.heldKeys.has('ShiftLeft') ||
      this.heldKeys.has('ShiftRight') ||
      this.heldKeys.has('KeyQ') ||
      this.pointerRightDown;
    this.paddle.blockActive =
      this.paddle.stunTimer <= 0 &&
      (this.paddle.parryTimer > 0 || this.paddle.guardTimer > 0 || blockHeld);

    const targetWidth = getEffectivePaddleWidth(this.paddle);
    this.paddle.width += (targetWidth - this.paddle.width) * Math.min(1, dt * 14);

    const decayedMomentum = decayMomentum(this.momentum, dt, this.momentumHoldTimer);
    this.momentum = decayedMomentum.nextMomentum;
    this.momentumHoldTimer = decayedMomentum.nextHoldTimer;
    const momentumMeta = getMomentumTier(this.momentum);
    this.paddle.momentumTier = momentumMeta.tier;

    const moveLeft = this.heldKeys.has('ArrowLeft') || this.heldKeys.has('KeyA');
    const moveRight = this.heldKeys.has('ArrowRight') || this.heldKeys.has('KeyD');
    const prevPaddleX = this.paddle.x;
    const statusMoveMult = computeStatusMoveMultiplier(this.statusEffects);
    const moveScale =
      this.modifiers.moveSpeedScale *
      statusMoveMult *
      this.settings.paddleSensitivity *
      momentumMeta.speedBonus *
      (this.paddle.blockActive && this.paddle.parryTimer <= 0 ? 0.62 : 1);

    if (this.paddle.dashTimer > 0) {
      this.paddle.x += this.paddle.dashDir * DASH_SPEED * dt;
      if (Math.random() < 0.7) {
        this.spawnParticles(this.paddle.x, this.paddle.y, '#5b9bd5', 2, 90);
      }
    } else if (moveLeft || moveRight) {
      this.pointerActive = false;
      const dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
      if (dir !== 0) this.lastMoveDir = dir;
      this.paddle.x += dir * PADDLE_KEY_SPEED * moveScale * dt;
    } else if (this.pointerActive) {
      this.paddle.x += (this.pointerTargetX - this.paddle.x) * Math.min(1, dt * 24 * moveScale);
    }
    clampPaddlePosition(this.paddle);
    this.paddle.vx = (this.paddle.x - prevPaddleX) / Math.max(0.0001, dt);
    if (this.isTutorial && this.tutorialStep === 1) {
      this.tutorialMoveAccum += Math.abs(this.paddle.x - prevPaddleX);
    }

    const attackPressed = this.justPressedKeys.has('Space') || this.pointerJustClicked;
    const attackHeld = this.heldKeys.has('Space') || this.pointerDown;

    let launchedNow = false;
    if (attackPressed) {
      for (const ball of this.balls) {
        if (ball.stuckToPaddle) {
          ball.stuckToPaddle = false;
          const nudge = clamp(this.paddle.vx * 0.00045 + ball.paddleOffset * 0.014, -0.42, 0.42);
          const angle = -Math.PI * 0.5 + nudge;
          ball.vx = Math.cos(angle) * ball.speed;
          ball.vy = Math.sin(angle) * ball.speed;
          this.paddle.swingTimer = SWING_WINDOW_DURATION + this.modifiers.swingWindowBonus;
          this.paddle.lockedChargeRatio = 0;
          this.audio.playPaddleHit();
          launchedNow = true;
        }
      }
      if (launchedNow) {
        this.suppressChargeUntilRelease = true;
      }
    }

    if (!launchedNow && attackPressed) {
      this.paddle.swingTimer = Math.max(
        this.paddle.swingTimer,
        SWING_WINDOW_DURATION + this.modifiers.swingWindowBonus
      );
      this.paddle.lockedChargeRatio = 0;
      this.chargeElapsed = dt * this.modifiers.chargeSpeedScale * momentumMeta.chargeBonus;
      this.paddle.isCharging = true;
      this.paddle.chargeRatio = clamp(this.chargeElapsed / CHARGE_MAX_TIME, 0, 1);

      if (this.paddle.laserTimer > 0 && this.paddle.laserCooldown <= 0) {
        this.fireLasers();
      } else if (this.paddle.laserTimer <= 0 && this.paddle.attackCooldown <= 0) {
        this.fireLightSwordWave();
      } else {
        this.audio.playSwordWave();
        this.emitVfx('slash', this.paddle.x, this.paddle.y - 10, '#e09f3e', 2.0);
      }
    } else if (!launchedNow && attackHeld && !this.suppressChargeUntilRelease && !this.balls.some((b) => b.stuckToPaddle)) {
      this.paddle.isCharging = true;
      this.chargeElapsed += dt * this.modifiers.chargeSpeedScale * momentumMeta.chargeBonus;
      this.paddle.chargeRatio = clamp(this.chargeElapsed / CHARGE_MAX_TIME, 0, 1);
      if (this.paddle.laserTimer > 0 && this.paddle.laserCooldown <= 0) {
        this.fireLasers();
      }
    }

    if (this.attackJustReleased) {
      this.suppressChargeUntilRelease = false;
      if (this.paddle.isCharging) {
        if (this.paddle.chargeRatio >= CHARGE_RELEASE_THRESHOLD) {
          this.paddle.swingTimer = Math.max(
            this.paddle.swingTimer,
            SWING_WINDOW_DURATION + 0.08 + this.modifiers.swingWindowBonus
          );
          this.paddle.lockedChargeRatio = this.paddle.chargeRatio;
          this.audio.playSwordWave();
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
        b.deathTimer -= dt;
        if (b.deathTimer <= 0) this.bricks.splice(i, 1);
        continue;
      }
      if (b.vx !== 0) {
        b.x += b.vx * dt;
        if (b.x < b.minX) {
          b.x = b.minX;
          b.vx = Math.abs(b.vx);
        } else if (b.x > b.maxX) {
          b.x = b.maxX;
          b.vx = -Math.abs(b.vx);
        }
      }
    }

    this.stepBalls(dt);
    this.stepLasers(dt);
    this.stepPowerUps(dt);
    this.stepEnemies(dt);

    if (this.boss && this.boss.active) {
      this.stepBoss(dt);
    }
    this.stepEnemyProjectiles(dt);

    if ((this.gameMode === 'siege' || this.gameMode === 'tetris') && this.stageAdvancePendingTimer <= 0) {
      this.stepSiegeOrTetrisDescent(dt);
    }

    // Stage Clear / Tutorial Progression handling
    if (this.stageAdvancePendingTimer > 0) {
      this.stageAdvancePendingTimer -= dt;
      if (this.stageAdvancePendingTimer <= 0) {
        if (this.isTutorial) {
          if (this.tutorialStep < 4) {
            this.loadTutorialStep(this.tutorialStep + 1);
            this.pushHudSnapshot(true);
          } else {
            this.isTutorial = false;
            this.phase = 'victory';
            this.outcome = 'victory';
            this.runRank = 'S';
            this.scoreBonusShards = 0;
            this.shardsEarned = 40;
            this.onRunEnd({
              shardsEarned: this.shardsEarned,
              stage: 1,
              bossesDefeated: 0,
            });
            this.clearInputs();
            this.needsStaticRepaint = true;
            this.syncBodyState();
            this.pushHudSnapshot(true);
          }
          return;
        }

        const currentNode = getNodeById(this.expeditionMap, this.expeditionMap?.currentNodeId ?? null);
        if (this.boss || currentNode?.type === 'boss') {
          this.completeCurrentMapNode();
          this.phase = 'victory';
          this.outcome = 'victory';
          const rankSummary = computeRunRankAndBonus(this.score, this.stage, 'victory');
          this.runRank = rankSummary.rank;
          this.scoreBonusShards = rankSummary.scoreBonusShards;
          this.shardsEarned += this.scoreBonusShards;
          this.onRunEnd({
            shardsEarned: this.shardsEarned,
            stage: this.stage,
            bossesDefeated: this.bossesDefeated,
          });
          this.clearInputs();
          this.needsStaticRepaint = true;
          this.syncBodyState();
          this.pushHudSnapshot(true);
          return;
        }

        const boostRarity = currentNode?.type === 'elite';
        const choices = rollAugmentChoices(this.activeAugments, 3, Math.random, boostRarity);
        if (choices.length > 0) {
          this.draftChoices = choices;
          this.phase = 'draft';
          this.clearInputs();
          this.needsStaticRepaint = true;
          this.syncBodyState();
          this.pushHudSnapshot(true);
        } else {
          this.completeCurrentMapNode();
          this.phase = 'map';
          this.syncBodyState();
          this.pushHudSnapshot(true);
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
      this.audio.playStageClear();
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
        this.stageBannerText = this.tutorialStep < 4 ? '演武推进' : '演武通关！收获 +40 星髓';
        this.stageBannerTimer = 0.85;
        this.pushHudSnapshot(true);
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
        const relic = rollAvailableRelic(this.activeRelics, 'rare') ?? rollAvailableRelic(this.activeRelics);
        if (relic && !this.activeRelics.includes(relic.id)) {
          this.activeRelics = [...this.activeRelics, relic.id];
          this.recomputeModifiers();
          this.showCallout(`获得遗物 · ${relic.name}`);
        }
      }

      this.stageAdvancePendingTimer = 0.85;
      this.stageBannerText = this.boss ? '领主已被击破' : '区域肃清';
      this.stageBannerTimer = 0.85;
      this.pushHudSnapshot(true);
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
          const freshRow = createSiegeRowBricks(ARENA_TOP_RAIL + 24, this.siegeWave, this.nextId);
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
            Math.random,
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

    // Check Death Line (触线) or Crush (压到) instant defeat!
    const breach = checkDescentBreach(this.bricks, this.paddle, DEATH_LINE_Y);
    this.lineMarginPx = breach.minMarginPx;

    if (breach.breached && breach.brick) {
      const bx = breach.brick.x + breach.brick.width * 0.5;
      const by = breach.brick.y + breach.brick.height * 0.5;
      this.emitVfx('breach', bx, by, '#dc2626', 1.4);
      this.spawnParticles(bx, by, '#dc2626', 32, 340);
      this.audio.playExplosion();
      this.audio.playLifeLost();
      this.addTrauma(0.95);
      this.hitFlashScreen = 0.7;
      this.lives = 0;
      this.combo = 0;
      this.inkSplatterSeq += 1;
      this.inkSplatterKind = 'damage';
      this.inkSplatterIntensity = computeDamageSplatterIntensity({ livesRemaining: 0, isBreach: true });
      this.paddle.laserTimer = 0;
      this.paddle.wideTimer = 0;
      this.showCallout(
        breach.reason === 'crushed' ? '遭到重石压顶 · 战死阵前！' : '防线触及死线 · 破阵失败！'
      );
      this.gameOverDelayTimer = 0.65;
      this.pushHudSnapshot(true);
    }
  }

  private fireLasers(): void {
    this.paddle.laserCooldown = LASER_COOLDOWN * this.modifiers.laserCooldownScale;
    this.paddle.swingTimer = 0.14;
    const wingOffset = this.paddle.width * 0.5 - 7;
    this.lasers.push(
      {
        id: this.nextId(),
        x: this.paddle.x - wingOffset,
        y: this.paddle.y - 12,
        vy: -LASER_SPEED,
        width: 4,
        height: 16,
        damage: this.modifiers.laserDamage,
      },
      {
        id: this.nextId(),
        x: this.paddle.x + wingOffset,
        y: this.paddle.y - 12,
        vy: -LASER_SPEED,
        width: 4,
        height: 16,
        damage: this.modifiers.laserDamage,
      }
    );
    this.audio.playLaser();
    this.emitVfx('slash', this.paddle.x, this.paddle.y - 8, '#d9534f', 2.2);
    this.paddle.squashY = 0.88;
    this.paddle.squashX = 1.06;
  }

  private fireLightSwordWave(): void {
    this.paddle.attackCooldown = LIGHT_ATTACK_COOLDOWN * this.modifiers.laserCooldownScale;
    this.paddle.swingTimer = Math.max(
      this.paddle.swingTimer,
      SWING_WINDOW_DURATION + this.modifiers.swingWindowBonus
    );
    this.lasers.push({
      id: this.nextId(),
      x: this.paddle.x + 12,
      y: this.paddle.y - 14,
      vy: -LASER_SPEED * 0.82,
      width: 5,
      height: 14,
      damage: 1, // Deliberately low chip damage; rally balls & charged strikes carry real burst!
    });
    this.audio.playSwordWave();
    this.emitVfx('slash', this.paddle.x + 6, this.paddle.y - 10, '#e09f3e', 2.4);
    this.paddle.squashY = 0.92;
  }

  private fireArcaneVolley(): void {
    for (const offset of [-18, 18]) {
      this.lasers.push({
        id: this.nextId(),
        x: this.paddle.x + offset,
        y: this.paddle.y - 16,
        vy: -LASER_SPEED * 1.05,
        width: 7,
        height: 18,
        damage: 2 + Math.floor(this.forgeBonusDamage / 2),
      });
    }
    this.spawnParticles(this.paddle.x, this.paddle.y - 14, '#60a5fa', 12, 220);
  }

  private stepBalls(dt: number): void {
    const shieldActive = this.paddle.shieldTimer > 0;
    const subSteps = 2;
    const subDt = dt / subSteps;

    for (let i = this.balls.length - 1; i >= 0; i--) {
      const ball = this.balls[i];

      if (ball.stuckToPaddle) {
        ball.x = this.paddle.x + ball.paddleOffset;
        ball.y = PADDLE_Y - ball.radius - 1;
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
          this.audio.playWallHit();
          this.spawnParticles(ball.x, ball.y, '#b08954', 5, 165);
          this.emitVfx('shatter', ball.x, ball.y, '#b08954', 0.55);
        } else if (wallRes.hitShield) {
          ball.rallyCount = 0;
          ball.squash = 0.9;
          this.audio.playBlock();
          this.spawnParticles(ball.x, ball.y, '#9d6bc9', 12, 230);
          this.emitVfx('parry', ball.x, ball.y, '#9d6bc9', 0.95);
          this.addTrauma(0.22);
        } else if (wallRes.lost) {
          lost = true;
          break;
        }

        const catchRes = attemptActivePaddleCatch(ball, this.paddle, this.modifiers.maxRallyStacks, true);
        if (catchRes.caught) {
          this.combo = 0;
          this.paddle.squashX = 1.28;
          this.paddle.squashY = 0.68;
          this.paddle.hitFlash = 0.09;
          this.audio.playPaddleHit(ball.rallyCount, ball.charged);
          this.addCameraKick(
            (ball.x - ARENA_WIDTH * 0.5) * 0.00045,
            catchRes.mode === 'charged' ? 0.54 : 0.25,
            catchRes.mode === 'charged' ? (Math.random() < 0.5 ? 0.02 : -0.02) : 0,
            catchRes.mode === 'charged' ? 1.9 : 0.75
          );
          if (catchRes.mode === 'charged') {
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
            this.showCallout(`蓄力重击 ${Math.round(catchRes.chargeRatio * 100)}% · 破甲冲击`);
            this.spawnParticles(ball.x, this.paddle.y, '#fde047', 22, 310);
            this.emitVfx('parry', ball.x, this.paddle.y, '#fde047', 1.3);
            this.addTrauma(0.38);
            this.grantMomentum(20, ball.x, this.paddle.y);
          } else if (catchRes.mode === 'strike') {
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.024);
            if (this.heroId === 'duelist' && ball.rallyCount >= 3) {
              ball.strikeDamageMult = Math.max(2, (ball.strikeDamageMult ?? 2) + 0.5);
              this.showCallout(`瞬步连斩 · ${ball.rallyCount}阶暴击`);
            } else if (ball.rallyCount >= 2) {
              this.showCallout(`主动挥击 · ${ball.rallyCount}阶爆发`);
            } else {
              this.showCallout('挥剑接球 · 剑气增幅');
            }
            this.spawnParticles(
              ball.x,
              this.paddle.y,
              ball.rallyCount >= 3 ? '#e6512e' : '#e09f3e',
              12 + ball.rallyCount,
              230
            );
            this.emitVfx('slash', ball.x, this.paddle.y - 6, ball.rallyCount >= 3 ? '#e6512e' : '#e09f3e', 2.6);
            this.addTrauma(0.2);
            this.grantMomentum(12, ball.x, this.paddle.y);
          } else {
            this.showCallout('重盾挡回');
            this.audio.playBlock();
            this.spawnParticles(ball.x, this.paddle.y, '#719ac7', 10, 185);
            this.grantMomentum(8, ball.x, this.paddle.y);
          }
        } else if (catchRes.mode === 'unswung' && this.unswungCueCooldown <= 0) {
          this.unswungCueCooldown = 1.05;
          this.showCallout('需点击挥剑接球！');
        }

        // High-rally or charged ball slices through incoming enemy projectiles!
        if (ball.rallyCount >= 3 || ball.charged) {
          for (let pi = this.enemyProjectiles.length - 1; pi >= 0; pi--) {
            const proj = this.enemyProjectiles[pi];
            if (proj.deflected) continue;
            if (Math.hypot(ball.x - proj.x, ball.y - proj.y) <= ball.radius + proj.radius + 4) {
              this.enemyProjectiles.splice(pi, 1);
              this.spawnParticles(proj.x, proj.y, '#fde047', 12, 220);
              this.addScore(40);
            }
          }
        }

        const calcBallDmg = () => {
          const isCrit = Math.random() < this.modifiers.critChance;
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
          return { damage, isCrit };
        };

        // Bricks collision
        for (const brick of this.bricks) {
          if (brick.dying) continue;
          const hit = checkCircleRectCollision(
            ball.x,
            ball.y,
            ball.radius,
            brick.x,
            brick.y,
            brick.width,
            brick.height
          );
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
            const { damage, isCrit } = calcBallDmg();
            const wasCharged = ball.charged;
            this.damageBrick(brick, ball.x, ball.y, damage, wasCharged, isCrit);
            if (wasCharged && (this.heroId === 'vanguard' || this.modifiers.crimsonCleave)) {
              for (const splashTarget of findExplosiveChainTargets(brick, this.bricks, 88)) {
                this.damageBrick(
                  splashTarget,
                  splashTarget.x + splashTarget.width * 0.5,
                  splashTarget.y + splashTarget.height * 0.5,
                  2,
                  false,
                  false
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

        // Active Monsters collision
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
            const { damage, isCrit } = calcBallDmg();
            this.damageEnemy(enemy, damage, ball.x, ball.y, isCrit);
            ball.charged = false;
            ball.strikeDamageMult = 1;
            this.counterStrikeBonus = 0;
            break;
          }
        }

        // Boss collision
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
            const { damage, isCrit } = calcBallDmg();
            this.damageBoss(damage, ball.x, ball.y, isCrit, ball.charged);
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
        this.pushHudSnapshot(true);
        return;
      }
      const curse = rollRandomCurse(this.activeCurses);
      this.activeCurses = [...this.activeCurses, curse.id];
      this.recomputeModifiers();
      this.handlePlayerHit(`漏接光球 · 染上诅咒【${curse.name}】！`, true);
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
    isCrit = false
  ): void {
    if (brick.kind === 'steel') {
      const heroCanBreakSteel =
        this.activeRelics.includes('shatter_maul') ||
        this.heroId === 'vanguard' ||
        this.modifiers.crimsonCleave;
      if (canBreakSteel && heroCanBreakSteel) {
        brick.hp = 0;
        this.spawnPopup(hitX, hitY, '破铁!', '#fde047', true);
        this.destroyBrick(brick, false, isCrit, dmg, true);
        return;
      }
      brick.hitFlash = 0.08;
      brick.jolt = 0.4;
      this.audio.playWallHit();
      this.spawnParticles(hitX, hitY, '#94a3b8', 6, 175);
      this.spawnPopup(hitX, hitY, '坚铁', '#cbd5e1', false);
      this.screenShake.triggerHitShake({
        target: 'steel',
        damage: dmg,
        hitX,
        hitY,
        isCrit,
        isCharged: canBreakSteel,
        combo: this.combo,
        destroyed: false,
      });
      return;
    }

    brick.hp -= dmg;
    brick.hitFlash = 0.08;
    brick.jolt = isCrit ? 1.0 : dmg >= 3 ? 0.85 : 0.6;
    this.spawnPopup(
      hitX,
      hitY,
      `-${dmg}${isCrit ? '!' : ''}`,
      isCrit ? '#fde047' : dmg >= 3 ? '#fbbf24' : '#f8fafc',
      isCrit
    );

    if (brick.hp > 0) {
      this.audio.playBrickBreak(this.combo, true, brick.kind);
      this.spawnParticles(hitX, hitY, dmg > 1 ? '#e09f3e' : brick.color, 8, 200);
      this.screenShake.triggerHitShake({
        target: 'brick',
        damage: dmg,
        hitX,
        hitY,
        isCrit,
        isCharged: canBreakSteel,
        combo: this.combo,
        destroyed: false,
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

    if (brick.kind === 'armored' || brick.kind === 'explosive' || Math.random() < 0.35) {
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
      this.audio.playExplosion();
      this.spawnParticles(cx, cy, '#ea580c', 28, 370);
      this.emitVfx('explosion', cx, cy, '#ea580c', 1.25);
      this.screenShake.triggerHitShake({
        target: 'explosion',
        damage: dmg,
        hitX: cx,
        hitY: cy,
        isCrit,
        isCharged,
        combo: this.combo,
        destroyed: true,
        fromChain,
      });
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.068);
      this.hitFlashScreen = 0.42;

      if (this.gameMode === 'siege' || this.gameMode === 'tetris') {
        pushBricksUp(this.bricks, 14);
      }

      const chainTargets = findExplosiveChainTargets(brick, this.bricks, 114);
      for (const target of chainTargets) {
        target.hp = 0;
        this.destroyBrick(target, true, false, dmg, false);
      }
      for (const e of this.enemies) {
        if (!e.dying && Math.hypot(e.x - cx, e.y - cy) <= 125) {
          this.damageEnemy(e, 2, e.x, e.y);
        }
      }
    } else {
      this.audio.playBrickBreak(this.combo, false, brick.kind);
      this.spawnParticles(cx, cy, brick.color, 14, 260);
      this.emitVfx('shatter', cx, cy, brick.color, isCrit ? 1.3 : 1.08);
      this.screenShake.triggerHitShake({
        target: brick.kind === 'steel' ? 'steel' : 'brick',
        damage: dmg,
        hitX: cx,
        hitY: cy,
        isCrit,
        isCharged,
        combo: this.combo,
        destroyed: true,
        fromChain,
      });
      if (!fromChain) {
        this.hitstopTimer = Math.max(this.hitstopTimer, isCrit ? 0.044 : 0.03);
      }
    }

    // Siege / Tetris wave & full-Tetromino clear rewards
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
          const choices = rollAugmentChoices(this.activeAugments, 3);
          if (choices.length > 0 && this.draftChoices.length === 0) {
            this.draftChoices = choices;
            this.phase = 'draft';
            this.clearInputs();
            this.syncBodyState();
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
        this.audio.playStageClear();
        this.showCallout(`全消 ${shapeName}`);
        if (this.endlessArcade && this.tetrisClearedCount % 5 === 0) {
          this.siegeWave += 1;
          this.stage = this.siegeWave;
          const choices = rollAugmentChoices(this.activeAugments, 3);
          if (choices.length > 0 && this.draftChoices.length === 0) {
            this.draftChoices = choices;
            this.phase = 'draft';
            this.clearInputs();
            this.syncBodyState();
          }
        }
      }
    }

    if (Math.random() < POWERUP_DROP_CHANCE + this.modifiers.powerUpDropBonus) {
      const kind = rollPowerUpKind(this.lives, this.maxLives);
      this.powerUps.push({
        id: this.nextId(),
        x: cx,
        y: cy,
        vy: POWERUP_FALL_SPEED,
        radius: POWERUP_RADIUS,
        kind,
        pulsePhase: Math.random() * Math.PI * 2,
      });
    }

    this.pushHudSnapshot(true);
  }

  private triggerThunderPrism(): void {
    let strikes = 2;
    for (const enemy of this.enemies) {
      if (strikes <= 0) break;
      if (!enemy.dying) {
        this.damageEnemy(enemy, 2, enemy.x, enemy.y);
        strikes--;
      }
    }
    for (const b of this.bricks) {
      if (strikes <= 0) break;
      if (!b.dying && b.kind !== 'steel') {
        this.damageBrick(b, b.x + b.width * 0.5, b.y + b.height * 0.5, 2);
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
    isCrit = false
  ): void {
    if (enemy.dying) return;
    enemy.hp -= dmg;
    enemy.hitFlash = 0.11;
    enemy.jolt = isCrit ? 1.15 : 0.78;
    this.spawnParticles(hitX, hitY, '#d9534f', 12, 240);
    this.emitVfx('shatter', hitX, hitY, isCrit ? '#fde047' : '#d9534f', isCrit ? 1.35 : 1.0);
    this.spawnPopup(
      hitX,
      hitY,
      `-${dmg}${isCrit ? '!' : ''}`,
      isCrit ? '#fde047' : '#fca5a5',
      isCrit
    );

    if (enemy.hp <= 0) {
      enemy.dying = true;
      enemy.deathTimer = 0.28;
      this.enemiesDefeated += 1;
      this.addScore(Math.round(450 * this.modifiers.scoreMultiplier));
      this.addGold(16);
      this.awardShards(6);
      this.audio.playExplosion();
      this.spawnParticles(enemy.x, enemy.y, '#e09f3e', 24, 320);
      this.emitVfx('explosion', enemy.x, enemy.y, '#e09f3e', 1.25);
      this.screenShake.triggerHitShake({
        target: 'enemy',
        damage: dmg,
        hitX,
        hitY,
        isCrit,
        combo: this.combo,
        killed: true,
      });
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.068);
      this.grantMomentum(18, enemy.x, enemy.y);

      if (this.enemiesDefeated % 2 === 0 && this.activeRelics.includes('crimson_chalice')) {
        this.lives = Math.min(this.maxLives, this.lives + 1);
        this.showCallout('嗜血圣杯 +1 生命！');
      }
    } else {
      this.audio.playBossHit();
      this.screenShake.triggerHitShake({
        target: 'enemy',
        damage: dmg,
        hitX,
        hitY,
        isCrit,
        combo: this.combo,
        killed: false,
      });
      this.hitstopTimer = Math.max(this.hitstopTimer, isCrit ? 0.048 : 0.032);
      this.grantMomentum(10, hitX, hitY);
    }
    this.pushHudSnapshot(true);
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
        if (e.kind === 'turret') {
          e.recoilTimer = 0.22;
          const dx = this.paddle.x - e.x;
          const dy = Math.max(120, this.paddle.y - e.y);
          const mag = Math.hypot(dx, dy) || 1;
          const speed = 290;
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
          this.audio.playBossTelegraph();
        } else if (e.kind === 'obelisk') {
          for (const spread of [-55, 55]) {
            this.enemyProjectiles.push({
              id: this.nextId(),
              x: e.x,
              y: e.y + e.height * 0.5,
              vx: spread,
              vy: 265,
              radius: 8,
              deflected: false,
              damage: 1,
              inflictsStatus: 'frozen',
            });
          }
          this.audio.playBossTelegraph();
        }
      }

      // Diving Wolf-Knight hits Warrior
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
            this.damageEnemy(e, 2, e.x, e.y);
            e.vy = -380;
            this.parriesCount += 1;
            this.paddle.dashCooldown = 0;
            this.audio.playParry();
            this.showCallout('盾反冲锋 · 冲刺重置！');
            this.grantMomentum(20, e.x, e.y);
            this.triggerCounterGuardIfOwned();
          } else if (this.paddle.invulnTimer > 0) {
            this.showCallout('极限闪避！');
          } else if (this.paddle.blockActive || Math.random() < this.modifiers.autoBlockChance) {
            e.vy = -360;
            this.paddle.swingTimer = 0.16;
            this.audio.playBlock();
            this.spawnParticles(e.x, this.paddle.y, '#93c5fd', 14, 210);
            this.showCallout(this.paddle.blockActive ? '举盾挡下冲锋！' : '荆棘护甲反震！');
            this.triggerCounterGuardIfOwned();
          } else {
            e.vy = -360;
            this.handlePlayerHit('被狼骑撞伤！');
            this.applyStatusDebuff('frozen');
          }
        }
      }
    }
  }

  private stepLasers(dt: number): void {
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const l = this.lasers[i];
      l.y += l.vy * dt;

      if (l.y + l.height < ARENA_TOP_RAIL) {
        this.lasers.splice(i, 1);
        continue;
      }

      let hitSomething = false;
      for (const brick of this.bricks) {
        if (brick.dying) continue;
        if (
          l.x + l.width * 0.5 >= brick.x &&
          l.x - l.width * 0.5 <= brick.x + brick.width &&
          l.y <= brick.y + brick.height &&
          l.y + l.height >= brick.y
        ) {
          this.damageBrick(brick, l.x, l.y, l.damage);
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
            this.damageEnemy(enemy, l.damage, l.x, l.y);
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
          this.damageBoss(l.damage, l.x, l.y);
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
      const mag = applyPowerUpMagnet(
        p.x,
        p.y,
        this.paddle.x,
        this.paddle.y,
        this.modifiers.magnetStrength,
        dt
      );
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
    this.audio.playPowerUp(kind);
    const durScale = this.modifiers.powerUpDurationScale;
    this.spawnParticles(x, y, '#e09f3e', 16, 250);
    this.emitVfx('powerup', x, y, '#e09f3e');
    this.addScore(Math.round(150 * this.modifiers.scoreMultiplier));

    switch (kind) {
      case 'multiball':
        this.balls = spawnMultiBalls(this.balls, this.nextId);
        this.showCallout('星核裂变！');
        break;
      case 'laser':
        this.paddle.laserTimer = LASER_DURATION * durScale;
        this.showCallout('连弩齐射开启！');
        break;
      case 'wide':
        this.paddle.wideTimer = WIDE_DURATION * durScale;
        this.showCallout('巨盾展开！护盘加宽');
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

    this.pushHudSnapshot(true);
  }

  private stepBoss(dt: number): void {
    const boss = this.boss;
    if (!boss || !boss.active) return;

    if (boss.dying) {
      boss.deathTimer -= dt;
      if (Math.random() < 0.5) {
        this.spawnParticles(
          boss.x + (Math.random() - 0.5) * boss.width,
          boss.y + (Math.random() - 0.5) * boss.height,
          Math.random() < 0.5 ? '#d9534f' : '#e09f3e',
          10,
          280
        );
      }
      if (boss.deathTimer <= 0) {
        boss.active = false;
      }
      return;
    }

    updateBossMovement(boss, dt);

    if (boss.telegraphTimer > 0) {
      boss.telegraphTimer -= dt;
      if (boss.telegraphTimer <= 0) {
        if (boss.pattern === 'patrol') {
          for (const tx of boss.telegraphTargetXs) {
            this.enemyProjectiles.push({
              id: this.nextId(),
              x: tx,
              y: boss.y + boss.height * 0.5 + 4,
              vx: 0,
              vy: 280 + boss.tier * 28,
              radius: 8,
              deflected: false,
              damage: 1,
              inflictsStatus: 'frozen',
            });
          }
        } else if (boss.pattern === 'barrage') {
          for (let idx = 0; idx < boss.telegraphTargetXs.length; idx++) {
            const tx = boss.telegraphTargetXs[idx];
            const spread = (idx - (boss.telegraphTargetXs.length - 1) * 0.5) * 34;
            this.enemyProjectiles.push({
              id: this.nextId(),
              x: tx,
              y: boss.y + boss.height * 0.5 + 6,
              vx: spread,
              vy: 300 + boss.tier * 32,
              radius: 9,
              deflected: false,
              damage: 1,
              inflictsStatus: 'burning',
            });
          }
        } else if (boss.pattern === 'barrier') {
          const remaining = countRemainingClearableBricks(this.bricks);
          if (remaining < 3) {
            const fresh = createBossShieldBricks(this.stage, boss.tier, this.nextId);
            this.assignBrickSpawnTimers(fresh);
            this.bricks = [...this.bricks, ...fresh];
          }
        }
        boss.telegraphTargetXs = [];
        boss.patternTimer = Math.max(1.2, 2.3 - boss.tier * 0.18);
      }
      return;
    }

    boss.patternTimer -= dt;
    if (boss.patternTimer <= 0) {
      boss.phaseIndex = (boss.phaseIndex + 1) % 3;
      if (boss.phaseIndex === 0) {
        boss.pattern = 'patrol';
        boss.telegraphTargetXs = [boss.x - 52, boss.x + 52];
        boss.telegraphTimer = 0.55;
      } else if (boss.phaseIndex === 1) {
        boss.pattern = 'barrage';
        const lanes = Math.min(3 + boss.tier - 1, 5);
        const xs: number[] = [];
        for (let l = 0; l < lanes; l++) {
          const offset = (l - (lanes - 1) * 0.5) * 44;
          xs.push(boss.x + offset);
        }
        boss.telegraphTargetXs = xs;
        boss.telegraphTimer = 0.65;
      } else {
        boss.pattern = 'barrier';
        boss.telegraphTargetXs = [boss.x];
        boss.telegraphTimer = 0.45;
      }
      this.audio.playBossTelegraph();
    }
  }

  private stepEnemyProjectiles(dt: number): void {
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const p = this.enemyProjectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.y > ARENA_HEIGHT + 24 || p.y < ARENA_TOP_RAIL - 10) {
        this.enemyProjectiles.splice(i, 1);
        continue;
      }

      if (p.deflected) {
        // Golden deflected shot damages enemies, bricks, and Boss!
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
            this.damageEnemy(enemy, p.damage, p.x, p.y);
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
            this.damageBoss(p.damage, p.x, p.y);
            consumed = true;
          }
        }
        if (!consumed) {
          for (const brick of this.bricks) {
            if (brick.dying) continue;
            const hit = checkCircleRectCollision(
              p.x,
              p.y,
              p.radius,
              brick.x,
              brick.y,
              brick.width,
              brick.height
            );
            if (hit.collided) {
              this.damageBrick(brick, p.x, p.y, p.damage, true);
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

      // Check active Parry Shield Arc first!
      if (checkParryDeflect(p, this.paddle)) {
        this.parriesCount += 1;
        this.addScore(150);
        this.combo += 1;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        this.paddle.dashCooldown = 0;
        if (!this.isTutorial) {
          this.addGold(15);
          this.spawnPopup(p.x, p.y - 12, '+15G 盾反', '#f2ca77', true);
        }
        this.audio.playParry();
        this.audio.playRewardSpark();
        this.spawnParticles(p.x, p.y, '#fde047', 16, 260);
        this.emitVfx('parry', p.x, p.y, '#fde047');
        this.addTrauma(0.22);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.03);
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
          this.spawnParticles(p.x, p.y, '#5b9bd5', 8, 170);
        } else if (this.paddle.shieldTimer > 0) {
          this.spawnParticles(p.x, p.y, '#9d6bc9', 12, 200);
          this.audio.playBlock();
        } else if (this.paddle.blockActive || Math.random() < this.modifiers.autoBlockChance) {
          this.audio.playBlock();
          this.paddle.swingTimer = 0.14;
          this.spawnParticles(p.x, p.y, '#93c5fd', 14, 220);
          this.addTrauma(0.14);
          this.showCallout(this.paddle.blockActive ? '举盾格挡！' : '荆棘格挡！');
          this.triggerCounterGuardIfOwned();
        } else {
          this.handlePlayerHit('中弹受创！');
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
    });
    this.audio.playLaser();
  }

  private damageBoss(
    dmg: number,
    hitX: number,
    hitY: number,
    isCrit = false,
    isCharged = false
  ): void {
    const boss = this.boss;
    if (!boss || !boss.active || boss.dying) return;

    boss.hp = Math.max(0, boss.hp - dmg);
    boss.hitFlash = 0.09;
    this.addScore(Math.round(180 * this.modifiers.scoreMultiplier));
    this.spawnParticles(hitX, hitY, dmg > 1 ? '#fde047' : '#e09f3e', 14, 260);
    this.emitVfx('boss_hit', hitX, hitY, dmg > 1 ? '#fde047' : '#e09f3e');
    this.spawnPopup(
      hitX,
      hitY,
      `-${dmg}${isCrit ? '!' : ''}`,
      isCrit ? '#fde047' : '#fbbf24',
      isCrit
    );

    if (boss.hp <= 0) {
      boss.dying = true;
      boss.deathTimer = 0.65;
      this.bossesDefeated += 1;
      const bonus = Math.round(2500 * boss.tier * this.modifiers.scoreMultiplier);
      this.addScore(bonus);
      this.awardShards(28 * boss.tier);
      this.addGold(80);
      this.audio.playExplosion();
      this.emitVfx('explosion', boss.x, boss.y, '#ea580c', 1.75);
      this.screenShake.triggerHitShake({
        target: 'boss',
        damage: dmg,
        hitX,
        hitY,
        isCrit,
        isCharged,
        combo: this.combo,
        killed: true,
      });
      this.hitstopTimer = 0.09;
      this.hitFlashScreen = 0.65;
      this.enemyProjectiles = [];
      this.grantMomentum(30, hitX, hitY);
    } else {
      this.audio.playBossHit();
      this.screenShake.triggerHitShake({
        target: 'boss',
        damage: dmg,
        hitX,
        hitY,
        isCrit,
        isCharged,
        combo: this.combo,
        killed: false,
      });
      this.hitstopTimer = Math.max(this.hitstopTimer, isCrit ? 0.052 : 0.036);
      this.grantMomentum(14, hitX, hitY);
    }

    this.pushHudSnapshot(true);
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
    this.audio.playLifeLost();
    this.addTrauma(0.28);
    this.hitFlashScreen = 0.25;
    this.paddle.hitFlash = 0.12;
    this.spawnParticles(this.paddle.x, this.paddle.y, '#ef6c44', 14, 200);
    this.spawnPopup(this.paddle.x, this.paddle.y - 24, '-1 灼烧', '#ef6c44', true);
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
        this.gameOverDelayTimer = 0.55;
      }
    }
    this.pushHudSnapshot(true);
  }

  private handlePlayerHit(reasonText: string, isCurse = false): void {
    if (this.isTutorial) {
      this.audio.playBlock();
      this.addTrauma(0.2);
      this.paddle.hitFlash = 0.12;
      this.showCallout('演武保护 · 按【右键/Shift】可盾反格挡弹幕');
      this.pushHudSnapshot(true);
      return;
    }

    this.lives -= 1;
    this.combo = 0;
    this.momentum = 0;
    this.momentumHoldTimer = 0;
    this.paddle.momentumTier = 0;
    this.inkSplatterSeq += 1;
    this.inkSplatterKind = 'damage';
    this.inkSplatterIntensity = computeDamageSplatterIntensity({
      livesRemaining: this.lives,
    });
    if (isCurse) {
      this.audio.playCurse();
    } else {
      this.audio.playLifeLost();
    }
    this.addTrauma(0.5);
    this.hitFlashScreen = 0.45;
    this.paddle.stunTimer = Math.random() < this.modifiers.fragileStunChance ? 1.2 : 0.7;
    this.paddle.hitFlash = 0.14;

    if (this.paddle.wideTimer > 0) {
      this.paddle.wideTimer = 0;
      this.showCallout(`${reasonText} · 巨盾碎裂！`);
    } else {
      this.showCallout(reasonText);
    }

    if (this.lives <= 0) {
      if (!this.undyingUsed && this.activeRelics.includes('undying_sigil')) {
        this.undyingUsed = true;
        this.lives = 2;
        this.paddle.shieldTimer = Math.max(this.paddle.shieldTimer, 8);
        this.showCallout('不屈残契触发 · 死里逃生！');
        this.pushHudSnapshot(true);
        return;
      }

      this.lives = 0;
      this.paddle.laserTimer = 0;
      this.paddle.wideTimer = 0;
      this.enemyProjectiles = [];
      this.gameOverDelayTimer = 0.55;
      this.pushHudSnapshot(true);
      return;
    }

    this.pushHudSnapshot(true);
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
      this.audio.playMilestoneChime(res.nextTier);
      const bonusParts = [`战意突破 · ${res.tierLabel}`];
      if (res.rewardGold > 0 && !this.isTutorial) bonusParts.push(`+${res.rewardGold} 金币`);
      if (res.resetDash) bonusParts.push('冲刺就绪');
      this.showCallout(bonusParts.join(' · '));
      this.spawnPopup(
        sourceX ?? this.paddle.x,
        sourceY ?? this.paddle.y - 26,
        `${res.tierLabel}!`,
        res.tierColor,
        true
      );
      this.spawnParticles(this.paddle.x, this.paddle.y, res.tierColor, 16, 260);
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
    this.audio.playRewardSpark();
    this.showCallout(reward.label);
    this.spawnPopup(x, y - 16, `+${reward.goldBonus}G`, '#f2ca77', true);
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

  private showCallout(text: string): void {
    this.actionCalloutText = text;
    this.actionCalloutTimer = 1.25;
  }

  private addTrauma(amount: number): void {
    this.screenShake.addTrauma(amount);
  }

  private addCameraKick(dx: number, dz: number, roll = 0, fovKick = 0): void {
    this.screenShake.addCameraKick(dx, dz, roll, fovKick);
  }

  private spawnPopup(
    logicalX: number,
    logicalY: number,
    text: string,
    color: string,
    isCrit = false
  ): void {
    const pos = this.renderer.worldToScreenPct(logicalX, logicalY, 0.9);
    this.popups.push({
      id: this.nextId(),
      xPct: pos.xPct + (Math.random() - 0.5) * 2.4,
      yPct: pos.yPct,
      text,
      color,
      isCrit,
      age: 0,
      maxAge: isCrit ? 0.85 : 0.65,
    });
    if (this.popups.length > 10) {
      this.popups.shift();
    }
  }

  private spawnParticles(x: number, y: number, color: string, count: number, maxSpeed: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;

      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * maxSpeed;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = 0.28 + Math.random() * 0.35;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.vz = 1.6 + Math.random() * 2.8;
      p.size = 0.9 + Math.random() * 0.9;
      p.color = color;
      p.maxLife = 0.3 + Math.random() * 0.25;
      p.life = p.maxLife;
      p.drag = 0.94;
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vz -= 9.5 * dt;
      if (p.z < 0.06) {
        p.z = 0.06;
        p.vz = Math.abs(p.vz) * 0.45;
      }
      p.vx *= p.drag;
      p.vy *= p.drag;
    }
  }

  private pushHudSnapshot(force: boolean): void {
    const hudInterval = this.paddle?.isCharging ? 0.05 : 0.1;
    if (!force && this.elapsedTime - this.lastHudPushTime < hudInterval) return;
    this.lastHudPushTime = this.elapsedTime;

    const laserQ = this.paddle.laserTimer > 0 ? Math.ceil(this.paddle.laserTimer * 10) / 10 : 0;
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

    const augKey = Object.entries(this.activeAugments)
      .map(([k, v]) => `${k}:${v}`)
      .join(',');
    const maxBallRally = this.balls.reduce((acc, b) => Math.max(acc, b.rallyCount ?? 0), 0);
    const blockActive = this.paddle.blockActive;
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
    const statusKey = effectiveStatuses.map((s) => `${s.id}:${s.remaining}:${s.tickTimer}`).join(',');

    const momentumQ = Math.round(this.momentum);
    const momentumMeta = getMomentumTier(this.momentum);

    const comboMeter = computeComboMeterState({
      maxBallRally,
      maxRallyStacks: this.modifiers.maxRallyStacks,
      combo: this.combo,
    });
    if (evaluateComboTierTransition(this.comboMeterTier, comboMeter.tier)) {
      this.comboBurstSeq += 1;
    }
    this.comboMeterTier = comboMeter.tier;
    const comboFillQ = Number(comboMeter.fill.toFixed(2));

    const popupKey = this.popups.map((pop) => `${pop.id}:${Math.round(pop.yPct)}`).join(',');
    const key = `${this.phase}|${this.heroId}|${this.gameMode}|${this.biomeIndex}|${this.isTutorial}|${this.tutorialStep}|${this.siegeWave}|${this.tetrisClearedCount}|${this.encounterGoalCurrent}|${this.encounterGoalTarget}|${this.lineMarginPx}|${score}|${bestScore}|${this.stage}|${this.lives}|${this.gold}|${this.combo}|${maxBallRally}|${this.parriesCount}|${this.shardsEarned}|${this.scoreBonusShards}|${this.runRank}|${isBoss}|${bossHp}|${isEliteEncounter}|${eliteHp}|${chargeRatioQ}|${this.paddle.isCharging}|${laserQ}|${wideQ}|${shieldQ}|${parryCdQ}|${blockActive}|${dashCdQ}|${ballStuck}|${bannerVisible}|${calloutVisible}|${this.actionCalloutText}|${this.outcome}|${augKey}|${this.activeRelics.join(',')}|${this.activeCurses.join(',')}|${this.draftChoices.length}|${this.activeEvent?.id ?? ''}|${this.activeEvent?.resolvedText ?? ''}|${this.shopItems.map((s) => s.sold).join(',')}|${this.campfireDone}|${statusKey}|${popupKey}|${momentumQ}|${momentumMeta.tier}|${this.feedbackFlashSeq}|${comboFillQ}|${comboMeter.tier}|${this.comboBurstSeq}|${this.inkSplatterSeq}`;
    if (!force && key === this.lastHudKey) {
      return;
    }
    this.lastHudKey = key;

    const modeNodeTitle = this.isTutorial
      ? '演武教学试炼'
      : currentNode?.title ??
        (this.gameMode === 'siege'
          ? `绝境压境`
          : this.gameMode === 'tetris'
            ? `方块降临`
            : `第 ${this.stage} 层`);

    this.onHudChange({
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
      comboMeterLabel: comboMeter.meta.label,
      comboBurstSeq: this.comboBurstSeq,
      inkSplatterSeq: this.inkSplatterSeq,
      inkSplatterKind: this.inkSplatterKind,
      inkSplatterIntensity: this.inkSplatterIntensity,
      statusEffects: effectiveStatuses,
      popups: this.popups.map(({ id, xPct, yPct, text, color, isCrit }) => ({
        id,
        xPct,
        yPct,
        text,
        color,
        isCrit,
      })),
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
      wideTime: wideQ,
      shieldTime: shieldQ,
      parryCooldown: parryCdQ,
      parryActive: this.paddle.parryTimer > 0,
      blockActive,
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
    });
  }
}

export { RELIC_MAP };
