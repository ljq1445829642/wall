import {
  Ball,
  BossEntity,
  Brick,
  EnemyEntity,
  EnemyProjectile,
  HeroId,
  LaserBolt,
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
  vfxEvents: VfxEvent[];
}
