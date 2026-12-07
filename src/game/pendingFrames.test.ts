/**
 * Tests that controls polled on frames without a simulation tick still reach the next tick.
 * A press on any frame since the last tick is delivered once, Swap included, and the stick and Defend follow the newest frame.
 * Pause is left out because the session reads it from every polled frame directly.
 */
import { describe, expect, it } from 'vitest';
import { EMPTY_FRAME, PlayerId, type ControlFrame } from '../input/controlFrame';
import { PendingFrames } from './pendingFrames';

function frames(p1: Partial<ControlFrame>, p2: Partial<ControlFrame> = {}): Record<PlayerId, ControlFrame> {
  return { [PlayerId.One]: { ...EMPTY_FRAME, ...p1 }, [PlayerId.Two]: { ...EMPTY_FRAME, ...p2 } };
}

describe('PendingFrames', () => {
  it('delivers a press from a frame that ran no tick to the next tick, once', () => {
    const pending = new PendingFrames();
    pending.push(frames({ special: true }));
    pending.push(frames({}));
    expect(pending.take()[PlayerId.One].special).toBe(true);
    pending.push(frames({}));
    expect(pending.take()[PlayerId.One].special).toBe(false);
  });

  it('keeps Punch, Kick, Taunt and Swap for each player separately', () => {
    const pending = new PendingFrames();
    pending.push(frames({ punch: true }, { kick: true }));
    pending.push(frames({ swap: true }, { taunt: true }));
    const out = pending.take();
    expect([out[PlayerId.One].punch, out[PlayerId.One].swap, out[PlayerId.One].kick]).toEqual([true, true, false]);
    expect([out[PlayerId.Two].kick, out[PlayerId.Two].taunt, out[PlayerId.Two].swap]).toEqual([true, true, false]);
    pending.push(frames({}));
    expect(pending.take()[PlayerId.One].swap).toBe(false);
  });

  it('follows the newest stick and Defend, and never carries Pause', () => {
    const pending = new PendingFrames();
    pending.push(frames({ moveX: 1, defend: true, pause: true }));
    pending.push(frames({ moveX: -0.5, defend: false }));
    const p1 = pending.take()[PlayerId.One];
    expect([p1.moveX, p1.defend, p1.pause]).toEqual([-0.5, false, false]);
  });
});
