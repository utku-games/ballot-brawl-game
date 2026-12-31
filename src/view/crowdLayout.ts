/**
 * Lays out a seated crowd along rows of benches: one seat every `spacing` meters, skipping gaps such as the Speaker's chair, with a clothing colour from the stage's palette, a skin tone and a slight lean per member.
 * Choices come from a stable hash of the seat, so the same arena always seats the same crowd and tests can check exact results.
 * Standing onlookers for arenas without benches come from standingCrowd. Pure: returns plain seat data; crowdView.ts
 * turns it into instanced meshes.
 */
import { hash2 } from './floorPatterns';
import { CASUAL_COLORS, spectatorLook, type SpectatorLook } from './spectatorLooks';

/** One bench row: the height of its seat surface and its depth position. */
export interface BenchRow {
  top: number;
  z: number;
}

/** A stretch of a row left empty (for example where a chair stands), from x0 to x1. */
export interface SeatGap {
  row: number;
  x0: number;
  x1: number;
}

export interface Seat {
  x: number;
  y: number;
  z: number;
  suit: number;
  skin: number;
  /** Small sideways lean in radians, so the crowd does not look drilled. */
  lean: number;
  /** True for onlookers standing on the floor at y; false for people sitting on a bench top at y. */
  standing: boolean;
  look: SpectatorLook;
}

/** A row of standing onlookers: from x0 to x1 at depth z on a floor at height y, one every `spacing` meters, some gaps. */
export interface StandingRow {
  x0: number;
  x1: number;
  y: number;
  z: number;
  spacing: number;
  /** Seed so different rows pick different people. */
  seed: number;
}

/** Standing onlookers along each row, in casual colours, with the same patchy gaps and jitter as the benches. */
export function standingCrowd(rows: readonly StandingRow[]): Seat[] {
  const seats: Seat[] = [];
  for (const row of rows) {
    const count = Math.floor((row.x1 - row.x0) / row.spacing) + 1;
    let previous = -Infinity;
    for (let i = 0; i < count; i += 1) {
      const id = row.seed * STANDING_SEED_STRIDE + i;
      if (hash2(id, STREAM_EMPTY) < EMPTY_SHARE) continue;
      const x = spacedX(row.x0 + i * row.spacing + (hash2(id, STREAM_JITTER) - CENTER) * row.spacing * JITTER, previous, row.spacing);
      previous = x;
      seats.push({
        x,
        y: row.y,
        z: row.z + (hash2(id, STREAM_DEPTH) - CENTER) * row.spacing * JITTER,
        suit: pick(CASUAL_COLORS, hash2(id, STREAM_SUIT)),
        skin: pick(SKIN_TONES, hash2(id, STREAM_SKIN)),
        lean: (hash2(id, STREAM_LEAN) - CENTER) * TWICE * MAX_LEAN,
        standing: true,
        look: spectatorLook(id),
      });
    }
  }
  return seats;
}

/** Politicians' suits for the Chamber benches: navy, burgundy, forest and plum, with camel, slate, light grey, tan and cream. */
export const SUIT_COLORS: readonly number[] = [
  0x22365e, 0x6a2433, 0x24503a, 0x33363e, 0x9a7448, 0x3a5288, 0x5a3e5a, 0x4a5a6e, 0x8e939c, 0xa8885a, 0x5c6068, 0xcfc4a8,
];
/** Election-day voters for the Polling Station stand: everyday jackets and tops (denim, navy, charcoal, camel, olive,
 * wine, cream, rust and slate), with only a hint of the hall's red and blue, so the crowd reads as real people and never
 * competes with the fighters' bright shirts. */
export const VOTER_COLORS: readonly number[] = [0x8a4a44, 0x3e5478, 0x9a7e4e, 0x4e5e48, 0x6a4048, 0xd6ccb8, 0x3a3c42, 0x4e6a7a, 0x8e5e40];
export const SKIN_TONES: readonly number[] = [0xf1c7a6, 0xe0a87e, 0xc68a5e, 0x9a6440, 0x6e452a, 0xf6d5bd];
/** Share of seats left empty, so the benches read as a real, slightly patchy sitting. */
export const EMPTY_SHARE = 0.15;
/** Largest sideways lean, radians. */
export const MAX_LEAN = 0.12;
/** Largest offset along the bench from the even seat spacing, as a share of the spacing. */
const JITTER = 0.14;
/** Closest two neighbours on a row may sit, as a share of the spacing: jitter never lets shoulders and heads merge. */
export const MIN_GAP_SHARE = 0.9;
const CENTER = 0.5;
const TWICE = 2;
/** Separate hash streams for each choice, so suit, skin and lean do not move together. */
const STREAM_EMPTY = 11;
const STREAM_SUIT = 23;
const STREAM_SKIN = 37;
const STREAM_LEAN = 53;
const STREAM_JITTER = 71;
const STREAM_DEPTH = 79;
/** Ids of standing rows start this far apart, so they never share people with the benches or each other. */
const STANDING_SEED_STRIDE = 1000;

/** `x` moved right, if needed, to stay at least MIN_GAP_SHARE of `spacing` from the previous person on the row. */
export function spacedX(x: number, previous: number, spacing: number): number {
  return Math.max(x, previous + spacing * MIN_GAP_SHARE);
}

function pick<T>(list: readonly T[], value: number): T {
  return list[Math.min(list.length - 1, Math.floor(value * list.length))] as T;
}

/** Seats along every row from -halfWidth to halfWidth, outside the gaps, dressed from `palette` (0xRRGGBB). */
export function seatsOnBenches(rows: readonly BenchRow[], halfWidth: number, spacing: number, gaps: readonly SeatGap[], palette: readonly number[]): Seat[] {
  const seats: Seat[] = [];
  const count = Math.floor((halfWidth * TWICE) / spacing) + 1;
  rows.forEach((row, r) => {
    let previous = -Infinity;
    for (let i = 0; i < count; i += 1) {
      const id = r * count + i;
      if (hash2(id, STREAM_EMPTY) < EMPTY_SHARE) continue;
      const x = spacedX(-halfWidth + i * spacing + (hash2(id, STREAM_JITTER) - CENTER) * spacing * JITTER, previous, spacing);
      if (gaps.some((g) => g.row === r && x >= g.x0 && x <= g.x1)) continue;
      previous = x;
      seats.push({
        x,
        y: row.top,
        z: row.z,
        suit: pick(palette, hash2(id, STREAM_SUIT)),
        skin: pick(SKIN_TONES, hash2(id, STREAM_SKIN)),
        lean: (hash2(id, STREAM_LEAN) - CENTER) * TWICE * MAX_LEAN,
        standing: false,
        look: spectatorLook(id),
      });
    }
  });
  return seats;
}
