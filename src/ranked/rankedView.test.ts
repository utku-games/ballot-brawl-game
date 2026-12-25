/**
 * Tests for the Ranked texts and the stored-ladder parser: the ladder lines, the result lines and the reward titles.
 * The parser keeps a valid ladder as it is and falls back to a fresh one (keeping valid rewards) for anything else.
 * Pure: views come from hand-built ladders and fights.
 */
import { describe, expect, it } from 'vitest';
import { ArenaKind } from '../view/arenaKinds';
import { applyResult, freshLadder, Tier, TIER_FLOOR, TIER_ORDER, winPoints } from './rankedLadder';
import { rankedFight } from './rankedMatch';
import { parseLadder } from './rankedParse';
import { ladderView, rankedResultView, REWARD_TITLE, rewardLines } from './rankedView';

const SEASON = '2026-12';

describe('ranked views', () => {
  it('shows a fresh ladder', () => {
    const view = ladderView(freshLadder(SEASON), rankedFight(SEASON, 0, Tier.Bronze, null));
    expect(view.heading).toBe('Ranked - Season Dec 2026');
    expect(view.tierLine).toBe('Bronze - 0 RP');
    expect(view.progressLine).toBe(`${TIER_FLOOR[Tier.Silver]} RP to Silver`);
    expect(view.progress).toBe(0);
    expect(view.recordLine).toBe('No ranked fights yet this season.');
    expect(view.nextFightLine).toMatch(/^Next: .+ at .+ - CPU: EASY$/);
    expect(view.rewardLines).toEqual(['No season rewards yet.']);
  });

  it('shows the top tier, the streak and earlier rewards newest first', () => {
    const state = { ...freshLadder(SEASON), points: 1200, peak: Tier.Champion, wins: 30, losses: 4, streak: 5,
      rewards: [{ season: '2026-10', tier: Tier.Silver }, { season: '2026-11', tier: Tier.Gold }] };
    const view = ladderView(state, { opponentId: 'goat', arena: ArenaKind.Studio, difficulty: rankedFight(SEASON, 0, Tier.Champion, null).difficulty, damageScale: 1, seed: 1 });
    expect(view.progress).toBe(1);
    expect(view.progressLine).toContain('Top tier');
    expect(view.recordLine).toBe('Record: 30 W - 4 L, 5 wins in a row');
    expect(view.rewardLines).toEqual(['Season Nov 2026: Gold (Kingmaker)', 'Season Oct 2026: Silver (Spin Doctor)']);
    expect(rewardLines([])).toEqual([]);
  });

  it('reports points, streak bonus and promotion after a fight', () => {
    const win = applyResult({ ...freshLadder(SEASON), points: TIER_FLOOR[Tier.Silver] - 5, streak: 2 }, true);
    const view = rankedResultView(win, true);
    expect(view.heading).toBe('RANKED WIN');
    expect(view.deltaLine).toBe(`+${winPoints(2)} RP (streak bonus +${winPoints(2) - winPoints(0)})`);
    expect(view.promotedLine).toBe('Promoted to Silver!');
    const loss = rankedResultView(applyResult({ ...freshLadder(SEASON), points: 40 }, false), false);
    expect(loss).toMatchObject({ heading: 'RANKED LOSS', deltaLine: '-15 RP', promotedLine: null, tierLine: 'Bronze - 25 RP' });
  });

  it('names a distinct reward title for every tier', () => {
    expect(new Set(TIER_ORDER.map((t) => REWARD_TITLE[t])).size).toBe(TIER_ORDER.length);
  });
});

describe('stored ladder', () => {
  it('keeps a valid ladder', () => {
    const state = { ...freshLadder('2026-11'), points: 300, peak: Tier.Gold, wins: 12, losses: 5, streak: 1,
      rewards: [{ season: '2026-10', tier: Tier.Bronze }] };
    expect(parseLadder(JSON.parse(JSON.stringify(state)), SEASON)).toEqual(state);
  });

  it('falls back to a fresh ladder, keeping the valid rewards', () => {
    expect(parseLadder(null, SEASON)).toEqual(freshLadder(SEASON));
    expect(parseLadder([1], SEASON)).toEqual(freshLadder(SEASON));
    const broken = parseLadder({ season: 'soon', points: -3, rewards: [{ season: '2026-10', tier: Tier.Gold }, { season: 'x', tier: 'mud' }, 4] }, SEASON);
    expect(broken).toEqual({ ...freshLadder(SEASON), rewards: [{ season: '2026-10', tier: Tier.Gold }] });
  });

  it('never stores a peak below the tier of the points', () => {
    const v = { season: SEASON, points: 500, peak: 'bronze', wins: 1, losses: 0, streak: 1, rewards: [] };
    expect(parseLadder(v, SEASON).peak).toBe(Tier.Platinum);
    expect(parseLadder({ ...v, peak: 'nonsense' }, SEASON).peak).toBe(Tier.Platinum);
  });
});
