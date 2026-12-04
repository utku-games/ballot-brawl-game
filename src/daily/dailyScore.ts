/**
 * Daily Challenge scoring: reads a finished match into a DailyResult and turns that result into points.
 * A win earns a base plus points for health kept and time left, while a loss or draw earns points only for damage
 * dealt, capped below the win base so any win outranks any loss.
 * Out-of-range or non-numeric values are clamped, so a malformed result never yields a negative or huge score.
 */
import { MATCH_TIME_TICKS, TICK_RATE } from '../fight/fightConstants';
import type { FighterState, MatchState, TeamIndex } from '../fight/fightTypes';
import type { DailyResult } from './dailyTypes';

/** Points for winning, for keeping all your health, per second left on the clock, and for emptying every foe. */
export const WIN_POINTS = 1000;
export const HEALTH_POINTS = 1000;
export const TIME_POINTS_PER_SECOND = 5;
export const DAMAGE_POINTS = 900;
/** The team the player fights on in every daily plan. */
export const PLAYER_TEAM: TeamIndex = 0;
/** Longest possible time left, in seconds. */
const MAX_SECONDS = MATCH_TIME_TICKS / TICK_RATE;

function clamp(value: number, max: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : 0;
}

/** Health a fighter still has in the match; a fighter knocked off the platform has none. */
function healthLeft(f: Readonly<FighterState>): number {
  return f.ringedOut ? 0 : Math.max(0, f.health);
}

/** Share of a group's starting health still left (0..1); an empty group counts as empty. */
function healthShareOf(fighters: readonly FighterState[]): number {
  const max = fighters.reduce((sum, f) => sum + f.profile.maxHealth, 0);
  if (max <= 0) return 0;
  return clamp(fighters.reduce((sum, f) => sum + healthLeft(f), 0) / max, 1);
}

/** Reads the player's result from a finished match; winner null is a draw. */
export function dailyResultOf(final: Readonly<MatchState>, winner: TeamIndex | null): DailyResult {
  const mine = final.fighters.filter((f) => f.team === PLAYER_TEAM);
  const foes = final.fighters.filter((f) => f.team !== PLAYER_TEAM);
  return {
    won: winner === PLAYER_TEAM,
    healthShare: healthShareOf(mine),
    foeDamageShare: 1 - healthShareOf(foes),
    secondsLeft: clamp(final.ticksLeft / TICK_RATE, MAX_SECONDS),
  };
}

/** The score of a daily result, a non-negative whole number. */
export function dailyScore(result: Readonly<DailyResult>): number {
  if (!result.won) return Math.round(clamp(result.foeDamageShare, 1) * DAMAGE_POINTS);
  const health = clamp(result.healthShare, 1) * HEALTH_POINTS;
  const time = clamp(result.secondsLeft, MAX_SECONDS) * TIME_POINTS_PER_SECOND;
  return Math.round(WIN_POINTS + health + time);
}
