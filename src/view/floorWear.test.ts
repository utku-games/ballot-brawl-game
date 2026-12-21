/**
 * Tests the floor wear overlay: it is sized to the floor, and painted lines show in the paint colour where they run.
 * Grime is stronger at the floor's edge than in its middle, and the same spec always paints the same overlay.
 * Pure pixels, no Three.js.
 */
import { describe, expect, it } from 'vitest';
import { paintFloorWear, wearSize, type WearSpec } from './floorWear';

const SPEC: WearSpec = {
  widthM: 8, depthM: 4, pxPerM: 16, seed: 5, grime: 0x101010, grimeStrength: 0.5, scuffs: 0x000000, paint: 0xffc84a,
  markings: [{ kind: 'circle', radius: 1, width: 0.12 }],
};

function pixel(px: Uint8Array, x: number, y: number): number[] {
  const { width } = wearSize(SPEC);
  const i = (y * width + x) * 4;
  return [px[i], px[i + 1], px[i + 2], px[i + 3]];
}

function meanAlpha(px: Uint8Array, column: number): number {
  const { width, height } = wearSize(SPEC);
  let sum = 0;
  for (let y = 0; y < height; y += 1) sum += px[(y * width + column) * 4 + 3];
  return sum / height;
}

describe('paintFloorWear', () => {
  it('sizes the overlay to the floor', () => {
    expect(wearSize(SPEC)).toEqual({ width: 128, height: 64 });
  });

  it('paints the circle line in the paint colour somewhere along its path', () => {
    const px = paintFloorWear(SPEC);
    const { width, height } = wearSize(SPEC);
    const onLine = [0, 1, 2, 3, 4, 5].map((k) => {
      const a = (k / 6) * Math.PI * 2;
      return pixel(px, Math.round(width / 2 + Math.cos(a) * SPEC.pxPerM - 0.5), Math.round(height / 2 + Math.sin(a) * SPEC.pxPerM - 0.5));
    });
    expect(onLine.some(([r, g, b]) => r === 0xff && g === 0xc8 && b === 0x4a)).toBe(true);
  });

  it('gathers more grime at the edge than in the middle', () => {
    const px = paintFloorWear({ ...SPEC, markings: [] });
    expect(meanAlpha(px, 0)).toBeGreaterThan(meanAlpha(px, 32));
  });

  it('paints the same overlay for the same spec', () => {
    expect(paintFloorWear(SPEC)).toEqual(paintFloorWear(SPEC));
  });
});
