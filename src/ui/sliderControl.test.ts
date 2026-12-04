/**
 * Tests for menu sliders on real DOM: the visible label and accessible name and value, and stepping with left and right.
 * Through the MenuNavigator, arrows and the gamepad stick step a focused slider instead of moving focus and stop at the ends.
 * Each change is announced, and up and down still move focus.
 *
 * @vitest-environment jsdom
 */
import { make } from '@utku/engine';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { StepDelta } from '../core/rangeStep';
import { EMPTY_FRAME } from '../input/controlFrame';
import { NavDirection } from './focusNav';
import { lastAnnouncement } from './liveRegion';
import { MenuNavigator } from './menuNavigator';
import { button, focusFirst, openScreen } from './screenKit';
import { adjustFocusedSlider, slider, sliderDelta } from './sliderControl';

const RANGE = { min: 0, max: 100, step: 10 };
const FRAME_SECONDS = 1 / 60;
const percent = (v: number): string => `${v}%`;

interface Built {
  root: HTMLElement;
  input: HTMLInputElement;
  values: number[];
}

/** A screen with a button, a Music volume slider at start, and another button. */
function build(start: number): Built {
  const values: number[] = [];
  const root = openScreen(document.body, false);
  make('h2', '', 'AUDIO', root);
  button(root, 'Above', () => undefined);
  const input = slider(root, { label: 'Music volume', range: RANGE, value: start, valueText: percent }, (v) => {
    values.push(v);
    return v;
  });
  button(root, 'Below', () => undefined);
  focusFirst(root);
  return { root, input, values };
}

let nav: MenuNavigator;

beforeEach(() => {
  nav = new MenuNavigator(() => undefined);
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('sliderDelta', () => {
  it('maps right to up, left to down and other moves to none', () => {
    expect(sliderDelta(NavDirection.Right)).toBe(StepDelta.Up);
    expect(sliderDelta(NavDirection.Left)).toBe(StepDelta.Down);
    for (const d of [NavDirection.Up, NavDirection.Down, NavDirection.Next, NavDirection.Previous]) expect(sliderDelta(d)).toBeNull();
  });
});

describe('slider', () => {
  it('is a native range named by its visible label, with its value spoken', () => {
    const { root, input } = build(70);
    expect(input.type).toBe('range');
    expect([input.min, input.max, input.step, input.value]).toEqual(['0', '100', '10', '70']);
    expect(input.getAttribute('aria-label')).toBe('Music volume');
    expect(input.getAttribute('aria-valuetext')).toBe('70%');
    expect(root.querySelector(`label[for="${input.id}"]`)?.textContent).toBe('Music volume');
  });

  it('snaps an off-grid start value', () => {
    expect(build(67).input.value).toBe('70');
  });

  it('reports pointer changes, updates the spoken value and announces it', () => {
    const { input, values } = build(70);
    input.value = '30';
    input.dispatchEvent(new Event('input'));
    expect(values).toEqual([30]);
    expect(input.getAttribute('aria-valuetext')).toBe('30%');
    expect(lastAnnouncement()).toBe('Music volume: 30%');
  });

  it('shows the value the setting kept', () => {
    const root = openScreen(document.body, false);
    const input = slider(root, { label: 'Effects volume', range: RANGE, value: 50, valueText: percent }, () => 40);
    input.value = '90';
    input.dispatchEvent(new Event('input'));
    expect(input.value).toBe('40');
    expect(input.getAttribute('aria-valuetext')).toBe('40%');
  });
});

describe('adjustFocusedSlider', () => {
  it('steps only a focused slider, and only for left and right', () => {
    const { root, input, values } = build(50);
    expect(adjustFocusedSlider(root, NavDirection.Right)).toBe(false);
    input.focus();
    expect(adjustFocusedSlider(root, NavDirection.Down)).toBe(false);
    expect(adjustFocusedSlider(root, NavDirection.Right)).toBe(true);
    expect(adjustFocusedSlider(root, NavDirection.Right)).toBe(true);
    expect(adjustFocusedSlider(root, NavDirection.Left)).toBe(true);
    expect(values).toEqual([60, 70, 60]);
  });

  it('keeps the move at either end without firing a change', () => {
    const { root, input, values } = build(100);
    input.focus();
    expect(adjustFocusedSlider(root, NavDirection.Right)).toBe(true);
    expect(values).toEqual([]);
    expect(document.activeElement).toBe(input);
  });
});

describe('sliders with the MenuNavigator', () => {
  it('steps a focused slider with the arrow keys instead of moving focus, without the native nudge', () => {
    const { root, input, values } = build(50);
    nav.enter(root);
    input.focus();
    const right = new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true });
    nav.key(right, root);
    expect(right.defaultPrevented).toBe(true);
    nav.key(new KeyboardEvent('keydown', { key: 'ArrowLeft' }), root);
    nav.key(new KeyboardEvent('keydown', { key: 'ArrowLeft' }), root);
    expect(values).toEqual([60, 50, 40]);
    expect(document.activeElement).toBe(input);
    expect(lastAnnouncement()).toBe('Music volume: 40%');
  });

  it('moves focus off the slider with up and down', () => {
    const { root, input } = build(50);
    nav.enter(root);
    input.focus();
    nav.key(new KeyboardEvent('keydown', { key: 'ArrowDown' }), root);
    expect(document.activeElement?.textContent).toBe('Below');
    input.focus();
    nav.key(new KeyboardEvent('keydown', { key: 'ArrowUp' }), root);
    expect(document.activeElement?.textContent).toBe('Above');
  });

  it('steps a focused slider with the gamepad stick or D-pad', () => {
    const { root, input, values } = build(50);
    nav.enter(root);
    input.focus();
    nav.frame(FRAME_SECONDS, { ...EMPTY_FRAME, moveX: 1 }, root);
    nav.frame(FRAME_SECONDS, EMPTY_FRAME, root);
    nav.frame(FRAME_SECONDS, { ...EMPTY_FRAME, moveX: -1 }, root);
    expect(values).toEqual([60, 50]);
    expect(document.activeElement).toBe(input);
  });
});
