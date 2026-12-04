/**
 * Tests Training's rules on simulated matches: the clock never runs out, fighters heal once they recover, a lethal hit
 * never ends the match, the meter fills on request and the dummy follows its mode.
 * Also checks the combo readout, which chains hits on a reeling dummy and starts over otherwise.
 * Pure: matches come from the Training plan and run through TrainingRules and stepMatch.
 */
import { describe, expect, it } from 'vitest';
import { MATCH_TIME_TICKS, METER_MAX } from '../../fight/fightConstants';
import { ActionKind, IDLE_INPUT, MatchPhase, type FighterInput, type MatchState } from '../../fight/fightTypes';
import { createMatch } from '../../fight/matchSetup';
import { MoveKind } from '../../fight/moveTypes';
import { arenaHasRingOuts } from '../../view/arenaKinds';
import { buildMatchSetup } from '../matchPlan';
import { TRAINING_ARENA, TRAINING_PLAYER_SLOT, TRAINING_SLOTS, trainingPlan } from './trainingPlan';
import { NO_COMBO, nextReadout, readoutText } from './trainingReadout';
import {
  DEFAULT_DUMMY, DUMMY_ORDER, dummyInput, dummyLabel, DummyMode, nextDummyMode, prepareTick, TrainingRules, trainingStep, WALK_TURN_TICKS,
} from './trainingRules';

const FIGHTER = 'donald-trump';
const HALF_GAP = 0.6;
const PUNCH: FighterInput = { ...IDLE_INPUT, punch: true };
const STAND: Readonly<{ mode: DummyMode; fillMeter: boolean }> = { mode: DummyMode.Stand, fillMeter: false };

/** A Training match with the player and the dummy close together. */
function training(): MatchState {
  const state = createMatch(buildMatchSetup(trainingPlan(FIGHTER, 1)));
  state.fighters[0].x = -HALF_GAP;
  state.fighters[1].x = HALF_GAP;
  return state;
}

/** Runs ticks through the rules with the player's input each tick (the dummy's input comes from its mode). */
function runRules(rules: TrainingRules, state: MatchState, ticks: number, player: (tick: number) => FighterInput): MatchState {
  let s = state;
  for (let i = 0; i < ticks; i += 1) s = rules.step(s, [player(i), IDLE_INPUT]);
  return s;
}

describe('training plan', () => {
  it('fights the dummy in an arena without ring-outs', () => {
    const plan = trainingPlan(FIGHTER, 1);
    expect(plan.arena).toBe(TRAINING_ARENA);
    expect(arenaHasRingOuts(TRAINING_ARENA)).toBe(false);
    expect(buildMatchSetup(plan).ringOuts).toBe(false);
    expect(plan.extras).toBe(false);
    expect(createMatch(buildMatchSetup(plan)).fighters[TRAINING_SLOTS.player].slotId).toBe(TRAINING_PLAYER_SLOT);
  });

  it('never makes the player fight their own fighter', () => {
    const dummy = trainingPlan(FIGHTER, 1).teams[1][0].fighterId;
    expect(trainingPlan(dummy, 1).teams[1][0].fighterId).not.toBe(dummy);
  });
});

describe('training rules', () => {
  it('keeps the match going past the round time', () => {
    const rules = new TrainingRules(TRAINING_SLOTS, TRAINING_PLAYER_SLOT, DEFAULT_DUMMY);
    const end = runRules(rules, training(), MATCH_TIME_TICKS + 60, () => IDLE_INPUT);
    expect(end.phase).toBe(MatchPhase.Fighting);
    expect(end.ticksLeft).toBeGreaterThan(0);
  });

  it('heals the dummy to full once it recovers from a combo', () => {
    const rules = new TrainingRules(TRAINING_SLOTS, TRAINING_PLAYER_SLOT, DEFAULT_DUMMY);
    const hit = runRules(rules, training(), 12, (t) => (t === 0 ? PUNCH : IDLE_INPUT));
    expect(hit.fighters[1].health).toBeLessThan(hit.fighters[1].profile.maxHealth);
    const later = runRules(rules, hit, 60, () => IDLE_INPUT);
    expect(later.fighters[1].action.kind).toBe(ActionKind.Idle);
    expect(later.fighters[1].health).toBe(later.fighters[1].profile.maxHealth);
  });

  it('never knocks out: a lethal hit lands on full health instead', () => {
    const state = training();
    state.fighters[1].health = 1;
    state.fighters[1].combo = 1;
    state.fighters[1].action = { kind: ActionKind.Hitstun, frame: 0, duration: 30, move: null, hitIds: [] };
    const rules = new TrainingRules(TRAINING_SLOTS, TRAINING_PLAYER_SLOT, DEFAULT_DUMMY);
    const end = runRules(rules, state, 20, (t) => (t === 0 ? PUNCH : IDLE_INPUT));
    expect(end.phase).toBe(MatchPhase.Fighting);
    expect(end.fighters[1].action.kind).not.toBe(ActionKind.KnockedOut);
    expect(end.fighters[1].health).toBeLessThan(end.fighters[1].profile.maxHealth);
    expect(rules.combo.hits).toBe(1);
  });

  it('drops a tick that would end the match even from full health', () => {
    const state = training();
    state.fighters[1].profile = { ...state.fighters[1].profile, maxHealth: 1 };
    state.fighters[1].health = 1;
    let s = state;
    for (let i = 0; i < 20; i += 1) {
      s = trainingStep(s, [i === 0 ? PUNCH : IDLE_INPUT, IDLE_INPUT], TRAINING_SLOTS, STAND);
      expect(s.phase).toBe(MatchPhase.Fighting);
      expect(s.events.some((e) => e.kind === 'matchOver')).toBe(false);
    }
    expect(s.tick).toBe(state.tick + 20);
  });

  it('fills the player\'s meter on request, so the next Special is the finisher', () => {
    const rules = new TrainingRules(TRAINING_SLOTS, TRAINING_PLAYER_SLOT, DEFAULT_DUMMY);
    rules.requestMeterFill();
    const filled = rules.step(training(), [IDLE_INPUT, IDLE_INPUT]);
    expect(filled.fighters[0].meter).toBe(METER_MAX);
    const fired = rules.step(filled, [{ ...IDLE_INPUT, special: true }, IDLE_INPUT]);
    expect(fired.events).toContainEqual({ kind: 'swing', attacker: TRAINING_PLAYER_SLOT, move: MoveKind.Finisher });
    expect(rules.step(fired, [IDLE_INPUT, IDLE_INPUT]).fighters[0].meter).toBe(0);
  });

  it('holds the clock full before every tick', () => {
    const state = { ...training(), ticksLeft: 1 };
    expect(prepareTick(state, TRAINING_SLOTS, false).ticksLeft).toBe(MATCH_TIME_TICKS);
    expect(prepareTick(state, TRAINING_SLOTS, true).fighters[0].meter).toBe(METER_MAX);
    expect(prepareTick(state, TRAINING_SLOTS, true).fighters[1].meter).toBe(0);
  });
});

describe('dummy modes', () => {
  it('cycles through every mode and back', () => {
    let mode = DEFAULT_DUMMY;
    const seen: DummyMode[] = [];
    for (let i = 0; i < DUMMY_ORDER.length; i += 1) {
      seen.push(mode);
      mode = nextDummyMode(mode);
    }
    expect(seen).toEqual(DUMMY_ORDER);
    expect(mode).toBe(DEFAULT_DUMMY);
    expect(dummyLabel(DummyMode.Cpu)).toBe('Dummy: CPU attacks');
  });

  it('stands, blocks, walks back and forth or follows the CPU', () => {
    const cpu: FighterInput = { ...IDLE_INPUT, kick: true, moveX: 0.5 };
    expect(dummyInput(DummyMode.Stand, 0, cpu)).toEqual(IDLE_INPUT);
    expect(dummyInput(DummyMode.Block, 0, cpu).defend).toBe(true);
    expect(dummyInput(DummyMode.Walk, 0, cpu).moveX).toBeLessThan(0);
    expect(dummyInput(DummyMode.Walk, WALK_TURN_TICKS, cpu).moveX).toBeGreaterThan(0);
    expect(dummyInput(DummyMode.Cpu, 0, cpu)).toEqual(cpu);
  });

  it('applies the mode in the simulation, switchable mid-session', () => {
    const rules = new TrainingRules(TRAINING_SLOTS, TRAINING_PLAYER_SLOT, DummyMode.Block);
    const blocking = rules.step(training(), [IDLE_INPUT, IDLE_INPUT]);
    expect(blocking.fighters[1].action.kind).toBe(ActionKind.Defend);
    rules.mode = DummyMode.Walk;
    const start = training();
    const walked = runRules(rules, start, 10, () => IDLE_INPUT);
    expect(walked.fighters[1].x).toBeLessThan(start.fighters[1].x);
  });

  it('lets the CPU attack in CPU mode', () => {
    const rules = new TrainingRules(TRAINING_SLOTS, TRAINING_PLAYER_SLOT, DummyMode.Cpu);
    let s = training();
    let swung = false;
    for (let i = 0; i < 120 && !swung; i += 1) {
      s = rules.step(s, [IDLE_INPUT, { ...IDLE_INPUT, punch: true }]);
      swung = s.events.some((e) => e.kind === 'swing' && e.attacker !== TRAINING_PLAYER_SLOT);
    }
    expect(swung).toBe(true);
  });
});

describe('combo readout', () => {
  it('starts empty and explains itself', () => {
    expect(readoutText(NO_COMBO)).toBe('Hit the dummy to see combo damage');
    expect(readoutText({ hits: 2, damage: 13.4 })).toBe('Combo: 2 hits, 13 damage');
    expect(readoutText({ hits: 1, damage: 6 })).toBe('Combo: 1 hit, 6 damage');
  });

  it('chains hits on a reeling dummy and starts over on a fresh one', () => {
    const before = training();
    const hit = { kind: 'hit' as const, attacker: TRAINING_PLAYER_SLOT, target: before.fighters[1].slotId, move: MoveKind.Punch, damage: 6, x: 0, z: 0 };
    const after = { ...before, events: [hit] };
    const first = nextReadout(NO_COMBO, before, after, TRAINING_PLAYER_SLOT);
    expect(first).toEqual({ hits: 1, damage: 6 });
    const reeling = training();
    reeling.fighters[1].action = { kind: ActionKind.Hitstun, frame: 3, duration: 20, move: null, hitIds: [] };
    expect(nextReadout(first, reeling, after, TRAINING_PLAYER_SLOT)).toEqual({ hits: 2, damage: 12 });
    expect(nextReadout(first, before, after, TRAINING_PLAYER_SLOT)).toEqual({ hits: 1, damage: 6 });
    const theirs = { ...before, events: [{ ...hit, attacker: before.fighters[1].slotId }] };
    expect(nextReadout(first, before, theirs, TRAINING_PLAYER_SLOT)).toEqual(first);
  });
});
