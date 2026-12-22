/**
 * Paints the Grand Gallery's pictures as RGBA pixels: small landscapes in the manner of old oil paintings, a graded sky,
 * a glowing sun or moon, two or three rolling hill bands that darken toward the viewer and a varnish vignette.
 * Each seed picks its own palette and hills, so a row of frames reads as a hung collection, not one picture repeated.
 * Pure: integer hashes and arithmetic only, so a seed always paints the same picture and tests can read exact pixels.
 */
import { hash2 } from './floorPatterns';

/** Width and height of one painting, pixels. */
export const PAINTING_W = 96;
export const PAINTING_H = 72;

interface Palette {
  skyTop: number;
  skyLow: number;
  sun: number;
  hills: readonly number[];
}

/** Old-master palettes: dusk, a pale morning, a stormy sea and a golden field. */
const PALETTES: readonly Palette[] = [
  { skyTop: 0x2a3a5a, skyLow: 0xd89a5a, sun: 0xffe0a0, hills: [0x6a5a48, 0x4a3e30, 0x2a2218] },
  { skyTop: 0x7a9ab8, skyLow: 0xe8dcc0, sun: 0xfff4d8, hills: [0x7a8a5a, 0x56663e, 0x34401f] },
  { skyTop: 0x3a4a52, skyLow: 0x8a9a98, sun: 0xd8e0d8, hills: [0x3e5a62, 0x2a4048, 0x182a30] },
  { skyTop: 0x5a6a8a, skyLow: 0xf0c878, sun: 0xfff0b8, hills: [0xb8902e, 0x8a6a22, 0x4e3a14] },
];

const RGBA = 4;
const OPAQUE = 255;
const BYTE = 0xff;
const RED_SHIFT = 16;
const GREEN_SHIFT = 8;
/** Sun radius as a share of the height, and the strength of the darkened corners. */
const SUN_RADIUS = 0.11;
const VIGNETTE = 0.45;
const SALT_PALETTE = 3;
const SALT_SUN = 7;
const SALT_HILL = 11;
const SALT_WAVE = 13;

function channel(color: number, shift: number): number {
  return (color >> shift) & BYTE;
}

function put(px: Uint8Array, x: number, y: number, color: number, shade: number): void {
  const i = (y * PAINTING_W + x) * RGBA;
  px[i] = Math.round(channel(color, RED_SHIFT) * shade);
  px[i + 1] = Math.round(channel(color, GREEN_SHIFT) * shade);
  px[i + 2] = Math.round(channel(color, 0) * shade);
  px[i + 3] = OPAQUE;
}

function mixColor(a: number, b: number, t: number): number {
  const m = (shift: number): number => Math.round(channel(a, shift) + (channel(b, shift) - channel(a, shift)) * t);
  return (m(RED_SHIFT) << RED_SHIFT) | (m(GREEN_SHIFT) << GREEN_SHIFT) | m(0);
}

/** Height of hill band `band` at column x, as a share of the picture height from the top. */
function hillLine(seed: number, band: number, x: number): number {
  const base = 0.5 + band * 0.14 + hash2(seed + band, SALT_HILL) * 0.08;
  const freq = 2 + hash2(seed + band, SALT_WAVE) * 3;
  return base + Math.sin((x / PAINTING_W) * Math.PI * freq + band) * 0.05;
}

/** The colour of one pixel before the vignette. */
function colorAt(seed: number, palette: Readonly<Palette>, x: number, y: number): number {
  const v = y / PAINTING_H;
  for (let band = palette.hills.length - 1; band >= 0; band -= 1) {
    if (v >= hillLine(seed, band, x)) return palette.hills[band];
  }
  const sunX = 0.25 + hash2(seed, SALT_SUN) * 0.5;
  const d = Math.hypot(x / PAINTING_H - sunX * (PAINTING_W / PAINTING_H), v - 0.35) / SUN_RADIUS;
  const sky = mixColor(palette.skyTop, palette.skyLow, v / 0.6);
  return d < 1 ? palette.sun : mixColor(sky, palette.sun, Math.max(0, 0.5 - d * 0.2));
}

/** One painting for a seed, row by row from the top, RGBA bytes; fully opaque. */
export function paintPainting(seed: number): Uint8Array {
  const palette = PALETTES[Math.floor(hash2(seed, SALT_PALETTE) * PALETTES.length) % PALETTES.length];
  const px = new Uint8Array(PAINTING_W * PAINTING_H * RGBA);
  for (let y = 0; y < PAINTING_H; y += 1) {
    for (let x = 0; x < PAINTING_W; x += 1) {
      const dx = x / PAINTING_W - 0.5;
      const dy = y / PAINTING_H - 0.5;
      put(px, x, y, colorAt(seed, palette, x, y), 1 - VIGNETTE * (dx * dx + dy * dy) * 2);
    }
  }
  return px;
}
