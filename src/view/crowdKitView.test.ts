/**
 * Tests for the pure colour rules of the kit crowd.
 * Faces are drawn in the spectator's own skin, darkened, instead of black dots.
 * Heads are drawn smaller than the kit's, at everyday proportions.
 */
import { describe, expect, it } from 'vitest';
import { CROWD_HEAD_SCALE, FACE_SHADE, faceShade } from './crowdKitView';

describe('kit crowd faces and heads', () => {
  it('darkens each skin tone channel by FACE_SHADE', () => {
    expect(faceShade(0xc8a080)).toBe((Math.round(0xc8 * FACE_SHADE) << 16) | (Math.round(0xa0 * FACE_SHADE) << 8) | Math.round(0x80 * FACE_SHADE));
    expect(faceShade(0x000000)).toBe(0);
  });

  it('keeps faces visible but softer than black', () => {
    expect(faceShade(0xf1c7a6)).toBeGreaterThan(0x202020);
  });

  it('draws heads smaller than the kit size', () => {
    expect(CROWD_HEAD_SCALE).toBeGreaterThan(0.6);
    expect(CROWD_HEAD_SCALE).toBeLessThan(1);
  });
});
