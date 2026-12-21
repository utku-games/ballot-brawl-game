/**
 * The pinned page clock of the review captures: Date.now() reads a fixed instant that advances once a minute, and Math.random is seeded.
 * The game seeds CPU teammates and AI choices from Date.now() at start-up, so pinning both makes every run pick the same fights.
 * The functions are pure factories; scripts/review/reviewPage.ts installs them on the page before any game code loads.
 */

export interface FixedClock {
  /** The instant Date.now() starts at, in milliseconds since 1970. */
  readonly epochMs: number;
  /** Date.now() moves on in steps of this many milliseconds. */
  readonly stepMs: number;
  readonly randomSeed: number;
}

/** The same clock as the captures before utku-review (2026-12-15), so new shots match the old ones. */
export const FIXED_CLOCK: Readonly<FixedClock> = { epochMs: 1797292800000, stepMs: 60000, randomSeed: 20261215 };

const UINT32_RANGE = 4294967296;
const MULBERRY_STEP = 0x6d2b79f5;

/** A mulberry32 generator: the same seed gives the same numbers in [0, 1). */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + MULBERRY_STEP) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE;
  };
}

/** A Date.now() replacement: `clock.epochMs` plus whole steps of the real time since the page started (`elapsedMs`). */
export function pinnedNow(clock: Readonly<FixedClock>, elapsedMs: () => number): () => number {
  return () => clock.epochMs + Math.floor(elapsedMs() / clock.stepMs) * clock.stepMs;
}
