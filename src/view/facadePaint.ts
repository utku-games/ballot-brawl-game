/**
 * Paints a building facade as RGBA pixels for the Rooftop's terrace and neighbouring buildings: a wall in its body colour
 * with darker floor bands and pilaster lines, a grid of framed windows of which a share are lit warm, and a glow layer
 * that holds only the lit panes.
 * The glow layer lets a material make the windows shine without lighting the whole wall.
 * Pure: integer hashes only, so a spec always paints the same pair of pictures and tests can read exact pixels.
 */
import { hash2 } from './floorPatterns';

/** One facade to paint; colours are 0xRRGGBB and sizes are pixels. */
export interface FacadeSpec {
  width: number;
  height: number;
  seed: number;
  /** Wall colour, and the darker colour of floor bands, pilasters and window frames. */
  body: number;
  line: number;
  /** Lit and unlit pane colours, and the share of panes that are lit (0 to 1). */
  lit: number;
  unlit: number;
  litShare: number;
  /** One window cell (pane plus wall round it) and the pane inside it. */
  cellW: number;
  cellH: number;
  paneW: number;
  paneH: number;
  /** A pilaster line every this many cells; 0 draws none. */
  pilasterEvery: number;
}

/** The painted wall and its glow layer, both width x height RGBA, rows from the top. */
export interface FacadePixels {
  color: Uint8Array;
  glow: Uint8Array;
}

const RGBA = 4;
const OPAQUE = 255;
const BYTE = 0xff;
const RED_SHIFT = 16;
const GREEN_SHIFT = 8;
/** Floor band height and pilaster width, pixels. */
const BAND = 2;
const PILASTER = 2;
/** Frame round each pane, pixels. */
const FRAME = 1;
/** Seed salt for the lit choice, so it does not follow other per-cell picks. */
const SALT_LIT = 71;
const HALF = 2;

function put(px: Uint8Array, width: number, x: number, y: number, color: number): void {
  const i = (y * width + x) * RGBA;
  px[i] = (color >> RED_SHIFT) & BYTE;
  px[i + 1] = (color >> GREEN_SHIFT) & BYTE;
  px[i + 2] = color & BYTE;
  px[i + 3] = OPAQUE;
}

function rect(px: Uint8Array, spec: Readonly<FacadeSpec>, x0: number, y0: number, w: number, h: number, color: number): void {
  for (let y = Math.max(0, y0); y < Math.min(spec.height, y0 + h); y += 1) {
    for (let x = Math.max(0, x0); x < Math.min(spec.width, x0 + w); x += 1) put(px, spec.width, x, y, color);
  }
}

/** True when the window in cell (cx, cy) is lit. */
export function windowLit(spec: Readonly<FacadeSpec>, cx: number, cy: number): boolean {
  return hash2(spec.seed * SALT_LIT + cx, cy) < spec.litShare;
}

function paintWindows(out: FacadePixels, spec: Readonly<FacadeSpec>): void {
  const cols = Math.floor(spec.width / spec.cellW);
  const rows = Math.floor(spec.height / spec.cellH);
  const padX = Math.floor((spec.cellW - spec.paneW) / HALF);
  const padY = Math.floor((spec.cellH - spec.paneH) / HALF);
  for (let cy = 0; cy < rows; cy += 1) {
    for (let cx = 0; cx < cols; cx += 1) {
      const x = cx * spec.cellW + padX;
      const y = cy * spec.cellH + padY;
      const lit = windowLit(spec, cx, cy);
      rect(out.color, spec, x - FRAME, y - FRAME, spec.paneW + FRAME * HALF, spec.paneH + FRAME * HALF, spec.line);
      rect(out.color, spec, x, y, spec.paneW, spec.paneH, lit ? spec.lit : spec.unlit);
      if (lit) rect(out.glow, spec, x, y, spec.paneW, spec.paneH, spec.lit);
    }
  }
}

function paintStructure(px: Uint8Array, spec: Readonly<FacadeSpec>): void {
  for (let y = 0; y < spec.height; y += spec.cellH) rect(px, spec, 0, y, spec.width, BAND, spec.line);
  if (spec.pilasterEvery <= 0) return;
  const step = spec.cellW * spec.pilasterEvery;
  for (let x = 0; x < spec.width; x += step) rect(px, spec, x, 0, PILASTER, spec.height, spec.line);
}

/** Paints the facade: wall, floor bands, pilasters and framed windows, plus the glow layer of the lit panes. */
export function paintFacade(spec: Readonly<FacadeSpec>): FacadePixels {
  const size = spec.width * spec.height * RGBA;
  const out: FacadePixels = { color: new Uint8Array(size), glow: new Uint8Array(size) };
  rect(out.color, spec, 0, 0, spec.width, spec.height, spec.body);
  rect(out.glow, spec, 0, 0, spec.width, spec.height, 0);
  paintStructure(out.color, spec);
  paintWindows(out, spec);
  return out;
}
