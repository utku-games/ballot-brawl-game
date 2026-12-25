/**
 * The input display's history: Player 1's recent inputs as a short list, newest first, each a stick direction (one of
 * eight, or none) with the buttons pressed or held at that moment.
 * A new entry starts whenever a button is pressed or the direction or the held Defend changes, so a combo reads as
 * its inputs in order, and returning to neutral adds nothing.
 * Pure: it takes one ControlFrame per rendered frame and keeps at most INPUT_HISTORY_SIZE entries.
 */
import type { ControlFrame } from './controlFrame';

/** Entries kept on screen. */
export const INPUT_HISTORY_SIZE = 8;
/** A stick pushed less than this reads as neutral. */
export const STICK_DEADZONE = 0.5;
/** Degrees between the eight directions. */
const DIRECTION_STEP = 45;
const FULL_TURN = 360;
const DEGREES_PER_RADIAN = 180 / Math.PI;

/** Short marks of the buttons, in the order an entry lists them. */
export const BUTTON_MARKS = { punch: 'P', kick: 'K', special: 'S', defend: 'D', taunt: 'T', swap: 'W' } as const;
type MarkedButton = keyof typeof BUTTON_MARKS;
const PRESSES: readonly MarkedButton[] = ['punch', 'kick', 'special', 'taunt', 'swap'];

export interface InputEntry {
  /** The stick direction in degrees (0 right, 90 up, counter-clockwise, a multiple of 45), or null for neutral. */
  direction: number | null;
  /** Marks of the buttons pressed, and D while Defend is held. */
  buttons: string[];
}

/** The eight-way direction of a stick, or null inside the dead zone. */
export function directionOf(moveX: number, moveY: number): number | null {
  if (Math.hypot(moveX, moveY) < STICK_DEADZONE) return null;
  const degrees = Math.atan2(moveY, moveX) * DEGREES_PER_RADIAN;
  return ((Math.round(degrees / DIRECTION_STEP) * DIRECTION_STEP) % FULL_TURN + FULL_TURN) % FULL_TURN;
}

export class InputHistory {
  private list: InputEntry[] = [];
  private lastDirection: number | null = null;
  private lastDefend = false;

  /** Newest first. */
  get entries(): readonly InputEntry[] {
    return this.list;
  }

  /** Takes one frame; returns true when the list changed. */
  push(frame: Readonly<ControlFrame>): boolean {
    const direction = directionOf(frame.moveX, frame.moveY);
    const pressed = PRESSES.filter((b) => frame[b]);
    const changed = direction !== this.lastDirection || frame.defend !== this.lastDefend;
    this.lastDirection = direction;
    this.lastDefend = frame.defend;
    if (pressed.length === 0 && (!changed || (direction === null && !frame.defend))) return false;
    const buttons = [...pressed.map((b) => BUTTON_MARKS[b]), ...(frame.defend ? [BUTTON_MARKS.defend] : [])];
    this.list = [{ direction, buttons }, ...this.list].slice(0, INPUT_HISTORY_SIZE);
    return true;
  }

  clear(): void {
    this.list = [];
    this.lastDirection = null;
    this.lastDefend = false;
  }
}
