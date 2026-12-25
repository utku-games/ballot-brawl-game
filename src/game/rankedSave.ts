/**
 * Keeps the Ranked ladder (season, points, record and season rewards) in local storage under its own key.
 * Reading validates the stored value through parseLadder, so corrupt data or a private window reads as a fresh ladder.
 * Writes go through the engine storage helpers, which swallow quota and access errors.
 */
import { browserStorage, readJson, writeJson } from '@utku/engine';
import type { LadderState } from '../ranked/rankedLadder';
import { parseLadder } from '../ranked/rankedParse';

export const RANKED_SAVE_KEY = 'ballot-brawl-ranked-v1';
/** What reading returns when nothing is stored. */
const NO_LADDER = null;

/** The stored ladder, or a fresh one in season when nothing valid is stored. */
export function loadLadder(season: string): LadderState {
  return parseLadder(readJson<unknown>(browserStorage(), RANKED_SAVE_KEY, NO_LADDER), season);
}

export function storeLadder(state: Readonly<LadderState>): void {
  writeJson(browserStorage(), RANKED_SAVE_KEY, state);
}
