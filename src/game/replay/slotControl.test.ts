/**
 * Tests for slot controls: packing a control frame and unpacking it gives the same fighter input every time.
 * Keyboard directions survive exactly, analog sticks snap to the nearest step and out-of-range or broken values clamp.
 * Every button maps to its own bit, CPU_CONTROL is never produced by a player and isSlotControl knows the valid range.
 */
import { describe, expect, it } from 'vitest';
import { EMPTY_FRAME, toFighterInput } from '../../input/controlFrame';
import { controlOf, CPU_CONTROL, inputOf, isSlotControl, MAX_SLOT_CONTROL, STICK_STEPS } from './slotControl';

const BUTTONS = ['punch', 'kick', 'special', 'taunt', 'defend'] as const;
const DIRECTIONS = [-1, 0, 1];

describe('slot controls', () => {
  it('keeps keyboard directions exact', () => {
    for (const moveX of DIRECTIONS) for (const moveY of DIRECTIONS) {
      const frame = { ...EMPTY_FRAME, moveX, moveY };
      expect(inputOf(controlOf(frame))).toEqual(toFighterInput(frame));
    }
  });

  it('snaps analog sticks to the nearest step and clamps broken values', () => {
    const input = inputOf(controlOf({ ...EMPTY_FRAME, moveX: 0.52, moveY: -0.2 }));
    expect(input.moveX).toBe(Math.round(0.52 * STICK_STEPS) / STICK_STEPS);
    expect(input.moveZ).toBe(Math.round(0.2 * STICK_STEPS) / STICK_STEPS);
    expect(inputOf(controlOf({ ...EMPTY_FRAME, moveX: 7, moveY: Number.NaN })).moveX).toBe(1);
    expect(inputOf(controlOf({ ...EMPTY_FRAME, moveX: Number.NEGATIVE_INFINITY })).moveX).toBe(0);
  });

  it('maps each button to its own bit and drops swap and pause', () => {
    for (const name of BUTTONS) {
      const input = inputOf(controlOf({ ...EMPTY_FRAME, [name]: true, swap: true, pause: true }));
      for (const other of BUTTONS) expect(input[other]).toBe(other === name);
    }
  });

  it('never packs a player frame as the CPU and stays inside the valid range', () => {
    const all = { ...EMPTY_FRAME, moveX: 1, moveY: 1, punch: true, kick: true, special: true, taunt: true, defend: true };
    expect(controlOf(EMPTY_FRAME)).not.toBe(CPU_CONTROL);
    expect(controlOf(all)).toBe(MAX_SLOT_CONTROL);
    expect(controlOf({ ...EMPTY_FRAME, moveX: -1, moveY: -1 })).toBe(CPU_CONTROL + 1);
    expect([CPU_CONTROL, MAX_SLOT_CONTROL].every(isSlotControl)).toBe(true);
    expect([-1, MAX_SLOT_CONTROL + 1, 1.5].some(isSlotControl)).toBe(false);
  });
});
