/**
 * Printed names of keyboard keys, from their KeyboardEvent.code: letters and digits as on the keycap, symbols as the
 * symbol, and the arrows, shifts and other named keys as short words.
 * Menus, the move list, the key legend and the Keys screen all print keys through keyName, so a key reads the same everywhere.
 * Pure string helpers.
 */

/** KeyboardEvent.code prefixes dropped for display ("KeyJ" reads "J", "Digit1" reads "1", "ArrowUp" reads "Up"). */
const DROPPED_PREFIXES: readonly string[] = ['Key', 'Digit', 'Arrow'];
/** Display names of the other keys a player may use. */
const KEY_NAMES: Readonly<Record<string, string>> = {
  Escape: 'Esc', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: '\'', BracketLeft: '[', BracketRight: ']',
  Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift',
  ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl', AltLeft: 'L-Alt', AltRight: 'R-Alt', Backspace: 'Backspace',
};
const NUMPAD_PREFIX = 'Numpad';
const NUMPAD_WORD = 'Num ';

/** The printed name of a KeyboardEvent.code. */
export function keyName(code: string): string {
  const named = KEY_NAMES[code];
  if (named) return named;
  if (code.startsWith(NUMPAD_PREFIX)) return `${NUMPAD_WORD}${code.slice(NUMPAD_PREFIX.length)}`;
  const prefix = DROPPED_PREFIXES.find((p) => code.startsWith(p) && code.length > p.length);
  return prefix ? code.slice(prefix.length) : code;
}
