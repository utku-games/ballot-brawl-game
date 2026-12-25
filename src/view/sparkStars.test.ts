/**
 * Tests for the impact star's life curve: it starts at nothing, pops past full size early, and is gone by the end.
 * Only the pure scale function is checked; the meshes need a scene and are covered by the review captures.
 * Times are in seconds against STAR_SECONDS. Stars, outline and fill, draw before the head cards so no star covers a face.
 */
import { describe, expect, it } from 'vitest';
import { POP_START, STAR_RENDER_ORDER, STAR_SECONDS, starScale } from './sparkStars';
import { HEAD_CARD_RENDER_ORDER } from './headCard';

describe('starScale', () => {
  it('pops past full size and shrinks to nothing', () => {
    expect(starScale(0)).toBe(POP_START);
    expect(Math.max(...[0.02, 0.05, 0.075, 0.1].map((f) => starScale(f * STAR_SECONDS * 4)))).toBeGreaterThan(1);
    expect(starScale(STAR_SECONDS)).toBeCloseTo(0);
    expect(starScale(STAR_SECONDS * 2)).toBeCloseTo(0);
  });
});

describe('draw order', () => {
  it('draws both star layers before the head cards', () => {
    expect(STAR_RENDER_ORDER + 1).toBeLessThan(HEAD_CARD_RENDER_ORDER);
  });
});
