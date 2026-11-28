import { ARENA_WALL_MARGIN, ARENA_WIDTH, PALETTE } from './constants';
import { BossEntity, Brick, BrickKind, EnemyEntity, EnemyKind, MapNodeType } from './types';

export function isBossStage(stage: number): boolean {
  return stage > 0 && stage % 5 === 0;
}

// Mineral & ancient ruin masonry colors (deep cinnabar slate, oxidized bronze, malachite stone, lapis basalt, amethyst)
const ROW_THEMES = [
  { color: '#8f332e', glow: 'rgba(217, 83, 79, 0.5)', points: 140 }, // 朱砂玄岩
  { color: '#9c6a28', glow: 'rgba(224, 159, 62, 0.5)', points: 120 }, // 古铜砂岩
  { color: '#2b6652', glow: 'rgba(78, 168, 133, 0.5)', points: 100 }, // 孔雀铜石
  { color: '#2d5178', glow: 'rgba(91, 155, 213, 0.5)', points: 90 },  // 青金玄石
  { color: '#563875', glow: 'rgba(157, 107, 201, 0.5)', points: 80 }, // 紫晶玄石
];

const BOSS_NAMES = [
  '渊墟巨像',
  '熔核守望者',
  '星陨泰坦',
  '苍穹裁决者',
  '太初黑曜石王',
];

function makeEnemy(
  kind: EnemyKind,
  x: number,
  y: number,
  tierScale: number,
  nextId: () => number
): EnemyEntity {
  if (kind === 'turret') {
    const hp = 5 + tierScale * 2;
    return {
      id: nextId(),
      kind: 'turret',
      name: '石像鬼魔炮',
      x,
      y,
      baseY: y,
      width: 68,
      height: 52,
      vx: (Math.random() < 0.5 ? 1 : -1) * (58 + tierScale * 10),
      vy: 0,
      hp,
      maxHp: hp,
      hitFlash: 0,
      attackTimer: 1.5 + Math.random() * 1.1,
      telegraphTimer: 0,
      targetX: x,
      diving: false,
      shieldPulse: 0,
      dying: false,
      deathTimer: 0,
    };
  }
  if (kind === 'dasher') {
    const hp = 4 + tierScale * 2;
    return {
      id: nextId(),
      kind: 'dasher',
      name: '幽影狼骑',
      x,
      y,
      baseY: y,
      width: 66,
      height: 48,
      vx: (Math.random() < 0.5 ? 1 : -1) * (120 + tierScale * 14),
      vy: 0,
      hp,
      maxHp: hp,
      hitFlash: 0,
      attackTimer: 2.2 + Math.random() * 1.2,
      telegraphTimer: 0,
      targetX: x,
      diving: false,
      shieldPulse: 0,
      dying: false,
      deathTimer: 0,
    };
  }
  const hp = 6 + tierScale * 2;
  return {
    id: nextId(),
    kind: 'obelisk',
    name: '符文巫妖碑',
    x,
    y,
    baseY: y,
    width: 62,
    height: 56,
    vx: 42,
    vy: 0,
    hp,
    maxHp: hp,
    hitFlash: 0,
    attackTimer: 2.4 + Math.random() * 0.9,
    telegraphTimer: 0,
    targetX: x,
    diving: false,
    shieldPulse: 0,
    dying: false,
    deathTimer: 0,
  };
}

export function createEncounterLayout(
  stage: number,
  nextId: () => number,
  nodeType: MapNodeType = 'combat',
  seed = 0
): { bricks: Brick[]; enemies: EnemyEntity[]; boss: BossEntity | null } {
  if (nodeType === 'boss' || (nodeType === 'combat' && isBossStage(stage))) {
    const tier = Math.max(1, Math.ceil(stage / 5));
    const maxHp = 22 + (tier - 1) * 14;
    const bossName = BOSS_NAMES[(tier - 1) % BOSS_NAMES.length];
    const boss: BossEntity = {
      active: true,
      tier,
      name: `${bossName} MK-${tier}`,
      x: ARENA_WIDTH / 2,
      y: 126,
      width: 186,
      height: 54,
      vx: 148 + Math.min(tier * 22, 110),
      hp: maxHp,
      maxHp,
      hitFlash: 0,
      pattern: 'patrol',
      patternTimer: 2.1,
      telegraphTimer: 0,
      telegraphTargetXs: [],
      phaseIndex: 0,
      dying: false,
      deathTimer: 0,
    };

    const escortBricks = createBossShieldBricks(stage, tier, nextId);
    const enemies: EnemyEntity[] = [
      makeEnemy('turret', 180, 148, tier, nextId),
      makeEnemy('turret', ARENA_WIDTH - 180, 148, tier, nextId),
    ];
    return { bricks: escortBricks, enemies, boss };
  }

  const cols = 10;
  const rows = nodeType === 'elite' ? 5 : Math.min(4 + Math.floor((stage - 1) / 2), 6);
  const gap = 10;
  const sidePadding = ARENA_WALL_MARGIN + 28;
  const usableWidth = ARENA_WIDTH - sidePadding * 2;
  const brickW = Math.floor((usableWidth - gap * (cols - 1)) / cols);
  const brickH = 24;
  const startX = Math.floor((ARENA_WIDTH - (brickW * cols + gap * (cols - 1))) / 2);
  const startY = 148; // Leaves an open upper sanctuary band for Monsters to patrol & telegraph

  const bricks: Brick[] = [];
  const patternIndex = (stage + seed) % 4;

  for (let r = 0; r < rows; r++) {
    const theme = ROW_THEMES[r % ROW_THEMES.length];
    for (let c = 0; c < cols; c++) {
      // Tactical breaches / corridors so every map node feels distinct to solve
      if (patternIndex === 0 && (c === 4 || c === 5) && r < 2) continue;
      if (patternIndex === 1 && (r + c) % 2 === 1 && r > 0 && r < rows - 1) continue;
      if (patternIndex === 2 && (c === 2 || c === 7) && r < rows - 1) continue;
      if (patternIndex === 3 && Math.abs(c - 4.5) + Math.abs(r - 2) <= 1.6) continue;

      let kind: BrickKind = 'standard';
      let hp = r < 2 ? 3 : 2;
      if (stage >= 4) hp += 1;
      let color = theme.color;
      let glowColor = theme.glow;
      let points = theme.points + (stage - 1) * 12;
      let vx = 0;

      if ((nodeType === 'elite' || stage >= 2) && r === 0 && (c === 1 || c === 4 || c === 5 || c === 8)) {
        kind = 'armored';
        hp = nodeType === 'elite' ? 6 : Math.min(4 + Math.floor(stage / 3), 7);
        color = '#9d8259';
        glowColor = 'rgba(176, 137, 84, 0.45)';
        points = 260;
      } else if ((r === 2 && (c === 3 || c === 6)) || (stage >= 3 && r === 1 && c === 4)) {
        kind = 'explosive';
        hp = 2;
        color = '#c75a2b';
        glowColor = 'rgba(224, 159, 62, 0.75)';
        points = 280;
      } else if (stage >= 2 && r === rows - 1 && c % 3 === 1) {
        kind = 'moving';
        hp = 3;
        vx = (c % 2 === 0 ? 1 : -1) * (66 + stage * 6);
        color = '#4ea885';
        glowColor = 'rgba(78, 168, 133, 0.65)';
        points = 210;
      } else if ((nodeType === 'elite' || stage >= 4) && r === rows - 2 && (c === 0 || c === cols - 1)) {
        kind = 'steel';
        hp = 999;
        color = PALETTE.stone;
        glowColor = 'rgba(123, 128, 140, 0.3)';
        points = 0;
      }

      const x = startX + c * (brickW + gap);
      const y = startY + r * (brickH + gap);

      bricks.push({
        id: nextId(),
        x,
        y,
        width: brickW,
        height: brickH,
        kind,
        hp,
        maxHp: hp,
        color,
        glowColor,
        points,
        hitFlash: 0,
        vx,
        minX: ARENA_WALL_MARGIN + 12,
        maxX: ARENA_WIDTH - ARENA_WALL_MARGIN - 12 - brickW,
        dying: false,
        deathTimer: 0,
      });
    }
  }

  // Spawn active attacking 3D Monsters in the upper bastion row!
  const tierScale = Math.floor((stage - 1) / 3);
  const enemies: EnemyEntity[] = [];
  if (nodeType === 'elite') {
    enemies.push(makeEnemy('turret', 240, 102, tierScale + 1, nextId));
    enemies.push(makeEnemy('obelisk', ARENA_WIDTH / 2, 104, tierScale + 1, nextId));
    enemies.push(makeEnemy('dasher', ARENA_WIDTH - 240, 102, tierScale + 1, nextId));
  } else {
    const flavor = (stage + seed) % 3;
    if (flavor === 0) {
      enemies.push(makeEnemy('turret', ARENA_WIDTH * 0.34, 102, tierScale, nextId));
      enemies.push(makeEnemy('dasher', ARENA_WIDTH * 0.68, 104, tierScale, nextId));
    } else if (flavor === 1) {
      enemies.push(makeEnemy('obelisk', ARENA_WIDTH * 0.5, 102, tierScale, nextId));
      enemies.push(makeEnemy('turret', ARENA_WIDTH * 0.25, 104, tierScale, nextId));
    } else {
      enemies.push(makeEnemy('dasher', ARENA_WIDTH * 0.3, 102, tierScale, nextId));
      enemies.push(makeEnemy('turret', ARENA_WIDTH * 0.7, 102, tierScale, nextId));
    }
  }

  return { bricks, enemies, boss: null };
}

export function createStageLayout(
  stage: number,
  nextId: () => number
): { bricks: Brick[]; boss: BossEntity | null } {
  const res = createEncounterLayout(stage, nextId, isBossStage(stage) ? 'boss' : 'combat', stage);
  return { bricks: res.bricks, boss: res.boss };
}

export function createBossShieldBricks(
  stage: number,
  tier: number,
  nextId: () => number
): Brick[] {
  const bricks: Brick[] = [];
  const count = 6;
  const brickW = 78;
  const brickH = 22;
  const gap = 16;
  const totalW = count * brickW + (count - 1) * gap;
  const startX = Math.floor((ARENA_WIDTH - totalW) / 2);
  const y = 204;

  for (let i = 0; i < count; i++) {
    const isExplosive = i === 1 || i === 4;
    bricks.push({
      id: nextId(),
      x: startX + i * (brickW + gap),
      y,
      width: brickW,
      height: brickH,
      kind: isExplosive ? 'explosive' : 'armored',
      hp: isExplosive ? 2 : Math.min(4 + Math.floor(tier / 2), 6),
      maxHp: isExplosive ? 2 : Math.min(4 + Math.floor(tier / 2), 6),
      color: isExplosive ? '#c75a2b' : '#563875',
      glowColor: isExplosive ? 'rgba(224, 159, 62, 0.7)' : 'rgba(157, 107, 201, 0.55)',
      points: 160 + stage * 10,
      hitFlash: 0,
      vx: 0,
      minX: ARENA_WALL_MARGIN + 12,
      maxX: ARENA_WIDTH - ARENA_WALL_MARGIN - 12 - brickW,
      dying: false,
      deathTimer: 0,
    });
  }

  return bricks;
}
