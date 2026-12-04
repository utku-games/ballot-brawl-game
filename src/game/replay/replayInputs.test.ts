/**
 * Tests for the per-tick input sources: the CPU pilot, live inputs with and without recording, and replay inputs.
 * Live inputs count presses only on a frame's first step, quantise only when recording, and record CPU slots as
 * CPU_CONTROL; replay inputs read the runs in order, give CPU slots back to the pilot and fall back to it past the end.
 * The pilot is deterministic for a seed and passes player inputs through unchanged.
 */
import { describe, expect, it } from 'vitest';
import { IDLE_INPUT } from '../../fight/fightTypes';
import { createMatch } from '../../fight/matchSetup';
import { EMPTY_FRAME, PlayerId, toFighterInput } from '../../input/controlFrame';
import { Twist } from '../../rivalry/rivalryTypes';
import { ArenaKind } from '../../view/arenaKinds';
import { buildMatchSetup, cpuLevels } from '../matchPlan';
import { CpuPilot } from './cpuPilot';
import { LiveInputs } from './liveInputs';
import { ReplayInputs } from './replayInputs';
import { ReplayRecorder } from './replayRecorder';
import { planOf } from './replayTestKit';
import { controlOf, CPU_CONTROL, inputOf } from './slotControl';

const plan = planOf([[PlayerId.One], [null]], 21, ArenaKind.Parliament, Twist.None);
const state = createMatch(buildMatchSetup(plan));
const p1Slot = state.fighters[0].slotId;
const ANALOG = { ...EMPTY_FRAME, moveX: 0.33, moveY: 0.71, punch: true, defend: true };

describe('cpu pilot', () => {
  it('decides the same way for the same seed and passes player inputs through', () => {
    const human = new Map([[p1Slot, { ...IDLE_INPUT, kick: true }]]);
    const a = new CpuPilot(cpuLevels(plan), plan.seed);
    const b = new CpuPilot(cpuLevels(plan), plan.seed);
    for (let i = 0; i < 30; i += 1) expect(a.inputs(state, human)).toEqual(b.inputs(state, human));
    expect(a.inputs(state, human)[0]).toEqual(human.get(p1Slot));
  });
});

describe('live inputs', () => {
  it('passes frames unchanged when not recording, presses only on the first step', () => {
    const live = new LiveInputs(cpuLevels(plan), plan.seed, null);
    const bySlot = new Map([[p1Slot, ANALOG]]);
    expect(live.inputs(state, bySlot, true)[0]).toEqual(toFighterInput(ANALOG));
    const later = live.inputs(state, bySlot, false)[0];
    expect(later).toEqual(toFighterInput({ ...EMPTY_FRAME, moveX: ANALOG.moveX, moveY: ANALOG.moveY, defend: true }));
  });

  it('quantises and records player slots and records CPU slots as CPU_CONTROL', () => {
    const recorder = new ReplayRecorder(plan);
    const live = new LiveInputs(cpuLevels(plan), plan.seed, recorder);
    const used = live.inputs(state, new Map([[p1Slot, ANALOG]]), true);
    expect(used[0]).toEqual(inputOf(controlOf(ANALOG)));
    live.inputs(state, new Map(), true);
    const log = recorder.finish(state);
    expect(log.slots[0]).toEqual([{ control: controlOf(ANALOG), length: 1 }, { control: CPU_CONTROL, length: 1 }]);
    expect(log.slots[1]).toEqual([{ control: CPU_CONTROL, length: 2 }]);
  });
});

describe('replay inputs', () => {
  const kick = controlOf({ ...EMPTY_FRAME, kick: true });
  const walk = controlOf({ ...EMPTY_FRAME, moveX: 1 });
  const log = {
    plan: { ...plan, banner: null },
    ticks: 3,
    finalHash: 0,
    slots: [[{ control: kick, length: 1 }, { control: walk, length: 2 }], [{ control: CPU_CONTROL, length: 3 }]],
  };

  it('reads the runs in order and lets the pilot drive CPU slots', () => {
    const replay = new ReplayInputs(log);
    const pilot = new CpuPilot(cpuLevels(plan), plan.seed);
    expect(replay.inputs(state)[0]).toEqual(inputOf(kick));
    expect(replay.inputs(state)[0]).toEqual(inputOf(walk));
    const third = replay.inputs(state);
    expect(third[0]).toEqual(inputOf(walk));
    expect(replay.done).toBe(true);
    expect(replay.played).toBe(3);
    pilot.inputs(state, new Map([[p1Slot, inputOf(kick)]]));
    pilot.inputs(state, new Map([[p1Slot, inputOf(walk)]]));
    expect(third[1]).toEqual(pilot.inputs(state, new Map([[p1Slot, inputOf(walk)]]))[1]);
  });

  it('hands every slot to the CPU past the end of the recording', () => {
    const replay = new ReplayInputs(log);
    for (let i = 0; i < log.ticks; i += 1) replay.inputs(state);
    const pilot = new CpuPilot(cpuLevels(plan), plan.seed);
    for (let i = 0; i < log.ticks; i += 1) pilot.inputs(state, new Map([[p1Slot, IDLE_INPUT]]));
    expect(replay.inputs(state)).toEqual(pilot.inputs(state, new Map()));
  });
});
