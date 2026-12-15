import { ArcadeAudio, resolveBgmMood } from './audio';
import {
  ARENA_HEIGHT,
  ARENA_TOP_RAIL,
  ARENA_WALL_MARGIN,
  ARENA_WIDTH,
  BALL_RADIUS,
  PADDLE_BASE_WIDTH,
  PADDLE_HEIGHT,
  PADDLE_Y,
} from './constants';
import {
  computeRightStickAimTarget,
  EMPTY_GAMEPAD_SNAPSHOT,
  GamepadSnapshot,
  pollPrimaryGamepad,
  stepGamepadEdges,
} from './gamepad';
import {
  applyWallCollisions,
  checkCircleRectCollision,
  clamp,
  clampPaddlePosition,
  reflectBallOffPaddle,
} from './physics';
import { ThreeArenaRenderer } from './renderer3d';
import { RELIC_MAP } from './relics';
import { ReplayFile, ReplayRecorder } from './replay';
import { clearActiveRun, saveActiveRun, ActiveRunSave } from './runSave';
import { ScreenShakeController } from './screenShake';
import { GameSettings, getShakeScale, loadSettings, saveSettings } from './settings';
import { FIXED_DT, GameSimulation, SimEvent, SimInputState } from './simCore';
import { createStageLayout } from './stages';
import { InkSplatterKind } from './inkSplatter';
import {
  AugmentId,
  Ball,
  Brick,
  CurseId,
  DamagePopup,
  GameMode,
  GamePhase,
  HeroId,
  HudSnapshot,
  MetaState,
  Paddle,
  Particle,
  PowerUpKind,
  RelicId,
  StatusEffectId,
  VfxEvent,
} from './types';

const PARTICLE_POOL_SIZE = 400;

declare global {
  interface Window {
    __prismReplay?: {
      export: () => ReplayFile;
      getHash: () => string;
      getTick: () => number;
      getPhase: () => string;
    };
    __prismTelemetry?: {
      getSummary: () => ReturnType<ThreeArenaRenderer['getTelemetrySummary']> & {
        simTick: number;
        simPhase: string;
        measuredFps: number;
        frameDropOver16_7Count: number;
        totalLoopFrames: number;
      };
      reset: () => void;
    };
  }
}

export class PrismBreakerEngine {
  private mountEl: HTMLElement;
  private renderer: ThreeArenaRenderer;
  public audio: ArcadeAudio;
  private onHudChange: (snapshot: HudSnapshot) => void;
  private onMuteSync: (muted: boolean) => void;
  private onRunEnd: (result: { shardsEarned: number; stage: number; bossesDefeated: number }) => void;

  private sim: GameSimulation;
  private replayRecorder = new ReplayRecorder();
  private accumulator = 0;

  private frameHandle: number | null = null;
  private isTimeoutHandle = false;
  private destroyed = false;

  private resizeObserver: ResizeObserver | null = null;
  private lastFrameMs = 0;
  private elapsedTime = 0;
  private attractNextId = 1;

  // Cosmetic, audio & browser-only state (isolated from deterministic gameplay sim)
  private settings: GameSettings = loadSettings();
  private screenShake = new ScreenShakeController();
  private hitFlashScreen = 0;
  private popups: Array<DamagePopup & { age: number; maxAge: number }> = [];
  private particles: Particle[] = [];
  private particleCursor = 0;
  private pendingVfxEvents: VfxEvent[] = [];

  private lastHudPushTime = 0;
  private lastHudKey = '';
  private needsStaticRepaint = true;

  // Input state
  private heldKeys = new Set<string>();
  private justPressedKeys = new Set<string>();
  private aimX = ARENA_WIDTH / 2;
  private aimY = 360;
  private pointerDown = false;
  private pointerRightDown = false;
  private pointerJustClicked = false;
  private attackJustReleased = false;
  private parryJustPressedQueued = false;
  private dashJustPressedQueued = false;

  private gamepadPrevState: GamepadSnapshot = EMPTY_GAMEPAD_SNAPSHOT;
  private gamepadCurrState: GamepadSnapshot = EMPTY_GAMEPAD_SNAPSHOT;
  private gamepadEdgeEvents = stepGamepadEdges(EMPTY_GAMEPAD_SNAPSHOT, EMPTY_GAMEPAD_SNAPSHOT);
  private fpsAccumTime = 0;
  private fpsFrameCount = 0;
  private measuredFps = 60;
  private totalLoopFrames = 0;
  private loopOver16_7Count = 0;

  // Attract-mode demo state (cosmetic title screen only)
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
    this.onHudChange = onHudChange;
    this.onMuteSync = onMuteSync;
    this.onRunEnd = onRunEnd;

    this.sim = new GameSimulation({
      seed: 1,
      metaState: initialMeta,
      bestScore: initialBestScore,
      language: this.settings.language,
    });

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

    this.attractPaddle = this.createAttractPaddle();
    this.attractBall = this.createAttractBall();
    this.setupAttractMode();
  }

  private nextAttractId = (): number => {
    return this.attractNextId++;
  };

  private createAttractPaddle(): Paddle {
    return {
      x: ARENA_WIDTH / 2,
      y: PADDLE_Y,
      width: PADDLE_BASE_WIDTH,
      baseWidth: PADDLE_BASE_WIDTH,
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

  private createAttractBall(): Ball {
    return {
      id: this.nextAttractId(),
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

  private setupAttractMode(): void {
    const layout = createStageLayout(1, this.nextAttractId);
    this.attractBricks = layout.bricks;
    this.attractPaddle = this.createAttractPaddle();
    this.attractBall = this.createAttractBall();
  }

  public mount(): void {
    this.bindEvents();
    this.handleResize();
    this.applySettingsToSystems();
    this.syncBodyState();
    this.pushHudSnapshot(true);
    this.renderCurrentScene();
    this.registerDebugHooks();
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
    this.unregisterDebugHooks();
    this.unbindEvents();
    this.audio.destroy();
    this.renderer.dispose();
  }

  private registerDebugHooks(): void {
    if (typeof window === 'undefined') return;
    window.__prismReplay = {
      export: () => this.exportReplay(),
      getHash: () => this.sim.computeStateHash(),
      getTick: () => this.sim.tickCount,
      getPhase: () => this.sim.phase,
    };
    window.__prismTelemetry = {
      getSummary: () => ({
        ...this.renderer.getTelemetrySummary(),
        simTick: this.sim.tickCount,
        simPhase: this.sim.phase,
        measuredFps: this.measuredFps,
        frameDropOver16_7Count: this.loopOver16_7Count,
        totalLoopFrames: this.totalLoopFrames,
      }),
      reset: () => {
        this.renderer.resetTelemetry();
        this.totalLoopFrames = 0;
        this.loopOver16_7Count = 0;
      },
    };
  }

  private unregisterDebugHooks(): void {
    if (typeof window === 'undefined') return;
    delete window.__prismReplay;
    delete window.__prismTelemetry;
  }

  public exportReplay(): ReplayFile {
    return this.replayRecorder.exportReplay(this.sim.computeStateHash());
  }

  public getStateHash(): string {
    return this.sim.computeStateHash();
  }

  public getCanvas(): HTMLCanvasElement {
    return this.renderer.getCanvas();
  }

  public getSettings(): GameSettings {
    return { ...this.settings };
  }

  public updateSettings(next: GameSettings): GameSettings {
    this.settings = saveSettings(next);
    this.sim.language = this.settings.language;
    this.applySettingsToSystems();
    this.needsStaticRepaint = true;
    this.pushHudSnapshot(true);
    return { ...this.settings };
  }

  private applySettingsToSystems(): void {
    this.audio.applyAudioSettings({
      masterVolume: this.settings.masterVolume,
      musicVolume: this.settings.musicVolume,
      muted: this.settings.muted,
      musicEnabled: this.settings.musicEnabled,
      reverbEnabled: this.settings.reverbEnabled,
    });
    this.onMuteSync(this.settings.muted);
    this.renderer.applyGraphicsSettings(this.settings);
    this.screenShake.setIntensityScale(getShakeScale(this.settings.screenShake));
  }

  public updateMetaState(meta: MetaState): void {
    this.sim.updateMetaState(meta);
    this.processSimEvents();
  }

  public setBestScore(score: number): void {
    this.sim.setBestScore(score);
    this.processSimEvents();
  }

  public setSelectedHero(heroId: HeroId): void {
    this.sim.setSelectedHero(heroId);
    this.needsStaticRepaint = true;
    this.processSimEvents();
  }

  public startNewGame(
    directStage = 0,
    fromUserGesture = true,
    mode: GameMode = 'expedition',
    heroId?: HeroId,
    calamityLevel = 0,
    explicitSeed?: number
  ): void {
    if (fromUserGesture) {
      this.audio.unlock();
    }
    this.clearInputs();
    this.accumulator = 0;
    this.screenShake.reset();
    this.hitFlashScreen = 0;
    this.popups = [];
    this.pendingVfxEvents = [];
    this.clearPools();

    const chosenSeed =
      explicitSeed !== undefined
        ? (explicitSeed >>> 0) || 1
        : (Math.floor(Date.now()) ^ 0x9e3779b9) >>> 0 || 1;
    const chosenHero = heroId ?? this.sim.heroId;
    const clampedCalamity = Math.max(0, Math.min(5, Math.round(calamityLevel)));

    this.sim.language = this.settings.language;
    this.sim.startNewGame({
      seed: chosenSeed,
      directStage,
      mode,
      heroId: chosenHero,
      calamityLevel: clampedCalamity,
    });

    this.replayRecorder.reset({
      seed: this.sim.seed,
      heroId: this.sim.heroId,
      gameMode: this.sim.gameMode,
      calamityLevel: this.sim.calamityLevel,
      directStage,
      language: this.sim.language,
      metaState: this.sim.metaState,
    });

    this.needsStaticRepaint = true;
    this.syncBodyState();
    this.processSimEvents();
    this.pushHudSnapshot(true);
    this.renderCurrentScene();
  }

  public restoreSavedRun(save: ActiveRunSave): void {
    this.audio.unlock();
    this.clearInputs();
    this.accumulator = 0;
    this.screenShake.reset();
    this.hitFlashScreen = 0;
    this.popups = [];
    this.pendingVfxEvents = [];
    this.clearPools();

    this.sim.language = this.settings.language;
    this.sim.restoreSavedRun(save);

    this.needsStaticRepaint = true;
    this.syncBodyState();
    this.processSimEvents();
    this.pushHudSnapshot(true);
    this.renderCurrentScene();
  }

  public startTutorial(fromUserGesture = true, explicitSeed?: number): void {
    if (fromUserGesture) {
      this.audio.unlock();
    }
    this.clearInputs();
    this.accumulator = 0;
    this.screenShake.reset();
    this.hitFlashScreen = 0;
    this.popups = [];
    this.pendingVfxEvents = [];
    this.clearPools();

    const chosenSeed =
      explicitSeed !== undefined
        ? (explicitSeed >>> 0) || 1
        : (Math.floor(Date.now()) ^ 0x9e3779b9) >>> 0 || 1;
    this.sim.language = this.settings.language;
    this.sim.startTutorial(chosenSeed);

    this.needsStaticRepaint = true;
    this.syncBodyState();
    this.processSimEvents();
    this.pushHudSnapshot(true);
    this.renderCurrentScene();
    this.getCanvas().focus();
  }

  public skipTutorial(): void {
    this.sim.skipTutorial();
    this.clearInputs();
    this.clearPools();
    this.screenShake.reset();
    this.hitFlashScreen = 0;
    this.setupAttractMode();
    this.needsStaticRepaint = true;
    this.syncBodyState();
    this.processSimEvents();
    this.pushHudSnapshot(true);
  }

  public selectMapNode(nodeId: string): void {
    this.audio.unlock();
    const tick = this.sim.tickCount;
    if (this.sim.selectMapNode(nodeId)) {
      this.replayRecorder.recordAction({ tick, type: 'selectMapNode', nodeId });
      this.needsStaticRepaint = true;
      this.syncBodyState();
      this.processSimEvents();
    }
  }

  public chooseEventOption(choiceId: string): void {
    this.audio.unlock();
    const tick = this.sim.tickCount;
    if (this.sim.chooseEventOption(choiceId)) {
      this.replayRecorder.recordAction({ tick, type: 'chooseEventOption', choiceId });
      this.processSimEvents();
    }
  }

  public finishEvent(): void {
    const tick = this.sim.tickCount;
    if (this.sim.finishEvent()) {
      this.replayRecorder.recordAction({ tick, type: 'finishEvent' });
      this.syncBodyState();
      this.processSimEvents();
    }
  }

  public buyShopItem(itemId: string): void {
    this.audio.unlock();
    const tick = this.sim.tickCount;
    if (this.sim.buyShopItem(itemId)) {
      this.replayRecorder.recordAction({ tick, type: 'buyShopItem', itemId });
      this.processSimEvents();
    }
  }

  public leaveShop(): void {
    const tick = this.sim.tickCount;
    if (this.sim.leaveShop()) {
      this.replayRecorder.recordAction({ tick, type: 'leaveShop' });
      this.syncBodyState();
      this.processSimEvents();
    }
  }

  public chooseCampfireAction(action: 'rest' | 'forge' | 'meditate' | 'cleanse'): void {
    this.audio.unlock();
    const tick = this.sim.tickCount;
    if (this.sim.chooseCampfireAction(action)) {
      this.replayRecorder.recordAction({ tick, type: 'chooseCampfireAction', action });
      this.syncBodyState();
      this.processSimEvents();
    }
  }

  public leaveCampfire(): void {
    const tick = this.sim.tickCount;
    if (this.sim.leaveCampfire()) {
      this.replayRecorder.recordAction({ tick, type: 'leaveCampfire' });
      this.syncBodyState();
      this.processSimEvents();
    }
  }

  public selectAugment(augmentId: AugmentId): void {
    this.audio.unlock();
    const tick = this.sim.tickCount;
    if (this.sim.selectAugment(augmentId)) {
      this.replayRecorder.recordAction({ tick, type: 'selectAugment', augmentId });
      this.needsStaticRepaint = true;
      this.syncBodyState();
      this.processSimEvents();
    }
  }

  public grantRelic(relicId: RelicId): void {
    this.replayRecorder.recordAction({ tick: this.sim.tickCount, type: 'grantRelic', relicId });
    this.sim.grantRelic(relicId);
    this.processSimEvents();
  }

  public grantAugment(augmentId: AugmentId): void {
    this.replayRecorder.recordAction({ tick: this.sim.tickCount, type: 'grantAugment', augmentId });
    this.sim.grantAugment(augmentId);
    this.processSimEvents();
  }

  public applyCurse(curseId: CurseId): void {
    this.replayRecorder.recordAction({ tick: this.sim.tickCount, type: 'applyCurse', curseId });
    this.sim.applyCurse(curseId);
    this.processSimEvents();
  }

  public grantPowerUp(kind: PowerUpKind): void {
    this.replayRecorder.recordAction({ tick: this.sim.tickCount, type: 'grantPowerUp', kind });
    this.sim.grantPowerUp(kind);
    this.processSimEvents();
  }

  public applyStatusDebuff(id: StatusEffectId, duration?: number): void {
    this.replayRecorder.recordAction({
      tick: this.sim.tickCount,
      type: 'applyStatusDebuff',
      id,
      duration,
    });
    this.sim.applyStatusDebuff(id, duration);
    this.processSimEvents();
  }

  public triggerInkSplatter(kind: InkSplatterKind, intensity = 0.8): void {
    this.sim.triggerInkSplatter(kind, intensity);
    this.processSimEvents();
  }

  public setTestRally(rallyCount: number, comboCount = 0): void {
    this.replayRecorder.recordAction({
      tick: this.sim.tickCount,
      type: 'setTestRally',
      rallyCount,
      comboCount,
    });
    this.sim.setTestRally(rallyCount, comboCount);
    this.processSimEvents();
  }

  public openDraftForPreview(preferredIds?: AugmentId[]): void {
    this.replayRecorder.recordAction({
      tick: this.sim.tickCount,
      type: 'openDraftForPreview',
      preferredIds,
    });
    this.sim.openDraftForPreview(preferredIds);
    this.clearInputs();
    this.needsStaticRepaint = true;
    this.syncBodyState();
    this.processSimEvents();
  }

  public triggerParry(): void {
    if (this.sim.phase !== 'playing') return;
    this.audio.unlock();
    this.parryJustPressedQueued = true;
  }

  public triggerDash(preferredDirX?: number, preferredDirY?: number): void {
    if (this.sim.phase !== 'playing') return;
    this.audio.unlock();
    if (preferredDirX !== undefined || preferredDirY !== undefined) {
      // Direct programmatic call with custom vector can fire immediately at next tick
      this.sim.triggerDash(preferredDirX, preferredDirY);
      this.processSimEvents();
      return;
    }
    this.dashJustPressedQueued = true;
  }

  public pauseGame(): void {
    if (this.sim.pauseGame()) {
      this.clearInputs();
      this.needsStaticRepaint = true;
      this.syncBodyState();
      this.processSimEvents();
    }
  }

  public resumeGame(): void {
    if (this.sim.resumeGame()) {
      this.clearInputs();
      this.needsStaticRepaint = true;
      this.syncBodyState();
      this.processSimEvents();
    }
  }

  public returnToTitle(): void {
    this.clearInputs();
    this.clearPools();
    this.screenShake.reset();
    this.hitFlashScreen = 0;
    this.sim.returnToTitle();
    this.setupAttractMode();
    this.needsStaticRepaint = true;
    this.syncBodyState();
    this.processSimEvents();
  }

  public toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    this.settings = saveSettings({ ...this.settings, muted });
    this.onMuteSync(muted);
    return muted;
  }

  private persistRunSnapshot(): void {
    const snap = this.sim.buildSaveSnapshot();
    if (!snap) return;
    saveActiveRun({
      ...snap,
      savedAt: new Date().toISOString(),
    });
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
    this.parryJustPressedQueued = false;
    this.dashJustPressedQueued = false;
  }

  private syncBodyState(): void {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = this.sim.phase;
    }
    this.syncAudioMood();
  }

  private syncAudioMood(): void {
    const isBoss = Boolean(this.sim.boss && this.sim.boss.active);
    const bossHpRatio =
      isBoss && this.sim.boss && this.sim.boss.maxHp > 0
        ? this.sim.boss.hp / this.sim.boss.maxHp
        : 1;
    this.audio.setBgmMood(
      resolveBgmMood({
        phase: this.sim.phase,
        comboTier: this.sim.comboMeterTier,
        isBossStage: isBoss,
        bossHpRatio,
        isPausedOrMuted: this.audio.isMuted(),
      })
    );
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
    if (this.sim.phase === 'playing') {
      e.preventDefault();
    }
  };

  private clampAimPoint(pt: { x: number; y: number }): { x: number; y: number } {
    return {
      x: clamp(pt.x, ARENA_WALL_MARGIN + 8, ARENA_WIDTH - ARENA_WALL_MARGIN - 8),
      y: clamp(pt.y, ARENA_TOP_RAIL + 8, ARENA_HEIGHT - 12),
    };
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (this.sim.phase !== 'playing') return;
    const pt = this.clampAimPoint(this.renderer.screenToWorldPoint(e.clientX, e.clientY));
    this.aimX = pt.x;
    this.aimY = pt.y;
    this.sim.paddle.aimX = pt.x;
    this.sim.paddle.aimY = pt.y;
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.sim.phase !== 'playing') return;
    this.audio.unlock();
    const pt = this.clampAimPoint(this.renderer.screenToWorldPoint(e.clientX, e.clientY));
    this.aimX = pt.x;
    this.aimY = pt.y;
    this.sim.paddle.aimX = pt.x;
    this.sim.paddle.aimY = pt.y;
    if (e.button === 2) {
      e.preventDefault();
      this.pointerRightDown = true;
      this.parryJustPressedQueued = true;
      return;
    }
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
      e.code === 'ArrowDown' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }

    if (!this.heldKeys.has(e.code)) {
      this.justPressedKeys.add(e.code);
    }
    this.heldKeys.add(e.code);

    const { parry, dash, pause } = this.settings.keyBindings;
    const phase = this.sim.phase;

    if (phase === 'playing' && e.code === parry) {
      this.parryJustPressedQueued = true;
      return;
    }
    if (phase === 'playing' && e.code === dash) {
      this.dashJustPressedQueued = true;
      return;
    }
    if (e.code === pause || e.code === 'Escape') {
      if (phase === 'playing') {
        this.pauseGame();
        return;
      }
      if (phase === 'paused') {
        this.resumeGame();
        return;
      }
    }

    if (
      phase === 'playing' &&
      (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE' || e.code === 'KeyJ' || e.code === 'KeyQ')
    ) {
      this.parryJustPressedQueued = true;
      return;
    }
    if (phase === 'playing' && (e.code === 'KeyK' || e.code === 'KeyC' || e.code === 'ControlLeft')) {
      this.dashJustPressedQueued = true;
      return;
    }
    if (phase === 'playing' && (e.code === 'KeyP' || e.key === 'p' || e.key === 'P')) {
      this.pauseGame();
      return;
    }
    if (phase === 'paused' && (e.code === 'KeyP' || e.key === 'p' || e.key === 'P')) {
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

  private sampleFrameInput(): SimInputState {
    const moveLeft = this.heldKeys.has('ArrowLeft') || this.heldKeys.has('KeyA');
    const moveRight = this.heldKeys.has('ArrowRight') || this.heldKeys.has('KeyD');
    const moveUp = this.heldKeys.has('ArrowUp') || this.heldKeys.has('KeyW');
    const moveDown = this.heldKeys.has('ArrowDown') || this.heldKeys.has('KeyS');

    const kbX = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
    const kbY = (moveDown ? 1 : 0) - (moveUp ? 1 : 0);
    const moveX = clamp(kbX + this.gamepadCurrState.moveX, -1, 1);
    const moveY = clamp(kbY + this.gamepadCurrState.moveY, -1, 1);

    if (Math.hypot(this.gamepadCurrState.aimX, this.gamepadCurrState.aimY) > 0.05) {
      const padAim = this.clampAimPoint(
        computeRightStickAimTarget(
          this.sim.paddle.x,
          this.sim.paddle.y,
          this.gamepadCurrState.aimX,
          this.gamepadCurrState.aimY
        )
      );
      this.aimX = padAim.x;
      this.aimY = padAim.y;
    }

    const parryCode = this.settings.keyBindings.parry;
    const parryHeld =
      this.heldKeys.has(parryCode) ||
      this.heldKeys.has('ShiftLeft') ||
      this.heldKeys.has('ShiftRight') ||
      this.heldKeys.has('KeyQ') ||
      this.pointerRightDown ||
      this.gamepadCurrState.parryHeld;

    const attackPressed =
      this.justPressedKeys.has('Space') ||
      this.pointerJustClicked ||
      this.gamepadEdgeEvents.attackPressed;
    const attackDown =
      this.heldKeys.has('Space') ||
      this.pointerDown ||
      this.gamepadCurrState.attackHeld;
    const attackReleased = this.attackJustReleased || this.gamepadEdgeEvents.attackReleased;

    const parryPressed = this.parryJustPressedQueued || this.gamepadEdgeEvents.parryPressed;
    const dashPressed = this.dashJustPressedQueued || this.gamepadEdgeEvents.dashPressed;

    return {
      moveX,
      moveY,
      aimX: this.aimX,
      aimY: this.aimY,
      attackDown,
      attackJustPressed: attackPressed,
      attackJustReleased: attackReleased,
      parryHeld,
      parryJustPressed: parryPressed,
      dashJustPressed: dashPressed,
      paddleSensitivity: this.settings.paddleSensitivity,
    };
  }

  private consumeQueuedEdges(): void {
    this.justPressedKeys.clear();
    this.pointerJustClicked = false;
    this.attackJustReleased = false;
    this.parryJustPressedQueued = false;
    this.dashJustPressedQueued = false;
  }

  private loop = (nowMs: number): void => {
    if (this.destroyed) return;
    const elapsedMs = nowMs - this.lastFrameMs;
    if (this.settings.fpsLimit > 0 && !this.renderer.isSoftwareGl) {
      const minFrameMs = 1000 / this.settings.fpsLimit;
      if (elapsedMs < minFrameMs * 0.92) {
        this.scheduleNextTick();
        return;
      }
    }
    const rawDt = Math.max(0, elapsedMs / 1000);
    this.lastFrameMs = nowMs;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedTime += dt;

    if (rawDt > 0 && rawDt < 0.5) {
      this.totalLoopFrames += 1;
      if (elapsedMs > 16.7) this.loopOver16_7Count += 1;
      this.fpsAccumTime += rawDt;
      this.fpsFrameCount += 1;
      if (this.fpsAccumTime >= 0.45) {
        this.measuredFps = Math.max(1, Math.round(this.fpsFrameCount / this.fpsAccumTime));
        this.fpsAccumTime = 0;
        this.fpsFrameCount = 0;
      }
    }

    this.gamepadCurrState = pollPrimaryGamepad();
    this.gamepadEdgeEvents = stepGamepadEdges(this.gamepadPrevState, this.gamepadCurrState);
    if (this.gamepadEdgeEvents.pausePressed) {
      this.audio.unlock();
      if (this.sim.phase === 'playing') {
        this.pauseGame();
      } else if (this.sim.phase === 'paused') {
        this.resumeGame();
      }
    }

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

    if (this.sim.phase === 'title') {
      this.stepAttractMode(dt);
      const events = this.pendingVfxEvents.splice(0);
      this.renderer.render({
        time: this.elapsedTime,
        trauma: 0,
        hitFlashScreen: 0,
        heroId: this.sim.heroId,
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
      this.consumeQueuedEdges();
    } else {
      if (this.sim.phase === 'playing') {
        this.accumulator += dt;
        const maxSubsteps = 4;
        let substeps = 0;
        const baseInput = this.sampleFrameInput();

        while (this.accumulator >= FIXED_DT && substeps < maxSubsteps) {
          this.accumulator -= FIXED_DT;
          const stepInput: SimInputState =
            substeps === 0
              ? baseInput
              : {
                  ...baseInput,
                  attackJustPressed: false,
                  attackJustReleased: false,
                  parryJustPressed: false,
                  dashJustPressed: false,
                };
          if (substeps === 0) {
            this.consumeQueuedEdges();
          }

          const prevPhase: GamePhase = this.sim.phase;
          const expectedNextTick = this.sim.tickCount + 1;
          this.sim.stepFixed(stepInput);
          this.replayRecorder.recordStepInput(expectedNextTick, stepInput);
          this.processSimEvents();

          if (this.sim.phase !== prevPhase) {
            this.syncBodyState();
            this.needsStaticRepaint = true;
            break;
          }
          substeps++;
        }

        // Cosmetic status particles decoupled from gameplay RNG
        if (this.sim.statusEffects.some((e) => e.id === 'frozen') && Math.random() < dt * 7) {
          this.spawnParticles(this.sim.paddle.x, this.sim.paddle.y, '#78b8f0', 1, 75);
        }
        if (this.sim.statusEffects.some((e) => e.id === 'burning') && Math.random() < dt * 9) {
          this.spawnParticles(this.sim.paddle.x, this.sim.paddle.y, '#ef6c44', 1, 95);
        }

        this.needsStaticRepaint = true;
      } else {
        this.consumeQueuedEdges();
      }

      if (this.sim.phase === 'playing' || this.needsStaticRepaint) {
        this.needsStaticRepaint = false;
        const events = this.pendingVfxEvents.splice(0);
        this.renderer.render(
          this.sim.buildRenderState({
            time: this.elapsedTime,
            trauma: this.screenShake.getTrauma(),
            hitFlashScreen: this.hitFlashScreen,
            particles: this.particles,
            highContrastProjectiles: this.settings.highContrastProjectiles,
            camKick: this.screenShake.getCameraKick(),
            shakeOffset: this.screenShake.sampleShakeOffset(),
            vfxEvents: events,
          })
        );
      }

      const hudInterval = this.sim.paddle.isCharging ? 0.05 : 0.1;
      if (this.elapsedTime - this.lastHudPushTime >= hudInterval) {
        this.pushHudSnapshot(false);
      }
    }

    this.gamepadPrevState = this.gamepadCurrState;
    this.scheduleNextTick();
  };

  private renderCurrentScene(): void {
    if (this.destroyed) return;
    const events = this.pendingVfxEvents.splice(0);
    if (this.sim.phase === 'title') {
      this.renderer.render({
        time: this.elapsedTime,
        trauma: 0,
        hitFlashScreen: 0,
        heroId: this.sim.heroId,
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
      this.renderer.render(
        this.sim.buildRenderState({
          time: this.elapsedTime,
          trauma: this.screenShake.getTrauma(),
          hitFlashScreen: this.hitFlashScreen,
          particles: this.particles,
          highContrastProjectiles: this.settings.highContrastProjectiles,
          camKick: this.screenShake.getCameraKick(),
          shakeOffset: this.screenShake.sampleShakeOffset(),
          vfxEvents: events,
        })
      );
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
    ball.trail.unshift({ x: ball.x, y: ball.y });
    if (ball.trail.length > 14) ball.trail.length = 14;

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
        this.pendingVfxEvents.push({ kind: 'shatter', x: ball.x, y: ball.y, color: b.color, scale: 0.75 });
        break;
      }
    }
    for (const b of this.attractBricks) {
      b.hitFlash = Math.max(0, b.hitFlash - dt);
    }
  }

  private processSimEvents(): void {
    const evs = this.sim.drainEvents();
    if (evs.length === 0) return;

    let forceHud = false;
    for (const ev of evs) {
      this.handleSimEvent(ev);
      if (ev.type === 'hud_dirty' && ev.force) {
        forceHud = true;
      }
    }
    if (forceHud) {
      this.syncBodyState();
      this.pushHudSnapshot(true);
    }
  }

  private handleSimEvent(ev: SimEvent): void {
    switch (ev.type) {
      case 'audio':
        switch (ev.cue) {
          case 'paddle_hit':
            this.audio.playPaddleHit(ev.rallyCount ?? 0, Boolean(ev.charged), ev.x);
            break;
          case 'wall_hit':
            this.audio.playWallHit(ev.x);
            break;
          case 'brick_break':
            this.audio.playBrickBreak(ev.combo ?? 0, Boolean(ev.isHitOnly), ev.brickKind, ev.x);
            break;
          case 'explosion':
            this.audio.playExplosion(ev.x);
            break;
          case 'laser':
            this.audio.playLaser(ev.x);
            break;
          case 'powerup':
            this.audio.playPowerUp(ev.powerUpKind);
            break;
          case 'parry':
            this.audio.playParry(ev.x);
            break;
          case 'block':
            this.audio.playBlock(ev.x);
            break;
          case 'sword_wave':
            this.audio.playSwordWave(ev.x);
            break;
          case 'boss_hit':
            this.audio.playBossHit(ev.x);
            break;
          case 'boss_telegraph':
            this.audio.playBossTelegraph();
            break;
          case 'boss_phase_break':
            this.audio.playBossPhaseBreak(ev.x);
            break;
          case 'stage_clear':
            this.audio.playStageClear();
            break;
          case 'life_lost':
            this.audio.playLifeLost();
            break;
          case 'curse':
            this.audio.playCurse();
            break;
          case 'milestone':
            this.audio.playMilestoneChime(ev.tier ?? 1);
            break;
          case 'reward_spark':
            this.audio.playRewardSpark();
            break;
        }
        break;
      case 'vfx':
        this.pendingVfxEvents.push(ev.event);
        break;
      case 'particles':
        this.spawnParticles(ev.x, ev.y, ev.color, ev.count, ev.maxSpeed);
        break;
      case 'popup':
        this.spawnPopup(ev.x, ev.y, ev.text, ev.color, ev.isCrit);
        break;
      case 'trauma':
        this.screenShake.addTrauma(ev.amount);
        break;
      case 'camera_kick':
        this.screenShake.addCameraKick(ev.dx, ev.dz, ev.roll, ev.fovKick);
        break;
      case 'hit_shake':
        this.screenShake.triggerHitShake(ev.payload);
        break;
      case 'hit_flash':
        this.hitFlashScreen = Math.max(this.hitFlashScreen, ev.amount);
        break;
      case 'persist_run':
        this.persistRunSnapshot();
        break;
      case 'clear_active_run':
        clearActiveRun();
        break;
      case 'sync_audio_mood':
        this.syncAudioMood();
        break;
      case 'focus_canvas':
        this.getCanvas().focus();
        break;
      case 'run_end':
        this.clearInputs();
        this.needsStaticRepaint = true;
        this.onRunEnd({
          shardsEarned: ev.shardsEarned,
          stage: ev.stage,
          bossesDefeated: ev.bossesDefeated,
        });
        break;
      case 'hud_dirty':
        break;
    }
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
      id: this.nextAttractId(),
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
    const hudInterval = this.sim.paddle?.isCharging ? 0.05 : 0.1;
    if (!force && this.elapsedTime - this.lastHudPushTime < hudInterval) return;
    this.lastHudPushTime = this.elapsedTime;

    const shownFps = this.settings.showFps ? this.measuredFps : 0;
    const padConnected = this.gamepadCurrState.connected;
    const popupsSnap = this.popups.map(({ id, xPct, yPct, text, color, isCrit }) => ({
      id,
      xPct,
      yPct,
      text,
      color,
      isCrit,
    }));

    const snapshot = this.sim.buildHudSnapshot(popupsSnap, padConnected, shownFps);
    const popupKey = this.popups.map((pop) => `${pop.id}:${Math.round(pop.yPct)}`).join(',');
    const augKey = Object.entries(snapshot.activeAugments)
      .map(([k, v]) => `${k}:${v}`)
      .join(',');
    const statusKey = snapshot.statusEffects.map((s) => `${s.id}:${s.remaining}:${s.tickTimer}`).join(',');
    const coachKey = snapshot.coachPrompt?.active
      ? `${snapshot.coachPrompt.stepIndex}:${this.settings.language}`
      : 'off';

    const key = `${this.settings.language}|${snapshot.phase}|${snapshot.heroId}|${snapshot.calamityLevel}|${padConnected}|${shownFps}|${coachKey}|${snapshot.gameMode}|${snapshot.biomeIndex}|${snapshot.isTutorial}|${snapshot.tutorialStep}|${snapshot.siegeWave}|${snapshot.tetrisClearedCount}|${snapshot.encounterGoalCurrent}|${snapshot.encounterGoalTarget}|${snapshot.lineMarginPx}|${snapshot.score}|${snapshot.bestScore}|${snapshot.stage}|${snapshot.lives}|${snapshot.gold}|${snapshot.combo}|${snapshot.maxBallRally}|${snapshot.parriesCount}|${snapshot.shardsEarned}|${snapshot.scoreBonusShards}|${snapshot.runRank}|${snapshot.isBossStage}|${snapshot.bossHp}|${snapshot.isEliteEncounter}|${snapshot.eliteHp}|${snapshot.remainingBricks}|${snapshot.remainingEnemies}|${snapshot.chargeRatio}|${snapshot.isCharging}|${snapshot.laserTime}|${snapshot.laserCooldown}|${snapshot.laserCooldownMax}|${snapshot.wideTime}|${snapshot.shieldTime}|${snapshot.parryCooldown}|${snapshot.blockActive}|${snapshot.dashCooldown}|${snapshot.ballStuck}|${snapshot.stageBannerTimer}|${snapshot.actionCalloutTimer}|${snapshot.actionCalloutText}|${snapshot.outcome}|${augKey}|${snapshot.activeRelics.join(',')}|${snapshot.activeCurses.join(',')}|${snapshot.draftChoices.length}|${snapshot.activeEvent?.id ?? ''}|${snapshot.activeEvent?.resolvedText ?? ''}|${snapshot.shopItems.map((s) => s.sold).join(',')}|${snapshot.campfireDone}|${statusKey}|${popupKey}|${snapshot.momentum}|${snapshot.momentumTier}|${snapshot.feedbackFlashSeq}|${snapshot.comboMeterFill}|${snapshot.comboMeterTier}|${snapshot.comboBurstSeq}|${snapshot.inkSplatterSeq}`;

    if (!force && key === this.lastHudKey) {
      return;
    }
    this.lastHudKey = key;
    this.onHudChange(snapshot);
  }
}

export { RELIC_MAP };
