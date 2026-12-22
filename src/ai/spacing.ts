/**
 * Spacing steers for the CPU, so fights stay readable from the arena's front camera.
 * A fighter drifts into its rival's depth lane (fully in a 1v1, partly in team fights), so pairs meet side-on instead
 * of stacked, and keeps a minimum distance from its teammates, so a team spreads out instead of piling into one scrum.
 * Pure: takes the match state and returns a steering vector to add to the walking direction.
 */
import type { FighterState, MatchState } from '../fight/fightTypes';
import { isAlive } from '../fight/matchQueries';

/** Teammates closer than this push each other apart, meters between body centres. */
export const ALLY_SPACING = 3;
/** Strength of the push away from a teammate at zero distance. */
const ALLY_PUSH = 1.4;
/** Depth difference at which the lane pull reaches full strength, meters. */
const LANE_RANGE = 1.2;
/** Strength of the pull into the rival's depth lane in a 1v1, and the weaker pull in team fights. */
const LANE_PULL = 0.9;
const TEAM_LANE_PULL = 0.55;
/** Fighters on the floor up to which a fight counts as a 1v1. */
const DUEL_FIGHTERS = 2;

export interface Steer {
  x: number;
  z: number;
}

/** Teammates closer than this crowd a fighter who is already in reach, so it steps aside instead of standing still. */
export const ALLY_CROWD = 1.5;

/** Push away from teammates inside `spacing`, stronger the closer they are; zero when none is close. */
export function allyPush(fighters: readonly FighterState[], self: Readonly<FighterState>, spacing: number = ALLY_SPACING): Steer {
  let x = 0;
  let z = 0;
  for (const f of fighters) {
    if (f === self || f.slotId === self.slotId || f.team !== self.team || !isAlive(f)) continue;
    const dx = self.x - f.x;
    const dz = self.z - f.z;
    const dist = Math.hypot(dx, dz);
    if (dist >= spacing) continue;
    const strength = (ALLY_PUSH * (spacing - dist)) / spacing;
    const len = dist || 1;
    x += dist === 0 ? strength : (dx / len) * strength;
    z += dist === 0 ? 0 : (dz / len) * strength;
  }
  return { x, z };
}

/** A pull along depth toward the rival's lane, so the pair meets side-on to the camera; weaker in team fights. */
export function lanePull(state: Readonly<MatchState>, self: Readonly<FighterState>, target: Readonly<FighterState>): Steer {
  const pull = state.fighters.filter(isAlive).length > DUEL_FIGHTERS ? TEAM_LANE_PULL : LANE_PULL;
  const dz = target.z - self.z;
  return { x: 0, z: pull * Math.max(-1, Math.min(1, dz / LANE_RANGE)) };
}

/** Both steers together. */
export function spacingSteer(state: Readonly<MatchState>, self: Readonly<FighterState>, target: Readonly<FighterState>): Steer {
  const push = allyPush(state.fighters, self);
  const lane = lanePull(state, self, target);
  return { x: push.x + lane.x, z: push.z + lane.z };
}
