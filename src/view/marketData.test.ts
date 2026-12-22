/**
 * Tests for The Trading Floor's fake market content: ticker entries and candles are deterministic and in range,
 * and candles chain open to close.
 * Different seeds give different boards, so the side boards do not repeat the main one.
 * No canvas or Three.js is involved; the drawing lives in marketTextures.ts.
 */
import { describe, expect, it } from 'vitest';
import { candleRange, candleSeries, CHART_START, MAX_CHANGE_PERCENT, tickerEntries, TICKER_SYMBOLS } from './marketData';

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
