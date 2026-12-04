/**
 * Helpers for replay tests: seeded match plans, scripted player controls and two match loops.
 * playLive runs a match the way MatchSession does (assignments, swaps, one or two steps per rendered frame, recording)
 * and playBack runs a decoded recording the way a replay session does; both return state hashes at intervals.
 * Only test files import this module.
 */
import { createRng, type Rng } from '@utku/engine';
import { MatchPhase, type MatchState } from '../../fight/fightTypes';
import { createMatch } from '../../fight/matchSetup';
import { stepMatch } from '../../fight/matchStep';
import { EMPTY_FRAME, PlayerId, type ControlFrame } from '../../input/controlFrame';
import { ROSTER } from '../../roster/roster';
import { Twist } from '../../rivalry/rivalryTypes';
import { ArenaKind } from '../../view/arenaKinds';
import { framesBySlot, updateAssignment } from '../controlAssignment';
import { buildMatchSetup, cpuLevels, initialAssignment, type MatchPlan, type SlotPlan } from '../matchPlan';
import { LiveInputs } from './liveInputs';
import { ReplayInputs } from './replayInputs';
import { ReplayRecorder } from './replayRecorder';
import type { ReplayLog } from './replayTypes';
import { controlOf, CPU_CONTROL } from './slotControl';
import { hashState } from './stateHash';

/** State hashes are compared every this many ticks. */
export const HASH_EVERY = 60;
const PLAYERS: readonly PlayerId[] = [PlayerId.One, PlayerId.Two];
const NO_REMOTE: ReadonlyMap<string, ControlFrame> = new Map();
/** Upper bound on rendered frames, far past any match's end. */
const MAX_FRAMES = 20000;
const NORMAL_LEVEL = 0.5;
const FIGHTERS = ROSTER.filter((f) => !f.boss).map((f) => f.id);

/** Produces the players' frames for one rendered frame. */
export type Script = (frame: number, state: Readonly<MatchState>) => Readonly<Record<PlayerId, ControlFrame>>;

export interface Played {
  final: MatchState;
  /** hashState every HASH_EVERY ticks, then of the final state. */
  hashes: number[];
}

function slot(index: number, player: PlayerId | null): SlotPlan {
  return { fighterId: FIGHTERS[index % FIGHTERS.length], player, cpuLevel: NORMAL_LEVEL, damageScale: 1, boss: false };
}

/** A plan with teams of the given player controllers (null for the CPU). */
export function planOf(teams: readonly (readonly (PlayerId | null)[])[], seed: number, arena: ArenaKind, twist: Twist): MatchPlan {
  let next = seed;
  const built = teams.map((team) => team.map((player) => slot((next += 1), player)));
  return { teams: built, arena, seed, banner: 'Test', twist, extras: true };
}

/** A restless player: analog stick moves, frequent presses, held defend and the odd swap, from rng. */
export function restlessScript(rng: Rng): Script {
  const held: Record<PlayerId, ControlFrame> = { [PlayerId.One]: { ...EMPTY_FRAME }, [PlayerId.Two]: { ...EMPTY_FRAME } };
  return () => {
    const out = {} as Record<PlayerId, ControlFrame>;
    for (const p of PLAYERS) {
      const h = held[p];
      if (rng() < 0.08) {
        h.moveX = rng() * 2 - 1;
        h.moveY = rng() * 2 - 1;
        h.defend = rng() < 0.2;
      }
      out[p] = { ...h, punch: rng() < 0.05, kick: rng() < 0.03, special: rng() < 0.01, taunt: rng() < 0.005, swap: rng() < 0.004 };
    }
    return out;
  };
}

/**
 * A keyboard player who changes direction or presses a button a few times a second; the typical case for sizes.
 * guard is the chance a new direction comes with defend held: a careful player makes the fight last longer.
 */
export function keyboardScript(rng: Rng, guard: number): Script {
  const held = { ...EMPTY_FRAME };
  return () => {
    if (rng() < 0.05) {
      held.moveX = Math.round(rng() * 2 - 1);
      held.moveY = Math.round(rng() * 2 - 1);
      held.defend = rng() < guard;
    }
    const p1 = { ...held, punch: rng() < 0.04, kick: rng() < 0.02, special: rng() < 0.01 };
    return { [PlayerId.One]: p1, [PlayerId.Two]: EMPTY_FRAME };
  };
}

/** Records ticks of script's Player 1 controls against CPU opponents without simulating; sizes depend only on controls. */
export function recordControls(plan: Readonly<MatchPlan>, script: Script, ticks: number, final: Readonly<MatchState>): ReplayLog {
  const recorder = new ReplayRecorder(plan);
  const slots = plan.teams.flatMap((team) => team.map((s) => s.player));
  for (let t = 0; t < ticks; t += 1) {
    const frames = script(t, final);
    recorder.record(slots.map((player) => (player ? controlOf(frames[player]) : CPU_CONTROL)));
  }
  return recorder.finish(final);
}

/** Plays plan live with script, alternating one and two simulation steps per rendered frame, and records it. */
export function playLive(plan: Readonly<MatchPlan>, script: Script): Played & { log: ReplayLog } {
  let state = createMatch(buildMatchSetup(plan));
  const recorder = new ReplayRecorder(plan);
  const live = new LiveInputs(cpuLevels(plan), plan.seed, recorder);
  let assignment = initialAssignment(plan);
  const hashes: number[] = [];
  for (let frame = 0; frame < MAX_FRAMES && state.phase === MatchPhase.Fighting; frame += 1) {
    const frames = script(frame, state);
    const steps = 1 + (frame % 2);
    for (let i = 0; i < steps && state.phase === MatchPhase.Fighting; i += 1) {
      if (i === 0) for (const p of PLAYERS) assignment = updateAssignment(assignment, state.fighters, p, frames[p].swap);
      const bySlot = framesBySlot(assignment, frames, PLAYERS, NO_REMOTE);
      state = stepMatch(state, live.inputs(state, bySlot, i === 0));
      if (state.tick % HASH_EVERY === 0) hashes.push(hashState(state));
    }
  }
  hashes.push(hashState(state));
  return { final: state, hashes, log: recorder.finish(state) };
}

/** Plays a recording back the way a replay session does. */
export function playBack(log: Readonly<ReplayLog>): Played & { inputs: ReplayInputs } {
  let state = createMatch(buildMatchSetup(log.plan));
  const inputs = new ReplayInputs(log);
  const hashes: number[] = [];
  while (state.phase === MatchPhase.Fighting && state.tick < MAX_FRAMES) {
    state = stepMatch(state, inputs.inputs(state));
    if (state.tick % HASH_EVERY === 0) hashes.push(hashState(state));
  }
  hashes.push(hashState(state));
  return { final: state, hashes, inputs };
}

/** A seeded rng for scripts. */
export function scriptRng(seed: number): Rng {
  return createRng(seed);
}
