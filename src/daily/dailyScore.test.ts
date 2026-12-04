/**
 * Tests for Daily Challenge scoring: reading a result from a match state and turning it into points.
 * Scores must reward winning, health kept and time left, keep any win above any loss, and clamp malformed values.
 * Results are read from a real match state built by the simulation's own setup.
 */
import { describe, expect, it } from 'vitest';
import { MATCH_TIME_TICKS, TICK_RATE } from '../fight/fightConstants';
import { createMatch } from '../fight/matchSetup';
import { entries, NO_EXTRAS } from '../fight/testFight';
import { DAMAGE_POINTS, dailyResultOf, dailyScore, HEALTH_POINTS, TIME_POINTS_PER_SECOND, WIN_POINTS } from './dailyScore';
import type { DailyResult } from './dailyTypes';

const FULL_WIN: DailyResult = { won: true, healthShare: 1, foeDamageShare: 1, secondsLeft: 60 };
const LOSS: DailyResult = { won: false, healthShare: 0, foeDamageShare: 0.5, secondsLeft: 30 };

describe('dailyScore', () => {
  it('scores a win from health kept and time left', () => {
    expect(dailyScore(FULL_WIN)).toBe(WIN_POINTS + HEALTH_POINTS + 60 * TIME_POINTS_PER_SECOND);
    expect(dailyScore({ ...FULL_WIN, healthShare: 0.25, secondsLeft: 0 })).toBe(WIN_POINTS + HEALTH_POINTS / 4);
  });

  it('scores a loss or draw only from damage dealt, below any win', () => {
    expect(dailyScore(LOSS)).toBe(DAMAGE_POINTS / 2);
    expect(dailyScore({ ...LOSS, foeDamageShare: 1 })).toBe(DAMAGE_POINTS);
    expect(dailyScore({ ...FULL_WIN, healthShare: 0, secondsLeft: 0 })).toBeGreaterThan(dailyScore({ ...LOSS, foeDamageShare: 1 }));
  });

  it('clamps malformed values', () => {
    const maxSeconds = MATCH_TIME_TICKS / TICK_RATE;
    expect(dailyScore({ won: true, healthShare: 5, foeDamageShare: 1, secondsLeft: 1e9 })).toBe(WIN_POINTS + HEALTH_POINTS + maxSeconds * TIME_POINTS_PER_SECOND);
    expect(dailyScore({ won: true, healthShare: Number.NaN, foeDamageShare: 1, secondsLeft: -5 })).toBe(WIN_POINTS);
    expect(dailyScore({ won: false, healthShare: 0, foeDamageShare: -1, secondsLeft: 0 })).toBe(0);
    expect(dailyScore({ won: false, healthShare: 0, foeDamageShare: Number.POSITIVE_INFINITY, secondsLeft: 0 })).toBe(0);
  });
});

describe('dailyResultOf', () => {
  it('reads health, damage dealt and time left from a match state', () => {
    const state = createMatch({ teams: [entries(1), entries(2)], ...NO_EXTRAS });
    const [me, foeA, foeB] = state.fighters;
    me.health = me.profile.maxHealth / 2;
    foeA.health = 0;
    foeB.ringedOut = true;
    state.ticksLeft = 10 * TICK_RATE;
    expect(dailyResultOf(state, 0)).toEqual({ won: true, healthShare: 0.5, foeDamageShare: 1, secondsLeft: 10 });
    const fresh = createMatch({ teams: [entries(1), entries(1)], ...NO_EXTRAS });
    expect(dailyResultOf(fresh, null)).toMatchObject({ won: false, healthShare: 1, foeDamageShare: 0 });
    expect(dailyResultOf(fresh, 1).won).toBe(false);
  });
});
