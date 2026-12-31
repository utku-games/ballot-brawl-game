/**
 * Tests the fighter contact shadow's darkness profile: a firm core under the feet and a clear rim.
 * The profile never rises from centre to rim, so the disc has no bright ring or dark halo.
 * The ring shares run evenly out to the rim, which the disc builder relies on.
 */
import { describe, expect, it } from 'vitest';
import { BLOB_CORE_ALPHA, BLOB_CORE_SHARE, BLOB_RINGS, blobAlpha, blobRingShares } from './blobShade';

const SAMPLES = 50;

describe('blobAlpha', () => {
  it('holds the core darkness under the feet and clears at the rim', () => {
    expect(blobAlpha(0)).toBe(BLOB_CORE_ALPHA);
    expect(blobAlpha(BLOB_CORE_SHARE)).toBe(BLOB_CORE_ALPHA);
    expect(blobAlpha(1)).toBe(0);
  });

  it('never rises toward the rim', () => {
    for (let i = 1; i <= SAMPLES; i += 1) expect(blobAlpha(i / SAMPLES)).toBeLessThanOrEqual(blobAlpha((i - 1) / SAMPLES));
  });
});

describe('blobRingShares', () => {
  it('spaces the rings evenly out to the rim', () => {
    const shares = blobRingShares();
    expect(shares).toHaveLength(BLOB_RINGS);
    expect(shares[shares.length - 1]).toBe(1);
    expect(shares[0]).toBeCloseTo(1 / BLOB_RINGS);
  });
});
