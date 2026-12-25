/**
 * Tests for Training's combo trials: six per fighter named from its own moves, checked tick by tick, and saved.
 * The trial run moves to the next uncleared trial, skips ahead on request and wraps round, and a combo from before a
 * trial never clears it; the save parser drops anything that is not a list of short ids.
 * Every roster fighter clears all six in simulated Training, with the dummy attacking for a Counter special.
 */
import { describe, expect, it } from 'vitest';
import { ActionKind, IDLE_INPUT, type FightEvent, type FighterInput, type MatchState } from '../../fight/fightTypes';
import { createMatch } from '../../fight/matchSetup';
import { MoveKind } from '../../fight/moveTypes';
import { InputDevice } from '../../input/controlScheme';
import { ROSTER } from '../../roster/roster';
import { parseTrialSave } from '../trialSave';
import { buildMatchSetup } from '../matchPlan';
import { goalMet, TrialRun, trialsFor, trialText, type ComboTrial } from './comboTrials';
import { TRAINING_PLAYER_SLOT, TRAINING_SLOTS, trainingPlan } from './trainingPlan';
import { DummyMode, TrainingRules } from './trainingRules';

const ME = TRAINING_PLAYER_SLOT;
const TRIALS_PER_FIGHTER = 6;
/** Ticks of simulated Training each fighter gets to clear every trial. */
const SIM_TICKS = 4000;
/** Ticks between the scripted dummy's punches when it attacks. */
const DUMMY_PUNCH_EVERY = 45;
/** Ticks between meter fills in the simulation, as a player would use the menu. */
const FILL_EVERY = 200;
const HALF_GAP = 0.6;

function hit(move: MoveKind): FightEvent {
  return { kind: 'hit', attacker: ME, target: 't1s0', move, damage: 5, x: 0, z: 0 };
}

/** Gap between the fighters beyond which the scripted player walks up to the dummy. */
const REACH_GAP = 2.2;

/** Gap a counter needs: the dummy's punch must reach the player. */
const COUNTER_GAP = 1.2;

function isCounter(trial: Readonly<ComboTrial>): boolean {
  return trial.goal.kind === 'move' && trial.goal.move === MoveKind.Counter;
}

/** The player's scripted input for a trial at tick t, walking up to the dummy whenever it is out of reach. */
function script(trial: ComboTrial, t: number, state: Readonly<MatchState>): FighterInput {
  const gap = Math.abs(state.fighters[TRAINING_SLOTS.dummy].x - state.fighters[TRAINING_SLOTS.player].x);
  if (gap > (isCounter(trial) ? COUNTER_GAP : REACH_GAP)) return { ...IDLE_INPUT, moveX: 1 };
  if (isCounter(trial)) return { ...IDLE_INPUT, special: t % DUMMY_PUNCH_EVERY === 0 };
  if (trial.goal.kind === 'combo') return { ...IDLE_INPUT, punch: t % 10 === 0 };
  if (trial.goal.move === MoveKind.Finisher || trial.id === 'special') return { ...IDLE_INPUT, special: t % 20 === 0 };
  return { ...IDLE_INPUT, moveX: t % 40 < 6 ? 1 : 0, punch: t % 40 === 3 };
}

/** The state with the player and the dummy face to face, as a player walks back up to the dummy for each trial. */
function closeTogether(state: Readonly<MatchState>): MatchState {
  const fighters = state.fighters.map((f, i) => ({ ...f, x: i === TRAINING_SLOTS.player ? -HALF_GAP : HALF_GAP, z: 0 }));
  return { ...state, fighters };
}

/** True when the dummy has recovered from the last trial, so a fresh one can start. */
function dummyIdle(state: Readonly<MatchState>): boolean {
  return state.fighters[TRAINING_SLOTS.dummy].action.kind === ActionKind.Idle;
}

/** Runs simulated Training for a fighter until every trial is cleared or time runs out; returns the run. */
function simulate(fighterId: string): TrialRun {
  const run = new TrialRun(trialsFor(fighterId, InputDevice.Keyboard), []);
  const rules = new TrainingRules(TRAINING_SLOTS, ME, DummyMode.Stand);
  let state: MatchState = createMatch(buildMatchSetup(trainingPlan(fighterId, 1)));
  let trialId: string | null = null;
  let setUp = false;
  for (let t = 0; t < SIM_TICKS && !run.allCleared; t += 1) {
    if (run.current.id !== trialId) setUp = false;
    trialId = run.current.id;
    if (!setUp && dummyIdle(state)) {
      state = closeTogether(state);
      setUp = true;
    }
    rules.mode = isCounter(run.current) ? DummyMode.Cpu : DummyMode.Stand;
    if (t % FILL_EVERY === 0 && run.current.goal.kind === 'move' && run.current.goal.move === MoveKind.Finisher) rules.requestMeterFill();
    const dummy = { ...IDLE_INPUT, punch: rules.mode === DummyMode.Cpu && t % DUMMY_PUNCH_EVERY === 0 };
    state = rules.step(state, [script(run.current, t, state), dummy]);
    run.observe(rules.combo, state.events, ME);
  }
  return run;
}

describe('combo trials', () => {
  it('gives every fighter six trials named from its own moves', () => {
    for (const f of ROSTER) {
      const trials = trialsFor(f.id, InputDevice.Keyboard);
      expect(trials).toHaveLength(TRIALS_PER_FIGHTER);
      expect(new Set(trials.map((t) => t.id)).size).toBe(TRIALS_PER_FIGHTER);
      expect(trials.at(-1)?.text).toContain(f.finisher);
    }
  });

  it('tells Counter fighters to let the dummy attack', () => {
    const counter = ROSTER.find((f) => trialsFor(f.id, InputDevice.Keyboard)[4].goal.kind === 'move'
      && (trialsFor(f.id, InputDevice.Keyboard)[4].goal as { move: MoveKind }).move === MoveKind.Counter);
    expect(counter).toBeDefined();
    expect(trialsFor(counter!.id, InputDevice.Keyboard)[4].text).toContain('CPU attacks');
  });

  it('counts a combo goal only on a tick the player landed a hit', () => {
    const goal = { kind: 'combo' as const, hits: 3 };
    expect(goalMet(goal, { hits: 3, damage: 15 }, [], ME)).toBe(false);
    expect(goalMet(goal, { hits: 3, damage: 15 }, [hit(MoveKind.Punch)], ME)).toBe(true);
    expect(goalMet(goal, { hits: 2, damage: 10 }, [hit(MoveKind.Punch)], ME)).toBe(false);
    expect(goalMet({ kind: 'move', move: MoveKind.Kick }, { hits: 1, damage: 5 }, [hit(MoveKind.Kick)], ME)).toBe(true);
    expect(goalMet({ kind: 'move', move: MoveKind.Kick }, { hits: 1, damage: 5 }, [{ kind: 'hit', attacker: 't1s0', target: ME, move: MoveKind.Kick, damage: 5, x: 0, z: 0 }], ME)).toBe(false);
  });

  it('moves on to the next uncleared trial, skips on request and wraps round', () => {
    const trials = trialsFor('goat', InputDevice.Keyboard);
    const run = new TrialRun(trials, [trials[1].id, 'not-a-trial']);
    expect(run.current.id).toBe(trials[0].id);
    expect(run.clearedCount).toBe(1);
    expect(run.observe({ hits: 2, damage: 9 }, [hit(MoveKind.Punch)], ME)?.id).toBe(trials[0].id);
    expect(run.current.id).toBe(trials[2].id);
    run.advance();
    expect(run.current.id).toBe(trials[3].id);
    for (let i = 0; i < trials.length; i += 1) run.advance();
    expect(run.isCleared(run.current.id)).toBe(false);
    expect(trialText(run)).toMatch(/^Trial \d\/6: /);
  });

  it('says so when every trial is cleared', () => {
    const trials = trialsFor('goat', InputDevice.Keyboard);
    const run = new TrialRun(trials, trials.map((t) => t.id));
    expect(run.allCleared).toBe(true);
    expect(trialText(run)).toBe('Trials: all 6 cleared');
    expect(run.observe({ hits: 9, damage: 50 }, [hit(MoveKind.Finisher)], ME)).toBeNull();
  });

  it('can be cleared by every fighter in simulated Training', () => {
    const stuck = ROSTER.map((f) => ({ id: f.id, run: simulate(f.id) })).filter((r) => !r.run.allCleared)
      .map((r) => `${r.id}: ${r.run.current.id}`);
    expect(stuck).toEqual([]);
  }, 120_000);
});

describe('trial save', () => {
  it('keeps lists of short ids and drops everything else', () => {
    expect(parseTrialSave(null)).toEqual({});
    expect(parseTrialSave([1, 2])).toEqual({});
    expect(parseTrialSave({ goat: ['chain-2', 7, 'x'.repeat(40)], pig: 'combo-3' })).toEqual({ goat: ['chain-2'] });
  });
});
