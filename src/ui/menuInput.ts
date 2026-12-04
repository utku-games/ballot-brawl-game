/**
 * Pure mapping from keys and gamepad frames to menu commands: move focus, confirm the focused control, or go back.
 * Arrows move, Enter and Space confirm and Escape goes back; on a gamepad the D-pad or stick moves (repeating while held),
 * A or X confirms and B goes back (B is the taunt button, so the keyboard's taunt key goes back too).
 * Tab is left to the browser, whose order already follows the screen because every control is a real element.
 */
import type { ControlFrame } from '../input/controlFrame';
import { NavDirection } from './focusNav';

export enum MenuAction {
  Move = 'move',
  Confirm = 'confirm',
  Back = 'back',
}

export type MenuCommand =
  | { action: MenuAction.Move; direction: NavDirection }
  | { action: MenuAction.Confirm }
  | { action: MenuAction.Back };

/** Seconds until a held stick or D-pad repeats its move; 0 means the next push moves at once. */
export interface PadNavState {
  cooldown: number;
}

/** A fresh pad state: the first push moves at once. */
export const IDLE_PAD_NAV: Readonly<PadNavState> = { cooldown: 0 };
/** Stick deflection that counts as a menu step, and the delay before a held step repeats. */
export const NAV_THRESHOLD = 0.6;
export const NAV_REPEAT_SECONDS = 0.25;

const KEY_MOVES: Readonly<Record<string, NavDirection>> = {
  ArrowUp: NavDirection.Up, ArrowDown: NavDirection.Down, ArrowLeft: NavDirection.Left, ArrowRight: NavDirection.Right,
};
/** Keys that click the focused control (the key tracker suppresses their default action). */
const CONFIRM_KEYS: ReadonlySet<string> = new Set(['Enter', ' ']);
const BACK_KEY = 'Escape';
const CONFIRM: MenuCommand = { action: MenuAction.Confirm };
const BACK: MenuCommand = { action: MenuAction.Back };

/** The command for a key press (KeyboardEvent.key); auto-repeat only repeats moves. Null for other keys. */
export function keyCommand(key: string, repeat: boolean): MenuCommand | null {
  const direction = KEY_MOVES[key];
  if (direction !== undefined) return { action: MenuAction.Move, direction };
  if (repeat) return null;
  if (CONFIRM_KEYS.has(key)) return CONFIRM;
  return key === BACK_KEY ? BACK : null;
}

/** The direction the stick or D-pad points, or null below the threshold; the stronger axis wins. */
export function padDirection(frame: Readonly<ControlFrame>): NavDirection | null {
  const vertical = Math.abs(frame.moveY) > Math.abs(frame.moveX);
  const value = vertical ? frame.moveY : frame.moveX;
  if (Math.abs(value) < NAV_THRESHOLD) return null;
  if (vertical) return value > 0 ? NavDirection.Up : NavDirection.Down;
  return value > 0 ? NavDirection.Right : NavDirection.Left;
}

/** The commands of one gamepad (or keyboard-as-pad) frame after dt seconds, and the next repeat state. */
export function padCommands(frame: Readonly<ControlFrame>, state: Readonly<PadNavState>, dt: number): { commands: MenuCommand[]; state: PadNavState } {
  const commands: MenuCommand[] = [];
  let cooldown = Math.max(0, state.cooldown - dt);
  const direction = padDirection(frame);
  if (direction === null) {
    cooldown = 0;
  } else if (cooldown === 0) {
    commands.push({ action: MenuAction.Move, direction });
    cooldown = NAV_REPEAT_SECONDS;
  }
  if (frame.punch || frame.kick) commands.push(CONFIRM);
  if (frame.taunt) commands.push(BACK);
  return { commands, state: { cooldown } };
}
