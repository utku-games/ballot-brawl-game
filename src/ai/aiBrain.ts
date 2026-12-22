/**
 * The CPU brain: turns a match state into one FighterInput for one fighter, deciding every few ticks.
 * Between decisions it keeps walking the same way and keeps defending, like a player holding the stick.
 * It is pure apart from the seeded engine Rng it is given, so a match with the same seed replays identically.
 */
import type { Rng } from '@utku/engine';
import { BODY_RADIUS, GUARD_MAX, METER_MAX, TICK_SECONDS } from '../fight/fightConstants';
import { ActionKind, IDLE_INPUT, type FighterInput, type FighterState, type MatchState } from '../fight/fightTypes';
import { distanceBetween, isAlive, nearestEnemy } from '../fight/matchQueries';
import { DashPhase, MoveKind, moveData } from '../fight/moves';
import { FinisherStyle } from '../roster/signatureTypes';
import type { AiProfile } from './aiProfile';
import { ALLY_CROWD, allyPush, spacingSteer } from './spacing';

/** What the brain remembers between ticks. */
export interface AiMemory {
  cooldown: number;
  moveX: number;
  moveZ: number;
  defending: boolean;
}

export interface AiDecision {
  input: FighterInput;
  memory: AiMemory;
}

export const FRESH_MEMORY: Readonly<AiMemory> = { cooldown: 0, moveX: 0, moveZ: 0, defending: false };

/** Enemies within this many meters beyond the nearest one count as alternatives for focusing the weakest. */
const FOCUS_RANGE_SLACK = 1.5;
/** Distance at which an enemy swing is considered a threat, meters. */
const THREAT_RANGE = 2.6;
/** Sideways weight per slot so a team spreads around its target instead of queueing. */
const FLANK_WEIGHT = 0.45;
/** Fraction of reach the CPU closes to before swinging, so it does not swing at the very edge. */
const REACH_MARGIN = 0.9;
/** Distances from which each finisher style is worth firing, meters between body centres (Smash and Quake use reach). */
const THROW_RANGE = 6;
const RUSH_RANGE = 3;
/** Range in which a CPU holding an item throws it, meters. */
const ITEM_MIN_RANGE = 2.5;
const ITEM_MAX_RANGE = 7;
/** With no enemy closer than this, the CPU may taunt to build power. */
const TAUNT_DISTANCE = 4;
/** Chance to taunt per decision when alone. */
const TAUNT_CHANCE = 0.02;
/** Prefix before the slot number in a slot id such as "t1s3". */
const SLOT_MARKER = 's';

function pickTarget(state: Readonly<MatchState>, self: Readonly<FighterState>, profile: Readonly<AiProfile>): FighterState | null {
  const nearest = nearestEnemy(state.fighters, self);
  if (!nearest || !profile.focusWeakest) return nearest;
  const limit = distanceBetween(self, nearest) + FOCUS_RANGE_SLACK;
  let best = nearest;
  for (const f of state.fighters) {
    if (f.team === self.team || !isAlive(f) || distanceBetween(self, f) > limit) continue;
    if (f.health < best.health) best = f;
  }
  return best;
}

function underThreat(state: Readonly<MatchState>, self: Readonly<FighterState>): boolean {
  return state.fighters.some((f) =>
    f.team !== self.team && f.action.kind === ActionKind.Attack && distanceBetween(self, f) <= THREAT_RANGE,
  );
}

function reachTo(self: Readonly<FighterState>, target: Readonly<FighterState>, move: MoveKind): number {
  return (moveData(move, self.profile.finisher).reach + BODY_RADIUS * (self.profile.sizeScale + target.profile.sizeScale)) * REACH_MARGIN;
}

/** How close the target must be before this fighter's finisher style is worth firing. */
export function finisherRange(self: Readonly<FighterState>, target: Readonly<FighterState>): number {
  if (self.profile.finisher === FinisherStyle.Throw) return THROW_RANGE;
  if (self.profile.finisher === FinisherStyle.Rush) return RUSH_RANGE;
  return reachTo(self, target, MoveKind.Finisher);
}

function slotNumber(slotId: string): number {
  return Number(slotId.slice(slotId.lastIndexOf(SLOT_MARKER) + 1));
}

function approach(state: Readonly<MatchState>, self: Readonly<FighterState>, target: Readonly<FighterState>): { x: number; z: number } {
  const dx = target.x - self.x;
  const dz = target.z - self.z;
  const dist = Math.hypot(dx, dz) || 1;
  const slot = slotNumber(self.slotId);
  const side = slot % 2 === 0 ? 1 : -1;
  const flank = FLANK_WEIGHT * side * Math.min(1, slot);
  const steer = spacingSteer(state, self, target);
  const x = dx / dist - (dz / dist) * flank + steer.x;
  const z = dz / dist + (dx / dist) * flank + steer.z;
  const len = Math.hypot(x, z) || 1;
  return { x: x / len, z: z / len };
}

/** While in reach and not swinging: step away from a teammate inside ALLY_CROWD, or stand still when none is that close. */
function spread(state: Readonly<MatchState>, self: Readonly<FighterState>): { moveX: number; moveZ: number } {
  const push = allyPush(state.fighters, self, ALLY_CROWD);
  const len = Math.hypot(push.x, push.z);
  return len === 0 ? { moveX: 0, moveZ: 0 } : { moveX: push.x / len, moveZ: push.z / len };
}

/** How far a move reaches including the ground its dash covers, meters. */
function reachWithDash(self: Readonly<FighterState>, target: Readonly<FighterState>, move: MoveKind): number {
  const data = moveData(move, self.profile.finisher);
  const dashTicks = data.dashPhase === DashPhase.Startup ? data.startup : data.active;
  return reachTo(self, target, move) + Math.max(0, data.dash) * dashTicks * TICK_SECONDS;
}

/**
 * True when the CPU should fire its recharged signature special: a counter when an attack is coming, any other special
 * when it would reach the target. A full meter is left for the finisher branch, since the same button fires it.
 */
function wantsSpecial(
  state: Readonly<MatchState>, self: Readonly<FighterState>, target: Readonly<FighterState>, dist: number,
  profile: Readonly<AiProfile>, rng: Rng,
): boolean {
  if (self.specialCooldown > 0 || self.meter >= METER_MAX) return false;
  const special = self.profile.special;
  const ready = moveData(special, self.profile.finisher).counter ? underThreat(state, self) : dist <= reachWithDash(self, target, special);
  return ready && rng() < profile.specialChance;
}

/** Extra distance a charge move covers with its dash, meters, so the CPU starts one from a little outside reach. */
const CHARGE_EXTRA_REACH = 1.4;

/**
 * A charge move when the target is just outside reach, or an evasive move when backing off with the target close; null otherwise.
 * The stick points toward or away from the target, which is what turns Punch or Kick into the fighter's kit move.
 */
function directionalAttack(
  self: Readonly<FighterState>, target: Readonly<FighterState>, dist: number, retreating: boolean,
  kick: boolean, profile: Readonly<AiProfile>, rng: Rng,
): FighterInput | null {
  const reach = reachTo(self, target, kick ? MoveKind.Kick : MoveKind.Punch);
  const charging = dist > reach && dist <= reach + CHARGE_EXTRA_REACH;
  const evading = retreating && dist <= reach;
  if (!(charging || evading) || rng() >= profile.variantChance) return null;
  const sign = charging ? 1 : -1;
  const len = dist || 1;
  return { ...IDLE_INPUT, moveX: ((target.x - self.x) / len) * sign, moveZ: ((target.z - self.z) / len) * sign, punch: !kick, kick };
}

function decide(state: Readonly<MatchState>, self: Readonly<FighterState>, profile: Readonly<AiProfile>, rng: Rng): AiDecision {
  const memory: AiMemory = { ...FRESH_MEMORY, cooldown: profile.reactionTicks };
  const target = pickTarget(state, self, profile);
  if (!target) return { input: { ...IDLE_INPUT }, memory };
  const dist = distanceBetween(self, target);
  const guardLow = self.guard / GUARD_MAX < profile.retreatGuard;
  if (wantsSpecial(state, self, target, dist, profile, rng)) return { input: { ...IDLE_INPUT, special: true }, memory };
  if (underThreat(state, self) && !guardLow && rng() < profile.defendChance) {
    return { input: { ...IDLE_INPUT, defend: true }, memory: { ...memory, defending: true } };
  }
  if (self.meter >= METER_MAX && dist <= finisherRange(self, target) && rng() < profile.finisherChance) {
    return { input: { ...IDLE_INPUT, special: true }, memory };
  }
  if (self.holding && dist >= ITEM_MIN_RANGE && dist <= ITEM_MAX_RANGE) {
    return { input: { ...IDLE_INPUT, punch: true }, memory };
  }
  const kick = rng() < profile.kickBias;
  const variant = directionalAttack(self, target, dist, guardLow, kick, profile, rng);
  if (variant) return { input: variant, memory };
  if (dist <= reachTo(self, target, kick ? MoveKind.Kick : MoveKind.Punch)) {
    if (rng() < profile.attackChance) return { input: { ...IDLE_INPUT, punch: !kick, kick }, memory };
    return { input: { ...IDLE_INPUT, ...spread(state, self) }, memory };
  }
  if (dist > TAUNT_DISTANCE && self.meter < METER_MAX && rng() < TAUNT_CHANCE) {
    return { input: { ...IDLE_INPUT, taunt: true }, memory };
  }
  const dir = approach(state, self, target);
  const sign = guardLow ? -1 : 1;
  const next = { ...memory, moveX: dir.x * sign, moveZ: dir.z * sign };
  return { input: { ...IDLE_INPUT, moveX: next.moveX, moveZ: next.moveZ }, memory: next };
}

/** One tick of CPU control for one fighter. */
export function thinkAi(
  state: Readonly<MatchState>,
  self: Readonly<FighterState>,
  profile: Readonly<AiProfile>,
  memory: Readonly<AiMemory>,
  rng: Rng,
): AiDecision {
  if (!isAlive(self)) return { input: { ...IDLE_INPUT }, memory: { ...FRESH_MEMORY } };
  if (memory.cooldown > 0) {
    const input = { ...IDLE_INPUT, moveX: memory.moveX, moveZ: memory.moveZ, defend: memory.defending };
    return { input, memory: { ...memory, cooldown: memory.cooldown - 1 } };
  }
  return decide(state, self, profile, rng);
}
