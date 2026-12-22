/**
 * Tests the dark-costume lift: black suits rise to the ink floor, brighter colours pass through untouched.
 * The lift is neutral, so a dark navy stays bluer than it is red.
 * Pure arithmetic, no Three.js.
 */
import { describe, expect, it } from 'vitest';
import { INK_FLOOR, PAPER_CEILING, holdBright, liftDark, luminance, type Rgb } from './inkFloor';

describe('liftDark', () => {
  it('raises pure black to the floor luminance', () => {
    expect(luminance(liftDark([0, 0, 0]))).toBeCloseTo(INK_FLOOR, 6);
  });

  it('keeps colours above the floor unchanged', () => {
    const red: Rgb = [0.6, 0.05, 0.04];
    expect(liftDark(red)).toEqual(red);
  });

  it('keeps the hue of a dark navy', () => {
    const [r, , b] = liftDark([0.002, 0.004, 0.03]);
    expect(b).toBeGreaterThan(r);
  });

  it('never pushes a channel past 1', () => {
    for (const c of liftDark([0, 0, 0], 2)) expect(c).toBeLessThanOrEqual(1);
  });
});

describe('holdBright', () => {
  it('holds white at the paper ceiling and keeps its hue', () => {
    expect(luminance(holdBright([1, 1, 1]))).toBeCloseTo(PAPER_CEILING, 6);
    const [r, g, b] = holdBright([1, 0.95, 0.9]);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
  });

  it('leaves mid colours unchanged', () => {
    const red: Rgb = [0.6, 0.05, 0.05];
    expect(holdBright(red)).toEqual(red);
  });
});
