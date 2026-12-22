/**
 * Tests the skyline painter: the sky stays transparent, towers reach the bottom edge, and a spec always paints the same.
 * Lit windows appear in the window colour, and a layer with no lit share has none.
 * Pure pixels, no Three.js.
 */
import { describe, expect, it } from 'vitest';
import { paintSkyline, type SkylineSpec } from './skylinePaint';

const SPEC: SkylineSpec = {
  width: 256, height: 96, seed: 3, body: 0x203040, rim: 0x405060, window: 0xffd080, litShare: 0.4,
  minHeight: 0.3, maxHeight: 0.8, minWidth: 18, maxWidth: 40, roofShare: 0.5,
};

function alphaAt(px: Uint8Array, x: number, y: number): number {
  return px[(y * SPEC.width + x) * 4 + 3];
}

function countColor(px: Uint8Array, color: number): number {
  let n = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] && ((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]) === color) n += 1;
  }
  return n;
}

describe('paintSkyline', () => {
  it('leaves the top row as sky and fills the bottom row with towers', () => {
    const px = paintSkyline(SPEC);
    for (let x = 0; x < SPEC.width; x += 1) {
      expect(alphaAt(px, x, 0)).toBe(0);
      expect(alphaAt(px, x, SPEC.height - 1)).toBe(255);
    }
  });

  it('paints the same picture for the same spec', () => {
    expect(paintSkyline(SPEC)).toEqual(paintSkyline(SPEC));
  });

  it('lights windows only when the layer has a lit share', () => {
    expect(countColor(paintSkyline(SPEC), SPEC.window)).toBeGreaterThan(20);
    expect(countColor(paintSkyline({ ...SPEC, litShare: 0 }), SPEC.window)).toBe(0);
  });
});
