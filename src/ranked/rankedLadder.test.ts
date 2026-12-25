/**
 * Tests for the Ranked ladder rules: tiers by points, wins with the streak bonus, losses held at the tier floor and promotion.
 * Also checks seasons: the month of a date, their labels, and the rollover that saves the old peak as a reward and
 * carries half the points.
 * Pure: every case builds a LadderState by hand or through applyResult.
 */
import { describe, expect, it } from 'vitest';
import { RankedError } from '../core/errors';
import {
  applyResult, freshLadder, LOSS_POINTS, nextTier, rollSeason, seasonLabel, seasonOf, STREAK_BONUS_MAX, Tier, TIER_FLOOR,
  TIER_ORDER, tierOf, tierProgress, WIN_POINTS, winPoints, type LadderState,
} from './rankedLadder';

const SEASON = '2026-12';

function ladder(points: number, extra: Partial<LadderState> = {}): LadderState {
  return { ...freshLadder(SEASON), points, peak: tierOf(points), ...extra };
}

describe('ranked tiers', () => {
  it('orders six tiers by rising floors', () => {
    expect(TIER_ORDER).toHaveLength(6);
    const floors = TIER_ORDER.map((t) => TIER_FLOOR[t]);
    expect(floors).toEqual([...floors].sort((a, b) => a - b));
    expect(tierOf(0)).toBe(Tier.Bronze);
    expect(tierOf(TIER_FLOOR[Tier.Gold] - 1)).toBe(Tier.Silver);
    expect(tierOf(TIER_FLOOR[Tier.Gold])).toBe(Tier.Gold);
    expect(tierOf(5000)).toBe(Tier.Champion);
    expect(nextTier(Tier.Champion)).toBeNull();
  });

  it('measures progress inside a tier', () => {
    expect(tierProgress(TIER_FLOOR[Tier.Silver] + 10)).toEqual({
      tier: Tier.Silver, next: Tier.Gold, into: 10, span: TIER_FLOOR[Tier.Gold] - TIER_FLOOR[Tier.Silver],
    });
    expect(tierProgress(TIER_FLOOR[Tier.Champion]).span).toBeNull();
  });
});

describe('ranked results', () => {
  it('pays a win with a capped streak bonus', () => {
    expect(winPoints(0)).toBe(WIN_POINTS);
    expect(winPoints(1)).toBeGreaterThan(WIN_POINTS);
    expect(winPoints(100)).toBe(WIN_POINTS + STREAK_BONUS_MAX);
    const change = applyResult(ladder(10, { streak: 1 }), true);
    expect(change.delta).toBe(winPoints(1));
    expect(change.state).toMatchObject({ wins: 1, losses: 0, streak: 2 });
  });

  it('promotes across a tier floor and raises the peak', () => {
    const change = applyResult(ladder(TIER_FLOOR[Tier.Silver] - 1), true);
    expect(change.promoted).toBe(Tier.Silver);
    expect(change.state.peak).toBe(Tier.Silver);
    expect(applyResult(ladder(0), true).promoted).toBeNull();
  });

  it('costs points on a loss but never below the floor of the current tier', () => {
    const mid = applyResult(ladder(TIER_FLOOR[Tier.Gold] + 40, { streak: 3 }), false);
    expect(mid.delta).toBe(-LOSS_POINTS);
    expect(mid.state.streak).toBe(0);
    expect(mid.state.losses).toBe(1);
    const edge = applyResult(ladder(TIER_FLOOR[Tier.Gold] + 2), false);
    expect(edge.state.points).toBe(TIER_FLOOR[Tier.Gold]);
    expect(applyResult(ladder(0), false).state.points).toBe(0);
  });
});

describe('ranked seasons', () => {
  it('runs one season per UTC month', () => {
    expect(seasonOf('2026-12-25')).toBe(SEASON);
    expect(seasonLabel(SEASON)).toBe('Season Dec 2026');
    expect(seasonLabel('2027-01')).toBe('Season Jan 2027');
    expect(() => seasonOf('Dec 2026')).toThrow(RankedError);
    expect(() => seasonLabel('2026-13')).toThrow(RankedError);
  });

  it('keeps the same season as it is', () => {
    const state = ladder(300, { wins: 4 });
    expect(rollSeason(state, SEASON)).toEqual(state);
  });

  it('turns the old peak into a reward and carries half the points', () => {
    const state = ladder(TIER_FLOOR[Tier.Gold] + 50, { wins: 9, losses: 3, streak: 2, peak: Tier.Platinum });
    const next = rollSeason(state, '2027-01');
    expect(next.rewards).toEqual([{ season: SEASON, tier: Tier.Platinum }]);
    expect(next.points).toBe(Math.floor((TIER_FLOOR[Tier.Gold] + 50) / 2));
    expect(next).toMatchObject({ season: '2027-01', wins: 0, losses: 0, streak: 0, peak: tierOf(next.points) });
  });

  it('gives no reward for a season without fights', () => {
    expect(rollSeason(freshLadder(SEASON), '2027-01').rewards).toEqual([]);
  });
});
