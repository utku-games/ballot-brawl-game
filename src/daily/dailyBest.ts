/**
 * The best-of-the-day rule for the Daily Challenge: a stored record counts only on its own UTC date.
 * A new score replaces today's record only when it is higher, and any score replaces a record from another day.
 * parseDailyRecord validates whatever local storage held, so a corrupt or foreign value reads as no record.
 */
import { isDateKey } from './dailyChallenge';
import type { DailyRecord } from './dailyTypes';

export interface DailyMerge {
  /** The record to keep after this fight. */
  record: DailyRecord;
  /** True when this fight set today's best (also the first fight of the day). */
  improved: boolean;
}

/** Today's record, or null when there is none or it belongs to another day. */
export function bestToday(record: Readonly<DailyRecord> | null, today: string): DailyRecord | null {
  return record && record.date === today ? { ...record } : null;
}

/** Merges a finished fight's score into the stored record for today. */
export function mergeDailyBest(record: Readonly<DailyRecord> | null, today: string, score: number, won: boolean): DailyMerge {
  const current = bestToday(record, today);
  if (current && current.score >= score) return { record: current, improved: false };
  return { record: { date: today, score, won }, improved: true };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A stored record, or null when value is not a well-formed one. */
export function parseDailyRecord(value: unknown): DailyRecord | null {
  if (!isObject(value)) return null;
  const { date, score, won } = value;
  if (typeof date !== 'string' || !isDateKey(date)) return null;
  if (typeof score !== 'number' || !Number.isFinite(score) || score < 0) return null;
  if (typeof won !== 'boolean') return null;
  return { date, score, won };
}
