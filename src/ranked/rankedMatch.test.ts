/**
 * Tests for the Ranked fight picker: the same season and fight number always give the same fight, fights vary across
 * a season, and the CPU gets harder by tier.
 * The opponent is never a boss, never the player's own fighter and never a forbidden pairing with it.
 * Pure: fights come straight from rankedFight.
 */
import { describe, expect, it } from 'vitest';
import { Difficulty } from '../ai/aiProfile';
import { FORBIDDEN_PAIRS } from '../rivalry/rivalries';
import { fighterById, ROSTER } from '../roster/roster';
import { ARENA_ORDER } from '../view/arenaKinds';
import { Tier, TIER_ORDER } from './rankedLadder';
import { rankedFight, TIER_DAMAGE, TIER_DIFFICULTY } from './rankedMatch';

const SEASON = '2026-12';
const FIGHTS = 40;

describe('ranked fights', () => {
  it('is the same fight for the same season and number', () => {
    expect(rankedFight(SEASON, 3, Tier.Gold, null)).toEqual(rankedFight(SEASON, 3, Tier.Gold, null));
  });

  it('varies opponents and arenas over a season, never with a boss', () => {
    const fights = Array.from({ length: FIGHTS }, (_, i) => rankedFight(SEASON, i, Tier.Bronze, null));
    expect(new Set(fights.map((f) => f.opponentId)).size).toBeGreaterThan(FIGHTS / 2);
    expect(new Set(fights.map((f) => f.arena)).size).toBe(ARENA_ORDER.length);
    expect(fights.every((f) => !fighterById(f.opponentId).boss)).toBe(true);
  });

  it('never matches the player with themselves or a forbidden pairing', () => {
    for (let i = 0; i < FIGHTS; i += 1) {
      const preview = rankedFight(SEASON, i, Tier.Silver, null);
      const mirror = rankedFight(SEASON, i, Tier.Silver, preview.opponentId);
      expect(mirror.opponentId).not.toBe(preview.opponentId);
      expect(mirror.arena).toBe(preview.arena);
    }
    for (const [a, b] of FORBIDDEN_PAIRS) {
      for (let i = 0; i < FIGHTS; i += 1) {
        expect(rankedFight(SEASON, i, Tier.Bronze, a).opponentId).not.toBe(b);
        expect(rankedFight(SEASON, i, Tier.Bronze, b).opponentId).not.toBe(a);
      }
    }
    expect(ROSTER.length).toBeGreaterThan(2);
  });

  it('gets harder as the tier rises', () => {
    expect(TIER_DIFFICULTY[Tier.Bronze]).toBe(Difficulty.Easy);
    expect(TIER_DIFFICULTY[Tier.Champion]).toBe(Difficulty.Hard);
    const damage = TIER_ORDER.map((t) => TIER_DAMAGE[t]);
    expect(damage).toEqual([...damage].sort((a, b) => a - b));
    expect(rankedFight(SEASON, 0, Tier.Champion, null).damageScale).toBe(TIER_DAMAGE[Tier.Champion]);
  });
});
