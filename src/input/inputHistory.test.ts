/**
 * Tests the input display's history: eight-way directions with a dead zone, a new entry per press or change of
 * direction or Defend, nothing for idle frames or a return to neutral, and the cap on entries.
 * Simultaneous presses share one entry.
 * Pure: frames are built by hand from EMPTY_FRAME.
 */
import { describe, expect, it } from 'vitest';
import { EMPTY_FRAME, type ControlFrame } from './controlFrame';
import { directionOf, INPUT_HISTORY_SIZE, InputHistory } from './inputHistory';

function frame(extra: Partial<ControlFrame>): ControlFrame {
  return { ...EMPTY_FRAME, ...extra };
}

describe('input history', () => {
  it('reads the stick in eight directions with a dead zone', () => {
    expect(directionOf(0.2, 0.1)).toBeNull();
    expect(directionOf(1, 0)).toBe(0);
    expect(directionOf(0, 1)).toBe(90);
    expect(directionOf(-0.7, -0.7)).toBe(225);
    expect(directionOf(0.9, -0.2)).toBe(0);
    expect(directionOf(0.7, -0.7)).toBe(315);
  });

  it('adds an entry per press and per change of direction or Defend', () => {
    const h = new InputHistory();
    expect(h.push(EMPTY_FRAME)).toBe(false);
    expect(h.push(frame({ moveX: 1 }))).toBe(true);
    expect(h.push(frame({ moveX: 1 }))).toBe(false);
    expect(h.push(frame({ moveX: 1, punch: true }))).toBe(true);
    expect(h.push(frame({ moveX: 1, defend: true }))).toBe(true);
    expect(h.push(frame({}))).toBe(false);
    expect(h.entries).toEqual([
      { direction: 0, buttons: ['D'] },
      { direction: 0, buttons: ['P'] },
      { direction: 0, buttons: [] },
    ]);
  });

  it('records simultaneous presses together and keeps only the newest entries', () => {
    const h = new InputHistory();
    h.push(frame({ punch: true, kick: true }));
    expect(h.entries[0]).toEqual({ direction: null, buttons: ['P', 'K'] });
    for (let i = 0; i < INPUT_HISTORY_SIZE * 2; i += 1) h.push(frame({ special: true }));
    expect(h.entries).toHaveLength(INPUT_HISTORY_SIZE);
    h.clear();
    expect(h.entries).toEqual([]);
  });
});
