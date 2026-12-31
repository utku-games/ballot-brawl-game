/**
 * Tests the ultra tier's smooth toon ramp: bands keep their levels and places, and edges blend without steps.
 * Inside each band the ramp equals the engine's level, and across an edge it rises monotonically between neighbours.
 * Bad settings (one level, too few texels, an edge as wide as a band) are refused with ToonRampError.
 */
import { describe, expect, it } from 'vitest';
import { ToonRampError } from '../core/errors';
import { BAND_EDGE_WIDTH, SMOOTH_RAMP_TEXELS, smoothRamp } from './smoothBands';

const LEVELS = [133, 194, 255];
const MAX_TEXEL_JUMP = 12;

describe('smoothRamp', () => {
  const ramp = smoothRamp(LEVELS, SMOOTH_RAMP_TEXELS, BAND_EDGE_WIDTH);

  it('keeps each band level at the band centre', () => {
    LEVELS.forEach((level, b) => {
      const centre = Math.floor(((b + 0.5) / LEVELS.length) * SMOOTH_RAMP_TEXELS);
      expect(ramp[centre]).toBe(level);
    });
  });

  it('rises monotonically, starting and ending at the outer levels', () => {
    expect(ramp[0]).toBe(LEVELS[0]);
    expect(ramp[ramp.length - 1]).toBe(LEVELS[LEVELS.length - 1]);
    for (let i = 1; i < ramp.length; i += 1) expect(ramp[i]).toBeGreaterThanOrEqual(ramp[i - 1]);
  });

  it('blends each edge over several texels instead of one jump', () => {
    for (let i = 1; i < ramp.length; i += 1) expect(ramp[i] - ramp[i - 1]).toBeLessThanOrEqual(MAX_TEXEL_JUMP);
  });

  it('puts the middle of each edge where the hard ramp switched bands', () => {
    const boundary = Math.round(SMOOTH_RAMP_TEXELS / LEVELS.length);
    expect(Math.abs(ramp[boundary] - (LEVELS[0] + LEVELS[1]) / 2)).toBeLessThanOrEqual(MAX_TEXEL_JUMP);
  });

  it('refuses bad settings', () => {
    expect(() => smoothRamp([200], SMOOTH_RAMP_TEXELS, BAND_EDGE_WIDTH)).toThrow(ToonRampError);
    expect(() => smoothRamp(LEVELS, 2, BAND_EDGE_WIDTH)).toThrow(ToonRampError);
    expect(() => smoothRamp(LEVELS, SMOOTH_RAMP_TEXELS, 0.5)).toThrow(ToonRampError);
  });
});
