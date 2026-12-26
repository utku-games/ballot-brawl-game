/**
 * Paints the small, tileable cloth tile that gives every costume its painted surface: soft brush dabs over a fine twill weave.
 * The tile is one grey channel around mid grey (128), so the costume shader multiplies it into any suit colour without changing the hue.
 * Pure and deterministic (a seeded generator, no DOM or Three.js), so the same tile is painted on every device and in tests.
 */

/** Side of the square tile in texels: 64 x 64 bytes, made at load time, so it adds nothing to the download. */
export const COSTUME_TILE_SIZE = 64;
/** The neutral grey the tile is centred on; the shader reads it as "no change". */
export const TILE_MID = 128;
const MAX_BYTE = 255;

/** Brush dabs per tile, their length and width in texels, and how far one dab lightens or darkens the paint. */
const DAB_COUNT = 90;
const DAB_LENGTH = 9;
const DAB_WIDTH = 2.2;
const DAB_STRENGTH = 34;
/** Dabs lean along the cloth's drape: mostly vertical, a little either way, in radians. */
const DAB_LEAN = 0.5;
/** Twill: a diagonal rib every few texels, and its depth in grey levels. */
const TWILL_PERIOD = 4;
const TWILL_DEPTH = 7;
/** Seed of the tile's generator, so every build paints the same tile. */
export const TILE_SEED = 0x51ab1e;

const LCG_MULTIPLIER = 1664525;
const LCG_INCREMENT = 1013904223;
const UINT32 = 0x100000000;

/** A small linear congruential generator returning values in [0, 1). */
function generator(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, LCG_MULTIPLIER) + LCG_INCREMENT) >>> 0;
    return state / UINT32;
  };
}

/** Wraps an offset onto the tile, so a dab crossing an edge reappears on the far side and the tile repeats seamlessly. */
function wrap(v: number, size: number): number {
  return ((v % size) + size) % size;
}

/** Adds one soft, slanted dab centred on (cx, cy) to the signed paint field. */
function addDab(field: Float32Array, size: number, cx: number, cy: number, angle: number, amount: number): void {
  const reach = Math.ceil(DAB_LENGTH);
  const along = [Math.sin(angle), Math.cos(angle)];
  for (let dy = -reach; dy <= reach; dy += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const a = dx * along[0] + dy * along[1];
      const b = dx * along[1] - dy * along[0];
      const falloff = 1 - (a * a) / (DAB_LENGTH * DAB_LENGTH) - (b * b) / (DAB_WIDTH * DAB_WIDTH);
      if (falloff <= 0) continue;
      const i = wrap(Math.round(cy) + dy, size) * size + wrap(Math.round(cx) + dx, size);
      field[i] += amount * falloff;
    }
  }
}

/** The twill rib at a texel: a soft diagonal ridge, signed around zero. */
function twill(x: number, y: number): number {
  const phase = ((x + y) % TWILL_PERIOD) / TWILL_PERIOD;
  return Math.cos(phase * Math.PI * 2) * TWILL_DEPTH;
}

/** The cloth tile as `size` x `size` grey bytes, row by row from the top; `size` must divide by the twill period. */
export function paintCostumeTile(size: number, seed: number): Uint8Array {
  const random = generator(seed);
  const field = new Float32Array(size * size);
  for (let d = 0; d < DAB_COUNT; d += 1) {
    const angle = (random() * 2 - 1) * DAB_LEAN;
    const amount = (random() * 2 - 1) * DAB_STRENGTH;
    addDab(field, size, random() * size, random() * size, angle, amount);
  }
  const out = new Uint8Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const v = TILE_MID + field[y * size + x] + twill(x, y);
      out[y * size + x] = Math.max(0, Math.min(MAX_BYTE, Math.round(v)));
    }
  }
  return out;
}
