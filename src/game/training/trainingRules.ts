/**
 * Training's match rules: a dummy whose behaviour can be switched, a clock that never runs out, fighters healed to full
 * once they recover from a combo, a power meter that can be filled on request, and no knockouts.
 * Each tick runs the normal stepMatch on a prepared state; a tick that would end the match is replayed from full health
 * (so the hit still lands and shows its damage), and in the impossible case that it still ends the match it is dropped.
 * Pure functions plus TrainingRules, a small stateful MatchRules that also keeps the combo readout; no I/O.
 */
import { MATCH_TIME_TICKS, METER_MAX } from '../../fight/fightConstants';
import { ActionKind, IDLE_INPUT, MatchPhase, type FighterInput, type FighterState, type MatchState } from '../../fight/fightTypes';
import { isAlive } from '../../fight/matchQueries';
import { stepMatch } from '../../fight/matchStep';
import type { MatchRules } from '../matchRules';
import { nextReadout, NO_COMBO, type ComboReadout } from './trainingReadout';

export enum DummyMode {
  /** Stands still. */
  Stand = 'stand',
  /** Holds defend. */
  Block = 'block',
  /** Walks back and forth. */
  Walk = 'walk',
  /** Fights back as the CPU. */
  Cpu = 'cpu',
}

/** The order the Dummy button cycles through; Training starts with the first. */
export const DUMMY_ORDER: readonly DummyMode[] = [DummyMode.Stand, DummyMode.Block, DummyMode.Walk, DummyMode.Cpu];
export const DEFAULT_DUMMY = DummyMode.Stand;
const DUMMY_NAMES: Readonly<Record<DummyMode, string>> = {
  [DummyMode.Stand]: 'Stand',
  [DummyMode.Block]: 'Block',
  [DummyMode.Walk]: 'Walk',
  [DummyMode.Cpu]: 'CPU attacks',
};
/** Ticks the walking dummy walks one way before turning back (1.5 seconds). */
export const WALK_TURN_TICKS = 90;
/** Stick deflection of the walking dummy, toward the player first (it spawns on the right, facing left). */
const WALK_STICK = 1;

/** Which fighter, by index in MatchState.fighters, is the player and which the dummy. */
export interface TrainingSlots {
  player: number;
  dummy: number;
}

/** Per-tick settings: the dummy's behaviour and whether to fill the player's meter before the tick. */
export interface TrainingTick {
  mode: DummyMode;
  fillMeter: boolean;
}

export function nextDummyMode(mode: DummyMode): DummyMode {
  return DUMMY_ORDER[(DUMMY_ORDER.indexOf(mode) + 1) % DUMMY_ORDER.length] as DummyMode;
}

/** The Dummy button's label for a mode. */
export function dummyLabel(mode: DummyMode): string {
  return `Dummy: ${DUMMY_NAMES[mode]}`;
}

/** The dummy's input on a tick: cpu is what the CPU decided for it, used only in Cpu mode. */
export function dummyInput(mode: DummyMode, tick: number, cpu: Readonly<FighterInput>): FighterInput {
  if (mode === DummyMode.Cpu) return { ...cpu };
  if (mode === DummyMode.Block) return { ...IDLE_INPUT, defend: true };
  if (mode === DummyMode.Walk) {
    const toward = Math.floor(tick / WALK_TURN_TICKS) % 2 === 0;
    return { ...IDLE_INPUT, moveX: toward ? -WALK_STICK : WALK_STICK };
  }
  return { ...IDLE_INPUT };
}

/** True once a fighter is back on its feet after a combo: idle or defending, with no combo running. */
function recovered(f: Readonly<FighterState>): boolean {
  return isAlive(f) && f.combo === 0 && (f.action.kind === ActionKind.Idle || f.action.kind === ActionKind.Defend);
}

/** The state a training tick starts from: the clock full, recovered fighters healed, the player's meter filled on request. */
export function prepareTick(state: Readonly<MatchState>, slots: Readonly<TrainingSlots>, fillMeter: boolean): MatchState {
  const fighters = state.fighters.map((f, i) => {
    const health = recovered(f) ? f.profile.maxHealth : f.health;
    const meter = fillMeter && i === slots.player ? METER_MAX : f.meter;
    return health === f.health && meter === f.meter ? f : { ...f, health, meter };
  });
  return { ...state, ticksLeft: MATCH_TIME_TICKS, fighters };
}

/** Every living fighter at full health. */
function healAll(state: Readonly<MatchState>): MatchState {
  return { ...state, fighters: state.fighters.map((f) => (isAlive(f) ? { ...f, health: f.profile.maxHealth } : f)) };
}

/** One training tick: the dummy's input replaced per mode, the state prepared, then the normal simulation step. */
export function trainingStep(state: Readonly<MatchState>, inputs: readonly Readonly<FighterInput>[], slots: Readonly<TrainingSlots>, tick: Readonly<TrainingTick>): MatchState {
  const own = inputs.map((input, i) => (i === slots.dummy ? dummyInput(tick.mode, state.tick, input) : input));
  const start = prepareTick(state, slots, tick.fillMeter);
  const next = stepMatch(start, own);
  if (next.phase === MatchPhase.Fighting) return next;
  const healed = healAll(start);
  const retry = stepMatch(healed, own);
  if (retry.phase === MatchPhase.Fighting) return retry;
  return { ...healed, tick: healed.tick + 1, events: [] };
}

/** Training's MatchRules: the dummy mode can change at any time and a meter fill applies to the next tick. */
export class TrainingRules implements MatchRules {
  private fillPending = false;
  private readout: ComboReadout = NO_COMBO;

  constructor(private readonly slots: Readonly<TrainingSlots>, private readonly playerSlotId: string, public mode: DummyMode) {}

  /** Fills the player's power meter before the next tick. */
  requestMeterFill(): void {
    this.fillPending = true;
  }

  /** The player's current or last combo on the dummy. */
  get combo(): ComboReadout {
    return this.readout;
  }

  step(state: Readonly<MatchState>, inputs: readonly Readonly<FighterInput>[]): MatchState {
    const next = trainingStep(state, inputs, this.slots, { mode: this.mode, fillMeter: this.fillPending });
    this.fillPending = false;
    this.readout = nextReadout(this.readout, state, next, this.playerSlotId);
    return next;
  }
}
