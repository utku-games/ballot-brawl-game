/**
 * Tests for the Daily Challenge best-of-the-day rule.
 * The merge must keep the higher score within a day and start fresh once the UTC date changes.
 * Stored records are parsed safely: anything malformed reads as no record.
 */
import { describe, expect, it } from 'vitest';
import { bestToday, mergeDailyBest, parseDailyRecord } from './dailyBest';

const DAY = '2026-12-04';
const NEXT_DAY = '2026-12-05';

describe('best of the day', () => {
  it('keeps the higher score within a day', () => {
    const first = mergeDailyBest(null, DAY, 800, false);
    expect(first).toEqual({ record: { date: DAY, score: 800, won: false }, improved: true });
    const worse = mergeDailyBest(first.record, DAY, 500, false);
    expect(worse).toEqual({ record: first.record, improved: false });
    expect(mergeDailyBest(first.record, DAY, 800, true).improved).toBe(false);
    const better = mergeDailyBest(first.record, DAY, 1500, true);
    expect(better).toEqual({ record: { date: DAY, score: 1500, won: true }, improved: true });
  });

  it('starts fresh on a new date', () => {
    const old = { date: DAY, score: 2000, won: true };
    expect(bestToday(old, DAY)).toEqual(old);
    expect(bestToday(old, NEXT_DAY)).toBeNull();
    expect(mergeDailyBest(old, NEXT_DAY, 10, false)).toEqual({ record: { date: NEXT_DAY, score: 10, won: false }, improved: true });
  });

  it('parses stored records and rejects malformed ones', () => {
    expect(parseDailyRecord({ date: DAY, score: 12, won: true })).toEqual({ date: DAY, score: 12, won: true });
    for (const bad of [null, 7, 'x', [], {}, { date: 'today', score: 1, won: true }, { date: DAY, score: -1, won: true },
      { date: DAY, score: Number.NaN, won: true }, { date: DAY, score: '5', won: true }, { date: DAY, score: 5, won: 'yes' }]) {
      expect(parseDailyRecord(bad), JSON.stringify(bad)).toBeNull();
    }
  });
});
