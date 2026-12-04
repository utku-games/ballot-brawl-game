/**
 * Keeps the Daily Challenge's best record of the day in local storage, next to the main save under its own key.
 * Reading validates the stored value through parseDailyRecord, so corrupt data or a private window reads as no record.
 * Writes go through the engine storage helpers, which swallow quota and access errors.
 */
import { browserStorage, readJson, writeJson } from '@utku/engine';
import { parseDailyRecord } from '../daily/dailyBest';
import type { DailyRecord } from '../daily/dailyTypes';

export const DAILY_SAVE_KEY = 'ballot-brawl-daily-v1';
/** What reading returns when nothing is stored. */
const NO_RECORD = null;

export function loadDailyRecord(): DailyRecord | null {
  return parseDailyRecord(readJson<unknown>(browserStorage(), DAILY_SAVE_KEY, NO_RECORD));
}

export function storeDailyRecord(record: Readonly<DailyRecord>): void {
  writeJson(browserStorage(), DAILY_SAVE_KEY, record);
}
