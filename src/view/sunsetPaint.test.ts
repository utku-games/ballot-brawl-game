/**
 * Tests for the sunset sky painter, reading pixels straight from the returned RGBA bytes.
 * The top row is the dusk blue, the bottom row is the horizon orange and the sun glow brightens its centre.
 * The same spec, clouds included, always paints the same picture.
 */
import { describe, expect, it } from 'vitest';
import { paintSunset, type SunsetSpec } from './sunsetPaint';

const SPEC: SunsetSpec = {
  width: 64, height: 32, seed: 3, top: 0x1a2a5a, horizon: 0xe88a5a, sun: 0xffe0a0, sunX: 0.3, sunY: 0.95, sunRadius: 0.3,
  cloud: 0xffb090, clouds: 0,
};

function pixel(px: Uint8Array, x: number, y: number): number[] {
  const i = (y * SPEC.width + x) * 4;
  return [px[i], px[i + 1], px[i + 2], px[i + 3]];
}

describe('paintSunset', () => {
  it('runs from dusk blue at the top to sunset orange at the horizon', () => {
    const px = paintSunset(SPEC);
    expect(pixel(px, 60, 0)).toEqual([0x1a, 0x2a, 0x5a, 255]);
    expect(pixel(px, 60, 31)).toEqual([0xe8, 0x8a, 0x5a, 255]);
  });

  it('brightens the sun glow', () => {
    const px = paintSunset(SPEC);
    const [r, g] = pixel(px, Math.round(64 * 0.3), Math.round(32 * 0.95) - 1);
    expect(g).toBeGreaterThan(0x8a);
    expect(r).toBeGreaterThanOrEqual(0xe8);
  });

  it('is deterministic, clouds included', () => {
    const spec = { ...SPEC, clouds: 6 };
    expect(paintSunset(spec)).toEqual(paintSunset(spec));
  });
});
