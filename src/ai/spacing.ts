/**
 * Spacing steers for the CPU, so fights stay readable from the arena's front camera.
 * In a 1v1 a fighter drifts into its rival's depth lane, so the pair meets side-on instead of stacked. In team fights each
 * fighter holds its own depth lane (teammates spread front to back, the same order on both sides, so pairs meet in
 * separate lanes), each pair drifts to its own side along the fight axis so the front pair never covers the back one,
 * and teammates keep a minimum distance, so a team fight reads as separate duels, not one scrum.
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
const TEAM_LANE_PULL = 0.8;
/** Fighters on the floor up to which a fight counts as a 1v1. */
const DUEL_FIGHTERS = 2;
/** Team fights: the front and back lanes sit this far either side of the floor's centre line, meters. */
export const TEAM_LANE_HALF = 1.1;
/** Team fights: a pair's midpoint drifts this far along the fight axis per lane, front lanes left and back lanes right, meters. */
export const TEAM_PAIR_SHIFT = 2.0;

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

/** The depth lane fighter `self` holds in a team fight: its place among living teammates, spread over ±TEAM_LANE_HALF. */
export function teamLane(fighters: readonly FighterState[], self: Readonly<FighterState>): number {
  const mates = fighters.filter((f) => f.team === self.team && isAlive(f)).map((f) => f.slotId).sort();
  const index = Math.max(0, mates.indexOf(self.slotId));
  if (mates.length <= 1) return 0;
  return -TEAM_LANE_HALF + (index * TEAM_LANE_HALF * 2) / (mates.length - 1);
}

/** Clamps a lane error to a pull of at most `pull` in either direction. */
function pullToward(error: number, pull: number): number {
  return pull * Math.max(-1, Math.min(1, error / LANE_RANGE));
}

/**
 * A pull along depth toward the rival's lane in a 1v1, or toward the fighter's own team lane in team fights; in team
 * fights also a pull along the fight axis that moves the pair's midpoint to its lane's side.
 */
export function lanePull(state: Readonly<MatchState>, self: Readonly<FighterState>, target: Readonly<FighterState>): Steer {
  const team = state.fighters.filter(isAlive).length > DUEL_FIGHTERS;
  if (!team) return { x: 0, z: pullToward(target.z - self.z, LANE_PULL) };
  const lane = teamLane(state.fighters, self);
  const side = (lane / TEAM_LANE_HALF) * TEAM_PAIR_SHIFT;
  const pairMid = (self.x + target.x) / 2;
  return { x: pullToward(side - pairMid, TEAM_LANE_PULL), z: pullToward(lane - self.z, TEAM_LANE_PULL) };
}

/** Both steers together. */
export function spacingSteer(state: Readonly<MatchState>, self: Readonly<FighterState>, target: Readonly<FighterState>): Steer {
  const push = allyPush(state.fighters, self);
  const lane = lanePull(state, self, target);
  return { x: push.x + lane.x, z: push.z + lane.z };
}
