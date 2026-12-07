/**
 * Tests for reading saved best Story scores: valid entries survive unchanged, and non-objects, unknown categories,
 * entries with a missing or wrong-typed field and non-finite scores are dropped.
 * The input is the raw value a save may hold, of any shape.
 * No storage is involved; saveData.ts passes the value in.
 */
import { describe, expect, it } from 'vitest';
import { Category } from '../roster/rosterTypes';
import { parseBest } from './saveBest';

const GOOD = { score: 1200, rank: 'A', fighterId: 'goat' };

describe('parseBest', () => {
  it('keeps valid entries for Story categories', () => {
    expect(parseBest({ [Category.Politicians]: GOOD, [Category.Legends]: { ...GOOD, rank: 'S' } })).toEqual({
      [Category.Politicians]: GOOD, [Category.Legends]: { ...GOOD, rank: 'S' },
    });
  });

  it.each([null, undefined, 3, 'x', [GOOD]])('returns nothing for a save value of %j', (raw) => {
    expect(parseBest(raw)).toEqual({});
  });

  it('drops unknown categories and broken entries', () => {
    const raw = {
      [Category.Specials]: GOOD,
      unknown: GOOD,
      [Category.Politicians]: { rank: 'A', fighterId: 'goat' },
      [Category.Tycoons]: { ...GOOD, score: '1200' },
      [Category.Legends]: { ...GOOD, score: Number.NaN },
      [Category.Celebrities]: { ...GOOD, fighterId: 7 },
    };
    expect(parseBest(raw)).toEqual({});
  });

  it('copies entries instead of sharing them', () => {
    const entry = { ...GOOD };
    const parsed = parseBest({ [Category.Tycoons]: entry });
    expect(parsed[Category.Tycoons]).not.toBe(entry);
  });
});
