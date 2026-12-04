/**
 * Types for the Daily Challenge: the fight everyone gets on one UTC date, a finished fight's result and the saved best.
 * A challenge names the player's fighter, the CPU opponents, the arena, a rivalry twist, the CPU difficulty and a seed.
 * Pure data shared by the generator, the scoring rules, the match plan builder, the share card and the save adapter.
 */
import type { Difficulty } from '../ai/aiProfile';
import type { Twist } from '../rivalry/rivalryTypes';
import type { ArenaKind } from '../view/arenaKinds';

export interface DailyChallenge {
  /** The UTC calendar date the challenge belongs to, as YYYY-MM-DD. */
  date: string;
  /** The fighter every player controls today. */
  playerId: string;
  /** The CPU fighters on the other team: one for a duel, two for a handicap match. */
  opponentIds: string[];
  arena: ArenaKind;
  twist: Twist;
  /** CPU skill for every opponent. */
  difficulty: Difficulty;
  /** Simulation seed, the same for everyone on this date. */
  seed: number;
  /** True when items and hazards are on today. */
  extras: boolean;
}

/** What a finished daily fight reports to the scoring rules. */
export interface DailyResult {
  won: boolean;
  /** Share of the player's starting health left at the end (0..1). */
  healthShare: number;
  /** Share of the opponents' starting health removed by the end (0..1). */
  foeDamageShare: number;
  /** Seconds left on the match clock at the end. */
  secondsLeft: number;
}

/** The best daily score kept in local storage; only valid on its own date. */
export interface DailyRecord {
  date: string;
  score: number;
  won: boolean;
}
