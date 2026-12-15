import { getCalamityConfig } from './calamity';
import { ARENA_WALL_MARGIN, ARENA_WIDTH, PALETTE } from './constants';
import { BossEntity, BossPattern, Brick, BrickKind, EnemyEntity, EnemyKind, EnemyProjectile, MapNodeType } from './types';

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
  nextId: () => number,
  isElite = false,
  customName?: string,
  rand: () => number = Math.random
): EnemyEntity {
  const scale = isElite ? 1.26 : 1;
  if (kind === 'turret') {
    const hp = isElite ? 15 + tierScale * 3 : 7 + tierScale * 2;
    return {
      id: nextId(),
      kind: 'turret',
      name: customName ?? (isElite ? '黑曜魔炮统领' : '石像鬼魔炮'),
      x,
      y,
      baseY: y,
      width: Math.round(68 * scale),
      height: Math.round(52 * scale),
      vx: (rand() < 0.5 ? 1 : -1) * ((isElite ? 78 : 62) + tierScale * 10),
      vy: 0,
      hp,
      maxHp: hp,
      hitFlash: 0,
      attackTimer: 1.4 + rand() * 0.9,
      telegraphTimer: 0,
      targetX: x,
      diving: false,
      shieldPulse: 0,
      isElite,
      dying: false,
      deathTimer: 0,
    };
  }
  if (kind === 'dasher') {
    const hp = isElite ? 13 + tierScale * 3 : 6 + tierScale * 2;
    return {
      id: nextId(),
      kind: 'dasher',
      name: customName ?? (isElite ? '血月狼王' : '幽影狼骑'),
      x,
      y,
      baseY: y,
      width: Math.round(66 * scale),
      height: Math.round(48 * scale),
      vx: (rand() < 0.5 ? 1 : -1) * ((isElite ? 156 : 126) + tierScale * 14),
      vy: 0,
      hp,
      maxHp: hp,
      hitFlash: 0,
      attackTimer: 2.0 + rand() * 1.0,
      telegraphTimer: 0,
      targetX: x,
      diving: false,
      shieldPulse: 0,
      isElite,
      dying: false,
      deathTimer: 0,
    };
  }
  const hp = isElite ? 18 + tierScale * 3 : 8 + tierScale * 2;
  return {
    id: nextId(),
    kind: 'obelisk',
    name: customName ?? (isElite ? '天谴巫妖督军' : '符文巫妖碑'),
    x,
    y,
    baseY: y,
    width: Math.round(62 * scale),
    height: Math.round(56 * scale),
    vx: isElite ? 64 : 48,
    vy: 0,
    hp,
    maxHp: hp,
    hitFlash: 0,
    attackTimer: 2.1 + rand() * 0.8,
    telegraphTimer: 0,
    targetX: x,
    diving: false,
    shieldPulse: 0,
    isElite,
    dying: false,
    deathTimer: 0,
  };
}

export function createEliteChampion(
  kind: EnemyKind,
  x: number,
  y: number,
  tierScale: number,
  nextId: () => number,
  customName?: string,
  rand: () => number = Math.random
): EnemyEntity {
  return makeEnemy(kind, x, y, tierScale, nextId, true, customName, rand);
}

export function createTutorialLayout(
  step: number,
  nextId: () => number,
  rand: () => number = Math.random
): { bricks: Brick[]; enemies: EnemyEntity[] } {
  const bricks: Brick[] = [];
  const enemies: EnemyEntity[] = [];

  if (step <= 2) {
    // Steps 1 & 2: Crisp 6-brick row so player practices movement & active click-to-catch
    const count = 6;
    const brickW = 92;
    const brickH = 26;
    const gap = 16;
    const startX = Math.floor((ARENA_WIDTH - (count * brickW + (count - 1) * gap)) / 2);
    for (let c = 0; c < count; c++) {
      const theme = ROW_THEMES[c % ROW_THEMES.length];
      bricks.push({
        id: nextId(),
        x: startX + c * (brickW + gap),
        y: 204,
        width: brickW,
        height: brickH,
        kind: 'standard',
        hp: 2,
        maxHp: 2,
        color: theme.color,
        glowColor: theme.glow,
        points: 120,
        hitFlash: 0,
        vx: 0,
        minX: ARENA_WALL_MARGIN + 12,
        maxX: ARENA_WIDTH - ARENA_WALL_MARGIN - 12 - brickW,
        dying: false,
        deathTimer: 0,
      });
    }
  } else if (step === 3) {
    // Step 3: Armored fortress + explosive breach core for Charged Strike
    const count = 5;
    const brickW = 96;
    const brickH = 28;
    const gap = 18;
    const startX = Math.floor((ARENA_WIDTH - (count * brickW + (count - 1) * gap)) / 2);
    for (let c = 0; c < count; c++) {
      const isExplosive = c === 2;
      bricks.push({
        id: nextId(),
        x: startX + c * (brickW + gap),
        y: 204,
        width: brickW,
        height: brickH,
        kind: isExplosive ? 'explosive' : 'armored',
        hp: isExplosive ? 1 : 4,
        maxHp: isExplosive ? 1 : 4,
        color: isExplosive ? '#c75a2b' : '#9d8259',
        glowColor: isExplosive ? 'rgba(224, 159, 62, 0.75)' : 'rgba(176, 137, 84, 0.5)',
        points: 200,
        hitFlash: 0,
        vx: 0,
        minX: ARENA_WALL_MARGIN + 12,
        maxX: ARENA_WIDTH - ARENA_WALL_MARGIN - 12 - brickW,
        dying: false,
        deathTimer: 0,
      });
    }
  } else {
    // Step 4: Single Gargoyle Turret to practice Shield Parry
    enemies.push(makeEnemy('turret', ARENA_WIDTH * 0.5, 138, 0, nextId, false, '演武石像鬼', rand));
  }

  return { bricks, enemies };
}

export function createEncounterLayout(
  stage: number,
  nextId: () => number,
  nodeType: MapNodeType = 'combat',
  seed = 0,
  calamityLevel = 0,
  rand: () => number = Math.random
): { bricks: Brick[]; enemies: EnemyEntity[]; boss: BossEntity | null } {
  const calamity = getCalamityConfig(calamityLevel);
  if (nodeType === 'boss' || (nodeType === 'combat' && isBossStage(stage))) {
    const tier = Math.max(1, Math.ceil(stage / 5));
    const maxHp = Math.round((115 + (tier - 1) * 50) * calamity.bossHpScale);
    const bossName = BOSS_NAMES[(tier - 1) % BOSS_NAMES.length];
    const boss: BossEntity = {
      active: true,
      tier,
      name: `${bossName} MK-${tier}`,
      x: ARENA_WIDTH / 2,
      y: 138,
      width: 216,
      height: 58,
      vx: 124 + Math.min(tier * 18, 84),
      hp: maxHp,
      maxHp,
      hitFlash: 0,
      pattern: 'patrol',
      patternTimer: 2.8,
      telegraphTimer: 0,
      telegraphTargetXs: [],
      phaseIndex: 0,
      dying: false,
      deathTimer: 0,
    };

    const escortBricks = createBossShieldBricks(stage, tier, nextId);
    const enemies: EnemyEntity[] = [
      makeEnemy('turret', 230, 166, tier, nextId, false, undefined, rand),
      makeEnemy('turret', ARENA_WIDTH - 230, 166, tier, nextId, false, undefined, rand),
    ];
    return { bricks: escortBricks, enemies, boss };
  }

  const cols = 12;
  const rows = nodeType === 'elite' ? 5 : Math.min(4 + Math.floor((stage - 1) / 2), 6);
  const gap = 10;
  const sidePadding = ARENA_WALL_MARGIN + 32;
  const usableWidth = ARENA_WIDTH - sidePadding * 2;
  const brickW = Math.floor((usableWidth - gap * (cols - 1)) / cols);
  const brickH = 26;
  const startX = Math.floor((ARENA_WIDTH - (brickW * cols + gap * (cols - 1))) / 2);
  const startY = 172; // Leaves generous upper sanctuary patrol lane + long ball flight path

  const bricks: Brick[] = [];
  const patternIndex = (stage + seed) % 4;

  for (let r = 0; r < rows; r++) {
    const theme = ROW_THEMES[r % ROW_THEMES.length];
    for (let c = 0; c < cols; c++) {
      // Tactical breaches / corridors so every map node feels distinct to solve
      if (patternIndex === 0 && (c === 5 || c === 6) && r < 2) continue;
      if (patternIndex === 1 && (r + c) % 2 === 1 && r > 0 && r < rows - 1) continue;
      if (patternIndex === 2 && (c === 3 || c === 8) && r < rows - 1) continue;
      if (patternIndex === 3 && Math.abs(c - 5.5) + Math.abs(r - 2) <= 1.7) continue;

      let kind: BrickKind = 'standard';
      let hp = r < 2 ? 3 : 2;
      if (stage >= 4) hp += 1;
      let color = theme.color;
      let glowColor = theme.glow;
      let points = theme.points + (stage - 1) * 12;
      let vx = 0;

      if (nodeType === 'elite') {
        const isTwinGate = c === 3 || c === 8;
        const isSteelWall =
          (r === rows - 1 && (c === 1 || c === 4 || c === 7 || c === 10)) ||
          (r === 1 && (c === 0 || c === cols - 1));
        if (isSteelWall) {
          kind = 'steel';
          hp = 999;
          color = PALETTE.stone;
          glowColor = 'rgba(123, 128, 140, 0.3)';
          points = 0;
        } else if (r === 2 && (c === 2 || c === 5 || c === 6 || c === 9)) {
          kind = 'explosive';
          hp = 2;
          color = '#c75a2b';
          glowColor = 'rgba(224, 159, 62, 0.75)';
          points = 320;
        } else if (r === 0 || isTwinGate) {
          kind = 'armored';
          hp = Math.min(8, 5 + Math.floor(stage / 2));
          color = '#9d8259';
          glowColor = 'rgba(176, 137, 84, 0.5)';
          points = 280;
        }
      } else if (stage >= 2 && r === 0 && (c === 1 || c === 5 || c === 6 || c === 10)) {
        kind = 'armored';
        hp = Math.min(4 + Math.floor(stage / 3), 7);
        color = '#9d8259';
        glowColor = 'rgba(176, 137, 84, 0.45)';
        points = 260;
      } else if ((r === 2 && (c === 4 || c === 7)) || (stage >= 3 && r === 1 && c === 5)) {
        kind = 'explosive';
        hp = 2;
        color = '#c75a2b';
        glowColor = 'rgba(224, 159, 62, 0.75)';
        points = 280;
      } else if (stage >= 2 && r === rows - 1 && c % 3 === 1) {
        kind = 'moving';
        hp = 3;
        vx = (c % 2 === 0 ? 1 : -1) * (74 + stage * 6);
        color = '#4ea885';
        glowColor = 'rgba(78, 168, 133, 0.65)';
        points = 210;
      } else if (stage >= 4 && r === rows - 2 && (c === 0 || c === cols - 1)) {
        kind = 'steel';
        hp = 999;
        color = PALETTE.stone;
        glowColor = 'rgba(123, 128, 140, 0.3)';
        points = 0;
      }

      const x = startX + c * (brickW + gap);
      const y = startY + r * (brickH + gap);
      const finalHp = kind === 'steel' ? hp : Math.max(1, Math.round(hp * calamity.brickHpScale));

      bricks.push({
        id: nextId(),
        x,
        y,
        width: brickW,
        height: brickH,
        kind,
        hp: finalHp,
        maxHp: finalHp,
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
    if (seed % 2 === 0) {
      enemies.push(makeEnemy('turret', 320, 114, tierScale + 1, nextId, true, '黑曜左卫·魔炮', rand));
      enemies.push(makeEnemy('obelisk', ARENA_WIDTH - 320, 114, tierScale + 1, nextId, true, '黑曜右卫·巫碑', rand));
    } else {
      enemies.push(makeEnemy('dasher', 310, 114, tierScale + 1, nextId, true, '血月狼王', rand));
      enemies.push(makeEnemy('obelisk', ARENA_WIDTH / 2, 114, tierScale + 1, nextId, true, '天谴督军', rand));
    }
  } else {
    const flavor = (stage + seed) % 3;
    if (flavor === 0) {
      enemies.push(makeEnemy('turret', ARENA_WIDTH * 0.34, 114, tierScale, nextId, false, undefined, rand));
      enemies.push(makeEnemy('dasher', ARENA_WIDTH * 0.68, 116, tierScale, nextId, false, undefined, rand));
    } else if (flavor === 1) {
      enemies.push(makeEnemy('obelisk', ARENA_WIDTH * 0.5, 114, tierScale, nextId, false, undefined, rand));
      enemies.push(makeEnemy('turret', ARENA_WIDTH * 0.25, 116, tierScale, nextId, false, undefined, rand));
    } else {
      enemies.push(makeEnemy('dasher', ARENA_WIDTH * 0.3, 114, tierScale, nextId, false, undefined, rand));
      enemies.push(makeEnemy('turret', ARENA_WIDTH * 0.7, 114, tierScale, nextId, false, undefined, rand));
    }
  }

  return { bricks, enemies, boss: null };
}

export function createStageLayout(
  stage: number,
  nextId: () => number,
  rand: () => number = Math.random
): { bricks: Brick[]; boss: BossEntity | null } {
  const res = createEncounterLayout(stage, nextId, isBossStage(stage) ? 'boss' : 'combat', stage, 0, rand);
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

export function planBossTelegraph(
  boss: BossEntity,
  playerX: number
): {
  pattern: BossPattern;
  targetXs: number[];
  telegraphDuration: number;
  calloutText?: string;
} {
  const nextPhase = (boss.phaseIndex + 1) % 3;
  const clampedPlayerX = Math.max(ARENA_WALL_MARGIN + 40, Math.min(ARENA_WIDTH - ARENA_WALL_MARGIN - 40, playerX));

  if (nextPhase === 0) {
    if (boss.tier >= 3) {
      return {
        pattern: 'patrol',
        targetXs: [clampedPlayerX - 42, clampedPlayerX, clampedPlayerX + 42],
        telegraphDuration: 0.72,
        calloutText: `${boss.name} 锁定星陨猎杀！`,
      };
    }
    if (boss.tier === 2) {
      return {
        pattern: 'patrol',
        targetXs: [boss.x - 74, boss.x, boss.x + 74],
        telegraphDuration: 0.68,
        calloutText: `${boss.name} 蓄积熔核交叉烈焰！`,
      };
    }
    return {
      pattern: 'patrol',
      targetXs: [boss.x - 56, boss.x + 56],
      telegraphDuration: 0.65,
    };
  }

  if (nextPhase === 1) {
    const lanes = Math.min(3 + boss.tier - 1, 5);
    const xs: number[] = [];
    for (let l = 0; l < lanes; l++) {
      const offset = (l - (lanes - 1) * 0.5) * (boss.tier === 2 ? 52 : 44);
      xs.push(boss.x + offset);
    }
    return {
      pattern: 'barrage',
      targetXs: xs,
      telegraphDuration: 0.72,
    };
  }

  return {
    pattern: 'barrier',
    targetXs: [boss.x],
    telegraphDuration: 0.52,
  };
}

export function buildBossProjectiles(
  boss: BossEntity,
  playerX: number,
  playerY: number,
  projSpeedScale: number,
  nextId: () => number
): Array<EnemyProjectile> {
  const result: EnemyProjectile[] = [];
  const originY = boss.y + boss.height * 0.5 + 6;

  if (boss.pattern === 'patrol') {
    if (boss.tier >= 3) {
      // Tier 3+: Aimed Hunter Meteor Salvo converging on player zone
      for (let i = 0; i < boss.telegraphTargetXs.length; i++) {
        const tx = boss.telegraphTargetXs[i];
        const originX = boss.x + (i - 1) * 34;
        const dx = tx - originX;
        const dy = Math.max(180, playerY - originY);
        const mag = Math.hypot(dx, dy) || 1;
        const speed = (290 + boss.tier * 22) * projSpeedScale;
        result.push({
          id: nextId(),
          x: originX,
          y: originY,
          vx: (dx / mag) * speed,
          vy: (dy / mag) * speed,
          radius: 9,
          deflected: false,
          damage: 1,
          inflictsStatus: i === 1 ? 'stunned' : 'burning',
        });
      }
      return result;
    }

    if (boss.tier === 2) {
      // Tier 2: Cross-Diagonal Magma Blades
      boss.telegraphTargetXs.forEach((tx, idx) => {
        const vx = idx === 0 ? 52 : idx === 2 ? -52 : 0;
        result.push({
          id: nextId(),
          x: tx,
          y: originY,
          vx: vx * projSpeedScale,
          vy: (262 + boss.tier * 22) * projSpeedScale,
          radius: 9,
          deflected: false,
          damage: 1,
          inflictsStatus: 'burning',
        });
      });
      return result;
    }

    // Tier 1: Abyssal Twin Frost Pillars
    for (const tx of boss.telegraphTargetXs) {
      result.push({
        id: nextId(),
        x: tx,
        y: originY,
        vx: 0,
        vy: (235 + boss.tier * 22) * projSpeedScale,
        radius: 8,
        deflected: false,
        damage: 1,
        inflictsStatus: 'frozen',
      });
    }
    return result;
  }

  if (boss.pattern === 'barrage') {
    const spreadStep = boss.tier === 2 ? 46 : 34;
    for (let idx = 0; idx < boss.telegraphTargetXs.length; idx++) {
      const tx = boss.telegraphTargetXs[idx];
      const spread = (idx - (boss.telegraphTargetXs.length - 1) * 0.5) * spreadStep;
      result.push({
        id: nextId(),
        x: tx,
        y: originY,
        vx: spread * projSpeedScale,
        vy: (250 + boss.tier * 24) * projSpeedScale,
        radius: 9,
        deflected: false,
        damage: 1,
        inflictsStatus: boss.tier >= 3 && idx % 2 === 0 ? 'frozen' : 'burning',
      });
    }
    return result;
  }

  // Barrier phase bonus cinder salvo for Tier 2+ bosses
  if (boss.pattern === 'barrier' && boss.tier >= 2) {
    for (const offset of [-64, 64]) {
      result.push({
        id: nextId(),
        x: boss.x + offset,
        y: originY,
        vx: (offset * 0.55) * projSpeedScale,
        vy: 255 * projSpeedScale,
        radius: 8,
        deflected: false,
        damage: 1,
        inflictsStatus: 'burning',
      });
    }
  }
  return result;
}

