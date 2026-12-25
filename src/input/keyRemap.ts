/**
 * Key remapping rules for the two keyboard players: binding a key to an action, reading stored layouts back, and the
 * key legend printed from a layout.
 * Binding a key that another action (of either player) already uses swaps the two, so no key ever does two things;
 * the menu keys (Escape, P, Enter, Space and Tab) cannot be bound.
 * Pure: layouts are plain records and every change returns new ones.
 */
import { PlayerId } from './controlFrame';
import { KEY_LAYOUTS, PAUSE_KEYS, type KeyLayout } from './keyboardMapping';
import { keyName } from './keyNames';

/** One remappable action of a keyboard player. */
export type KeyAction = keyof KeyLayout;
/** Both players' layouts. */
export type KeyLayouts = Readonly<Record<PlayerId, Readonly<KeyLayout>>>;

/** Actions in the order the Keys screen lists them. */
export const KEY_ACTIONS: readonly KeyAction[] = ['up', 'down', 'left', 'right', 'punch', 'kick', 'defend', 'special', 'taunt', 'swap'];
export const ACTION_LABEL: Readonly<Record<KeyAction, string>> = {
  up: 'Up', down: 'Down', left: 'Left', right: 'Right', punch: 'Punch', kick: 'Kick', defend: 'Defend',
  special: 'Special', taunt: 'Taunt', swap: 'Swap',
};
/** Keys kept for pausing and the menus, which no action may take. */
export const RESERVED_KEYS: ReadonlySet<string> = new Set([...PAUSE_KEYS, 'Enter', 'Space', 'Tab']);
export const PLAYERS: readonly PlayerId[] = [PlayerId.One, PlayerId.Two];
/** The legend's name for the four arrow keys together. */
const ARROWS_WORD = 'Arrows';
const ARROW_CODES = ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'];
const LEGEND_ACTIONS: readonly KeyAction[] = ['punch', 'kick', 'defend', 'special', 'taunt', 'swap'];
const MOVE_WORD = 'move';
const MOVE_JOIN = '/';
const HINT_SEPARATOR = ', ';

/** A copy of the default layouts. */
export function defaultLayouts(): Record<PlayerId, KeyLayout> {
  return { [PlayerId.One]: { ...KEY_LAYOUTS[PlayerId.One] }, [PlayerId.Two]: { ...KEY_LAYOUTS[PlayerId.Two] } };
}

/** Where a key is bound, or null when no action uses it. */
export function findKey(layouts: KeyLayouts, code: string): { player: PlayerId; action: KeyAction } | null {
  for (const player of PLAYERS) {
    const action = KEY_ACTIONS.find((a) => layouts[player][a] === code);
    if (action) return { player, action };
  }
  return null;
}

/** The result of binding a key: the new layouts and the action that gave its key up in a swap, or null. */
export interface Binding {
  layouts: Record<PlayerId, KeyLayout>;
  swapped: { player: PlayerId; action: KeyAction } | null;
}

/** Binds code to a player's action, swapping with whatever used it; null for a reserved key. */
export function bindKey(layouts: KeyLayouts, player: PlayerId, action: KeyAction, code: string): Binding | null {
  if (RESERVED_KEYS.has(code)) return null;
  const next = { [PlayerId.One]: { ...layouts[PlayerId.One] }, [PlayerId.Two]: { ...layouts[PlayerId.Two] } };
  const holder = findKey(layouts, code);
  const old = layouts[player][action];
  next[player][action] = code;
  if (!holder || (holder.player === player && holder.action === action)) return { layouts: next, swapped: null };
  next[holder.player][holder.action] = old;
  return { layouts: next, swapped: holder };
}

function layoutOf(value: unknown, fallback: Readonly<KeyLayout>): KeyLayout {
  const v = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  const out = { ...fallback };
  for (const action of KEY_ACTIONS) {
    const code = v[action];
    if (typeof code === 'string' && code.length > 0 && !RESERVED_KEYS.has(code)) out[action] = code;
  }
  return out;
}

/** Stored layouts read back; anything invalid, or a key bound twice, falls back to the defaults. */
export function parseLayouts(value: unknown): Record<PlayerId, KeyLayout> {
  const v = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  const defaults = defaultLayouts();
  const out = { [PlayerId.One]: layoutOf(v[PlayerId.One], defaults[PlayerId.One]), [PlayerId.Two]: layoutOf(v[PlayerId.Two], defaults[PlayerId.Two]) };
  const codes = PLAYERS.flatMap((p) => KEY_ACTIONS.map((a) => out[p][a]));
  return new Set(codes).size === codes.length ? out : defaults;
}

/** True when both layouts are the defaults. */
export function isDefault(layouts: KeyLayouts): boolean {
  return PLAYERS.every((p) => KEY_ACTIONS.every((a) => layouts[p][a] === KEY_LAYOUTS[p][a]));
}

/** How a layout steers: "WASD", "Arrows", or the four keys joined by slashes. */
export function moveKeys(layout: Readonly<KeyLayout>): string {
  const codes = [layout.up, layout.left, layout.down, layout.right];
  if (codes.every((c, i) => c === ARROW_CODES[i])) return ARROWS_WORD;
  const names = codes.map(keyName);
  return names.every((n) => n.length === 1) ? names.join('') : names.join(MOVE_JOIN);
}

/** The title screen's keys hint for both keyboard players. */
export function keysHint(layouts: KeyLayouts): string {
  return `P1: ${legendLine(layouts[PlayerId.One], HINT_SEPARATOR)}. P2: ${legendLine(layouts[PlayerId.Two], HINT_SEPARATOR)}.`;
}

/** A layout's legend line: "WASD move · J punch · K kick ...", joined by separator. */
export function legendLine(layout: Readonly<KeyLayout>, separator: string): string {
  return [`${moveKeys(layout)} ${MOVE_WORD}`, ...LEGEND_ACTIONS.map((a) => `${keyName(layout[a])} ${a}`)].join(separator);
}
