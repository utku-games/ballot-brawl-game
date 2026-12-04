/**
 * Turns a UTC calendar date into that day's Daily Challenge, so every player on the same date gets the same fight.
 * Each choice (fighters, arena, twist, difficulty, items, seed) comes from a 32-bit FNV-1a hash of the date string
 * with its own salt, never from Math.random, so the mapping is stable across sessions and devices.
 * Choices index the roster, arena and twist lists in order, so adding or reordering entries there may change the
 * challenge of a date; that is accepted because only today's challenge is ever played.
 */
import { Difficulty } from '../ai/aiProfile';
import { DailyChallengeError } from '../core/errors';
import { FORBIDDEN_PAIRS } from '../rivalry/rivalries';
import { Twist } from '../rivalry/rivalryTypes';
import { ROSTER } from '../roster/roster';
import { ARENA_ORDER } from '../view/arenaKinds';
import type { DailyChallenge } from './dailyTypes';

/** FNV-1a 32-bit offset basis and prime. */
const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
/** Length of an ISO date (YYYY-MM-DD) at the start of Date.toISOString(). */
const DATE_KEY_LENGTH = 10;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
/** Joins the date and a salt before hashing, so each choice gets an independent hash. */
const SALT_SEPARATOR = ':';

/** Salts for each choice; renaming one changes every date's challenge. */
enum Salt {
  Player = 'player',
  Opponent = 'opponent',
  Format = 'format',
  Arena = 'arena',
  Twist = 'twist',
  Difficulty = 'difficulty',
  Extras = 'extras',
  Seed = 'seed',
}

/** Opponent counts to draw from: two duels for every handicap match against two CPU fighters. */
export const OPPONENT_COUNTS: readonly number[] = [1, 1, 2];
/** CPU difficulties for a duel, and the gentler ones for a handicap match against two. */
export const DUEL_DIFFICULTIES: readonly Difficulty[] = [Difficulty.Normal, Difficulty.Hard];
export const HANDICAP_DIFFICULTIES: readonly Difficulty[] = [Difficulty.Easy, Difficulty.Normal];
/** Twists to draw from, a plain fight included. */
export const DAILY_TWISTS: readonly Twist[] = [Twist.None, Twist.Blackout, Twist.Turbo, Twist.HeavyHitters];
/** Items and hazards are on when the extras hash lands on 0 modulo this. */
export const EXTRAS_EVERY = 3;

/** The 32-bit FNV-1a hash of text's UTF-16 code units. */
export function hashText(text: string): number {
  let hash = FNV_OFFSET;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return hash >>> 0;
}

/** The UTC calendar date of now as YYYY-MM-DD. */
export function utcDateKey(now: Readonly<Date>): string {
  return now.toISOString().slice(0, DATE_KEY_LENGTH);
}

/** True when text is a real calendar date in YYYY-MM-DD form. */
export function isDateKey(text: string): boolean {
  if (!DATE_KEY_PATTERN.test(text)) return false;
  const parsed = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && utcDateKey(parsed) === text;
}

function hashFor(date: string, salt: Salt): number {
  return hashText(`${date}${SALT_SEPARATOR}${salt}`);
}

function pick<T>(list: readonly T[], hash: number): T {
  return list[hash % list.length];
}

function forbiddenWith(a: string, b: string): boolean {
  return FORBIDDEN_PAIRS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

/** Fighters open to everyone (bosses are locked behind Story), in roster order. */
function openFighters(): string[] {
  return ROSTER.filter((f) => !f.boss).map((f) => f.id);
}

/** Picks count opponents, never the player, never twice and never a forbidden pairing with anyone in the fight. */
function pickOpponents(date: string, playerId: string, count: number): string[] {
  const chosen: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const taken = [playerId, ...chosen];
    const pool = openFighters().filter((id) => !taken.includes(id) && !taken.some((t) => forbiddenWith(t, id)));
    chosen.push(pick(pool, hashText(`${date}${SALT_SEPARATOR}${Salt.Opponent}${i}`)));
  }
  return chosen;
}

/** The challenge for a UTC date (YYYY-MM-DD); throws DailyChallengeError for anything else. */
export function dailyChallenge(date: string): DailyChallenge {
  if (!isDateKey(date)) throw new DailyChallengeError(`Not a calendar date: ${date}`);
  const playerId = pick(openFighters(), hashFor(date, Salt.Player));
  const opponents = pick(OPPONENT_COUNTS, hashFor(date, Salt.Format));
  const difficulties = opponents > 1 ? HANDICAP_DIFFICULTIES : DUEL_DIFFICULTIES;
  return {
    date,
    playerId,
    opponentIds: pickOpponents(date, playerId, opponents),
    arena: pick(ARENA_ORDER, hashFor(date, Salt.Arena)),
    twist: pick(DAILY_TWISTS, hashFor(date, Salt.Twist)),
    difficulty: pick(difficulties, hashFor(date, Salt.Difficulty)),
    seed: hashFor(date, Salt.Seed),
    extras: hashFor(date, Salt.Extras) % EXTRAS_EVERY === 0,
  };
}
