import {
  ARENA_TOP_RAIL,
  ARENA_WALL_MARGIN,
  ARENA_WIDTH,
  DEATH_LINE_Y,
  TETRIS_CELL_H,
  TETRIS_CELL_W,
  TETRIS_COLS,
  TETRIS_GAP,
} from './constants';
import { Brick, BrickKind, Paddle, TetrominoShape } from './types';

export interface TetrominoDef {
  shape: TetrominoShape;
  name: string;
  color: string;
  glow: string;
  cells: Array<[number, number]>; // [rowOffset, colOffset]
}

export const TETROMINO_DEFS: Record<TetrominoShape, TetrominoDef> = {
  I: {
    shape: 'I',
    name: '天青长戟',
    color: '#2d7a9c',
    glow: 'rgba(56, 189, 248, 0.55)',
    cells: [
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
    ],
  },
  O: {
    shape: 'O',
    name: '黄金壁垒',
    color: '#a87523',
    glow: 'rgba(250, 204, 21, 0.55)',
    cells: [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ],
  },
  T: {
    shape: 'T',
    name: '紫晶三叉',
    color: '#6b4299',
    glow: 'rgba(168, 85, 247, 0.55)',
    cells: [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 1],
    ],
  },
  S: {
    shape: 'S',
    name: '翡翠折刃',
    color: '#2b7355',
    glow: 'rgba(74, 222, 128, 0.55)',
    cells: [
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 1],
    ],
  },
  Z: {
    shape: 'Z',
    name: '朱砂钩镰',
    color: '#9c3234',
    glow: 'rgba(244, 63, 94, 0.55)',
    cells: [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 2],
    ],
  },
  J: {
    shape: 'J',
    name: '苍蓝铁骑',
    color: '#31578a',
    glow: 'rgba(96, 165, 250, 0.55)',
    cells: [
      [0, 0],
      [1, 0],
      [1, 1],
      [1, 2],
    ],
  },
  L: {
    shape: 'L',
    name: '琥珀重斧',
    color: '#b05a28',
    glow: 'rgba(251, 146, 60, 0.55)',
    cells: [
      [0, 2],
      [1, 0],
      [1, 1],
      [1, 2],
    ],
  },
};

export const TETROMINO_SHAPES: TetrominoShape[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

export function rotateTetrominoCells(
  cells: Array<[number, number]>,
  rotation: number
): Array<[number, number]> {
  const steps = ((rotation % 4) + 4) % 4;
  let current = cells.map(([r, c]) => [r, c] as [number, number]);
  for (let s = 0; s < steps; s++) {
    const rotated = current.map(([r, c]) => [c, -r] as [number, number]);
    const minR = Math.min(...rotated.map(([r]) => r));
    const minC = Math.min(...rotated.map(([, c]) => c));
    current = rotated.map(([r, c]) => [r - minR, c - minC]);
  }
  return current;
}

export function getTetrisGridOriginX(): number {
  const totalW = TETRIS_COLS * TETRIS_CELL_W + (TETRIS_COLS - 1) * TETRIS_GAP;
  return Math.floor((ARENA_WIDTH - totalW) / 2);
}

export function createTetrominoBricks(
  shape: TetrominoShape,
  startCol: number,
  startY: number,
  wave: number,
  tetrominoId: number,
  nextId: () => number,
  rotation = 0,
  rand: () => number = Math.random
): Brick[] {
  const def = TETROMINO_DEFS[shape];
  const cells = shape === 'O' ? def.cells : rotateTetrominoCells(def.cells, rotation);
  const maxColOffset = Math.max(...cells.map(([, c]) => c));
  const clampedStartCol = Math.max(0, Math.min(TETRIS_COLS - 1 - maxColOffset, startCol));
  const originX = getTetrisGridOriginX();

  const baseHp = wave <= 2 ? 1 : Math.min(3, 1 + Math.floor((wave - 1) / 2));
  const explosiveCellIdx = rand() < 0.34 ? Math.floor(rand() * cells.length) : -1;

  return cells.map(([rOff, cOff], idx) => {
    const col = clampedStartCol + cOff;
    const isExplosive = idx === explosiveCellIdx;
    const isArmored = !isExplosive && shape === 'O' && wave >= 2 && idx === 0;
    const kind: BrickKind = isExplosive ? 'explosive' : isArmored ? 'armored' : 'standard';
    const hp = isExplosive ? 1 : isArmored ? baseHp + 2 : baseHp;

    return {
      id: nextId(),
      x: originX + col * (TETRIS_CELL_W + TETRIS_GAP),
      y: startY + rOff * (TETRIS_CELL_H + TETRIS_GAP),
      width: TETRIS_CELL_W,
      height: TETRIS_CELL_H,
      kind,
      hp,
      maxHp: hp,
      color: isExplosive ? '#c75a2b' : isArmored ? '#9d8259' : def.color,
      glowColor: isExplosive ? 'rgba(224, 159, 62, 0.75)' : def.glow,
      points: (isExplosive ? 220 : 140) + wave * 18,
      hitFlash: 0,
      vx: 0,
      minX: ARENA_WALL_MARGIN + 12,
      maxX: ARENA_WIDTH - ARENA_WALL_MARGIN - 12 - TETRIS_CELL_W,
      dying: false,
      deathTimer: 0,
      tetrominoId,
      tetrominoShape: shape,
      gridCol: col,
    };
  });
}

export function spawnSingleRandomTetromino(
  startY: number,
  wave: number,
  nextId: () => number,
  rand: () => number = Math.random,
  colRange?: [number, number]
): { tetrominoId: number; shape: TetrominoShape; bricks: Brick[] } {
  const shape = TETROMINO_SHAPES[Math.floor(rand() * TETROMINO_SHAPES.length)];
  const rotation = Math.floor(rand() * 4);
  const cells = shape === 'O' ? TETROMINO_DEFS[shape].cells : rotateTetrominoCells(TETROMINO_DEFS[shape].cells, rotation);
  const maxColOffset = Math.max(...cells.map(([, c]) => c));
  const minCol = colRange ? colRange[0] : 0;
  const maxStart = colRange
    ? Math.max(minCol, Math.min(TETRIS_COLS - 1 - maxColOffset, colRange[1] - maxColOffset))
    : TETRIS_COLS - 1 - maxColOffset;
  const startCol = minCol + Math.floor(rand() * (Math.max(1, maxStart - minCol + 1)));
  const tetrominoId = nextId();

  return {
    tetrominoId,
    shape,
    bricks: createTetrominoBricks(shape, startCol, startY, wave, tetrominoId, nextId, rotation, rand),
  };
}

const SIEGE_ROW_COLORS = [
  { color: '#8f332e', glow: 'rgba(217, 83, 79, 0.5)' },
  { color: '#9c6a28', glow: 'rgba(224, 159, 62, 0.5)' },
  { color: '#2b6652', glow: 'rgba(78, 168, 133, 0.5)' },
  { color: '#2d5178', glow: 'rgba(91, 155, 213, 0.5)' },
  { color: '#563875', glow: 'rgba(157, 107, 201, 0.5)' },
];

export function createSiegeRowBricks(
  rowY: number,
  wave: number,
  nextId: () => number,
  rand: () => number = Math.random
): Brick[] {
  const cols = 12;
  const gap = 8;
  const sidePadding = ARENA_WALL_MARGIN + 28;
  const usableWidth = ARENA_WIDTH - sidePadding * 2;
  const brickW = Math.floor((usableWidth - gap * (cols - 1)) / cols);
  const brickH = 25;
  const startX = Math.floor((ARENA_WIDTH - (brickW * cols + gap * (cols - 1))) / 2);

  // Leave 1-2 tactical gaps so balls can bounce up behind the frontline
  const gapColA = Math.floor(rand() * cols);
  const gapColB = (gapColA + 3 + Math.floor(rand() * 4)) % cols;
  const theme = SIEGE_ROW_COLORS[(wave + Math.floor(rowY)) % SIEGE_ROW_COLORS.length];

  const bricks: Brick[] = [];
  for (let c = 0; c < cols; c++) {
    if (c === gapColA || (rand() < 0.45 && c === gapColB)) continue;
    const isExplosive = rand() < 0.12;
    const isArmored = !isExplosive && wave >= 2 && rand() < Math.min(0.32, 0.1 + wave * 0.04);
    const kind: BrickKind = isExplosive ? 'explosive' : isArmored ? 'armored' : 'standard';
    const hp = isExplosive ? 1 : isArmored ? Math.min(5, 3 + Math.floor(wave / 2)) : wave >= 4 ? 2 : 1;

    bricks.push({
      id: nextId(),
      x: startX + c * (brickW + gap),
      y: rowY,
      width: brickW,
      height: brickH,
      kind,
      hp,
      maxHp: hp,
      color: isExplosive ? '#c75a2b' : isArmored ? '#9d8259' : theme.color,
      glowColor: isExplosive ? 'rgba(224, 159, 62, 0.75)' : theme.glow,
      points: (isArmored ? 210 : isExplosive ? 240 : 120) + wave * 15,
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

export function createSiegeInitialBricks(
  wave: number,
  nextId: () => number,
  rand: () => number = Math.random
): Brick[] {
  const rows = 4;
  const bricks: Brick[] = [];
  for (let r = 0; r < rows; r++) {
    const rowY = ARENA_TOP_RAIL + 32 + r * 34;
    bricks.push(...createSiegeRowBricks(rowY, wave + r, nextId, rand));
  }
  return bricks;
}

export function createEliteSiegeInitialBricks(
  wave: number,
  nextId: () => number,
  rand: () => number = Math.random
): Brick[] {
  const rows = 4;
  const bricks: Brick[] = [];
  for (let r = 0; r < rows; r++) {
    const rowY = ARENA_TOP_RAIL + 58 + r * 34;
    const row = createSiegeRowBricks(rowY, wave + r + 1, nextId, rand);
    // Guarantee explosive breach cores inside elite siege rows for tactical counterplay
    if (r === 1 || r === 2) {
      const mid = row[Math.floor(row.length / 2)];
      if (mid) {
        mid.kind = 'explosive';
        mid.hp = 2;
        mid.maxHp = 2;
        mid.color = '#c75a2b';
      }
    }
    bricks.push(...row);
  }
  return bricks;
}

export interface DescentBreachResult {
  breached: boolean;
  reason: 'none' | 'death_line' | 'crushed';
  brick?: Brick;
  minMarginPx: number;
}

/**
 * Checks whether any living brick has crossed the crimson Death Line (触线)
 * or physically crushed the warrior paddle (压到).
 */
export function checkDescentBreach(
  bricks: Brick[],
  paddle: Paddle,
  deathLineY: number = DEATH_LINE_Y
): DescentBreachResult {
  let minMarginPx = 999;
  const paddleLeft = paddle.x - paddle.width * 0.5;
  const paddleRight = paddle.x + paddle.width * 0.5;
  const paddleTop = paddle.y;
  const paddleBottom = paddle.y + paddle.height;

  for (const b of bricks) {
    if (b.dying) continue;
    const bottom = b.y + b.height;
    const margin = deathLineY - bottom;
    if (margin < minMarginPx) {
      minMarginPx = margin;
    }

    const overlapsPaddle =
      b.x + b.width >= paddleLeft &&
      b.x <= paddleRight &&
      bottom >= paddleTop &&
      b.y <= paddleBottom;

    if (overlapsPaddle) {
      return {
        breached: true,
        reason: 'crushed',
        brick: b,
        minMarginPx: Math.min(0, margin),
      };
    }

    if (bottom >= deathLineY) {
      return {
        breached: true,
        reason: 'death_line',
        brick: b,
        minMarginPx: margin,
      };
    }
  }

  return {
    breached: false,
    reason: 'none',
    minMarginPx: minMarginPx === 999 ? -1 : Math.max(0, Math.round(minMarginPx)),
  };
}

export function pushBricksUp(bricks: Brick[], amountPx: number, minTopY = ARENA_TOP_RAIL + 22): void {
  if (amountPx <= 0) return;
  for (const b of bricks) {
    if (b.dying) continue;
    b.y = Math.max(minTopY, b.y - amountPx);
  }
}

export function isTetrominoCleared(bricks: Brick[], tetrominoId?: number): boolean {
  if (tetrominoId === undefined) return false;
  for (const b of bricks) {
    if (!b.dying && b.tetrominoId === tetrominoId) {
      return false;
    }
  }
  return true;
}
