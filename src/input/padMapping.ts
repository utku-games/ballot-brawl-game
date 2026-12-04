/**
 * Standard-layout gamepad mapping: left stick or D-pad moves, face buttons punch and kick, bumpers defend and swap.
 * The conversion is pure: it takes a pad snapshot and the buttons held on the previous poll and returns a ControlFrame.
 * Fresh presses are found with the engine's risingButtons helper.
 */
import { applyDeadzone, isButtonDown, risingButtons, type PadSnapshot } from '@utku/engine';
import { EMPTY_FRAME, type ControlFrame } from './controlFrame';

/** Button indices of the W3C standard gamepad layout. */
export const PAD = {
  a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, start: 9, up: 12, down: 13, left: 14, right: 15,
} as const;

/** The standard-layout button behind each fight action; defend also answers to both triggers (DEFEND_TRIGGERS). */
export const PAD_ACTIONS = {
  punch: PAD.x, kick: PAD.a, special: PAD.y, taunt: PAD.b, swap: PAD.lb, pause: PAD.start, defend: PAD.rb,
} as const;
/** Triggers that hold defend as well as the right bumper. */
const DEFEND_TRIGGERS: readonly number[] = [PAD.rt, PAD.lt];

export const PAD_DEADZONE = 0.2;
const AXIS_X = 0;
const AXIS_Y = 1;

export function heldButtons(pad: PadSnapshot): Set<number> {
  const held = new Set<number>();
  pad.buttons.forEach((_, i) => {
    if (isButtonDown(pad, i)) held.add(i);
  });
  return held;
}

export function padFrame(pad: PadSnapshot, before: ReadonlySet<number>): ControlFrame {
  const held = heldButtons(pad);
  const fresh = risingButtons(held, before);
  const dpadX = (held.has(PAD.right) ? 1 : 0) - (held.has(PAD.left) ? 1 : 0);
  const dpadY = (held.has(PAD.up) ? 1 : 0) - (held.has(PAD.down) ? 1 : 0);
  const stickX = applyDeadzone(pad.axes[AXIS_X] ?? 0, PAD_DEADZONE);
  const stickY = -applyDeadzone(pad.axes[AXIS_Y] ?? 0, PAD_DEADZONE);
  const useDpad = dpadX !== 0 || dpadY !== 0;
  return {
    ...EMPTY_FRAME,
    moveX: useDpad ? dpadX : stickX,
    moveY: useDpad ? dpadY : stickY,
    punch: fresh.has(PAD_ACTIONS.punch),
    kick: fresh.has(PAD_ACTIONS.kick),
    special: fresh.has(PAD_ACTIONS.special),
    taunt: fresh.has(PAD_ACTIONS.taunt),
    swap: fresh.has(PAD_ACTIONS.swap),
    pause: fresh.has(PAD_ACTIONS.pause),
    defend: held.has(PAD_ACTIONS.defend) || DEFEND_TRIGGERS.some((b) => held.has(b)),
  };
}
