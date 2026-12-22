/**
 * Tests for the pinned review clock: the seeded generator repeats and stays in [0, 1), and Date.now() moves in whole steps.
 * The seed and epoch are the ones the earlier captures used, so the first values are pinned here.
 * Pure arithmetic with no browser.
 */
import { describe, expect, it } from 'vitest';
import { FIXED_CLOCK, pinnedNow, seededRandom } from './pageClock.ts';

const SAMPLES = 1000;

describe('page clock', () => {
  it('gives the same numbers for the same seed', () => {
    const a = seededRandom(FIXED_CLOCK.randomSeed);
    const b = seededRandom(FIXED_CLOCK.randomSeed);
    for (let i = 0; i < SAMPLES; i++) expect(a()).toBe(b());
  });

  it('stays in [0, 1)', () => {
    const random = seededRandom(1);
    for (let i = 0; i < SAMPLES; i++) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('differs between seeds', () => {
    expect(seededRandom(1)()).not.toBe(seededRandom(2)());
  });

  it('holds Date.now() until a whole step has passed', () => {
    let elapsed = 0;
    const now = pinnedNow(FIXED_CLOCK, () => elapsed);
    expect(now()).toBe(FIXED_CLOCK.epochMs);
    elapsed = FIXED_CLOCK.stepMs - 1;
    expect(now()).toBe(FIXED_CLOCK.epochMs);
    elapsed = FIXED_CLOCK.stepMs * 2 + 5;
    expect(now()).toBe(FIXED_CLOCK.epochMs + 2 * FIXED_CLOCK.stepMs);
  });
});
