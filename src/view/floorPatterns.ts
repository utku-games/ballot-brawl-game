/**
 * Procedural floor patterns as brightness multipliers (0..1) that tint an arena floor's colour: wooden planks, marble tiles,
 * a ticker grid, poured concrete slabs with stains, veined marble flags and tufted carpet tiles.
 * Patterns are generated per pixel from integer hashes, so the same arena always gets the same floor and tests can check exact values.
 * Pure: returns a typed array of pixel brightness; floorTextures.ts turns it into a GPU texture.
 */

export enum FloorPattern {
  Plain = 'plain',
  Planks = 'planks',
  Tiles = 'tiles',
  Grid = 'grid',
  /** Poured roof concrete: large slabs, aggregate speckle, water stains. */
  Concrete = 'concrete',
  /** One-tone marble flags with soft veins running through them. */
  Marble = 'marble',
  /** Tufted carpet tiles laid with alternating pile direction. */
  Carpet = 'carpet',
}

/** Pixels along one side of a pattern tile. */
export const PATTERN_SIZE = 256;
/** Brightness of untouched floor. */
const BASE = 1;
/** Plank seams and tile grout. */
const SEAM = 0.55;
/** How much each plank or tile varies from its neighbours. */
const PIECE_VARIATION = 0.14;
/** Fine wood grain or marble mottling. */
const GRAIN = 0.06;
const PLANK_ROWS = 4;
const PLANK_SPLITS = 2;
const TILES_PER_SIDE = 2;
const GRID_CELLS = 4;
const SEAM_PX = 2;
/** Wood grain runs along the plank: one grain value spans this many pixels in x. */
const GRAIN_STRETCH = 8;
/** Marble mottling comes in blocks of 2^3 = 8 pixels. */
const MOTTLE_SHIFT = 3;
/** Centres a [0, 1) hash on zero. */
const CENTER = 0.5;
const HALF = 2;
/** The two marble tile tones, as brightness. */
const TILE_DARK = 0.8;
const HASH_A = 374761393;
const HASH_B = 668265263;
const HASH_C = 1274126177;
const HASH_RANGE = 0x100000000;
/** Smooth noise lattice cells across one pattern tile (a power of two, so the noise wraps with the tile). */
const NOISE_CELLS = 8;
/** Octaves of the smooth noise and the gain of each next octave. */
const NOISE_OCTAVES = 3;
const NOISE_GAIN = 0.5;
/** Concrete: slabs per tile side, broad mottling, fine aggregate speckle and how dark the water stains get. */
const SLABS_PER_SIDE = 2;
const CONCRETE_MOTTLE = 0.3;
const CONCRETE_SPECKLE = 0.12;
const STAIN_START = 0.56;
const STAIN_DEPTH = 1.6;
/** Marble: flags per tile side, vein frequency and warp, vein width (as |sin| below this) and depth. */
const FLAGS_PER_SIDE = 2;
const VEIN_FREQUENCY = 9;
const VEIN_WARP = 5;
const VEIN_WIDTH = 0.08;
const VEIN_DEPTH = 0.32;
const MARBLE_CLOUD = 0.1;
/** Carpet: tiles per side, how much the pile direction darkens alternate tiles, and the tuft speckle. */
const CARPET_TILES = 4;
const PILE_SHADE = 0.12;
const TUFT = 0.16;
const CARPET_BASE = 0.86;

/** A stable pseudo-random number in [0, 1) for a pair of integers. */
export function hash2(x: number, y: number): number {
  let h = Math.imul(x, HASH_A) ^ Math.imul(y, HASH_B);
  h = Math.imul(h ^ (h >>> 13), HASH_C);
  return ((h ^ (h >>> 16)) >>> 0) / HASH_RANGE;
}

function planks(x: number, y: number): number {
  const rowHeight = PATTERN_SIZE / PLANK_ROWS;
  const row = Math.floor(y / rowHeight);
  const length = PATTERN_SIZE / PLANK_SPLITS;
  const shifted = x + (row % 2) * (length / HALF);
  const piece = Math.floor(shifted / length);
  const seam = y % rowHeight < SEAM_PX || shifted % length < SEAM_PX;
  if (seam) return SEAM;
  const grain = (hash2(Math.floor(x / GRAIN_STRETCH), y) - CENTER) * GRAIN;
  return BASE - hash2(piece, row) * PIECE_VARIATION + grain;
}

function tiles(x: number, y: number): number {
  const size = PATTERN_SIZE / TILES_PER_SIDE;
  const tx = Math.floor(x / size);
  const ty = Math.floor(y / size);
  if (x % size < SEAM_PX || y % size < SEAM_PX) return SEAM;
  const tone = (tx + ty) % 2 === 0 ? BASE : TILE_DARK;
  return tone - hash2(x >> MOTTLE_SHIFT, y >> MOTTLE_SHIFT) * GRAIN;
}

function grid(x: number, y: number): number {
  const cell = PATTERN_SIZE / GRID_CELLS;
  return x % cell < SEAM_PX || y % cell < SEAM_PX ? SEAM : BASE;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Value noise in [0, 1) at pixel (x, y), wrapping every `cells` lattice cells across the tile so the texture repeats. */
function valueNoise(x: number, y: number, cells: number, seed: number): number {
  const size = PATTERN_SIZE / cells;
  const gx = x / size;
  const gy = y / size;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const tx = smooth(gx - x0);
  const ty = smooth(gy - y0);
  const corner = (i: number, j: number): number => hash2(((x0 + i) % cells) + seed, ((y0 + j) % cells) * 7 + seed);
  const top = corner(0, 0) + (corner(1, 0) - corner(0, 0)) * tx;
  const bottom = corner(0, 1) + (corner(1, 1) - corner(0, 1)) * tx;
  return top + (bottom - top) * ty;
}

/** Several octaves of wrapping value noise, normalised to [0, 1). */
export function tileNoise(x: number, y: number, seed: number): number {
  let sum = 0;
  let weight = 0;
  let amplitude = 1;
  for (let o = 0; o < NOISE_OCTAVES; o += 1) {
    sum += valueNoise(x, y, NOISE_CELLS << o, seed + o * 31) * amplitude;
    weight += amplitude;
    amplitude *= NOISE_GAIN;
  }
  return sum / weight;
}

function concrete(x: number, y: number): number {
  const size = PATTERN_SIZE / SLABS_PER_SIDE;
  if (x % size < SEAM_PX || y % size < SEAM_PX) return SEAM;
  const slab = hash2(Math.floor(x / size), Math.floor(y / size)) * PIECE_VARIATION;
  const mottle = (tileNoise(x, y, 11) - CENTER) * CONCRETE_MOTTLE;
  const speckle = (hash2(x, y) - CENTER) * CONCRETE_SPECKLE;
  const stain = Math.max(0, tileNoise(x, y, 53) - STAIN_START) * STAIN_DEPTH;
  return BASE - slab + mottle + speckle - stain;
}

function marble(x: number, y: number): number {
  const size = PATTERN_SIZE / FLAGS_PER_SIDE;
  if (x % size < SEAM_PX || y % size < SEAM_PX) return SEAM;
  const warp = tileNoise(x, y, 7) * VEIN_WARP;
  const phase = ((x + y) / PATTERN_SIZE) * VEIN_FREQUENCY * Math.PI + warp;
  const vein = Math.abs(Math.sin(phase)) < VEIN_WIDTH ? VEIN_DEPTH : 0;
  const cloud = (tileNoise(x, y, 29) - CENTER) * MARBLE_CLOUD;
  return BASE - vein + cloud;
}

function carpet(x: number, y: number): number {
  const size = PATTERN_SIZE / CARPET_TILES;
  const tx = Math.floor(x / size);
  const ty = Math.floor(y / size);
  if (x % size < 1 || y % size < 1) return CARPET_BASE - PILE_SHADE;
  const pile = (tx + ty) % 2 === 0 ? 0 : PILE_SHADE;
  const tuft = (hash2(x >> 1, y >> 1) - CENTER) * TUFT;
  return CARPET_BASE - pile + tuft;
}

const SAMPLERS: Readonly<Record<FloorPattern, (x: number, y: number) => number>> = {
  [FloorPattern.Plain]: () => BASE,
  [FloorPattern.Planks]: planks,
  [FloorPattern.Tiles]: tiles,
  [FloorPattern.Grid]: grid,
  [FloorPattern.Concrete]: concrete,
  [FloorPattern.Marble]: marble,
  [FloorPattern.Carpet]: carpet,
};

/** Brightness of every pixel of one pattern tile, row by row, clamped to [0, 1]. */
export function floorPatternPixels(pattern: FloorPattern): Float32Array {
  const out = new Float32Array(PATTERN_SIZE * PATTERN_SIZE);
  const sample = SAMPLERS[pattern];
  for (let y = 0; y < PATTERN_SIZE; y += 1) {
    for (let x = 0; x < PATTERN_SIZE; x += 1) out[y * PATTERN_SIZE + x] = Math.min(1, Math.max(0, sample(x, y)));
  }
  return out;
}
