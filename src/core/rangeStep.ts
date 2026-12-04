/**
 * Stepped numeric ranges for settings sliders: snapping a value onto a range's grid and moving it one step up or down.
 * The audio volumes and the menu's slider controls share these rules, so keyboard, gamepad and saved values agree.
 * Pure arithmetic with no DOM or audio access; a malformed range raises InvalidStateError.
 */
import { InvalidStateError } from './errors';

/** A closed range from min to max whose valid values lie step apart, starting at min. */
export interface RangeSpec {
  min: number;
  max: number;
  step: number;
}

/** Which way a slider moves: one step down or one step up. */
export enum StepDelta {
  Down = -1,
  Up = 1,
}

function checkRange(range: Readonly<RangeSpec>): void {
  if (!(range.step > 0) || !(range.max >= range.min)) {
    throw new InvalidStateError(`Bad range: min ${range.min}, max ${range.max}, step ${range.step}`);
  }
}

/** The nearest valid value of the range; values outside it are clamped and a non-finite value becomes min. */
export function snapToRange(value: number, range: Readonly<RangeSpec>): number {
  checkRange(range);
  if (!Number.isFinite(value)) return range.min;
  const steps = Math.round((value - range.min) / range.step);
  const snapped = range.min + steps * range.step;
  return Math.min(range.max, Math.max(range.min, snapped));
}

/** The value one step from value in the given direction, staying inside the range. */
export function stepInRange(value: number, range: Readonly<RangeSpec>, delta: StepDelta): number {
  return snapToRange(snapToRange(value, range) + delta * range.step, range);
}
