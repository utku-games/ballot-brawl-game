/**
 * Keeps the cleared combo trials in local storage, one list of trial ids per fighter, under its own key.
 * Reading validates the stored value through parseTrialSave, so corrupt data or a private window reads as nothing cleared.
 * Writes go through the engine storage helpers, which swallow quota and access errors.
 */
import { browserStorage, readJson, writeJson } from '@utku/engine';

export const TRIAL_SAVE_KEY = 'ballot-brawl-trials-v1';
/** Cleared trial ids by fighter id. */
export type TrialSave = Record<string, string[]>;
/** What reading returns when nothing is stored. */
const NOTHING_CLEARED: TrialSave = {};
/** Longest trial id kept; anything longer is not one of ours. */
const MAX_ID_LENGTH = 32;

/** The stored value as a TrialSave, dropping every entry that is not a list of short strings. */
export function parseTrialSave(value: unknown): TrialSave {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const out: TrialSave = {};
  for (const [fighter, ids] of Object.entries(value)) {
    if (!Array.isArray(ids)) continue;
    out[fighter] = ids.filter((id): id is string => typeof id === 'string' && id.length <= MAX_ID_LENGTH);
  }
  return out;
}

/** The trial ids fighterId has cleared. */
export function loadClearedTrials(fighterId: string): string[] {
  return parseTrialSave(readJson<unknown>(browserStorage(), TRIAL_SAVE_KEY, NOTHING_CLEARED))[fighterId] ?? [];
}

/** Records fighterId's cleared trial ids, keeping every other fighter's. */
export function storeClearedTrials(fighterId: string, ids: readonly string[]): void {
  const save = parseTrialSave(readJson<unknown>(browserStorage(), TRIAL_SAVE_KEY, NOTHING_CLEARED));
  writeJson(browserStorage(), TRIAL_SAVE_KEY, { ...save, [fighterId]: [...ids] });
}
