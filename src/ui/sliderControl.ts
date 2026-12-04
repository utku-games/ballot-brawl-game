/**
 * Menu sliders: a labelled native range input with a spoken value, operable by mouse, touch, keyboard and gamepad.
 * Left and right (arrows, D-pad or stick) step the focused slider instead of moving focus, through adjustFocusedSlider,
 * and every change is announced in the polite live region ("Music volume: 70%").
 * The step rules come from core/rangeStep, so the menu and the saved settings agree on the valid values.
 */
import { make } from '@utku/engine';
import { snapToRange, StepDelta, stepInRange, type RangeSpec } from '../core/rangeStep';
import { NavDirection } from './focusNav';
import { announce } from './liveRegion';
import { choiceAnnouncement } from './menuAnnouncement';

const RANGE_TYPE = 'range';
const SLIDER_CLASS = 'menu-slider';
const ROW_CLASS = 'slider-row';
const VALUE_TEXT_ATTR = 'aria-valuetext';
const INPUT_EVENT = 'input';
const ID_PREFIX = 'menu-slider-';
let sliderCount = 0;

/** A slider's label, range, current value and how its value is spoken. */
export interface SliderSpec {
  label: string;
  range: Readonly<RangeSpec>;
  value: number;
  /** Text for a value, for screen readers and the announcement (for example "70%"). */
  valueText: (value: number) => string;
}

/** The step a direction makes on a slider: right is up, left is down, anything else is not a slider move. */
export function sliderDelta(direction: NavDirection): StepDelta | null {
  if (direction === NavDirection.Right) return StepDelta.Up;
  if (direction === NavDirection.Left) return StepDelta.Down;
  return null;
}

function rangeOf(input: HTMLInputElement): RangeSpec {
  return { min: Number(input.min), max: Number(input.max), step: Number(input.step) };
}

/**
 * A slider row: a visible label and a range input named by it. change gets each new value and returns the value
 * actually kept (it may clamp); the input shows it, speaks it and announces it.
 */
export function slider(parent: HTMLElement, spec: Readonly<SliderSpec>, change: (value: number) => number): HTMLInputElement {
  sliderCount += 1;
  const row = make('div', ROW_CLASS, null, parent);
  const label = make('label', '', spec.label, row);
  const input = make('input', SLIDER_CLASS, null, row);
  input.id = `${ID_PREFIX}${sliderCount}`;
  label.htmlFor = input.id;
  input.type = RANGE_TYPE;
  input.min = String(spec.range.min);
  input.max = String(spec.range.max);
  input.step = String(spec.range.step);
  input.value = String(snapToRange(spec.value, spec.range));
  input.setAttribute('aria-label', spec.label);
  input.setAttribute(VALUE_TEXT_ATTR, spec.valueText(Number(input.value)));
  input.addEventListener(INPUT_EVENT, () => {
    const kept = change(snapToRange(Number(input.value), rangeOf(input)));
    input.value = String(kept);
    input.setAttribute(VALUE_TEXT_ATTR, spec.valueText(kept));
    announce(choiceAnnouncement(spec.label, spec.valueText(kept)));
  });
  return input;
}

/** The focused slider inside root, or null when focus is on something else. */
export function focusedSlider(root: HTMLElement): HTMLInputElement | null {
  const el = document.activeElement;
  return el instanceof HTMLInputElement && el.type === RANGE_TYPE && root.contains(el) ? el : null;
}

/**
 * Steps the focused slider for a left or right move and fires its input event; true when the move was used by a
 * slider (also at either end, so focus stays on it), false when focus should move instead.
 */
export function adjustFocusedSlider(root: HTMLElement, direction: NavDirection): boolean {
  const input = focusedSlider(root);
  const delta = sliderDelta(direction);
  if (!input || delta === null) return false;
  const next = stepInRange(Number(input.value), rangeOf(input), delta);
  if (String(next) === input.value) return true;
  input.value = String(next);
  input.dispatchEvent(new Event(INPUT_EVENT, { bubbles: true }));
  return true;
}
