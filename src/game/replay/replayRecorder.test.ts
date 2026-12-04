/**
 * Tests for the replay recorder: repeated controls lengthen a run, a change starts a new one, per slot.
 * finish returns the plan without its banner, the tick count and the final state's hash, and later recording does not
 * change a finished log.
 * A tick with the wrong number of controls is a programming error and raises InvalidStateError.
 */
import { describe, expect, it } from 'vitest';
import { InvalidStateError } from '../../core/errors';
import { createMatch } from '../../fight/matchSetup';
import { PlayerId } from '../../input/controlFrame';
import { Twist } from '../../rivalry/rivalryTypes';
import { ArenaKind } from '../../view/arenaKinds';
import { buildMatchSetup } from '../matchPlan';
import { planOf } from './replayTestKit';
import { ReplayRecorder } from './replayRecorder';
import { hashState } from './stateHash';

describe('replay recorder', () => {
  const plan = planOf([[PlayerId.One], [null]], 3, ArenaKind.Studio, Twist.None);
  const final = createMatch(buildMatchSetup(plan));

  it('merges repeated controls into runs per slot', () => {
    const rec = new ReplayRecorder(plan);
    for (const control of [5, 5, 9, 9, 9, 5]) rec.record([control, 0]);
    const log = rec.finish(final);
    expect(log.ticks).toBe(6);
    expect(log.slots).toEqual([
      [{ control: 5, length: 2 }, { control: 9, length: 3 }, { control: 5, length: 1 }],
      [{ control: 0, length: 6 }],
    ]);
    expect(log.finalHash).toBe(hashState(final));
    expect(log.plan).toEqual({ ...plan, banner: null });
  });

  it('keeps a finished log unchanged by later ticks', () => {
    const rec = new ReplayRecorder(plan);
    rec.record([1, 0]);
    const log = rec.finish(final);
    rec.record([1, 0]);
    expect(log.slots[0]).toEqual([{ control: 1, length: 1 }]);
    expect(log.ticks).toBe(1);
  });

  it('rejects a tick with the wrong number of controls', () => {
    expect(() => new ReplayRecorder(plan).record([1])).toThrow(InvalidStateError);
  });
});
