export const ARENA_WIDTH = 1240;
export const ARENA_HEIGHT = 1140;
export const ARENA_TOP_RAIL = 62;
export const ARENA_WALL_MARGIN = 16;

export const PADDLE_Y = 1074;
export const PADDLE_MIN_Y = 580;
export const BASE_MOVE_MIN_Y = 760;
export const BASE_MOVE_SIDE_MARGIN = 100;
export const PADDLE_MAX_Y = ARENA_HEIGHT - 28;
export const DEATH_LINE_Y = 1038;
export const PADDLE_BASE_WIDTH = 148;
export const PADDLE_WIDE_WIDTH = 208;
export const PADDLE_STUN_WIDTH = 104;
export const PADDLE_HEIGHT = 16;
export const PADDLE_KEY_SPEED = 760;
export const PADDLE_KEY_Y_SPEED = 620;

export const TETRIS_COLS = 12;
export const TETRIS_CELL_W = 84;
export const TETRIS_CELL_H = 26;
export const TETRIS_GAP = 4;

// Action-adventure combat skills (Parry, Block, Dash, Active Click Strike & Charge Shot)
export const PARRY_DURATION = 0.3;
export const PARRY_COOLDOWN = 1.85;
export const GUARD_BASE_BONUS = 0.48; // brief guard stance immediately after parry
export const DASH_DURATION = 0.18;
export const DASH_COOLDOWN = 1.5;
export const DASH_SPEED = 1480;
export const LIGHT_ATTACK_COOLDOWN = 0.48;
export const SWING_WINDOW_DURATION = 0.3;
export const CHARGE_MAX_TIME = 0.68;
export const CHARGE_RELEASE_THRESHOLD = 0.2;
export const ACTIVE_STRIKE_SPEED_BOOST = 1.08;
export const CHARGE_MAX_SPEED_BOOST = 1.28;

export const BALL_RADIUS = 8.5;
export const BALL_BASE_SPEED = 335;
export const BALL_MAX_SPEED = 640;
export const RALLY_SPEED_STEP = 0.04;
export const RALLY_MAX_STACKS_BASE = 6;
export const MAX_ACTIVE_BALLS = 9;

export const INITIAL_LIVES = 4;
export const MAX_LIVES = 6;

export const POWERUP_FALL_SPEED = 135;
export const POWERUP_RADIUS = 14;
export const POWERUP_DROP_CHANCE = 0.25;

export const LASER_DURATION = 10;
export const WIDE_DURATION = 12;
export const SHIELD_DURATION = 14;
export const LASER_COOLDOWN = 0.95;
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
  laser: { code: 'L', label: '连弩矢匣', color: '#d9534f' },
  wide: { code: '盾', label: '护壁展翼', color: '#e09f3e' },
  shield: { code: 'S', label: '玄岩护壁', color: '#9d6bc9' },
  life: { code: '+', label: '圣火愈伤', color: '#4ea885' },
};
