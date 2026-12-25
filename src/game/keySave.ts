/**
 * Keeps the remapped keyboard keys of both players in local storage, under their own key next to the main save.
 * Reading validates the stored value through parseLayouts, so corrupt data or a private window reads as the defaults.
 * Writes go through the engine storage helpers, which swallow quota and access errors.
 */
import { browserStorage, readJson, writeJson } from '@utku/engine';
import type { PlayerId } from '../input/controlFrame';
import type { KeyLayout } from '../input/keyboardMapping';
import { parseLayouts, type KeyLayouts } from '../input/keyRemap';

export const KEYS_SAVE_KEY = 'ballot-brawl-keys-v1';
/** What reading returns when nothing is stored. */
const NO_KEYS = null;

export function loadKeys(): Record<PlayerId, KeyLayout> {
  return parseLayouts(readJson<unknown>(browserStorage(), KEYS_SAVE_KEY, NO_KEYS));
}

export function storeKeys(layouts: KeyLayouts): void {
  writeJson(browserStorage(), KEYS_SAVE_KEY, layouts);
}
