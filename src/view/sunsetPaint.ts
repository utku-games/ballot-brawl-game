/**
 * Paints the Rooftop's sunset sky card as RGBA pixels: a vertical gradient from the art direction's dusk blue at the top
 * to its sunset orange at the horizon, a soft sun glow low on the card and a few long, thin cloud streaks lit from below.
 * It hangs behind the skyline layers, so the towers stand as silhouettes against a painted sunset instead of a flat fill.
 * Pure: integer hashes and arithmetic only, so a spec always paints the same picture and tests can read exact pixels.
 */
import { hash2 } from './floorPatterns';

export interface SunsetSpec {
  width: number;
  height: number;
  seed: number;
  /** Sky colour at the top and at the horizon (bottom row), as 0xRRGGBB. */
  top: number;
  horizon: number;
  /** Sun glow colour, its centre as shares of the card (x across, y down) and its radius as a share of the height. */
  sun: number;
  sunX: number;
  sunY: number;
  sunRadius: number;
  /** Cloud streak colour and how many streaks to paint. */
  cloud: number;
  clouds: number;
}

const RGBA = 4;
const OPAQUE = 255;
const BYTE = 0xff;
const RED_SHIFT = 16;
const GREEN_SHIFT = 8;
/** Clouds sit in this band of the card, as shares of its height from the top. */
const CLOUD_TOP = 0.35;
const CLOUD_BOTTOM = 0.85;
/** Streak length and thickness ranges, as shares of the card width and in pixels. */
const STREAK_MIN = 0.12;
const STREAK_MAX = 0.38;
const STREAK_THICK = 3;
/** Opacity of a cloud streak at its middle. */
const CLOUD_ALPHA = 0.55;
const SALT_X = 13;
const SALT_Y = 29;
const SALT_LEN = 31;

function channel(color: number, shift: number): number {
  return (color >> shift) & BYTE;
}

function mix(a: number, b: number, t: number, shift: number): number {
  return Math.round(channel(a, shift) + (channel(b, shift) - channel(a, shift)) * t);
}

function blend(px: Uint8Array, i: number, color: number, t: number): void {
  px[i] = Math.round(px[i] + (channel(color, RED_SHIFT) - px[i]) * t);
  px[i + 1] = Math.round(px[i + 1] + (channel(color, GREEN_SHIFT) - px[i + 1]) * t);
  px[i + 2] = Math.round(px[i + 2] + (channel(color, 0) - px[i + 2]) * t);
}

function gradient(px: Uint8Array, spec: Readonly<SunsetSpec>): void {
  for (let y = 0; y < spec.height; y += 1) {
    const t = (y / Math.max(1, spec.height - 1)) ** 1.6;
    const r = mix(spec.top, spec.horizon, t, RED_SHIFT);
    const g = mix(spec.top, spec.horizon, t, GREEN_SHIFT);
    const b = mix(spec.top, spec.horizon, t, 0);
    for (let x = 0; x < spec.width; x += 1) {
      const i = (y * spec.width + x) * RGBA;
      px[i] = r;
      px[i + 1] = g;
      px[i + 2] = b;
      px[i + 3] = OPAQUE;
    }
  }
}

function sunGlow(px: Uint8Array, spec: Readonly<SunsetSpec>): void {
  const cx = spec.sunX * spec.width;
  const cy = spec.sunY * spec.height;
  const r = spec.sunRadius * spec.height;
  for (let y = 0; y < spec.height; y += 1) {
    for (let x = 0; x < spec.width; x += 1) {
      const d = Math.hypot(x - cx, y - cy) / r;
      if (d < 1) blend(px, (y * spec.width + x) * RGBA, spec.sun, (1 - d) ** 2);
    }
  }
}

function streaks(px: Uint8Array, spec: Readonly<SunsetSpec>): void {
  for (let s = 0; s < spec.clouds; s += 1) {
    const length = Math.round(spec.width * (STREAK_MIN + hash2(spec.seed + s, SALT_LEN) * (STREAK_MAX - STREAK_MIN)));
    const x0 = Math.floor(hash2(spec.seed + s, SALT_X) * spec.width);
    const y0 = Math.floor(spec.height * (CLOUD_TOP + hash2(spec.seed + s, SALT_Y) * (CLOUD_BOTTOM - CLOUD_TOP)));
    for (let k = 0; k < length; k += 1) {
      const along = Math.sin((Math.PI * k) / length) * CLOUD_ALPHA;
      for (let dy = 0; dy < STREAK_THICK; dy += 1) {
        const x = (x0 + k) % spec.width;
        const y = y0 + dy;
        if (y < spec.height) blend(px, (y * spec.width + x) * RGBA, spec.cloud, along * (1 - dy / STREAK_THICK));
      }
    }
  }
}

/** The painted sunset card, row by row from the top, RGBA bytes; fully opaque. */
export function paintSunset(spec: Readonly<SunsetSpec>): Uint8Array {
  const px = new Uint8Array(spec.width * spec.height * RGBA);
  gradient(px, spec);
  sunGlow(px, spec);
  streaks(px, spec);
  return px;
}
