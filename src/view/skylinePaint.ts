/**
 * Paints a city skyline card as RGBA pixels: a row of towers, each its own tone between the body and rim colours, with
 * windows lit at varied brightness (some towers mostly dark), stepped, spired or domed crowns, rooftop water tanks and
 * masts, a warm rim on the side facing the sunset and a lift toward the rim colour at the base where the city meets
 * the haze; the sky above is left transparent.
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
/** Sunlit rim width in pixels: wide enough to read on the near layer at play distance. */
const RIM = 5;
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
const SALT_WINDOW = 53;
const SALT_TONE = 61;
const SALT_SHAPE = 67;
const HALF = 2;
/** Strongest pull of a tower's tone toward the rim colour, and the haze lift reached at the card's bottom edge. */
const TONE_SPREAD = 0.35;
const BASE_HAZE = 0.45;
/** Share of the card, from the bottom, over which the haze lift fades in. */
const HAZE_BAND = 0.35;
/** Crowns: below this pick a tower is stepped, below the next a spire, below the next a dome, else flat. */
const STEPPED_SHARE = 0.4;
const SPIRE_SHARE = 0.6;
const DOME_SHARE = 0.75;
/** A spire's height as a share of the tower's width. */
const SPIRE_RISE = 0.9;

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

/** Mixes two 0xRRGGBB colours, t = 0 gives a. */
function mix(a: number, b: number, t: number): number {
  const channel = (shift: number): number => {
    const ca = (a >> shift) & BYTE;
    const cb = (b >> shift) & BYTE;
    return Math.round(ca + (cb - ca) * t) << shift;
  };
  return channel(RED_SHIFT) | channel(GREEN_SHIFT) | channel(0);
}

/** A tower's body, lifted toward the rim colour near the card's bottom edge (the haze at street level). */
function bodyRows(px: Pixels, spec: Readonly<SkylineSpec>, x0: number, top: number, w: number, tone: number): void {
  const bandTop = spec.height * (1 - HAZE_BAND);
  for (let y = Math.max(0, top); y < spec.height; y += 1) {
    const haze = y <= bandTop ? 0 : ((y - bandTop) / (spec.height - bandTop)) * BASE_HAZE;
    fillRect(px, spec, x0, y, w, 1, mix(tone, spec.rim, haze));
  }
}

function crown(px: Pixels, spec: Readonly<SkylineSpec>, x0: number, top: number, w: number, kind: number, tone: number): void {
  const middle = x0 + w / HALF;
  if (kind < SPIRE_SHARE) {
    const rise = Math.round(w * SPIRE_RISE);
    for (let i = 0; i < rise; i += 1) {
      const half = Math.max(1, Math.round((w / HALF) * (1 - i / rise)));
      fillRect(px, spec, Math.round(middle - half), top - i - 1, half * HALF, 1, tone);
    }
    return;
  }
  const radius = Math.floor(w / HALF) - 1;
  for (let i = 0; i < radius; i += 1) {
    const half = Math.round(Math.sqrt(radius * radius - i * i));
    fillRect(px, spec, Math.round(middle - half), top - i - 1, half * HALF, 1, tone);
  }
}

function pick(spec: Readonly<SkylineSpec>, tower: number, salt: number): number {
  return hash2(spec.seed * salt + tower, salt);
}

/** Each tower lights between this share and the next of the spec's lit share, so some towers stand dark and some blaze. */
const TOWER_LIT_MIN = 0.25;
const TOWER_LIT_SPAN = 1.5;
/** A lit pane dims toward the tower body by up to this share, so windows vary from bright to a faint glow. */
const PANE_DIM = 0.6;
const SALT_DIM = 71;
const SALT_TOWER_LIT = 79;

/** The share of panes a tower lights: the spec's share scaled per tower, from mostly dark to brighter than average. */
export function towerLitShare(spec: Readonly<SkylineSpec>, tower: number): number {
  return spec.litShare * (TOWER_LIT_MIN + pick(spec, tower, SALT_TOWER_LIT) * TOWER_LIT_SPAN);
}

function windows(px: Pixels, spec: Readonly<SkylineSpec>, x0: number, top: number, w: number, tower: number): void {
  const share = towerLitShare(spec, tower);
  for (let y = top + MARGIN + CROWN_STEP; y + PANE_H < spec.height; y += CELL_H) {
    for (let x = x0 + MARGIN; x + PANE_W <= x0 + w - MARGIN; x += CELL_W) {
      if (hash2(spec.seed * SALT_WINDOW + x, y + tower) >= share) continue;
      const dim = hash2(spec.seed * SALT_DIM + x, y + tower) * PANE_DIM;
      fillRect(px, spec, x, y, PANE_W, PANE_H, mix(spec.window, spec.body, dim));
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
  const tone = mix(spec.body, spec.rim, pick(spec, index, SALT_TONE) * TONE_SPREAD);
  const shape = pick(spec, index, SALT_SHAPE);
  const stepped = shape < STEPPED_SHARE && w > CROWN_INSET * (HALF + 1) * HALF;
  bodyRows(px, spec, x0, top + (stepped ? CROWN_STEP : 0), w, tone);
  if (stepped) fillRect(px, spec, x0 + CROWN_INSET, top, w - CROWN_INSET * HALF, CROWN_STEP, tone);
  else if (shape < DOME_SHARE && shape >= STEPPED_SHARE) crown(px, spec, x0, top, w, shape, tone);
  fillRect(px, spec, x0, top + (stepped ? CROWN_STEP : 0), RIM, spec.height, spec.rim);
  windows(px, spec, x0, top, w, index);
  if (shape >= DOME_SHARE) roofPiece(px, spec, x0, top, w, index);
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
