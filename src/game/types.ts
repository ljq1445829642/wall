export type GamePhase =
  | 'title'
  | 'map'
  | 'playing'
  | 'paused'
  | 'draft'
  | 'event'
  | 'shop'
  | 'campfire'
  | 'victory'
  | 'gameover';

export type BrickKind = 'standard' | 'armored' | 'explosive' | 'moving' | 'steel';

export type PowerUpKind = 'multiball' | 'laser' | 'wide' | 'shield' | 'life';

export type BossPattern = 'patrol' | 'barrage' | 'barrier';

export type EnemyKind = 'turret' | 'dasher' | 'obelisk';

export type GameMode = 'expedition' | 'siege' | 'tetris';

export type BattlefieldRule = 'standard' | 'siege' | 'tetris';

export type TetrominoShape = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

export type VfxEventKind =
  | 'shatter'
  | 'explosion'
  | 'parry'
  | 'slash'
  | 'dash'
  | 'line_clear'
  | 'breach'
  | 'powerup'
  | 'boss_hit';

export interface VfxEvent {
  kind: VfxEventKind;
  x: number;
  y: number;
  color: string;
  scale?: number;
  angle?: number;
}

export type HeroId = 'vanguard' | 'duelist' | 'arcanist';

export interface HeroDef {
  id: HeroId;
  name: string;
  title: string;
  startingLives: number;
  widthScale: number;
  moveSpeedScale: number;
  chargeSpeedScale: number;
  dashCooldownScale: number;
  parryWindowBonus: number;
  baseStrikeDamageBonus: number;
  startingShieldSeconds: number;
  ballSpeedScale: number;
  moveRangeForwardBonus: number;
  moveRangeSideBonus: number;
  traitName: string;
  traitSummary: string;
  accent: string;
  capeHex: number;
  trimHex: number;
  coreHex: number;
}

export interface MovementBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export type MapNodeType = 'combat' | 'elite' | 'event' | 'campfire' | 'shop' | 'boss';

export type AugmentRarity = 'white' | 'green' | 'blue' | 'red';

export type AugmentId =
  | 'hyper_velocity'
  | 'twin_split'
  | 'pierce_matrix'
  | 'plasma_capacitor'
  | 'volatile_shards'
  | 'magnetic_rails'
  | 'crit_prism'
  | 'aegis_recharge'
  | 'ricochet_overdrive'
  | 'repair_core'
  | 'iron_bastion'
  | 'counter_guard'
  | 'thorns_bulwark'
  | 'momentum_master'
  | 'swift_charge'
  | 'crimson_cleave';

export type AugmentArchetype = 'strike' | 'defense' | 'arcane' | 'agile';

export interface RoguelikeAugment {
  id: AugmentId;
  name: string;
  rarity: AugmentRarity;
  archetype?: AugmentArchetype;
  summary: string;
  accent: string;
  maxStacks: number;
}

export type CurseId =
  | 'lead_boots'
  | 'fragile_armor'
  | 'frenzy_enemies'
  | 'greedy_tax'
  | 'heavy_atmosphere';

export interface CurseDef {
  id: CurseId;
  name: string;
  summary: string;
  accent: string;
  sealColor: string;
  bgTint: string;
}

export type StatusEffectId = 'frozen' | 'burning' | 'stunned';

export interface ActiveStatusEffect {
  id: StatusEffectId;
  remaining: number;
  duration: number;
  tickTimer: number;
}

export type RelicId =
  | 'ember_horn'
  | 'bronze_mirror'
  | 'star_compass'
  | 'shatter_maul'
  | 'crimson_chalice'
  | 'twin_satellites'
  | 'thunder_prism'
  | 'guild_seal'
  | 'undying_sigil'
  | 'arcane_cell';

export interface RelicDef {
  id: RelicId;
  name: string;
  rarity: 'common' | 'rare' | 'boss';
  summary: string;
  accent: string;
}

export type MetaUpgradeId =
  | 'hull_plating'
  | 'magnetic_chassis'
  | 'flux_capacitor'
  | 'reactor_core'
  | 'shard_harvester'
  | 'aegis_startup';

export interface MetaUpgradeDef {
  id: MetaUpgradeId;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  bonusPerLevelLabel: string;
}

export interface MetaState {
  shards: number;
  totalRuns: number;
  bestStage: number;
  totalBosses: number;
  upgrades: Record<MetaUpgradeId, number>;
}

export interface RunModifiers {
  startingLives: number;
  paddleWidthScale: number;
  moveSpeedScale: number;
  ballSpeedScale: number;
  scoreMultiplier: number;
  extraStageBalls: number;
  pierceStandard: boolean;
  powerUpDropBonus: number;
  powerUpDurationScale: number;
  laserCooldownScale: number;
  laserDamage: number;
  volatileInterval: number;
  magnetStrength: number;
  critChance: number;
  stageShieldSeconds: number;
  comboStepBonus: number;
  shardMultiplier: number;
  parryCooldownScale: number;
  dashCooldownScale: number;
  chargedBonusDamage: number;
  shopDiscount: number;
  goldBonusScale: number;
  guardDurationBonus: number;
  counterWaveOnBlock: boolean;
  autoBlockChance: number;
  maxRallyStacks: number;
  rallyDamageInterval: number;
  enemyAttackCadenceScale: number;
  fragileStunChance: number;
  chargeSpeedScale: number;
  swingWindowBonus: number;
  strikeDamageBonus: number;
  crimsonCleave: boolean;
  moveRangeForwardBonus: number;
  moveRangeSideBonus: number;
  enemyProjSpeedScale: number;
  calamityLevel: number;
}

export interface MapNode {
  id: string;
  row: number;
  col: number;
  regionId?: number;
  regionName?: string;
  type: MapNodeType;
  combatRule?: BattlefieldRule;
  title: string;
  subtitle: string;
  hazardTag: string;
  encounterSeed: number;
  nextIds: string[];
  visited: boolean;
}

export interface ExpeditionMap {
  act: number;
  rows: number;
  nodes: MapNode[];
  currentNodeId: string | null;
  completedNodeIds: string[];
}

export interface EventChoiceDef {
  id: string;
  label: string;
  detail: string;
  minGold?: number;
  minLives?: number;
}

export interface ActiveEventState {
  id: string;
  title: string;
  prose: string;
  choices: EventChoiceDef[];
  resolvedText?: string;
}

export interface ShopItem {
  id: string;
  kind: 'relic' | 'augment' | 'heal' | 'forge' | 'cleanse';
  title: string;
  description: string;
  price: number;
  sold: boolean;
  relicId?: RelicId;
  augmentId?: AugmentId;
  accent: string;
}

export interface Paddle {
  x: number;
  y: number;
  width: number;
  baseWidth: number;
  height: number;
  vx: number;
  vy?: number;
  squashX: number;
  squashY: number;
  hitFlash: number;
  laserTimer: number;
  laserCooldown: number;
  attackCooldown: number;
  swingTimer: number;
  swingComboStep?: number;
  wideTimer: number;
  shieldTimer: number;
  stunTimer: number;
  parryTimer: number;
  parryCooldown: number;
  guardTimer: number;
  blockActive: boolean;
  dashTimer: number;
  dashCooldown: number;
  dashDir: number;
  dashDirY?: number;
  facingAngle?: number;
  aimX?: number;
  aimY?: number;
  invulnTimer: number;
  isCharging: boolean;
  chargeRatio: number;
  lockedChargeRatio: number;
  momentumTier?: number;
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  speed: number;
  stuckToPaddle: boolean;
  paddleOffset: number;
  charged: boolean;
  rallyCount: number;
  strikeDamageMult?: number;
  squash?: number;
  trail: Array<{ x: number; y: number }>;
}

export interface Brick {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: BrickKind;
  hp: number;
  maxHp: number;
  color: string;
  glowColor: string;
  points: number;
  hitFlash: number;
  jolt?: number;
  spawnTimer?: number;
  vx: number;
  minX: number;
  maxX: number;
  dying: boolean;
  deathTimer: number;
  tetrominoId?: number;
  tetrominoShape?: TetrominoShape;
  gridCol?: number;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  name: string;
  x: number;
  y: number;
  baseY: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  jolt?: number;
  recoilTimer?: number;
  attackTimer: number;
  telegraphTimer: number;
  targetX: number;
  diving: boolean;
  shieldPulse: number;
  isElite?: boolean;
  dying: boolean;
  deathTimer: number;
}

export interface EnemyProjectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  deflected: boolean;
  damage: number;
  inflictsStatus?: StatusEffectId;
}

export interface PowerUpDrop {
  id: number;
  x: number;
  y: number;
  vy: number;
  radius: number;
  kind: PowerUpKind;
  pulsePhase: number;
}

export type DamageSource =
  | 'ball_passive'
  | 'ball_strike'
  | 'ball_charged'
  | 'melee_cleave'
  | 'laser_crossbow'
  | 'parry_deflect'
  | 'explosive_chain'
  | 'arcane_volley'
  | 'relic_lightning';

export interface LaserBolt {
  id: number;
  x: number;
  y: number;
  vx?: number;
  vy: number;
  width: number;
  height: number;
  damage: number;
  source?: DamageSource;
}

export interface BossEntity {
  active: boolean;
  tier: number;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  pattern: BossPattern;
  patternTimer: number;
  telegraphTimer: number;
  telegraphTargetXs: number[];
  phaseIndex: number;
  staggerTimer?: number;
  phaseBreakCount?: number;
  dying: boolean;
  deathTimer: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  drag: number;
}

export interface DamagePopup {
  id: number;
  xPct: number;
  yPct: number;
  text: string;
  color: string;
  isCrit: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  stage: number;
  biomeIndex: number;
  regionName: string;
  nodeTitle: string;
  nodeHazard: string;
  lives: number;
  maxLives: number;
  gold: number;
  combo: number;
  maxCombo: number;
  maxBallRally: number;
  parriesCount: number;
  shardsEarned: number;
  scoreBonusShards: number;
  runRank: 'S' | 'A' | 'B' | 'C';
  totalShards: number;
  isBossStage: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  laserTime: number;
  laserCooldown: number;
  laserCooldownMax: number;
  wideTime: number;
  shieldTime: number;
  parryCooldown: number;
  parryActive: boolean;
  blockActive: boolean;
  dashCooldown: number;
  dashActive: boolean;
  ballStuck: boolean;
  stageBannerText: string;
  stageBannerTimer: number;
  actionCalloutText: string;
  actionCalloutTimer: number;
  outcome: 'none' | 'victory' | 'defeat';
  bricksCleared: number;
  enemiesDefeated: number;
  bossesDefeated: number;
  activeAugments: Partial<Record<AugmentId, number>>;
  activeRelics: RelicId[];
  activeCurses: CurseId[];
  draftChoices: RoguelikeAugment[];
  expeditionMap: ExpeditionMap | null;
  activeEvent: ActiveEventState | null;
  shopItems: ShopItem[];
  campfireDone: boolean;
  forgeBonusDamage: number;
  gameMode: GameMode;
  deathLineActive: boolean;
  lineMarginPx: number;
  siegeWave: number;
  tetrisClearedCount: number;
  encounterGoalCurrent: number;
  encounterGoalTarget: number;
  heroId: HeroId;
  chargeRatio: number;
  isCharging: boolean;
  isEliteEncounter: boolean;
  eliteLabel: string;
  eliteHp: number;
  eliteMaxHp: number;
  isTutorial: boolean;
  tutorialStep: number;
  tutorialLabel: string;
  momentum: number;
  momentumTier: 0 | 1 | 2 | 3;
  momentumLabel: string;
  feedbackFlashSeq: number;
  comboMeterFill: number;
  comboMeterTier: 0 | 1 | 2 | 3;
  comboMeterLabel: string;
  comboBurstSeq: number;
  inkSplatterSeq: number;
  inkSplatterKind: 'damage' | 'clear' | 'parry';
  inkSplatterIntensity: number;
  statusEffects: ActiveStatusEffect[];
  popups: DamagePopup[];
  parryCooldownMax?: number;
  dashCooldownMax?: number;
  clearConditionText?: string;
  clearConditionDetail?: string;
  remainingBricks?: number;
  remainingEnemies?: number;
  calamityLevel?: number;
  gamepadConnected?: boolean;
  fps?: number;
  coachPrompt?: {
    active: boolean;
    stepIndex: number;
    totalSteps: number;
    title: string;
    keyHint: string;
  };
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  stage: number;
  date: string;
  isSeed?: boolean;
}
