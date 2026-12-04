/**
 * Tests for stepped slider ranges: snapping onto the step grid, clamping to the ends and stepping up and down.
 * A value that is not a finite number snaps to the minimum, and stepping past an end stays at that end.
 * A range with no positive step or with max below min is rejected with InvalidStateError.
 */
import { describe, expect, it } from 'vitest';
import { InvalidStateError } from './errors';
import { snapToRange, StepDelta, stepInRange, type RangeSpec } from './rangeStep';

const PERCENT: RangeSpec = { min: 0, max: 100, step: 10 };

describe('snapToRange', () => {
  it('rounds to the nearest step and clamps to the ends', () => {
    expect(snapToRange(44, PERCENT)).toBe(40);
    expect(snapToRange(45, PERCENT)).toBe(50);
    expect(snapToRange(-30, PERCENT)).toBe(0);
    expect(snapToRange(250, PERCENT)).toBe(100);
  });

  it('turns a non-finite value into the minimum', () => {
    expect(snapToRange(Number.NaN, PERCENT)).toBe(0);
    expect(snapToRange(Number.POSITIVE_INFINITY, PERCENT)).toBe(0);
  });

  it('keeps a max that is not on the step grid reachable', () => {
    expect(snapToRange(99, { min: 0, max: 95, step: 10 })).toBe(95);
  });

  it('rejects a malformed range', () => {
    expect(() => snapToRange(1, { min: 0, max: 10, step: 0 })).toThrow(InvalidStateError);
    expect(() => snapToRange(1, { min: 10, max: 0, step: 1 })).toThrow(InvalidStateError);
    expect(() => snapToRange(1, { min: 0, max: 10, step: Number.NaN })).toThrow(InvalidStateError);
  });
});

describe('stepInRange', () => {
  it('moves one step up or down', () => {
    expect(stepInRange(50, PERCENT, StepDelta.Up)).toBe(60);
    expect(stepInRange(50, PERCENT, StepDelta.Down)).toBe(40);
  });

  it('stays at the ends', () => {
    expect(stepInRange(100, PERCENT, StepDelta.Up)).toBe(100);
    expect(stepInRange(0, PERCENT, StepDelta.Down)).toBe(0);
  });

  it('snaps an off-grid value before stepping', () => {
    expect(stepInRange(43, PERCENT, StepDelta.Up)).toBe(50);
  });
});
