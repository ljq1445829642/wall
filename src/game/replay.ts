import { createDefaultMetaState } from './meta';
import {
  FIXED_DT,
  GameSimulation,
  NEUTRAL_SIM_INPUT,
  SimBalanceOverrides,
  SimInputState,
} from './simCore';
import {
  AugmentId,
  CurseId,
  GameMode,
  HeroId,
  MetaState,
  PowerUpKind,
  RelicId,
  StatusEffectId,
} from './types';

export type ReplayAction =
  | { tick: number; type: 'selectMapNode'; nodeId: string }
  | { tick: number; type: 'selectAugment'; augmentId: AugmentId }
  | { tick: number; type: 'chooseEventOption'; choiceId: string }
  | { tick: number; type: 'finishEvent' }
  | { tick: number; type: 'buyShopItem'; itemId: string }
  | { tick: number; type: 'leaveShop' }
  | { tick: number; type: 'chooseCampfireAction'; action: 'rest' | 'forge' | 'meditate' | 'cleanse' }
  | { tick: number; type: 'leaveCampfire' }
  | { tick: number; type: 'grantRelic'; relicId: RelicId }
  | { tick: number; type: 'grantAugment'; augmentId: AugmentId }
  | { tick: number; type: 'applyCurse'; curseId: CurseId }
  | { tick: number; type: 'grantPowerUp'; kind: PowerUpKind }
  | { tick: number; type: 'applyStatusDebuff'; id: StatusEffectId; duration?: number }
  | { tick: number; type: 'setTestRally'; rallyCount: number; comboCount?: number }
  | { tick: number; type: 'openDraftForPreview'; preferredIds?: AugmentId[] };

export interface ReplayInputFrame {
  /** 1-indexed sim.tickCount that this input produces (stepped when sim.tickCount === tick - 1). */
  tick: number;
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  attackDown: boolean;
  parryHeld: boolean;
  paddleSensitivity?: number;
  attackJustPressed?: boolean;
  attackJustReleased?: boolean;
  parryJustPressed?: boolean;
  dashJustPressed?: boolean;
  dashDirX?: number;
  dashDirY?: number;
}

export interface ReplayFile {
  version: 1;
  seed: number;
  heroId: HeroId;
  gameMode: GameMode;
  calamityLevel: number;
  directStage: number;
  language: 'zh' | 'en';
  metaState: MetaState;
  totalTicks: number;
  actions: ReplayAction[];
  inputFrames: ReplayInputFrame[];
  expectedHash?: string;
}

export interface ReplayRunResult {
  sim: GameSimulation;
  finalHash: string;
  stageHashes: Array<{ stage: number; tick: number; hash: string }>;
  durationSec: number;
}

function preserveNum(n: number): number {
  return Number.isFinite(n) ? n : 0;
}

export class ReplayRecorder {
  private seed = 1;
  private heroId: HeroId = 'vanguard';
  private gameMode: GameMode = 'expedition';
  private calamityLevel = 0;
  private directStage = 0;
  private language: 'zh' | 'en' = 'zh';
  private metaState: MetaState = createDefaultMetaState();
  private actions: ReplayAction[] = [];
  private inputFrames: ReplayInputFrame[] = [];
  private totalTicks = 0;
  private lastContinuousKey = '';

  public reset(params: {
    seed: number;
    heroId: HeroId;
    gameMode: GameMode;
    calamityLevel: number;
    directStage: number;
    language: 'zh' | 'en';
    metaState: MetaState;
  }): void {
    this.seed = params.seed;
    this.heroId = params.heroId;
    this.gameMode = params.gameMode;
    this.calamityLevel = params.calamityLevel;
    this.directStage = params.directStage;
    this.language = params.language;
    this.metaState = {
      ...params.metaState,
      upgrades: { ...params.metaState.upgrades },
    };
    this.actions = [];
    this.inputFrames = [];
    this.totalTicks = 0;
    this.lastContinuousKey = '';
  }

  public recordAction(action: ReplayAction): void {
    this.actions.push(action);
  }

  public recordStepInput(resultingTick: number, input: SimInputState): void {
    this.totalTicks = Math.max(this.totalTicks, resultingTick);
    const moveX = preserveNum(input.moveX);
    const moveY = preserveNum(input.moveY);
    const aimX = preserveNum(input.aimX);
    const aimY = preserveNum(input.aimY);
    const paddleSensitivity = preserveNum(input.paddleSensitivity ?? 1);
    const contKey = `${moveX}|${moveY}|${aimX}|${aimY}|${input.attackDown ? 1 : 0}|${input.parryHeld ? 1 : 0}|${paddleSensitivity}`;
    const hasEdge =
      input.attackJustPressed ||
      input.attackJustReleased ||
      input.parryJustPressed ||
      input.dashJustPressed;

    if (contKey === this.lastContinuousKey && !hasEdge) {
      return;
    }
    this.lastContinuousKey = contKey;

    const frame: ReplayInputFrame = {
      tick: resultingTick,
      moveX,
      moveY,
      aimX,
      aimY,
      attackDown: input.attackDown,
      parryHeld: input.parryHeld,
    };
    if (paddleSensitivity !== 1) frame.paddleSensitivity = paddleSensitivity;
    if (input.attackJustPressed) frame.attackJustPressed = true;
    if (input.attackJustReleased) frame.attackJustReleased = true;
    if (input.parryJustPressed) frame.parryJustPressed = true;
    if (input.dashJustPressed) frame.dashJustPressed = true;
    if (input.dashDirX !== undefined) frame.dashDirX = preserveNum(input.dashDirX);
    if (input.dashDirY !== undefined) frame.dashDirY = preserveNum(input.dashDirY);
    this.inputFrames.push(frame);
  }

  public exportReplay(expectedHash?: string): ReplayFile {
    return {
      version: 1,
      seed: this.seed,
      heroId: this.heroId,
      gameMode: this.gameMode,
      calamityLevel: this.calamityLevel,
      directStage: this.directStage,
      language: this.language,
      metaState: {
        ...this.metaState,
        upgrades: { ...this.metaState.upgrades },
      },
      totalTicks: this.totalTicks,
      actions: this.actions.map((a) => ({ ...a })),
      inputFrames: this.inputFrames.map((f) => ({ ...f })),
      expectedHash,
    };
  }
}

function applyAction(sim: GameSimulation, action: ReplayAction): void {
  switch (action.type) {
    case 'selectMapNode':
      sim.selectMapNode(action.nodeId);
      break;
    case 'selectAugment':
      sim.selectAugment(action.augmentId);
      break;
    case 'chooseEventOption':
      sim.chooseEventOption(action.choiceId);
      break;
    case 'finishEvent':
      sim.finishEvent();
      break;
    case 'buyShopItem':
      sim.buyShopItem(action.itemId);
      break;
    case 'leaveShop':
      sim.leaveShop();
      break;
    case 'chooseCampfireAction':
      sim.chooseCampfireAction(action.action);
      break;
    case 'leaveCampfire':
      sim.leaveCampfire();
      break;
    case 'grantRelic':
      sim.grantRelic(action.relicId);
      break;
    case 'grantAugment':
      sim.grantAugment(action.augmentId);
      break;
    case 'applyCurse':
      sim.applyCurse(action.curseId);
      break;
    case 'grantPowerUp':
      sim.grantPowerUp(action.kind);
      break;
    case 'applyStatusDebuff':
      sim.applyStatusDebuff(action.id, action.duration);
      break;
    case 'setTestRally':
      sim.setTestRally(action.rallyCount, action.comboCount);
      break;
    case 'openDraftForPreview':
      sim.openDraftForPreview(action.preferredIds);
      break;
  }
}

export function runReplay(
  replay: ReplayFile,
  overrides?: SimBalanceOverrides
): ReplayRunResult {
  const sim = new GameSimulation({
    seed: replay.seed,
    metaState: replay.metaState,
    language: replay.language,
    heroId: replay.heroId,
    calamityLevel: replay.calamityLevel,
    balanceOverrides: overrides,
  });

  sim.startNewGame({
    seed: replay.seed,
    directStage: replay.directStage,
    mode: replay.gameMode,
    heroId: replay.heroId,
    calamityLevel: replay.calamityLevel,
    metaState: replay.metaState,
  });

  let actionCursor = 0;
  let frameCursor = 0;
  let lastStage = sim.stage;
  const stageHashes: Array<{ stage: number; tick: number; hash: string }> = [
    { stage: sim.stage, tick: sim.tickCount, hash: sim.computeStateHash() },
  ];

  let continuous: SimInputState = { ...NEUTRAL_SIM_INPUT };

  const maxGuardIterations = Math.max(replay.totalTicks + replay.actions.length + 10, 100);
  for (let iter = 0; iter < maxGuardIterations; iter++) {
    while (
      actionCursor < replay.actions.length &&
      replay.actions[actionCursor].tick === sim.tickCount
    ) {
      applyAction(sim, replay.actions[actionCursor]);
      actionCursor++;
      if (sim.stage !== lastStage) {
        lastStage = sim.stage;
        stageHashes.push({
          stage: sim.stage,
          tick: sim.tickCount,
          hash: sim.computeStateHash(),
        });
      }
    }

    if (sim.tickCount >= replay.totalTicks && actionCursor >= replay.actions.length) {
      break;
    }

    if (sim.phase !== 'playing') {
      break;
    }

    const nextTick = sim.tickCount + 1;
    let stepInput: SimInputState = {
      ...continuous,
      attackJustPressed: false,
      attackJustReleased: false,
      parryJustPressed: false,
      dashJustPressed: false,
    };

    if (
      frameCursor < replay.inputFrames.length &&
      replay.inputFrames[frameCursor].tick === nextTick
    ) {
      const f = replay.inputFrames[frameCursor];
      frameCursor++;
      continuous = {
        moveX: f.moveX,
        moveY: f.moveY,
        aimX: f.aimX,
        aimY: f.aimY,
        attackDown: f.attackDown,
        parryHeld: f.parryHeld,
        paddleSensitivity: f.paddleSensitivity ?? 1,
        attackJustPressed: false,
        attackJustReleased: false,
        parryJustPressed: false,
        dashJustPressed: false,
      };
      stepInput = {
        ...continuous,
        attackJustPressed: Boolean(f.attackJustPressed),
        attackJustReleased: Boolean(f.attackJustReleased),
        parryJustPressed: Boolean(f.parryJustPressed),
        dashJustPressed: Boolean(f.dashJustPressed),
        dashDirX: f.dashDirX,
        dashDirY: f.dashDirY,
      };
    }

    sim.stepFixed(stepInput);
    sim.drainEvents();
    if (sim.stage !== lastStage) {
      lastStage = sim.stage;
      stageHashes.push({
        stage: sim.stage,
        tick: sim.tickCount,
        hash: sim.computeStateHash(),
      });
    }
  }

  return {
    sim,
    finalHash: sim.computeStateHash(),
    stageHashes,
    durationSec: Number((sim.tickCount * FIXED_DT).toFixed(3)),
  };
}
