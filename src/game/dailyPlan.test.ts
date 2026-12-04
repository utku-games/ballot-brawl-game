/**
 * Tests for the Daily Challenge match plan and its local storage adapter.
 * The plan and the MatchSetup built from it must carry the challenge's fighters, arena, twist, items and seed, with
 * Player 1 on the left team and the twist applied to every fighter.
 * The adapter must round-trip a record under its own key and read corrupt data as no record.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DIFFICULTY_LEVEL } from '../ai/aiProfile';
import { dailyChallenge } from '../daily/dailyChallenge';
import { PlayerId } from '../input/controlFrame';
import { Twist } from '../rivalry/rivalryTypes';
import { TURBO_SPEED } from '../rivalry/twists';
import { arenaHasRingOuts } from '../view/arenaKinds';
import { DAILY_BANNER, dailyMatchPlan } from './dailyPlan';
import { DAILY_SAVE_KEY, loadDailyRecord, storeDailyRecord } from './dailySave';
import { buildMatchSetup } from './matchPlan';

/** A duel day and a handicap day (two CPU opponents), pinned in the generator's tests. */
const DUEL_DAY = '2026-12-04';
const HANDICAP_DAY = '2028-02-29';

afterEach(() => vi.unstubAllGlobals());

function stubStorage(): Map<string, string> {
  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k),
  };
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('window', { localStorage: storage });
  return store;
}

describe('dailyMatchPlan', () => {
  it('carries the challenge fighters, arena, twist, items and seed into the plan and the setup', () => {
    for (const day of [DUEL_DAY, HANDICAP_DAY]) {
      const c = dailyChallenge(day);
      const plan = dailyMatchPlan(c);
      expect(plan.teams[0]).toEqual([expect.objectContaining({ fighterId: c.playerId, player: PlayerId.One })]);
      expect(plan.teams[1].map((s) => s.fighterId)).toEqual(c.opponentIds);
      expect(plan.teams[1].every((s) => s.player === null && s.cpuLevel === DIFFICULTY_LEVEL[c.difficulty])).toBe(true);
      expect(plan).toMatchObject({ arena: c.arena, twist: c.twist, seed: c.seed, extras: c.extras, banner: DAILY_BANNER });
      const setup = buildMatchSetup(plan);
      expect(setup.seed).toBe(c.seed);
      expect(setup.extras).toBe(c.extras);
      expect(setup.ringOuts).toBe(arenaHasRingOuts(c.arena));
      expect(setup.teams.map((t) => t.map((e) => e.fighterId))).toEqual([[c.playerId], c.opponentIds]);
    }
  });

  it('applies the twist to every fighter', () => {
    const c = { ...dailyChallenge(HANDICAP_DAY), twist: Twist.Turbo };
    const turbo = buildMatchSetup(dailyMatchPlan(c));
    const plain = buildMatchSetup(dailyMatchPlan({ ...c, twist: Twist.None }));
    turbo.teams.forEach((team, t) => team.forEach((e, i) => {
      expect(e.profile.speedScale).toBeCloseTo(plain.teams[t][i].profile.speedScale * TURBO_SPEED, 6);
    }));
  });
});

describe('daily save', () => {
  it('round-trips a record under its own key', () => {
    const store = stubStorage();
    expect(loadDailyRecord()).toBeNull();
    storeDailyRecord({ date: DUEL_DAY, score: 1234, won: true });
    expect(store.has(DAILY_SAVE_KEY)).toBe(true);
    expect(loadDailyRecord()).toEqual({ date: DUEL_DAY, score: 1234, won: true });
  });

  it('reads corrupt data as no record', () => {
    const store = stubStorage();
    store.set(DAILY_SAVE_KEY, '{not json');
    expect(loadDailyRecord()).toBeNull();
    store.set(DAILY_SAVE_KEY, JSON.stringify({ date: 'yesterday', score: 5, won: true }));
    expect(loadDailyRecord()).toBeNull();
  });
});
