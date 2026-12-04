/**
 * A 32-bit fingerprint of a whole match state, used to prove a replay reproduces the recorded fight.
 * It hashes the state's JSON text with the same FNV-1a function the Daily Challenge uses for dates, so every field,
 * fighter, projectile, item, hazard and event counts.
 * Two states with equal hashes are, for all practical purposes, the same state; it is pure and cheap enough for tests.
 */
import { hashText } from '../../daily/dailyChallenge';
import type { MatchState } from '../../fight/fightTypes';

/** The FNV-1a hash of state's JSON form. */
export function hashState(state: Readonly<MatchState>): number {
  return hashText(JSON.stringify(state));
}
