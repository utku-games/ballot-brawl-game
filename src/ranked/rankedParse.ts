/**
 * Reads a stored Ranked ladder back into a LadderState, field by field, so old, partial or corrupt data never breaks Ranked.
 * Anything that is not a valid ladder (wrong season key, negative or fractional counts, unknown tiers) falls back to
 * a fresh ladder, and a reward list keeps only its valid entries.
 * Pure: the storage adapter in game/rankedSave.ts passes the parsed JSON in.
 */
import { freshLadder, higherTier, isSeason, Tier, TIER_ORDER, tierOf, type LadderState, type SeasonReward } from './rankedLadder';

const TIERS: ReadonlySet<string> = new Set(TIER_ORDER);

function count(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;
}

function isTier(value: unknown): value is Tier {
  return typeof value === 'string' && TIERS.has(value);
}

function rewardsOf(value: unknown): SeasonReward[] {
  if (!Array.isArray(value)) return [];
  return value.filter((r): r is SeasonReward => typeof r === 'object' && r !== null
    && typeof (r as SeasonReward).season === 'string' && isSeason((r as SeasonReward).season) && isTier((r as SeasonReward).tier))
    .map((r) => ({ season: r.season, tier: r.tier }));
}

/** The stored value as a ladder, or a fresh ladder in fallbackSeason when it is not one. */
export function parseLadder(value: unknown, fallbackSeason: string): LadderState {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return freshLadder(fallbackSeason);
  const v = value as Record<string, unknown>;
  const [points, wins, losses, streak] = [count(v.points), count(v.wins), count(v.losses), count(v.streak)];
  if (typeof v.season !== 'string' || !isSeason(v.season) || points === null || wins === null || losses === null || streak === null) {
    return { ...freshLadder(fallbackSeason), rewards: rewardsOf(v.rewards) };
  }
  const peak = isTier(v.peak) ? higherTier(v.peak, tierOf(points)) : tierOf(points);
  return { season: v.season, points, peak, wins, losses, streak, rewards: rewardsOf(v.rewards) };
}
