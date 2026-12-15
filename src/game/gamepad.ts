import { ARENA_HEIGHT, ARENA_TOP_RAIL, ARENA_WALL_MARGIN, ARENA_WIDTH } from './constants';

export interface GamepadSnapshot {
  connected: boolean;
  id: string;
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  attackHeld: boolean;
  parryHeld: boolean;
  dashHeld: boolean;
  pauseHeld: boolean;
}

export interface GamepadEdgeEvents {
  attackPressed: boolean;
  attackReleased: boolean;
  parryPressed: boolean;
  dashPressed: boolean;
  pausePressed: boolean;
}

export const EMPTY_GAMEPAD_SNAPSHOT: GamepadSnapshot = {
  connected: false,
  id: '',
  moveX: 0,
  moveY: 0,
  aimX: 0,
  aimY: 0,
  attackHeld: false,
  parryHeld: false,
  dashHeld: false,
  pauseHeld: false,
};

export function applyRadialDeadzone(
  rawX: number,
  rawY: number,
  deadzone = 0.18
): { x: number; y: number } {
  const x = Number.isFinite(rawX) ? rawX : 0;
  const y = Number.isFinite(rawY) ? rawY : 0;
  const mag = Math.hypot(x, y);
  if (mag <= deadzone || mag === 0) {
    return { x: 0, y: 0 };
  }
  const scaled = Math.min(1, (mag - deadzone) / Math.max(0.01, 1 - deadzone));
  return {
    x: (x / mag) * scaled,
    y: (y / mag) * scaled,
  };
}

export function computeRightStickAimTarget(
  paddleX: number,
  paddleY: number,
  stickX: number,
  stickY: number,
  distance = 260
): { x: number; y: number } {
  const mag = Math.hypot(stickX, stickY) || 1;
  const nx = stickX / mag;
  const ny = stickY / mag;
  const targetX = paddleX + nx * distance;
  const targetY = paddleY + ny * distance;

  return {
    x: Math.max(ARENA_WALL_MARGIN + 8, Math.min(ARENA_WIDTH - ARENA_WALL_MARGIN - 8, targetX)),
    y: Math.max(ARENA_TOP_RAIL + 8, Math.min(ARENA_HEIGHT - 12, targetY)),
  };
}

function isBtnPressed(btn: { pressed?: boolean; value?: number } | undefined, threshold = 0.35): boolean {
  if (!btn) return false;
  return Boolean(btn.pressed) || (typeof btn.value === 'number' && btn.value >= threshold);
}

export interface MinimalGamepadLike {
  connected: boolean;
  id: string;
  axes: readonly number[];
  buttons: ReadonlyArray<{ pressed?: boolean; value?: number }>;
}

export function pollPrimaryGamepad(
  gamepadsOverride?: ArrayLike<MinimalGamepadLike | null> | null
): GamepadSnapshot {
  let pads: ArrayLike<MinimalGamepadLike | null> | null = gamepadsOverride ?? null;
  if (!pads) {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
        pads = navigator.getGamepads();
      }
    } catch {
      return EMPTY_GAMEPAD_SNAPSHOT;
    }
  }
  if (!pads) return EMPTY_GAMEPAD_SNAPSHOT;

  let activePad: MinimalGamepadLike | null = null;
  for (let i = 0; i < pads.length; i++) {
    const candidate = pads[i];
    if (candidate && candidate.connected) {
      activePad = candidate;
      break;
    }
  }
  if (!activePad) return EMPTY_GAMEPAD_SNAPSHOT;

  const left = applyRadialDeadzone(activePad.axes[0] ?? 0, activePad.axes[1] ?? 0, 0.18);
  const right = applyRadialDeadzone(activePad.axes[2] ?? 0, activePad.axes[3] ?? 0, 0.22);

  // D-pad fallback (buttons 12=Up, 13=Down, 14=Left, 15=Right)
  const dpadUp = isBtnPressed(activePad.buttons[12]);
  const dpadDown = isBtnPressed(activePad.buttons[13]);
  const dpadLeft = isBtnPressed(activePad.buttons[14]);
  const dpadRight = isBtnPressed(activePad.buttons[15]);

  const moveX = left.x !== 0 ? left.x : (dpadRight ? 1 : 0) - (dpadLeft ? 1 : 0);
  const moveY = left.y !== 0 ? left.y : (dpadDown ? 1 : 0) - (dpadUp ? 1 : 0);

  return {
    connected: true,
    id: activePad.id || 'Gamepad',
    moveX,
    moveY,
    aimX: right.x,
    aimY: right.y,
    attackHeld: isBtnPressed(activePad.buttons[0]) || isBtnPressed(activePad.buttons[7]),
    parryHeld:
      isBtnPressed(activePad.buttons[2]) ||
      isBtnPressed(activePad.buttons[4]) ||
      isBtnPressed(activePad.buttons[6]),
    dashHeld: isBtnPressed(activePad.buttons[1]) || isBtnPressed(activePad.buttons[5]),
    pauseHeld: isBtnPressed(activePad.buttons[9]),
  };
}

export function stepGamepadEdges(
  prev: GamepadSnapshot,
  curr: GamepadSnapshot
): GamepadEdgeEvents {
  return {
    attackPressed: !prev.attackHeld && curr.attackHeld,
    attackReleased: prev.attackHeld && !curr.attackHeld,
    parryPressed: !prev.parryHeld && curr.parryHeld,
    dashPressed: !prev.dashHeld && curr.dashHeld,
    pausePressed: !prev.pauseHeld && curr.pauseHeld,
  };
}
