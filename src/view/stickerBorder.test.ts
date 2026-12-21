/**
 * Tests the ring of texture offsets the sticker border samples round each transparent pixel of a head card.
 * The ring must be evenly spread at the requested radius so the border has the same width all the way round.
 * Pure maths; the shader patch itself is checked in the review shots.
 */
import { describe, expect, it } from 'vitest';
import { borderOffsets } from './stickerBorder';

describe('borderOffsets', () => {
  it('spreads the samples evenly on a circle of the given radius', () => {
    const ring = borderOffsets(12, 0.04);
    expect(ring).toHaveLength(12);
    for (const [u, v] of ring) expect(Math.hypot(u, v)).toBeCloseTo(0.04, 9);
    expect(ring[0]?.[0]).toBeCloseTo(0.04, 9);
    expect(ring[3]?.[1]).toBeCloseTo(0.04, 9);
    const sum = ring.reduce((s, [u, v]) => [s[0] + u, s[1] + v], [0, 0]);
    expect(sum[0]).toBeCloseTo(0, 9);
    expect(sum[1]).toBeCloseTo(0, 9);
  });
});
