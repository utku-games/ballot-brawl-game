/**
 * Validates the best Story scores read back from local storage, which may be missing, from an older version or edited.
 * Only the four Story categories are kept, and only entries with a finite score, a rank and a fighter id; anything
 * else is dropped, so a broken save shows no best score instead of breaking the Story screens.
 * The module is pure: saveData.ts reads storage and passes the raw value in.
 */
import { Category } from '../roster/rosterTypes';
import type { BestScore } from './saveData';

/** The categories that have a Story ladder and so a best score. */
const STORY_CATEGORIES: readonly Category[] = [Category.Politicians, Category.Tycoons, Category.Legends, Category.Celebrities];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The entry as a BestScore, or null when any field is missing or has the wrong type. */
function parseEntry(value: unknown): BestScore | null {
  if (!isRecord(value)) return null;
  const { score, rank, fighterId } = value;
  if (typeof score !== 'number' || !Number.isFinite(score)) return null;
  if (typeof rank !== 'string' || typeof fighterId !== 'string') return null;
  return { score, rank, fighterId };
}

/** The valid best scores in raw, keyed by Story category. */
export function parseBest(raw: unknown): Partial<Record<Category, BestScore>> {
  const best: Partial<Record<Category, BestScore>> = {};
  if (!isRecord(raw)) return best;
  for (const category of STORY_CATEGORIES) {
    const entry = parseEntry(raw[category]);
    if (entry) best[category] = entry;
  }
  return best;
}
