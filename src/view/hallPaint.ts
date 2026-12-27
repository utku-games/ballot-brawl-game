/**
 * Paints the Polling Station's flat props as RGBA pixels: the booth panels as painted plywood with grain, a darker
 * frame, scuffed wear along the bottom and a paper notice pinned near the top, and the tally board as a chalkboard
 * with chalk smudges, tally marks and a wooden frame.
 * These give the booths and the board the same painted surface read as the store's props instead of flat colour.
 * Pure: integer hashes only, so a spec always paints the same picture and tests can read exact pixels.
 */
import { hash2 } from './floorPatterns';

/** One picture to paint; colours are 0xRRGGBB and sizes are pixels. */
export interface PanelSpec {
  width: number;
  height: number;
  seed: number;
  /** The panel's base colour and the colour of its frame. */
  base: number;
  frame: number;
}

const RGBA = 4;
const OPAQUE = 255;
const BYTE = 0xff;
const RED_SHIFT = 16;
const GREEN_SHIFT = 8;
const HALF = 2;
/** Frame width round every picture, pixels. */
export const FRAME_PX = 2;
/** Booth panels get a second, inner frame ring and a light bevel line inside it, so the plywood reads as drawn joinery. */
const BOOTH_FRAME_RINGS = 2;
const BEVEL_LIGHT = 0.45;
/** Grain: how much a streak can lighten or darken the base, and how many rows one streak runs. */
const GRAIN_SHADE = 0.12;
const GRAIN_RUN = 6;
/** Wear: the bottom share of a booth panel that gets scuffs, and the share of pixels there that are scuffed. */
const WEAR_BAND = 0.25;
const WEAR_SHARE = 0.18;
const WEAR_LIGHT = 0.3;
/** The paper notice: its colour, its size as shares of the panel, its top as a share, and its printed lines. */
export const PAPER = 0xefe6cf;
const INK = 0x6a6458;
const NOTICE_W = 0.55;
const NOTICE_H = 0.3;
const NOTICE_TOP = 0.14;
const NOTICE_LINES = 3;
const LINE_GAP = 3;
const LINE_INSET = 3;
/** Chalk: smudge share and strength, the tally marks' colour, height, spacing and how many in a group. */
const CHALK = 0xd8dccf;
const SMUDGE_SHARE = 0.08;
const SMUDGE_LIGHT = 0.18;
const TALLY_H = 5;
const TALLY_GAP = 2;
const TALLY_GROUP = 5;
const GROUP_GAP = 4;
const TALLY_BOTTOM = 4;
/** Seed salts so grain, wear and smudges do not follow one another. */
const SALT_GRAIN = 31;
const SALT_WEAR = 47;
const SALT_SMUDGE = 59;

function channel(color: number, shift: number): number {
  return (color >> shift) & BYTE;
}

/** The colour moved toward white (amount > 0) or black (amount < 0) by |amount|, 0 to 1. */
export function shade(color: number, amount: number): number {
  const move = (c: number): number => Math.round(amount >= 0 ? c + (BYTE - c) * amount : c * (1 + amount));
  return (move(channel(color, RED_SHIFT)) << RED_SHIFT) | (move(channel(color, GREEN_SHIFT)) << GREEN_SHIFT) | move(channel(color, 0));
}

function put(px: Uint8Array, width: number, x: number, y: number, color: number): void {
  const i = (y * width + x) * RGBA;
  px[i] = channel(color, RED_SHIFT);
  px[i + 1] = channel(color, GREEN_SHIFT);
  px[i + 2] = channel(color, 0);
  px[i + 3] = OPAQUE;
}

function rect(px: Uint8Array, spec: Readonly<PanelSpec>, x0: number, y0: number, w: number, h: number, color: number): void {
  for (let y = Math.max(0, y0); y < Math.min(spec.height, y0 + h); y += 1) {
    for (let x = Math.max(0, x0); x < Math.min(spec.width, x0 + w); x += 1) put(px, spec.width, x, y, color);
  }
}

function frame(px: Uint8Array, spec: Readonly<PanelSpec>): void {
  rect(px, spec, 0, 0, spec.width, FRAME_PX, spec.frame);
  rect(px, spec, 0, spec.height - FRAME_PX, spec.width, FRAME_PX, spec.frame);
  rect(px, spec, 0, 0, FRAME_PX, spec.height, spec.frame);
  rect(px, spec, spec.width - FRAME_PX, 0, FRAME_PX, spec.height, spec.frame);
}

function boothFrame(px: Uint8Array, spec: Readonly<PanelSpec>): void {
  const inset = FRAME_PX * BOOTH_FRAME_RINGS;
  const ring = (d: number, w: number, color: number): void => {
    rect(px, spec, d, d, spec.width - d * HALF, w, color);
    rect(px, spec, d, spec.height - d - w, spec.width - d * HALF, w, color);
    rect(px, spec, d, d, w, spec.height - d * HALF, color);
    rect(px, spec, spec.width - d - w, d, w, spec.height - d * HALF, color);
  };
  ring(0, inset, spec.frame);
  ring(inset, 1, shade(spec.base, BEVEL_LIGHT));
}

function notice(px: Uint8Array, spec: Readonly<PanelSpec>): void {
  const w = Math.round(spec.width * NOTICE_W);
  const h = Math.round(spec.height * NOTICE_H);
  const x0 = Math.round((spec.width - w) / HALF);
  const y0 = Math.round(spec.height * NOTICE_TOP);
  rect(px, spec, x0, y0, w, h, PAPER);
  for (let l = 0; l < NOTICE_LINES; l += 1) rect(px, spec, x0 + LINE_INSET, y0 + LINE_INSET + l * LINE_GAP, w - LINE_INSET * HALF, 1, INK);
}

/** A booth panel: grained plywood, scuffed along the bottom, a paper notice near the top and a thick drawn frame with a light bevel. */
export function paintBoothPanel(spec: Readonly<PanelSpec>): Uint8Array {
  const px = new Uint8Array(spec.width * spec.height * RGBA);
  const wearTop = spec.height * (1 - WEAR_BAND);
  for (let y = 0; y < spec.height; y += 1) {
    for (let x = 0; x < spec.width; x += 1) {
      const grain = (hash2(spec.seed * SALT_GRAIN + x, Math.floor(y / GRAIN_RUN)) - 1 / HALF) * HALF * GRAIN_SHADE;
      const worn = y >= wearTop && hash2(spec.seed * SALT_WEAR + x, y) < WEAR_SHARE;
      put(px, spec.width, x, y, shade(spec.base, worn ? WEAR_LIGHT : grain));
    }
  }
  notice(px, spec);
  boothFrame(px, spec);
  return px;
}

function tallyMarks(px: Uint8Array, spec: Readonly<PanelSpec>): void {
  const y0 = spec.height - FRAME_PX - TALLY_BOTTOM - TALLY_H;
  let x = FRAME_PX + GROUP_GAP;
  for (let i = 0; x < spec.width - FRAME_PX - GROUP_GAP; i += 1) {
    rect(px, spec, x, y0, 1, TALLY_H, CHALK);
    x += (i + 1) % TALLY_GROUP === 0 ? GROUP_GAP + TALLY_GAP : TALLY_GAP;
  }
}

/** The tally board: a chalkboard with smudges, a row of chalk tally marks along the bottom and a wooden frame. */
export function paintTallyBoard(spec: Readonly<PanelSpec>): Uint8Array {
  const px = new Uint8Array(spec.width * spec.height * RGBA);
  for (let y = 0; y < spec.height; y += 1) {
    for (let x = 0; x < spec.width; x += 1) {
      const smudged = hash2(spec.seed * SALT_SMUDGE + x, y) < SMUDGE_SHARE;
      put(px, spec.width, x, y, smudged ? shade(spec.base, SMUDGE_LIGHT) : spec.base);
    }
  }
  tallyMarks(px, spec);
  frame(px, spec);
  return px;
}
