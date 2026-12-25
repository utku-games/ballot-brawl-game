/**
 * The keyboard layouts in use right now: the defaults until the saved Keys setting is applied, then whatever the
 * player remaps, read by the input hub, the button labels and the key legends.
 * It also keeps one live set of every captured key, which the key tracker checks on each key event, so a newly bound
 * key stops the browser's default action (scrolling) at once.
 * The only mutable input state; the rules for changing layouts are the pure functions in keyRemap.ts.
 */
import { PlayerId } from './controlFrame';
import { capturedKeys, type KeyLayout } from './keyboardMapping';
import { defaultLayouts, type KeyLayouts } from './keyRemap';

let active: Record<PlayerId, KeyLayout> = defaultLayouts();

/** Every key the game uses under the active layouts; the same set object for the whole session. */
export const LIVE_CAPTURED_KEYS: Set<string> = new Set(capturedKeys(active));

/** The layouts in use. */
export function activeLayouts(): KeyLayouts {
  return active;
}

/** Switches to new layouts and refreshes the captured keys. */
export function setActiveLayouts(layouts: KeyLayouts): void {
  active = { [PlayerId.One]: { ...layouts[PlayerId.One] }, [PlayerId.Two]: { ...layouts[PlayerId.Two] } };
  LIVE_CAPTURED_KEYS.clear();
  for (const code of capturedKeys(active)) LIVE_CAPTURED_KEYS.add(code);
}
