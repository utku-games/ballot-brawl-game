/**
 * Tests the painted cloth tile: its size, that it is the same on every run, and that it centres on mid grey.
 * It also checks the tile repeats without a seam, by comparing the step across the wrap with steps inside the tile.
 * Pure data, so no WebGL or DOM is needed.
 */
import { describe, expect, it } from 'vitest';
import { COSTUME_TILE_SIZE, TILE_MID, TILE_SEED, paintCostumeTile } from './costumeTile';

const N = COSTUME_TILE_SIZE;
/** The tile's mean may drift this far from mid grey, so it never tints a costume lighter or darker overall. */
const MEAN_TOLERANCE = 10;
/** The tile must vary by at least this many grey levels, or the paint would not show. */
const MIN_SPREAD = 40;
/** The step across the wrap may be at most this many times the largest step inside the tile. */
const SEAM_RATIO = 1.01;

function at(tile: Uint8Array, x: number, y: number): number {
  return tile[((y + N) % N) * N + ((x + N) % N)];
}

describe('paintCostumeTile', () => {
  const tile = paintCostumeTile(N, TILE_SEED);

  it('paints one byte per texel, the same every time', () => {
    expect(tile.length).toBe(N * N);
    expect(paintCostumeTile(N, TILE_SEED)).toEqual(tile);
    expect(paintCostumeTile(N, TILE_SEED + 1)).not.toEqual(tile);
  });

  it('centres on mid grey and varies enough to read', () => {
    const mean = tile.reduce((a, b) => a + b, 0) / tile.length;
    expect(Math.abs(mean - TILE_MID)).toBeLessThan(MEAN_TOLERANCE);
    expect(Math.max(...tile) - Math.min(...tile)).toBeGreaterThan(MIN_SPREAD);
  });

  it('repeats without a seam', () => {
    let inside = 0;
    let across = 0;
    for (let y = 0; y < N; y += 1) {
      for (let x = 0; x < N - 1; x += 1) inside = Math.max(inside, Math.abs(at(tile, x + 1, y) - at(tile, x, y)));
      across = Math.max(across, Math.abs(at(tile, 0, y) - at(tile, N - 1, y)));
    }
    expect(across).toBeLessThanOrEqual(inside * SEAM_RATIO);
  });
});
