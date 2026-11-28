import {
  Ball,
  BossEntity,
  Brick,
  EnemyEntity,
  EnemyProjectile,
  LaserBolt,
  Paddle,
  Particle,
  PowerUpDrop,
} from './types';

export interface RenderState {
  time: number;
  trauma: number;
  hitFlashScreen: number;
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
}
