import { AppLanguage } from './settings';

export interface FirstRunCoachState {
  active: boolean;
  moved: boolean;
  movedDistAccum: number;
  swungCatch: boolean;
  chargedOrParried: boolean;
  mercyShieldAvailable: boolean;
}

export interface FirstRunCoachPrompt {
  active: boolean;
  stepIndex: number;
  totalSteps: number;
  title: string;
  keyHint: string;
}

export function createFirstRunCoachState(opts: {
  isTutorial: boolean;
  stage: number;
  calamityLevel: number;
}): FirstRunCoachState {
  const enableCoach = !opts.isTutorial && opts.stage === 1 && opts.calamityLevel === 0;
  return {
    active: enableCoach,
    moved: false,
    movedDistAccum: 0,
    swungCatch: false,
    chargedOrParried: false,
    mercyShieldAvailable: enableCoach,
  };
}

export function stepFirstRunCoach(
  state: FirstRunCoachState,
  event: {
    movedDist?: number;
    swungCatch?: boolean;
    usedChargeOrParry?: boolean;
  }
): FirstRunCoachState {
  if (!state.active) return state;

  const movedDistAccum = Math.min(80, state.movedDistAccum + Math.max(0, event.movedDist ?? 0));
  const moved = state.moved || movedDistAccum >= 30;
  const swungCatch = state.swungCatch || Boolean(event.swungCatch);
  const chargedOrParried = state.chargedOrParried || Boolean(event.usedChargeOrParry);
  const allDone = moved && swungCatch && chargedOrParried;

  return {
    active: !allDone,
    moved,
    movedDistAccum,
    swungCatch,
    chargedOrParried,
    // Keep mercy available until the player has demonstrated an active swing-catch or consumed it
    mercyShieldAvailable: swungCatch ? false : state.mercyShieldAvailable,
  };
}

export function consumeFirstMissMercy(state: FirstRunCoachState): {
  triggered: boolean;
  nextState: FirstRunCoachState;
} {
  if (!state.mercyShieldAvailable) {
    return { triggered: false, nextState: state };
  }
  return {
    triggered: true,
    nextState: {
      ...state,
      mercyShieldAvailable: false,
    },
  };
}

export function getFirstRunCoachPrompt(
  state: FirstRunCoachState,
  language: AppLanguage,
  gamepadConnected: boolean
): FirstRunCoachPrompt {
  if (!state.active) {
    return { active: false, stepIndex: 3, totalSteps: 3, title: '', keyHint: '' };
  }

  if (!state.moved) {
    return {
      active: true,
      stepIndex: 1,
      totalSteps: 3,
      title: language === 'en' ? 'Move Across the Sanctuary' : '踏步走位 · 抢占接球落点',
      keyHint: gamepadConnected ? 'LS' : 'W A S D',
    };
  }

  if (!state.swungCatch) {
    return {
      active: true,
      stepIndex: 2,
      totalSteps: 3,
      title:
        language === 'en'
          ? 'Swing as the Orb Enters Amber Ring'
          : '光球入环时挥剑接球（站着不动接不住）',
      keyHint: gamepadConnected ? 'A / RT' : '左键 / Space',
    };
  }

  return {
    active: true,
    stepIndex: 3,
    totalSteps: 3,
    title:
      language === 'en'
        ? 'Hold to Charge Strike or Parry Red Shots'
        : '长按左键蓄力破甲 · 右键或 Shift 盾反弹幕',
    keyHint: gamepadConnected ? 'Hold A / X' : '长按左键 / 右键',
  };
}
