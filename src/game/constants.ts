export const ARENA_WIDTH = 960;
export const ARENA_HEIGHT = 640;
export const ARENA_TOP_RAIL = 58;
export const ARENA_WALL_MARGIN = 14;

export const PADDLE_Y = 594;
export const DEATH_LINE_Y = 572;
export const PADDLE_BASE_WIDTH = 132;
export const PADDLE_WIDE_WIDTH = 188;
export const PADDLE_STUN_WIDTH = 90;
export const PADDLE_HEIGHT = 16;
export const PADDLE_KEY_SPEED = 860;

export const TETRIS_COLS = 10;
export const TETRIS_CELL_W = 80;
export const TETRIS_CELL_H = 26;
export const TETRIS_GAP = 4;

// Action-adventure combat skills (Parry, Block, Dash, Active Click Strike & Charge Shot)
export const PARRY_DURATION = 0.28;
export const PARRY_COOLDOWN = 1.95;
export const GUARD_BASE_BONUS = 0.45; // brief guard stance immediately after parry
export const DASH_DURATION = 0.16;
export const DASH_COOLDOWN = 1.65;
export const DASH_SPEED = 1750;
export const LIGHT_ATTACK_COOLDOWN = 0.52;
export const SWING_WINDOW_DURATION = 0.26;
export const CHARGE_MAX_TIME = 0.78;
export const CHARGE_RELEASE_THRESHOLD = 0.22;
export const ACTIVE_STRIKE_SPEED_BOOST = 1.24;
export const CHARGE_MAX_SPEED_BOOST = 1.62;

export const BALL_RADIUS = 8.5;
export const BALL_BASE_SPEED = 455;
export const BALL_MAX_SPEED = 980;
export const RALLY_SPEED_STEP = 0.07;
export const RALLY_MAX_STACKS_BASE = 6;
export const MAX_ACTIVE_BALLS = 9;

export const INITIAL_LIVES = 4;
export const MAX_LIVES = 6;

export const POWERUP_FALL_SPEED = 170;
export const POWERUP_RADIUS = 14;
export const POWERUP_DROP_CHANCE = 0.25;

export const LASER_DURATION = 10;
export const WIDE_DURATION = 12;
export const SHIELD_DURATION = 14;
export const LASER_COOLDOWN = 0.36;
export const LASER_SPEED = 920;

export const PALETTE = {
  void: '#0b0d14',
  arenaBg: '#161922',
  gridLine: 'rgba(217, 169, 98, 0.12)',
  rail: '#2e2b27',
  crimson: '#d9534f',
  amber: '#e09f3e',
  jade: '#4ea885',
  azure: '#5b9bd5',
  plum: '#9d6bc9',
  bronze: '#b08954',
  stone: '#7b808c',
  ivory: '#f4efe6',
};

export const POWERUP_META: Record<
  'multiball' | 'laser' | 'wide' | 'shield' | 'life',
  { code: string; label: string; color: string }
> = {
  multiball: { code: 'M', label: '多重星核', color: '#5b9bd5' },
  laser: { code: 'L', label: '连弩剑气', color: '#d9534f' },
  wide: { code: '肉', label: '巨型鸡腿', color: '#e09f3e' },
  shield: { code: 'S', label: '玄岩护壁', color: '#9d6bc9' },
  life: { code: '+', label: '圣火修复', color: '#4ea885' },
};
