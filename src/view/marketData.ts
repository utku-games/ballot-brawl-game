/**
 * Deterministic fake market content for The Trading Floor's set dressing: ticker entries, candlestick series and the
 * positions of paper slips drifting down over the floor.
 * Every value comes from the stable hash2 of floorPatterns.ts, so the same seed always gives the same board and two
 * players see the same room; nothing here touches the fight simulation.
 * The module is pure (numbers in, numbers out); marketTextures.ts draws the results and tradingFloorSet.ts places them.
 */
import { hash2 } from './floorPatterns';

/** The parody symbols on the boards and the ticker. */
export const TICKER_SYMBOLS: readonly string[] = [
  'BRWL', 'VOTE', 'TAXX', 'GOAT', 'OINK', 'MOON', 'BULL', 'BEAR', 'SPIN', 'POLL', 'GAFF', 'MEME',
];
/** Largest daily move shown on the ticker, in percent. */
export const MAX_CHANGE_PERCENT = 9.9;
/** Ticker changes are shown with one decimal. */
const CHANGE_STEPS = 10;
/** Start price of every candlestick series. */
export const CHART_START = 100;
/** Largest move of one candle as a fraction of its open price, and of a wick beyond the body. */
const CANDLE_MOVE = 0.06;
const WICK_MOVE = 0.03;
/** A small upward drift, so the board's chart reads as a rally. */
const CANDLE_DRIFT = 0.15;
const CENTER = 0.5;
const HALF = 2;
const FULL_TURN = Math.PI * 2;
/** Hash streams, so the different values drawn from one index do not repeat each other. */
const STREAM_CHANGE = 11;
const STREAM_BODY = 23;
const STREAM_HIGH = 37;
const STREAM_LOW = 41;
const STREAM_SLIP_X = 53;
const STREAM_SLIP_Z = 59;
const STREAM_SLIP_PHASE = 61;
const STREAM_SLIP_SPIN = 67;

/** One ticker entry: a symbol and its move in percent (positive up). */
export interface TickerEntry {
  readonly symbol: string;
  readonly changePercent: number;
}

/** One candle of a price chart. */
export interface Candle {
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
}

/** The box paper slips fall through, in meters, and how they fall. */
export interface SlipVolume {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  /** Height a slip starts at, and the floor height it reaches before starting again. */
  readonly top: number;
  readonly floor: number;
  /** Fall speed in meters per second, and the sideways sway's amplitude (meters) and rate (radians per second). */
  readonly fallSpeed: number;
  readonly sway: number;
  readonly swayRate: number;
}

/** Where one paper slip is at a moment, and its turn around the vertical axis (radians). */
export interface SlipPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly spin: number;
}

/** The ticker's entries for seed: every symbol once, in order, with a move between -MAX and +MAX percent. */
export function tickerEntries(seed: number): TickerEntry[] {
  return TICKER_SYMBOLS.map((symbol, i) => {
    const raw = (hash2(seed * STREAM_CHANGE, i) * HALF - 1) * MAX_CHANGE_PERCENT;
    return { symbol, changePercent: Math.round(raw * CHANGE_STEPS) / CHANGE_STEPS };
  });
}

/** count candles for seed, each opening at the last close, starting at CHART_START; prices stay positive. */
export function candleSeries(seed: number, count: number): Candle[] {
  const candles: Candle[] = [];
  let open = CHART_START;
  for (let i = 0; i < count; i += 1) {
    const move = (hash2(seed * STREAM_BODY, i) - CENTER + CANDLE_DRIFT) * HALF * CANDLE_MOVE;
    const close = open * (1 + move);
    const high = Math.max(open, close) * (1 + hash2(seed * STREAM_HIGH, i) * WICK_MOVE);
    const low = Math.min(open, close) * (1 - hash2(seed * STREAM_LOW, i) * WICK_MOVE);
    candles.push({ open, high, low, close });
    open = close;
  }
  return candles;
}

/** The lowest low and highest high of a series (both CHART_START when it is empty). */
export function candleRange(candles: readonly Candle[]): { readonly low: number; readonly high: number } {
  if (candles.length === 0) return { low: CHART_START, high: CHART_START };
  return { low: Math.min(...candles.map((c) => c.low)), high: Math.max(...candles.map((c) => c.high)) };
}

/** Where paper slip index is at time (seconds): it falls from top to floor at its own phase, swaying, then repeats. */
export function slipPose(index: number, time: number, v: Readonly<SlipVolume>): SlipPose {
  const drop = v.top - v.floor;
  const phase = hash2(STREAM_SLIP_PHASE, index);
  const fallen = (phase * drop + time * v.fallSpeed) % drop;
  const baseX = v.minX + hash2(STREAM_SLIP_X, index) * (v.maxX - v.minX);
  const z = v.minZ + hash2(STREAM_SLIP_Z, index) * (v.maxZ - v.minZ);
  const swing = Math.sin(time * v.swayRate + phase * FULL_TURN) * v.sway;
  const x = Math.min(v.maxX, Math.max(v.minX, baseX + swing));
  const spin = hash2(STREAM_SLIP_SPIN, index) * FULL_TURN + time * v.swayRate * CENTER;
  return { x, y: v.top - fallen, z, spin };
}
