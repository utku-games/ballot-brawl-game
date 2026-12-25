/**
 * Tests the skyline painter: the sky stays transparent, towers reach the bottom edge, and a spec always paints the same.
 * Lit windows glow warm at varied brightness, towers light different shares of their windows, and a layer with no lit
 * share has none.
 * Pure pixels, no Three.js.
 */
import { describe, expect, it } from 'vitest';
import { paintSkyline, towerLitShare, type SkylineSpec } from './skylinePaint';

const SPEC: SkylineSpec = {
  width: 256, height: 96, seed: 3, body: 0x203040, rim: 0x405060, window: 0xffd080, litShare: 0.4,
  minHeight: 0.3, maxHeight: 0.8, minWidth: 18, maxWidth: 40, roofShare: 0.5,
};

function alphaAt(px: Uint8Array, x: number, y: number): number {
  return px[(y * SPEC.width + x) * 4 + 3];
}

/** Opaque pixels warmer than any body or rim tone: red well above blue and above the rim's red. */
function warmPixels(px: Uint8Array): Set<number> {
  const colors = new Set<number>();
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] && px[i] > 0x60 && px[i] - px[i + 2] > 0x30) colors.add((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
  }
  return colors;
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

  it('lights windows at varied brightness only when the layer has a lit share', () => {
    expect(warmPixels(paintSkyline(SPEC)).size).toBeGreaterThan(5);
    expect(warmPixels(paintSkyline({ ...SPEC, litShare: 0 })).size).toBe(0);
  });

  it('lights a different share of windows on different towers', () => {
    const shares = new Set([0, 1, 2, 3, 4, 5].map((t) => Math.round(towerLitShare(SPEC, t) * 100)));
    expect(shares.size).toBeGreaterThan(3);
  });
});
