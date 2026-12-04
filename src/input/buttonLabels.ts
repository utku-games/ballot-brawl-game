/**
 * Player 1's button names on each input device, derived from the live keyboard layout, gamepad mapping and touch buttons.
 * The move list and the training bar print these, so a remapped key or pad button changes every printed input at once.
 * Pure data and string helpers; the touch controls read their own button captions from TOUCH_LABELS here.
 */
import { PlayerId } from './controlFrame';
import { InputDevice } from './controlScheme';
import { KEY_LAYOUTS, PAUSE_KEYS } from './keyboardMapping';
import { PAD, PAD_ACTIONS } from './padMapping';

/** Captions of the on-screen touch buttons; the shared special button reads `finish` once the meter is full. */
export const TOUCH_LABELS = {
  punch: 'PUNCH', kick: 'KICK', special: 'SPECIAL', finish: 'FINISH', defend: 'DEFEND', taunt: 'TAUNT', swap: 'SWAP', pause: 'II',
} as const;

/** What a player presses for each action, and how they steer, on one device. */
export interface ButtonLabels {
  /** How the fighter is steered: the movement keys, the stick or a drag. */
  move: string;
  punch: string;
  kick: string;
  special: string;
  defend: string;
  taunt: string;
  pause: string;
}

/** KeyboardEvent.code prefix of letter keys, dropped for display ("KeyJ" reads "J"). */
const LETTER_PREFIX = 'Key';
/** Display names of the non-letter keys Player 1 uses. */
const KEY_NAMES: Readonly<Record<string, string>> = { Escape: 'Esc' };
/** Display names of the standard-layout gamepad buttons the game uses. */
const PAD_NAMES: Readonly<Record<number, string>> = {
  [PAD.a]: 'A', [PAD.b]: 'B', [PAD.x]: 'X', [PAD.y]: 'Y', [PAD.lb]: 'LB', [PAD.rb]: 'RB', [PAD.lt]: 'LT', [PAD.rt]: 'RT', [PAD.start]: 'Start',
};
/** How the gamepad and touch players steer. */
const PAD_MOVE = 'Stick';
const TOUCH_MOVE = 'Drag';

/** The printed name of a KeyboardEvent.code. */
export function keyName(code: string): string {
  if (code.startsWith(LETTER_PREFIX)) return code.slice(LETTER_PREFIX.length);
  return KEY_NAMES[code] ?? code;
}

function padName(index: number): string {
  return PAD_NAMES[index] ?? String(index);
}

function keyboardLabels(): ButtonLabels {
  const keys = KEY_LAYOUTS[PlayerId.One];
  return {
    move: [keys.up, keys.left, keys.down, keys.right].map(keyName).join(''),
    punch: keyName(keys.punch),
    kick: keyName(keys.kick),
    special: keyName(keys.special),
    defend: keyName(keys.defend),
    taunt: keyName(keys.taunt),
    pause: keyName(PAUSE_KEYS[0]),
  };
}

function padLabels(): ButtonLabels {
  return {
    move: PAD_MOVE,
    punch: padName(PAD_ACTIONS.punch),
    kick: padName(PAD_ACTIONS.kick),
    special: padName(PAD_ACTIONS.special),
    defend: padName(PAD_ACTIONS.defend),
    taunt: padName(PAD_ACTIONS.taunt),
    pause: padName(PAD_ACTIONS.pause),
  };
}

function touchLabels(): ButtonLabels {
  return {
    move: TOUCH_MOVE,
    punch: TOUCH_LABELS.punch,
    kick: TOUCH_LABELS.kick,
    special: TOUCH_LABELS.special,
    defend: TOUCH_LABELS.defend,
    taunt: TOUCH_LABELS.taunt,
    pause: TOUCH_LABELS.pause,
  };
}

/** Player 1's button names on a device. */
export function buttonLabels(device: InputDevice): ButtonLabels {
  if (device === InputDevice.Keyboard) return keyboardLabels();
  if (device === InputDevice.Gamepad) return padLabels();
  return touchLabels();
}
