/**
 * Tests the procedural floor patterns: every pixel stays in [0, 1], patterns are deterministic, and seams appear where planks and tiles meet.
 * A plain floor is uniformly full brightness, marble tiles alternate between two tones, concrete and marble flags vary
 * within a slab, the tile noise wraps with the tile, and carpet tiles alternate pile shade.
 * Pure numbers; no textures or Three.js.
 */
import { describe, expect, it } from 'vitest';
import { FloorPattern, PATTERN_SIZE, floorPatternPixels, hash2, tileNoise } from './floorPatterns';

const at = (pixels: Float32Array, x: number, y: number): number => pixels[y * PATTERN_SIZE + x] as number;

describe('floorPatternPixels', () => {
  it.each(Object.values(FloorPattern))('%s stays in range and is deterministic', (pattern) => {
    const a = floorPatternPixels(pattern);
    expect(a).toHaveLength(PATTERN_SIZE * PATTERN_SIZE);
    expect(Math.min(...a)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...a)).toBeLessThanOrEqual(1);
    expect(floorPatternPixels(pattern)).toEqual(a);
  });

  it('leaves a plain floor at full brightness', () => {
    expect(new Set(floorPatternPixels(FloorPattern.Plain))).toEqual(new Set([1]));
  });

  it('draws darker seams between planks than across a plank', () => {
    const planks = floorPatternPixels(FloorPattern.Planks);
    expect(at(planks, 10, 0)).toBeLessThan(at(planks, 10, 20) - 0.2);
  });

  it('alternates marble tile tones', () => {
    const tiles = floorPatternPixels(FloorPattern.Tiles);
    const half = PATTERN_SIZE / 2;
    expect(at(tiles, 20, 20)).toBeGreaterThan(at(tiles, half + 20, 20));
  });
});

describe('stone and carpet floors', () => {
  const spread = (pixels: Float32Array, x0: number, y0: number, n: number): number => {
    const values: number[] = [];
    for (let y = y0; y < y0 + n; y += 1) for (let x = x0; x < x0 + n; x += 1) values.push(at(pixels, x, y));
    return Math.max(...values) - Math.min(...values);
  };

  it('breaks a concrete slab up with mottling, speckle and stains', () => {
    expect(spread(floorPatternPixels(FloorPattern.Concrete), 10, 10, 100)).toBeGreaterThan(0.25);
  });

  it('runs dark veins through marble flags', () => {
    expect(spread(floorPatternPixels(FloorPattern.Marble), 10, 10, 100)).toBeGreaterThan(0.25);
  });

  it('alternates carpet tile pile shade', () => {
    const carpet = floorPatternPixels(FloorPattern.Carpet);
    const tile = PATTERN_SIZE / 4;
    const mean = (x0: number): number => {
      let sum = 0;
      for (let y = 5; y < tile - 5; y += 1) for (let x = x0 + 5; x < x0 + tile - 5; x += 1) sum += at(carpet, x, y);
      return sum / ((tile - 10) * (tile - 10));
    };
    expect(mean(0)).toBeGreaterThan(mean(tile) + 0.05);
  });

  it('wraps the tile noise at the tile edge', () => {
    expect(tileNoise(0, 40, 3)).toBeCloseTo(tileNoise(PATTERN_SIZE, 40, 3), 6);
    expect(tileNoise(40, 0, 3)).toBeCloseTo(tileNoise(40, PATTERN_SIZE, 3), 6);
  });
});

describe('hash2', () => {
  it('is stable and spread over [0, 1)', () => {
    expect(hash2(3, 7)).toBe(hash2(3, 7));
    expect(hash2(3, 7)).not.toBe(hash2(7, 3));
    const values = Array.from({ length: 200 }, (_, i) => hash2(i, i * 3));
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
  });
});
