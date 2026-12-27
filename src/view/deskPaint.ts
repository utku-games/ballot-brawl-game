/**
 * Paints the Trading Floor desk tops as one RGBA atlas: one row per desk, each a different desk mat with its own clutter.
 * A row holds a coloured leather mat with a darker border, a printed keyboard, a stack of paper slips, sticky notes and
 * a coffee ring, placed from the row's index so no two desks match.
 * Pure integer maths with no Three.js imports, so the atlas is always the same and tests can read exact pixels.
 */
import { hash2 } from './floorPatterns';
import { PAPER, shade } from './hallPaint';

/** The atlas: pixel size of one desk row and how many rows (desks) it holds. */
export interface DeskAtlasSpec {
  rowWidth: number;
  rowHeight: number;
  rows: number;
}

const RGBA = 4;
const OPAQUE = 255;
const BYTE = 0xff;
const RED_SHIFT = 16;
const GREEN_SHIFT = 8;
const HALF = 2;
/** Desk mat tones, one per desk in turn: green leather, oxblood, navy, walnut, slate and tan. */
export const MAT_TONES: readonly number[] = [0x2f6a48, 0x6e2a2a, 0x2a3a66, 0x6a4a2c, 0x4a5460, 0x9a7a4a];
/** The mat's border: width in pixels and how much darker. */
const MAT_BORDER_PX = 2;
const MAT_BORDER_DARK = -0.45;
/** Keyboard: colour, key colour, size as shares of the row, and key pitch in pixels. */
export const KEYBOARD = 0x1c1e24;
const KEY = 0x6a707c;
const KEYBOARD_W = 0.3;
const KEYBOARD_H = 0.36;
const KEY_PITCH = 3;
/** Paper slips: how many sheets in a stack, their offset per sheet and size as shares of the row. */
const SHEETS = 3;
const SHEET_STEP = 2;
const SHEET_W = 0.16;
const SHEET_H = 0.55;
const SHEET_EDGE_DARK = -0.25;
/** Sticky notes and the coffee ring. */
const STICKY = 0xf2d14a;
const STICKY_PX = 6;
const RING = 0x3a2416;
const RING_RADIUS = 4;
/** Seed salts for where each row's clutter goes. */
const SALT_KEYS = 11;
const SALT_PAPER = 17;
const SALT_RING = 23;

function put(px: Uint8Array, width: number, x: number, y: number, color: number): void {
  const i = (y * width + x) * RGBA;
  px[i] = (color >> RED_SHIFT) & BYTE;
  px[i + 1] = (color >> GREEN_SHIFT) & BYTE;
  px[i + 2] = color & BYTE;
  px[i + 3] = OPAQUE;
}

interface Row {
  px: Uint8Array;
  spec: Readonly<DeskAtlasSpec>;
  y0: number;
}

function rect(row: Row, x0: number, y0: number, w: number, h: number, color: number): void {
  const { spec } = row;
  for (let y = Math.max(0, y0); y < Math.min(spec.rowHeight, y0 + h); y += 1) {
    for (let x = Math.max(0, x0); x < Math.min(spec.rowWidth, x0 + w); x += 1) put(row.px, spec.rowWidth, x, row.y0 + y, color);
  }
}

function keyboard(row: Row, index: number): void {
  const { spec } = row;
  const w = Math.round(spec.rowWidth * KEYBOARD_W);
  const h = Math.round(spec.rowHeight * KEYBOARD_H);
  const x0 = Math.round(spec.rowWidth * (0.32 + 0.12 * hash2(index, SALT_KEYS)));
  const y0 = spec.rowHeight - h - MAT_BORDER_PX * HALF;
  rect(row, x0, y0, w, h, KEYBOARD);
  for (let y = y0 + 1; y < y0 + h - 1; y += KEY_PITCH) for (let x = x0 + 1; x < x0 + w - 1; x += KEY_PITCH) rect(row, x, y, KEY_PITCH - 1, KEY_PITCH - 1, KEY);
}

function paperStack(row: Row, index: number): void {
  const { spec } = row;
  const w = Math.round(spec.rowWidth * SHEET_W);
  const h = Math.round(spec.rowHeight * SHEET_H);
  const left = hash2(index, SALT_PAPER) < 1 / HALF;
  const x0 = left ? MAT_BORDER_PX * HALF * HALF : spec.rowWidth - w - SHEETS * SHEET_STEP - MAT_BORDER_PX * HALF * HALF;
  for (let s = 0; s < SHEETS; s += 1) {
    rect(row, x0 + s * SHEET_STEP, MAT_BORDER_PX * HALF + s * SHEET_STEP, w, h, shade(PAPER, SHEET_EDGE_DARK));
    rect(row, x0 + s * SHEET_STEP + 1, MAT_BORDER_PX * HALF + s * SHEET_STEP + 1, w - HALF, h - HALF, PAPER);
  }
  rect(row, left ? x0 + w + STICKY_PX : x0 - STICKY_PX * HALF, MAT_BORDER_PX * HALF * HALF, STICKY_PX, STICKY_PX, STICKY);
}

function coffeeRing(row: Row, index: number): void {
  const { spec } = row;
  const cx = Math.round(spec.rowWidth * (0.2 + 0.6 * hash2(index, SALT_RING)));
  const cy = Math.round(spec.rowHeight * 0.35);
  for (let y = -RING_RADIUS; y <= RING_RADIUS; y += 1) {
    for (let x = -RING_RADIUS; x <= RING_RADIUS; x += 1) {
      const d = Math.round(Math.sqrt(x * x + y * y));
      if (d === RING_RADIUS || d === RING_RADIUS - 1) rect(row, cx + x, cy + y, 1, 1, RING);
    }
  }
}

/** The desk-top atlas: rows stacked top to bottom, row i for desk i. */
export function paintDeskAtlas(spec: Readonly<DeskAtlasSpec>): Uint8Array {
  const px = new Uint8Array(spec.rowWidth * spec.rowHeight * spec.rows * RGBA);
  for (let i = 0; i < spec.rows; i += 1) {
    const row: Row = { px, spec, y0: i * spec.rowHeight };
    const tone = MAT_TONES[i % MAT_TONES.length];
    rect(row, 0, 0, spec.rowWidth, spec.rowHeight, shade(tone, MAT_BORDER_DARK));
    rect(row, MAT_BORDER_PX, MAT_BORDER_PX, spec.rowWidth - MAT_BORDER_PX * HALF, spec.rowHeight - MAT_BORDER_PX * HALF, tone);
    coffeeRing(row, i);
    paperStack(row, i);
    keyboard(row, i);
  }
  return px;
}
