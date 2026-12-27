/**
 * Paints the Polling Station booths' cloth and signs as RGBA pixels: curtains drawn as toon folds and printed VOTE boards.
 * A curtain is three flat tones per fold with crisp edges between them, a gathered top and a darker scalloped hem, so
 * the cloth reads as drawn drapery rather than a flat coloured panel.
 * A sign is a paper-white board with a dark frame, a bold block-letter VOTE and a ticked ballot box; pure integer maths,
 * so a spec always paints the same picture and tests can read exact pixels.
 */
import { shade } from './hallPaint';

/** A curtain to paint: size in pixels, cloth colour 0xRRGGBB and how many folds span its width. */
export interface CurtainSpec {
  width: number;
  height: number;
  color: number;
  folds: number;
}

/** A sign to paint: size in pixels, the letter colour and the frame colour. */
export interface SignSpec {
  width: number;
  height: number;
  ink: number;
  frame: number;
}

const RGBA = 4;
const OPAQUE = 255;
const BYTE = 0xff;
const RED_SHIFT = 16;
const GREEN_SHIFT = 8;
const HALF = 2;
/** Fold tones: where across a fold (0 to 1) the lit, mid and shade bands sit, and how far each moves the cloth colour. */
const LIT_END = 0.3;
const MID_END = 0.7;
export const LIT_SHADE = 0.28;
export const DARK_SHADE = -0.38;
/** The gathered top and the hem: their heights as shares of the curtain, how dark, and the scallop count per fold. */
const GATHER_SHARE = 0.06;
const HEM_SHARE = 0.1;
const HEM_DARK = -0.5;
const SCALLOP_DEPTH_SHARE = 0.03;
/** Sign layout: frame width, the paper colour, and the block letters' cell size and spacing, pixels. */
const SIGN_FRAME_PX = 2;
export const SIGN_PAPER = 0xf4ecd8;
const LETTER_ROWS = 7;
const LETTER_GAP = 1;
/** Block letters, five columns by seven rows, one string per row, '#' for ink. */
const LETTERS: Readonly<Record<string, readonly string[]>> = {
  V: ['#...#', '#...#', '#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
};
const WORD = 'VOTE';
/** The ballot box icon: a square with a tick, beside the word. */
const TICK_BOX = ['#######', '#.....#', '#....##', '##..#.#', '#.##..#', '#..#..#', '#######'];

function put(px: Uint8Array, width: number, x: number, y: number, color: number): void {
  const i = (y * width + x) * RGBA;
  px[i] = (color >> RED_SHIFT) & BYTE;
  px[i + 1] = (color >> GREEN_SHIFT) & BYTE;
  px[i + 2] = color & BYTE;
  px[i + 3] = OPAQUE;
}

/** The tone of a cloth column: lit, mid or shade band of its fold. */
export function foldShade(x: number, width: number, folds: number): number {
  const t = ((x / width) * folds) % 1;
  if (t < LIT_END) return LIT_SHADE;
  return t < MID_END ? 0 : DARK_SHADE;
}

/** A curtain: toon-banded folds, a darker gathered strip along the top and a scalloped dark hem. */
export function paintCurtain(spec: Readonly<CurtainSpec>): Uint8Array {
  const px = new Uint8Array(spec.width * spec.height * RGBA);
  const gather = Math.max(1, Math.round(spec.height * GATHER_SHARE));
  const hemTop = spec.height * (1 - HEM_SHARE);
  const scallop = spec.height * SCALLOP_DEPTH_SHARE;
  const foldPx = spec.width / spec.folds;
  for (let y = 0; y < spec.height; y += 1) {
    for (let x = 0; x < spec.width; x += 1) {
      const t = (x % foldPx) / foldPx;
      const hemEdge = hemTop + scallop * Math.sin(t * Math.PI);
      const tone = y < gather ? DARK_SHADE : y >= hemEdge ? HEM_DARK : foldShade(x, spec.width, spec.folds);
      put(px, spec.width, x, y, shade(spec.color, tone));
    }
  }
  return px;
}

function glyph(px: Uint8Array, spec: Readonly<SignSpec>, rows: readonly string[], x0: number, y0: number, cell: number): void {
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c += 1) {
      if (row[c] !== '#') continue;
      for (let dy = 0; dy < cell; dy += 1) for (let dx = 0; dx < cell; dx += 1) put(px, spec.width, x0 + c * cell + dx, y0 + r * cell + dy, spec.ink);
    }
  });
}

/** A VOTE sign: paper board, dark frame, the word in block letters and a ticked ballot box to its left, centred. */
export function paintVoteSign(spec: Readonly<SignSpec>): Uint8Array {
  const px = new Uint8Array(spec.width * spec.height * RGBA);
  for (let y = 0; y < spec.height; y += 1) {
    for (let x = 0; x < spec.width; x += 1) {
      const edge = x < SIGN_FRAME_PX || y < SIGN_FRAME_PX || x >= spec.width - SIGN_FRAME_PX || y >= spec.height - SIGN_FRAME_PX;
      put(px, spec.width, x, y, edge ? spec.frame : SIGN_PAPER);
    }
  }
  const cell = Math.max(1, Math.floor((spec.height - SIGN_FRAME_PX * HALF * HALF) / LETTER_ROWS));
  const glyphs = [TICK_BOX, ...WORD.split('').map((ch) => LETTERS[ch])];
  const widths = glyphs.map((g) => g[0].length * cell);
  const total = widths.reduce((a, b) => a + b, 0) + (glyphs.length - 1) * LETTER_GAP * cell * HALF;
  let x = Math.floor((spec.width - total) / HALF);
  const y = Math.floor((spec.height - LETTER_ROWS * cell) / HALF);
  glyphs.forEach((g, i) => {
    glyph(px, spec, g, x, y, cell);
    x += widths[i] + LETTER_GAP * cell * HALF;
  });
  return px;
}
