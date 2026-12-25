/**
 * Tests for routing guests' controls on the host: each seat's frames reach only the fighter slot that seat plays.
 * A seat that plays no fighter cannot move anyone, and a dropped seat's slot gets no more frames, so the CPU takes it.
 * Presses are kept for one tick per seat, exactly as for a single guest.
 */
import { describe, expect, it } from 'vitest';
import { EMPTY_FRAME } from '../input/controlFrame';
import { RemoteInputs } from './remoteInputs';

const SLOTS = new Map([[1, 't1s0'], [2, 't0s1'], [3, 't1s1']]);

describe('remote inputs', () => {
  it('routes each seat to its own fighter', () => {
    const r = new RemoteInputs(SLOTS);
    r.push(1, { ...EMPTY_FRAME, punch: true });
    r.push(3, { ...EMPTY_FRAME, moveX: -1 });
    const frames = r.take();
    expect([...frames.keys()].sort()).toEqual(['t0s1', 't1s0', 't1s1']);
    expect(frames.get('t1s0')?.punch).toBe(true);
    expect(frames.get('t0s1')).toEqual(EMPTY_FRAME);
    expect(frames.get('t1s1')?.moveX).toBe(-1);
    expect(frames.get('t1s1')?.punch).toBe(false);
  });

  it('ignores frames from a seat without a fighter', () => {
    const r = new RemoteInputs(SLOTS);
    r.push(0, { ...EMPTY_FRAME, kick: true });
    r.push(8, { ...EMPTY_FRAME, kick: true });
    expect([...r.take().values()].some((f) => f.kick)).toBe(false);
  });

  it('keeps each press for one tick', () => {
    const r = new RemoteInputs(SLOTS);
    r.push(2, { ...EMPTY_FRAME, special: true });
    expect(r.take().get('t0s1')?.special).toBe(true);
    expect(r.take().get('t0s1')?.special).toBe(false);
  });

  it('hands a dropped seat back to the CPU', () => {
    const r = new RemoteInputs(SLOTS);
    r.push(2, { ...EMPTY_FRAME, moveX: 1 });
    r.drop(2);
    r.push(2, { ...EMPTY_FRAME, moveX: 1 });
    const frames = r.take();
    expect(frames.has('t0s1')).toBe(false);
    expect(frames.size).toBe(2);
  });

  it('gives a rejoined seat its fighter back', () => {
    const r = new RemoteInputs(SLOTS);
    r.drop(2);
    r.restore(2, 't0s1');
    r.push(2, { ...EMPTY_FRAME, moveX: 1 });
    expect(r.take().get('t0s1')?.moveX).toBe(1);
  });
});
