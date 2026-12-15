import type { AimPoint, DynamicCameraTarget } from './combatFeel';
import {
  Ball,
  BossEntity,
  Brick,
  EnemyEntity,
  EnemyProjectile,
  HeroId,
  LaserBolt,
  MovementBounds,
  Paddle,
  Particle,
  PowerUpDrop,
  VfxEvent,
} from './types';

export interface RenderState {
  time: number;
  trauma: number;
  hitFlashScreen: number;
  heroId: HeroId;
  paddle: Paddle;
  balls: Ball[];
  bricks: Brick[];
  enemies: EnemyEntity[];
  enemyProjectiles: EnemyProjectile[];
  powerUps: PowerUpDrop[];
  lasers: LaserBolt[];
  boss: BossEntity | null;
  particles: Particle[];
  isAttractMode: boolean;
  deathLineActive: boolean;
  deathLineDanger: number;
  biomeIndex: number;
  movementBounds?: MovementBounds;
  movementZoneState?: 'normal' | 'expanded' | 'cursed';
  chargeAimPoints?: AimPoint[];
  chargeRatio?: number;
  highContrastProjectiles?: boolean;
  dynamicCamera?: DynamicCameraTarget;
  camKick: {
    x: number;
    z: number;
    roll: number;
    fov: number;
  };
  shakeOffset?: {
    x: number;
    y: number;
    z: number;
    roll: number;
    fov: number;
  };
  vfxEvents: VfxEvent[];
}
