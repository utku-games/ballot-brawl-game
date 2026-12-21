/**
 * Paints a city skyline card as RGBA pixels: a row of flat-coloured towers with lit window grids, stepped crowns,
 * rooftop water tanks and masts, and a warm rim on the side facing the sunset; the sky above is left transparent.
 * The far and mid layers of the Rooftop's backdrop are two specs of the same painter, hazier and sparser far away.
 * Pure: integer hashes only, so a spec always paints the same picture and tests can read exact pixels.
 */
import { hash2 } from './floorPatterns';

/** One skyline layer to paint. */
export interface SkylineSpec {
  width: number;
  height: number;
  seed: number;
  /** Tower colour, and the lighter rim on each tower's sunlit (left) edge, as 0xRRGGBB. */
  body: number;
  rim: number;
  /** Lit window colour, and the share of windows that are lit (0 to 1). */
  window: number;
  litShare: number;
  /** Tower heights as shares of the card height, and tower widths in pixels. */
  minHeight: number;
  maxHeight: number;
  minWidth: number;
  maxWidth: number;
  /** Share of towers that carry a water tank or a mast on the roof. */
  roofShare: number;
}

const RGBA = 4;
const OPAQUE = 255;
const BYTE = 0xff;
const RED_SHIFT = 16;
const GREEN_SHIFT = 8;
/** Window cell and pane size in pixels, and the facade margin kept free of windows. */
const CELL_W = 6;
const CELL_H = 8;
const PANE_W = 3;
const PANE_H = 4;
const MARGIN = 3;
/** Sunlit rim width in pixels. */
const RIM = 2;
/** A crown step: its height and how far it insets on each side, pixels. */
const CROWN_STEP = 4;
const CROWN_INSET = 3;
/** Water tank size and leg height, pixels. */
const TANK_W = 9;
const TANK_H = 8;
const TANK_LEGS = 4;
const MAST_H = 14;
/** Seeds for the different per-tower choices, so they do not move together. */
const SALT_WIDTH = 11;
const SALT_HEIGHT = 23;
const SALT_ROOF = 37;
const SALT_CROWN = 41;
const SALT_WINDOW = 53;
const HALF = 2;

type Pixels = Uint8Array;

function setPixel(px: Pixels, spec: Readonly<SkylineSpec>, x: number, y: number, color: number): void {
  if (x < 0 || y < 0 || x >= spec.width || y >= spec.height) return;
  const i = (y * spec.width + x) * RGBA;
  px[i] = (color >> RED_SHIFT) & BYTE;
  px[i + 1] = (color >> GREEN_SHIFT) & BYTE;
  px[i + 2] = color & BYTE;
  px[i + 3] = OPAQUE;
}

function fillRect(px: Pixels, spec: Readonly<SkylineSpec>, x0: number, y0: number, w: number, h: number, color: number): void {
  for (let y = y0; y < y0 + h; y += 1) for (let x = x0; x < x0 + w; x += 1) setPixel(px, spec, x, y, color);
}

function pick(spec: Readonly<SkylineSpec>, tower: number, salt: number): number {
  return hash2(spec.seed * salt + tower, salt);
}

function windows(px: Pixels, spec: Readonly<SkylineSpec>, x0: number, top: number, w: number, tower: number): void {
  for (let y = top + MARGIN + CROWN_STEP; y + PANE_H < spec.height; y += CELL_H) {
    for (let x = x0 + MARGIN; x + PANE_W <= x0 + w - MARGIN; x += CELL_W) {
      if (hash2(spec.seed * SALT_WINDOW + x, y + tower) < spec.litShare) fillRect(px, spec, x, y, PANE_W, PANE_H, spec.window);
    }
  }
}

function roofPiece(px: Pixels, spec: Readonly<SkylineSpec>, x0: number, top: number, w: number, tower: number): void {
  if (pick(spec, tower, SALT_ROOF) >= spec.roofShare) return;
  const middle = x0 + Math.floor(w / HALF);
  if (pick(spec, tower, SALT_ROOF + 1) < HALF / (HALF + 1)) {
    const left = middle - Math.floor(TANK_W / HALF);
    fillRect(px, spec, left + 1, top - TANK_LEGS, 1, TANK_LEGS, spec.body);
    fillRect(px, spec, left + TANK_W - 2, top - TANK_LEGS, 1, TANK_LEGS, spec.body);
    fillRect(px, spec, left, top - TANK_LEGS - TANK_H, TANK_W, TANK_H, spec.body);
    for (let i = 0; i < TANK_W / HALF; i += 1) fillRect(px, spec, left + i, top - TANK_LEGS - TANK_H - i - 1, TANK_W - i * HALF, 1, spec.body);
  } else {
    fillRect(px, spec, middle, top - MAST_H, 1, MAST_H, spec.body);
  }
}

function tower(px: Pixels, spec: Readonly<SkylineSpec>, x0: number, w: number, index: number): void {
  const share = spec.minHeight + pick(spec, index, SALT_HEIGHT) * (spec.maxHeight - spec.minHeight);
  const top = Math.round(spec.height * (1 - share));
  const stepped = pick(spec, index, SALT_CROWN) < 1 / HALF && w > CROWN_INSET * (HALF + 1) * HALF;
  fillRect(px, spec, x0, top + (stepped ? CROWN_STEP : 0), w, spec.height, spec.body);
  if (stepped) fillRect(px, spec, x0 + CROWN_INSET, top, w - CROWN_INSET * HALF, CROWN_STEP, spec.body);
  fillRect(px, spec, x0, top + (stepped ? CROWN_STEP : 0), RIM, spec.height, spec.rim);
  windows(px, spec, x0, top, w, index);
  roofPiece(px, spec, x0, top, w, index);
}

/** The painted card, row by row from the top, RGBA bytes; transparent where there is only sky. */
export function paintSkyline(spec: Readonly<SkylineSpec>): Uint8Array {
  const px = new Uint8Array(spec.width * spec.height * RGBA);
  let x = 0;
  for (let index = 0; x < spec.width; index += 1) {
    const w = Math.round(spec.minWidth + pick(spec, index, SALT_WIDTH) * (spec.maxWidth - spec.minWidth));
    tower(px, spec, x, Math.min(w, spec.width - x), index);
    x += w;
  }
  return px;
}
