/**
 * Paints one arena floor's wear and markings as an RGBA overlay laid over the whole fighting floor: soft grime that
 * gathers toward the edges, dark scuffs where feet skid, and painted lines (an apron border, a centre circle, a helipad
 * letter) whose paint is chipped by the same noise.
 * The overlay covers the floor once, so unlike the repeating floor pattern nothing in it tiles.
 * Pure: integer hashes only, so a spec always paints the same picture and tests can read exact pixels.
 */
import { hash2 } from './floorPatterns';

/** A painted line: a rectangle inset from the floor edge, a circle about the centre, or a helipad H at the centre. */
export type Marking =
  | { kind: 'rect'; inset: number; width: number }
  | { kind: 'circle'; radius: number; width: number }
  | { kind: 'letterH'; size: number; width: number };

/** One floor overlay to paint; sizes in meters, colours as 0xRRGGBB. */
export interface WearSpec {
  /** Floor size in meters and overlay resolution in pixels per meter. */
  widthM: number;
  depthM: number;
  pxPerM: number;
  seed: number;
  grime: number;
  /** Strongest grime opacity (0 to 1), reached at the floor's edge. */
  grimeStrength: number;
  scuffs: number;
  paint: number;
  markings: readonly Marking[];
}

const RGBA = 4;
const BYTE = 0xff;
const RED_SHIFT = 16;
const GREEN_SHIFT = 8;
/** Grime noise cell size in meters, and the edge band where grime builds up. */
const NOISE_CELL_M = 0.9;
const EDGE_BAND_M = 1.6;
/** Share of grime everywhere, before the edge build-up. */
const GRIME_FLOOR = 0.25;
/** Scuff marks: how many per square meter, their length and thickness in meters, and their opacity. */
const SCUFFS_PER_M2 = 0.35;
const SCUFF_LENGTH_M = 0.45;
const SCUFF_WIDTH_M = 0.05;
const SCUFF_ALPHA = 0.32;
/** Painted lines: opacity, and the noise level above which paint has chipped off. */
const PAINT_ALPHA = 0.9;
const CHIP_LEVEL = 0.84;
const CHIP_CELL_M = 0.12;
const SALT_SCUFF = 97;
const SALT_CHIP = 131;
const HALF = 2;

function smooth(t: number): number {
  return t * t * (3 - HALF * t);
}

/** Smooth value noise in [0, 1) at a point measured in noise cells. */
function valueNoise(seed: number, x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smooth(x - x0);
  const fy = smooth(y - y0);
  const a = hash2(x0 + seed, y0);
  const b = hash2(x0 + 1 + seed, y0);
  const c = hash2(x0 + seed, y0 + 1);
  const d = hash2(x0 + 1 + seed, y0 + 1);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

/** Distance in meters from (x, y) (meters from the floor's centre) to the nearest line of `m`, or Infinity. */
function lineDistance(m: Readonly<Marking>, spec: Readonly<WearSpec>, x: number, y: number): number {
  if (m.kind === 'circle') return Math.abs(Math.hypot(x, y) - m.radius);
  if (m.kind === 'rect') {
    const hx = spec.widthM / HALF - m.inset;
    const hy = spec.depthM / HALF - m.inset;
    const inside = Math.abs(x) <= hx && Math.abs(y) <= hy;
    if (!inside) return Math.max(Math.abs(x) - hx, Math.abs(y) - hy, 0);
    return Math.min(hx - Math.abs(x), hy - Math.abs(y));
  }
  const h = m.size / HALF;
  if (Math.abs(y) > h) return Infinity;
  const legs = Math.abs(Math.abs(x) - h * 0.6);
  const bar = Math.abs(x) <= h * 0.6 ? Math.abs(y) : Infinity;
  return Math.min(legs, bar);
}

function paintAt(spec: Readonly<WearSpec>, x: number, y: number): number {
  for (const m of spec.markings) if (lineDistance(m, spec, x, y) <= m.width / HALF) return PAINT_ALPHA;
  return 0;
}

function grimeAt(spec: Readonly<WearSpec>, x: number, y: number): number {
  const edge = Math.min(spec.widthM / HALF - Math.abs(x), spec.depthM / HALF - Math.abs(y));
  const build = GRIME_FLOOR + (1 - GRIME_FLOOR) * (1 - Math.min(1, Math.max(0, edge) / EDGE_BAND_M));
  return spec.grimeStrength * build * valueNoise(spec.seed, x / NOISE_CELL_M, y / NOISE_CELL_M);
}

function write(px: Uint8Array, i: number, color: number, alpha: number): void {
  px[i] = (color >> RED_SHIFT) & BYTE;
  px[i + 1] = (color >> GREEN_SHIFT) & BYTE;
  px[i + 2] = color & BYTE;
  px[i + 3] = Math.round(Math.min(1, alpha) * BYTE);
}

function addScuffs(px: Uint8Array, spec: Readonly<WearSpec>, w: number, h: number): void {
  const count = Math.round(spec.widthM * spec.depthM * SCUFFS_PER_M2);
  const half = (SCUFF_LENGTH_M * spec.pxPerM) / HALF;
  const thick = Math.max(1, SCUFF_WIDTH_M * spec.pxPerM);
  for (let s = 0; s < count; s += 1) {
    const cx = hash2(spec.seed + SALT_SCUFF, s) * w;
    const cy = hash2(s, spec.seed + SALT_SCUFF) * h;
    const angle = hash2(s, s + SALT_SCUFF) * Math.PI;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    for (let t = -half; t <= half; t += 1) {
      for (let k = -thick / HALF; k <= thick / HALF; k += 1) {
        const x = Math.round(cx + dx * t - dy * k);
        const y = Math.round(cy + dy * t + dx * k);
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const i = (y * w + x) * RGBA;
        if (px[i + 3] / BYTE < SCUFF_ALPHA) write(px, i, spec.scuffs, SCUFF_ALPHA * (1 - Math.abs(t) / half));
      }
    }
  }
}

/** Overlay width and height in pixels for a spec. */
export function wearSize(spec: Readonly<WearSpec>): { width: number; height: number } {
  return { width: Math.round(spec.widthM * spec.pxPerM), height: Math.round(spec.depthM * spec.pxPerM) };
}

/** The overlay, row by row from the floor's far (back) edge, RGBA bytes with straight alpha. */
export function paintFloorWear(spec: Readonly<WearSpec>): Uint8Array {
  const { width: w, height: h } = wearSize(spec);
  const px = new Uint8Array(w * h * RGBA);
  for (let py = 0; py < h; py += 1) {
    for (let pxi = 0; pxi < w; pxi += 1) {
      const x = (pxi + 1 / HALF) / spec.pxPerM - spec.widthM / HALF;
      const y = (py + 1 / HALF) / spec.pxPerM - spec.depthM / HALF;
      const i = (py * w + pxi) * RGBA;
      const chipped = valueNoise(spec.seed + SALT_CHIP, x / CHIP_CELL_M, y / CHIP_CELL_M) > CHIP_LEVEL;
      const paint = chipped ? 0 : paintAt(spec, x, y);
      if (paint > 0) write(px, i, spec.paint, paint);
      else write(px, i, spec.grime, grimeAt(spec, x, y));
    }
  }
  addScuffs(px, spec, w, h);
  return px;
}
