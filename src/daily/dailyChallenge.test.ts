/**
 * Tests for the Daily Challenge generator: pinned challenges for fixed dates, variety over 60 days and data rules.
 * Every challenge must use open (non-boss) fighters, never repeat a fighter, never pair a forbidden pair, and reject
 * anything that is not a real YYYY-MM-DD date with DailyChallengeError.
 * The hash and the UTC date key are checked directly, since the whole mapping depends on them.
 */
import { describe, expect, it } from 'vitest';
import { Difficulty } from '../ai/aiProfile';
import { DailyChallengeError } from '../core/errors';
import { FORBIDDEN_PAIRS } from '../rivalry/rivalries';
import { Twist } from '../rivalry/rivalryTypes';
import { fighterById } from '../roster/roster';
import { ARENA_ORDER, ArenaKind } from '../view/arenaKinds';
import { DAILY_TWISTS, dailyChallenge, hashText, isDateKey, OPPONENT_COUNTS, utcDateKey } from './dailyChallenge';

/** Days in the variety check, starting on this UTC date. */
const SPAN_DAYS = 60;
const SPAN_START = Date.UTC(2026, 0, 1);
const MS_PER_DAY = 86_400_000;
/** Fewest distinct player fighters expected over the span. */
const MIN_DISTINCT_PLAYERS = 20;

function span(): ReturnType<typeof dailyChallenge>[] {
  return Array.from({ length: SPAN_DAYS }, (_, i) => dailyChallenge(utcDateKey(new Date(SPAN_START + i * MS_PER_DAY))));
}

describe('daily challenge mapping', () => {
  it('pins the challenge of fixed dates', () => {
    expect(dailyChallenge('2026-12-04')).toEqual({
      date: '2026-12-04', playerId: 'thomas-edison', opponentIds: ['larry'], arena: ArenaKind.TradingFloor,
      twist: Twist.Blackout, difficulty: Difficulty.Hard, seed: 3228603031, extras: false,
    });
    expect(dailyChallenge('2027-01-01')).toEqual({
      date: '2027-01-01', playerId: 'william-shakespeare', opponentIds: ['steve-jobs'], arena: ArenaKind.Studio,
      twist: Twist.Blackout, difficulty: Difficulty.Hard, seed: 2709827311, extras: false,
    });
    expect(dailyChallenge('2028-02-29')).toEqual({
      date: '2028-02-29', playerId: 'recep-tayyip-erdogan', opponentIds: ['oprah-winfrey', 'taylor-swift'],
      arena: ArenaKind.PollingStation, twist: Twist.Blackout, difficulty: Difficulty.Normal, seed: 2246471191, extras: true,
    });
  });

  it('gives the same date the same challenge every time', () => {
    expect(dailyChallenge('2026-07-15')).toEqual(dailyChallenge('2026-07-15'));
  });

  it('varies fighters, arenas, twists, formats and seeds across 60 days', () => {
    const days = span();
    expect(new Set(days.map((d) => d.playerId)).size).toBeGreaterThanOrEqual(MIN_DISTINCT_PLAYERS);
    expect(new Set(days.map((d) => d.arena))).toEqual(new Set(ARENA_ORDER));
    expect(new Set(days.map((d) => d.twist))).toEqual(new Set(DAILY_TWISTS));
    expect(new Set(days.map((d) => d.opponentIds.length))).toEqual(new Set(OPPONENT_COUNTS));
    expect(new Set(days.map((d) => d.seed)).size).toBe(SPAN_DAYS);
    expect(days.some((d) => d.extras)).toBe(true);
    expect(days.some((d) => !d.extras)).toBe(true);
  });

  it('uses open fighters only, each once, and never a forbidden pairing', () => {
    const forbidden = new Set(FORBIDDEN_PAIRS.map(([a, b]) => [a, b].sort().join('|')));
    for (const d of span()) {
      const everyone = [d.playerId, ...d.opponentIds];
      expect(new Set(everyone).size, d.date).toBe(everyone.length);
      for (const id of everyone) expect(fighterById(id).boss, `${d.date} ${id}`).toBe(false);
      for (const a of everyone) for (const b of everyone) expect(forbidden.has([a, b].sort().join('|'))).toBe(false);
      if (d.opponentIds.length > 1) expect(d.difficulty).not.toBe(Difficulty.Hard);
    }
  });

  it('rejects anything that is not a calendar date', () => {
    for (const bad of ['', 'today', '2026-13-01', '2026-02-30', '2026-2-3', '2026-12-04T00:00:00Z', ' 2026-12-04']) {
      expect(isDateKey(bad), bad).toBe(false);
      expect(() => dailyChallenge(bad), bad).toThrow(DailyChallengeError);
    }
    expect(isDateKey('2028-02-29')).toBe(true);
  });
});

describe('daily challenge helpers', () => {
  it('hashes with 32-bit FNV-1a', () => {
    expect(hashText('')).toBe(0x811c9dc5);
    expect(hashText('a')).toBe(0xe40c292c);
  });

  it('keys a moment by its UTC calendar date', () => {
    expect(utcDateKey(new Date(Date.UTC(2026, 11, 4, 23, 59, 59)))).toBe('2026-12-04');
    expect(utcDateKey(new Date(Date.UTC(2026, 11, 5, 0, 0, 0)))).toBe('2026-12-05');
  });
});
