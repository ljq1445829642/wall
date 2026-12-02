import { ARENA_WIDTH } from './constants';
import { clamp } from './physics';

export type HitShakeTarget = 'brick' | 'steel' | 'boss' | 'enemy' | 'explosion';

export interface HitShakeOptions {
  target: HitShakeTarget;
  damage: number;
  hitX?: number;
  hitY?: number;
  isCrit?: boolean;
  isCharged?: boolean;
  combo?: number;
  destroyed?: boolean;
  killed?: boolean;
  fromChain?: boolean;
}

export interface HitShakeParams {
  traumaDelta: number;
  kickX: number;
  kickZ: number;
  roll: number;
  fovKick: number;
}

export interface CameraKickState {
  x: number;
  z: number;
  roll: number;
  fov: number;
}

export interface ShakeOffset {
  x: number;
  y: number;
  z: number;
  roll: number;
  fov: number;
}

const ARENA_CENTER_X = ARENA_WIDTH * 0.5;

export function computeDamageShakeParams(options: HitShakeOptions): HitShakeParams {
  const safeDamage = clamp(Number.isFinite(options.damage) ? options.damage : 1, 1, 20);
  const dmgSqrt = Math.sqrt(safeDamage);

  let baseTrauma = 0.08 + 0.044 * dmgSqrt;
  let baseKickZ = 0.08 + 0.052 * dmgSqrt;
  let baseFov = 0.22 + 0.22 * dmgSqrt;
  let baseKickX = 0.06 + 0.03 * dmgSqrt;
  let baseRoll = 0.003 + 0.0022 * dmgSqrt;

  if (options.target === 'steel') {
    if (options.destroyed) {
      baseTrauma = 0.18 + 0.056 * dmgSqrt;
      baseKickZ = 0.14 + 0.068 * dmgSqrt;
      baseFov = 0.38 + 0.28 * dmgSqrt;
    } else {
      baseTrauma = 0.06 + 0.025 * dmgSqrt;
      baseKickZ = 0.05 + 0.028 * dmgSqrt;
      baseFov = 0.12 + 0.12 * dmgSqrt;
      baseKickX = 0.04 + 0.02 * dmgSqrt;
      baseRoll = 0.002 + 0.0012 * dmgSqrt;
    }
  } else if (options.target === 'brick') {
    if (options.destroyed) {
      baseTrauma = 0.11 + 0.058 * dmgSqrt;
      baseKickZ = 0.11 + 0.065 * dmgSqrt;
      baseFov = 0.28 + 0.28 * dmgSqrt;
    } else {
      baseTrauma = 0.075 + 0.042 * dmgSqrt;
      baseKickZ = 0.08 + 0.048 * dmgSqrt;
      baseFov = 0.2 + 0.2 * dmgSqrt;
    }
  } else if (options.target === 'explosion') {
    baseTrauma = 0.36 + 0.06 * dmgSqrt;
    baseKickZ = 0.28 + 0.075 * dmgSqrt;
    baseFov = 0.95 + 0.34 * dmgSqrt;
    baseRoll = 0.009 + 0.003 * dmgSqrt;
  } else if (options.target === 'enemy') {
    if (options.killed) {
      baseTrauma = 0.28 + 0.06 * dmgSqrt;
      baseKickZ = 0.26 + 0.072 * dmgSqrt;
      baseFov = 0.85 + 0.32 * dmgSqrt;
      baseRoll = 0.008 + 0.0025 * dmgSqrt;
    } else {
      baseTrauma = 0.12 + 0.054 * dmgSqrt;
      baseKickZ = 0.12 + 0.058 * dmgSqrt;
      baseFov = 0.36 + 0.24 * dmgSqrt;
    }
  } else if (options.target === 'boss') {
    if (options.killed) {
      baseTrauma = 0.78 + 0.055 * dmgSqrt;
      baseKickZ = 0.45 + 0.05 * dmgSqrt;
      baseFov = 1.65 + 0.25 * dmgSqrt;
      baseRoll = 0.016 + 0.002 * dmgSqrt;
    } else {
      baseTrauma = 0.16 + 0.078 * dmgSqrt;
      baseKickZ = 0.16 + 0.085 * dmgSqrt;
      baseFov = 0.46 + 0.34 * dmgSqrt;
      baseKickX = 0.09 + 0.036 * dmgSqrt;
      baseRoll = 0.005 + 0.0028 * dmgSqrt;
    }
  }

  let mult = 1;
  if (options.isCrit) mult *= 1.24;
  if (options.isCharged) mult *= 1.18;
  if (options.combo && options.combo > 0) {
    mult *= 1 + Math.min(options.combo, 12) * 0.012;
  }
  if (options.fromChain) {
    mult *= 0.52;
  }

  const hitX = options.hitX ?? ARENA_CENTER_X;
  const relX = clamp((hitX - ARENA_CENTER_X) / (ARENA_WIDTH * 0.5), -1, 1);

  const traumaDelta = clamp(baseTrauma * mult, 0.04, 1);
  const kickX = clamp(-relX * baseKickX * mult, -0.35, 0.35);
  const kickZ = -clamp(baseKickZ * mult, 0.04, 0.65);
  const roll = clamp(relX * baseRoll * mult, -0.022, 0.022);
  const fovKick = clamp(baseFov * mult, 0.12, 2.5);

  return {
    traumaDelta,
    kickX,
    kickZ,
    roll,
    fovKick,
  };
}

export class ScreenShakeController {
  private trauma = 0;
  private kick: CameraKickState = { x: 0, z: 0, roll: 0, fov: 0 };
  private phase = 0;
  private impulseSign = 1;
  private intensityScale = 1;

  public setIntensityScale(scale: number): void {
    this.intensityScale = clamp(Number.isFinite(scale) ? scale : 1, 0, 1.5);
  }

  public reset(): void {
    this.trauma = 0;
    this.kick = { x: 0, z: 0, roll: 0, fov: 0 };
    this.phase = 0;
    this.impulseSign = 1;
  }

  public update(dt: number): void {
    const safeDt = Math.max(0, dt);
    this.phase += safeDt;
    this.trauma = Math.max(0, this.trauma - safeDt * 1.9);

    const kickDecay = Math.exp(-15 * safeDt);
    this.kick.x *= kickDecay;
    this.kick.z *= kickDecay;
    this.kick.roll *= kickDecay;
    this.kick.fov *= kickDecay;

    if (Math.abs(this.kick.x) < 1e-5) this.kick.x = 0;
    if (Math.abs(this.kick.z) < 1e-5) this.kick.z = 0;
    if (Math.abs(this.kick.roll) < 1e-5) this.kick.roll = 0;
    if (Math.abs(this.kick.fov) < 1e-4) this.kick.fov = 0;
  }

  public addTrauma(amount: number): void {
    if (!Number.isFinite(amount) || amount <= 0 || this.intensityScale <= 0) return;
    this.trauma = clamp(this.trauma + amount * this.intensityScale, 0, 1);
  }

  public addCameraKick(dx: number, dz: number, roll = 0, fovKick = 0): void {
    const s = this.intensityScale;
    if (s <= 0) return;
    this.kick.x = clamp(this.kick.x + dx * s, -0.45, 0.45);
    this.kick.z = clamp(this.kick.z + dz * s, -0.65, 0.65);
    this.kick.roll = clamp(this.kick.roll + roll * s, -0.025, 0.025);
    this.kick.fov = clamp(this.kick.fov + fovKick * s, -2.5, 2.5);
  }

  public triggerHitShake(options: HitShakeOptions): HitShakeParams {
    const params = computeDamageShakeParams(options);
    let roll = params.roll;
    if (Math.abs(roll) < 0.002 && (options.killed || options.target === 'explosion')) {
      roll = this.impulseSign * (options.killed && options.target === 'boss' ? 0.018 : 0.011);
    }
    this.impulseSign *= -1;

    this.addTrauma(params.traumaDelta);
    this.addCameraKick(params.kickX, params.kickZ, roll, params.fovKick);

    return {
      ...params,
      roll,
    };
  }

  public getTrauma(): number {
    return this.trauma;
  }

  public getCameraKick(): CameraKickState {
    return { ...this.kick };
  }

  public sampleShakeOffset(): ShakeOffset {
    const s = this.intensityScale;
    if (s <= 0) {
      return { x: 0, y: 0, z: 0, roll: 0, fov: 0 };
    }
    const sq = this.trauma * this.trauma;
    if (sq <= 0.0001) {
      return {
        x: this.kick.x,
        y: 0,
        z: this.kick.z,
        roll: this.kick.roll,
        fov: this.kick.fov,
      };
    }

    const t = this.phase;
    const tx = (Math.sin(t * 53.1) * 0.65 + Math.cos(t * 89.7 + 1.1) * 0.35) * sq * 0.52;
    const ty = (Math.sin(t * 47.3 + 0.7) * 0.6 + Math.cos(t * 79.1 + 2.3) * 0.4) * sq * 0.24;
    const tz = (Math.cos(t * 59.9 + 1.9) * 0.65 + Math.sin(t * 97.3 + 0.4) * 0.35) * sq * 0.46;
    const troll = (Math.sin(t * 41.7 + 1.4) * 0.65 + Math.cos(t * 71.3) * 0.35) * sq * 0.022;

    return {
      x: tx + this.kick.x,
      y: ty,
      z: tz + this.kick.z,
      roll: troll + this.kick.roll,
      fov: this.kick.fov,
    };
  }
}
