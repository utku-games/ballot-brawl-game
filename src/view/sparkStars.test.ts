/**
 * Tests for the impact star's life curve: it starts at nothing, pops past full size early, and is gone by the end.
 * Only the pure scale function is checked; the meshes need a scene and are covered by the review captures.
 * Times are in seconds against STAR_SECONDS.
 */
import { describe, expect, it } from 'vitest';
import { STAR_SECONDS, starScale } from './sparkStars';

describe('starScale', () => {
  it('pops past full size and shrinks to nothing', () => {
    expect(starScale(0)).toBe(0);
    expect(Math.max(...[0.02, 0.05, 0.075, 0.1].map((f) => starScale(f * STAR_SECONDS * 4)))).toBeGreaterThan(1);
    expect(starScale(STAR_SECONDS)).toBeCloseTo(0);
    expect(starScale(STAR_SECONDS * 2)).toBeCloseTo(0);
  });
});
