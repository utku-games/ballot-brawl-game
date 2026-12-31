/**
 * Tests the contact shade plan under store props: one blob for a square footprint, a row for a long one.
 * Tiny props get no shade, and a row never exceeds its cap, so a long railing stays a handful of instances.
 * footprintGround returns the base of the prop under a point and the floor height elsewhere.
 */
import { describe, expect, it } from 'vitest';
import { MAX_BLOBS_PER_PROP, PROP_SHADE_REACH, PROP_SHADE_STRENGTH, footprintBlobs, footprintGround } from './propContact';

const SQUARE = { minX: -0.5, maxX: 0.5, minZ: 1, maxZ: 2, baseY: 0 };
const DESK = { minX: 0, maxX: 3, minZ: 0, maxZ: 1, baseY: 0 };
const DEEP = { minX: 0, maxX: 1, minZ: 0, maxZ: 3, baseY: 0.4 };
const CUP = { minX: 0, maxX: 0.1, minZ: 0, maxZ: 0.1, baseY: 0 };
const RAIL = { minX: 0, maxX: 40, minZ: 0, maxZ: 0.3, baseY: 0 };

describe('footprintBlobs', () => {
  it('puts one blob in the middle of a square footprint, reaching past its edges', () => {
    const [blob, ...rest] = footprintBlobs(SQUARE);
    expect(rest).toHaveLength(0);
    expect(blob).toEqual({ x: 0, z: 1.5, radius: 0.5 * PROP_SHADE_REACH, strength: PROP_SHADE_STRENGTH });
  });

  it('runs a row along the long side of a long footprint', () => {
    expect(footprintBlobs(DESK).map((b) => [b.x, b.z])).toEqual([[0.5, 0.5], [1.5, 0.5], [2.5, 0.5]]);
    expect(footprintBlobs(DEEP).map((b) => [b.x, b.z])).toEqual([[0.5, 0.5], [0.5, 1.5], [0.5, 2.5]]);
  });

  it('skips tiny props and caps long rows', () => {
    expect(footprintBlobs(CUP)).toHaveLength(0);
    expect(footprintBlobs(RAIL)).toHaveLength(MAX_BLOBS_PER_PROP);
  });
});

describe('footprintGround', () => {
  it('returns the base of the prop under the point, else the floor', () => {
    expect(footprintGround([DESK, DEEP], 0.5, 2.5, -1)).toBe(DEEP.baseY);
    expect(footprintGround([DESK, DEEP], 10, 10, -1)).toBe(-1);
  });
});
