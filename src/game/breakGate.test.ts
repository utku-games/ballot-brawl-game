/**
 * Tests for the break gate: the first match starts at once, later ones after a break, and starts requested during a
 * break are dropped so a double tap starts one match.
 * A failing break still lets the match start, and the gate reports when a break is running.
 * Breaks are plain promises the test resolves itself.
 */
import { describe, expect, it, vi } from 'vitest';
import { BreakGate } from './breakGate';

/** A break the test ends by calling done. */
function heldBreak(): { run: () => Promise<void>; done: () => void } {
  let done: () => void = () => undefined;
  return { run: () => new Promise<void>((r) => { done = r; }), done: () => done() };
}

describe('BreakGate', () => {
  it('starts the first match without a break and later ones after one', async () => {
    const gate = new BreakGate();
    const start = vi.fn();
    const showBreak = vi.fn(() => Promise.resolve());
    await gate.run(start, showBreak);
    expect(showBreak).not.toHaveBeenCalled();
    expect(start).toHaveBeenCalledOnce();
    await gate.run(start, showBreak);
    expect(showBreak).toHaveBeenCalledOnce();
    expect(start).toHaveBeenCalledTimes(2);
  });

  it('drops starts while a break runs and starts once it ends', async () => {
    const gate = new BreakGate();
    const start = vi.fn();
    await gate.run(start, () => Promise.resolve());
    const held = heldBreak();
    const first = gate.run(start, held.run);
    expect(gate.breaking).toBe(true);
    await gate.run(start, held.run);
    expect(start).toHaveBeenCalledOnce();
    held.done();
    await first;
    expect(gate.breaking).toBe(false);
    expect(start).toHaveBeenCalledTimes(2);
  });

  it('starts the match even when the break fails', async () => {
    const gate = new BreakGate();
    const start = vi.fn();
    await gate.run(start, () => Promise.resolve());
    await gate.run(start, () => Promise.reject(new TypeError('sdk')));
    expect(gate.breaking).toBe(false);
    expect(start).toHaveBeenCalledTimes(2);
  });
});
