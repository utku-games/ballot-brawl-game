/**
 * Tests for The Trading Floor's fake market content: ticker entries and candles are deterministic and in range,
 * candles chain open to close, and paper slips stay inside their volume while they fall and loop.
 * Different seeds give different boards, so the side boards do not repeat the main one.
 * No canvas or Three.js is involved; the drawing lives in marketTextures.ts.
 */
import { describe, expect, it } from 'vitest';
import { candleRange, candleSeries, CHART_START, MAX_CHANGE_PERCENT, slipPose, tickerEntries, TICKER_SYMBOLS, type SlipVolume } from './marketData';

const VOLUME: SlipVolume = { minX: -12, maxX: 12, minZ: -8, maxZ: 3, top: 9, floor: 0.02, fallSpeed: 0.6, sway: 0.4, swayRate: 1.3 };

describe('tickerEntries', () => {
  it('lists every symbol once with a move in range and one decimal', () => {
    const entries = tickerEntries(1);
    expect(entries.map((e) => e.symbol)).toEqual(TICKER_SYMBOLS);
    for (const e of entries) {
      expect(Math.abs(e.changePercent)).toBeLessThanOrEqual(MAX_CHANGE_PERCENT);
      expect(Math.round(e.changePercent * 10)).toBeCloseTo(e.changePercent * 10, 6);
    }
  });

  it('is the same for a seed and differs between seeds', () => {
    expect(tickerEntries(3)).toEqual(tickerEntries(3));
    expect(tickerEntries(3)).not.toEqual(tickerEntries(4));
  });

  it('has moves both up and down', () => {
    const moves = tickerEntries(1).map((e) => Math.sign(e.changePercent));
    expect(moves).toContain(1);
    expect(moves).toContain(-1);
  });
});

describe('candleSeries', () => {
  it('chains each open to the previous close, starting at the start price', () => {
    const candles = candleSeries(7, 24);
    expect(candles).toHaveLength(24);
    expect(candles[0]?.open).toBe(CHART_START);
    for (let i = 1; i < candles.length; i += 1) expect(candles[i]?.open).toBe(candles[i - 1]?.close);
  });

  it('keeps wicks around the body and prices positive', () => {
    for (const c of candleSeries(9, 40)) {
      expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
      expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
      expect(c.low).toBeGreaterThan(0);
    }
  });

  it('is deterministic per seed', () => {
    expect(candleSeries(2, 10)).toEqual(candleSeries(2, 10));
    expect(candleSeries(2, 10)).not.toEqual(candleSeries(5, 10));
  });

  it('reports the range of a series, and the start price for none', () => {
    const candles = candleSeries(4, 12);
    const range = candleRange(candles);
    expect(range.low).toBe(Math.min(...candles.map((c) => c.low)));
    expect(range.high).toBe(Math.max(...candles.map((c) => c.high)));
    expect(candleRange([])).toEqual({ low: CHART_START, high: CHART_START });
  });
});

describe('slipPose', () => {
  it('stays inside the volume over a long time', () => {
    for (let index = 0; index < 30; index += 1) {
      for (let t = 0; t < 120; t += 0.37) {
        const p = slipPose(index, t, VOLUME);
        expect(p.x).toBeGreaterThanOrEqual(VOLUME.minX);
        expect(p.x).toBeLessThanOrEqual(VOLUME.maxX);
        expect(p.z).toBeGreaterThanOrEqual(VOLUME.minZ);
        expect(p.z).toBeLessThanOrEqual(VOLUME.maxZ);
        expect(p.y).toBeGreaterThan(VOLUME.floor);
        expect(p.y).toBeLessThanOrEqual(VOLUME.top);
      }
    }
  });

  it('falls over time and starts again at the top', () => {
    const a = slipPose(0, 1, VOLUME);
    const b = slipPose(0, 1.5, VOLUME);
    expect(b.y).toBeLessThan(a.y);
    const loop = (VOLUME.top - VOLUME.floor) / VOLUME.fallSpeed;
    expect(slipPose(0, 1 + loop, VOLUME).y).toBeCloseTo(a.y, 6);
  });

  it('gives slips different starting places', () => {
    const ys = new Set([0, 1, 2, 3, 4].map((i) => slipPose(i, 0, VOLUME).y.toFixed(3)));
    expect(ys.size).toBeGreaterThan(1);
  });
});
