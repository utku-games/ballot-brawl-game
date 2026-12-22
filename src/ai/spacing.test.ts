/**
 * Tests for the CPU spacing steers on real match states from the fight test kit, with no mocks.
 * A 1v1 fighter drifts into its rival's depth lane and teammates closer than the spacing push apart, harder when closer.
 * Far teammates and the other side are ignored, and the combined steer is the sum of both. In team fights teammates
 * hold opposite depth lanes, in the same order on both sides.
 */
import { describe, expect, it } from 'vitest';
import { createMatch } from '../fight/matchSetup';
import { duel, entries, NO_EXTRAS } from '../fight/testFight';
import { ALLY_SPACING, TEAM_LANE_HALF, TEAM_PAIR_SHIFT, allyPush, lanePull, spacingSteer, teamLane } from './spacing';

function teamFight(): ReturnType<typeof createMatch> {
  const state = createMatch({ teams: [entries(2), entries(2)], ...NO_EXTRAS });
  const [a, b, c, d] = state.fighters;
  Object.assign(a, { x: -2, z: 0 });
  Object.assign(b, { x: -2, z: 1 });
  Object.assign(c, { x: 3, z: 0 });
  Object.assign(d, { x: 3, z: 4 });
  return state;
}

describe('lanePull', () => {
  it('pulls a duellist toward the rival depth and not along x', () => {
    const state = duel(4);
    const [a, b] = state.fighters;
    b.z = 1;
    const pull = lanePull(state, a, b);
    expect(pull.x).toBe(0);
    expect(pull.z).toBeGreaterThan(0);
  });

  it('is zero when already in the same lane', () => {
    const state = duel(4);
    expect(lanePull(state, state.fighters[0], state.fighters[1]).z).toBe(0);
  });
});

describe('teamLane', () => {
  it('spreads teammates over front and back lanes, in the same order on both sides', () => {
    const state = teamFight();
    const [a, b, c, d] = state.fighters;
    expect(Math.abs(teamLane(state.fighters, a) - teamLane(state.fighters, b))).toBeCloseTo(TEAM_LANE_HALF * 2);
    expect(teamLane(state.fighters, a)).toBe(teamLane(state.fighters, c));
    expect(teamLane(state.fighters, b)).toBe(teamLane(state.fighters, d));
  });

  it('pulls a team fighter toward its own lane rather than its target', () => {
    const state = teamFight();
    const [a, , c] = state.fighters;
    a.z = 0;
    c.z = 4;
    const lane = teamLane(state.fighters, a);
    expect(Math.sign(lanePull(state, a, c).z)).toBe(Math.sign(lane));
  });
});

describe('team pair shift', () => {
  it('pulls front and back pairs to opposite sides along the fight axis', () => {
    const state = teamFight();
    const [a, b, c, d] = state.fighters;
    for (const f of [a, b, c, d]) f.x = 0;
    const front = lanePull(state, a, c).x;
    const back = lanePull(state, b, d).x;
    expect(Math.sign(front)).toBe(-Math.sign(back));
    expect(front).not.toBe(0);
  });

  it('stops pulling once the pair sits on its side', () => {
    const state = teamFight();
    const [a, , c] = state.fighters;
    const side = (teamLane(state.fighters, a) / TEAM_LANE_HALF) * TEAM_PAIR_SHIFT;
    a.x = side - 1;
    c.x = side + 1;
    expect(lanePull(state, a, c).x).toBeCloseTo(0);
  });
});

describe('allyPush', () => {
  it('pushes teammates apart and ignores enemies and far teammates', () => {
    const state = teamFight();
    const [a, b, c, d] = state.fighters;
    expect(allyPush(state.fighters, a).z).toBeLessThan(0);
    expect(allyPush(state.fighters, b).z).toBeGreaterThan(0);
    expect(Math.hypot(c.x - d.x, c.z - d.z)).toBeGreaterThan(ALLY_SPACING);
    expect(allyPush(state.fighters, c)).toEqual({ x: 0, z: 0 });
  });

  it('pushes harder the closer the teammate', () => {
    const state = teamFight();
    const [a, b] = state.fighters;
    const far = Math.abs(allyPush(state.fighters, a).z);
    b.z = 0.3;
    expect(Math.abs(allyPush(state.fighters, a).z)).toBeGreaterThan(far);
  });
});

describe('spacingSteer', () => {
  it('adds the lane pull and the ally push', () => {
    const state = teamFight();
    const [a, , c] = state.fighters;
    const steer = spacingSteer(state, a, c);
    expect(steer.z).toBeCloseTo(allyPush(state.fighters, a).z + lanePull(state, a, c).z);
  });
});
