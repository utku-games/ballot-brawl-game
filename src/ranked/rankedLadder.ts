/**
 * The Ranked ladder's rules: six tiers by rank points, points won and lost per fight, and monthly seasons.
 * A win earns points plus a streak bonus, a loss costs points but never drops the player below the floor of the tier
 * they are in, and a new UTC month ends the season: its peak tier becomes a saved reward and points are halved.
 * Pure: the date comes in as a YYYY-MM-DD key and every result is a new LadderState.
 */
import { RankedError } from '../core/errors';

export enum Tier {
  Bronze = 'bronze',
  Silver = 'silver',
  Gold = 'gold',
  Platinum = 'platinum',
  Diamond = 'diamond',
  Champion = 'champion',
}

/** Tiers from lowest to highest. */
export const TIER_ORDER: readonly Tier[] = [Tier.Bronze, Tier.Silver, Tier.Gold, Tier.Platinum, Tier.Diamond, Tier.Champion];

/** Rank points at which each tier starts. */
export const TIER_FLOOR: Readonly<Record<Tier, number>> = {
  [Tier.Bronze]: 0,
  [Tier.Silver]: 100,
  [Tier.Gold]: 250,
  [Tier.Platinum]: 450,
  [Tier.Diamond]: 700,
  [Tier.Champion]: 1000,
};

export const TIER_LABEL: Readonly<Record<Tier, string>> = {
  [Tier.Bronze]: 'Bronze',
  [Tier.Silver]: 'Silver',
  [Tier.Gold]: 'Gold',
  [Tier.Platinum]: 'Platinum',
  [Tier.Diamond]: 'Diamond',
  [Tier.Champion]: 'Champion',
};

/** Points for a win, before the streak bonus. */
export const WIN_POINTS = 25;
/** Points a loss costs, before the tier floor protects them. */
export const LOSS_POINTS = 15;
/** Extra points per win already in the streak, and the most the bonus can add. */
export const STREAK_STEP = 5;
export const STREAK_BONUS_MAX = 15;
/** Share of points carried into a new season. */
export const SEASON_CARRY = 0.5;

/** The reward for one finished season: the highest tier reached in it. */
export interface SeasonReward {
  /** The season as YYYY-MM. */
  season: string;
  tier: Tier;
}

export interface LadderState {
  /** The season as YYYY-MM. */
  season: string;
  points: number;
  /** The highest tier reached this season. */
  peak: Tier;
  wins: number;
  losses: number;
  /** Wins in a row; 0 after a loss. */
  streak: number;
  /** Rewards of earlier seasons, oldest first. */
  rewards: SeasonReward[];
}

/** What one fight did to the ladder. */
export interface LadderChange {
  state: LadderState;
  /** Points won (positive) or lost (negative). */
  delta: number;
  /** The tier reached when the fight moved the player up, else null; losses never cross a tier floor. */
  promoted: Tier | null;
}

/** Length of YYYY-MM at the start of a YYYY-MM-DD key. */
const SEASON_KEY_LENGTH = 7;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SEASON_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const SEASON_WORD = 'Season';

/** The season (YYYY-MM) of a UTC date key (YYYY-MM-DD); throws RankedError for anything else. */
export function seasonOf(dateKey: string): string {
  if (!DATE_KEY_PATTERN.test(dateKey)) throw new RankedError(`Not a date key: ${dateKey}`);
  return dateKey.slice(0, SEASON_KEY_LENGTH);
}

/** True for a YYYY-MM season key. */
export function isSeason(text: string): boolean {
  return SEASON_PATTERN.test(text);
}

/** A season for people: "Season Dec 2026". */
export function seasonLabel(season: string): string {
  if (!isSeason(season)) throw new RankedError(`Not a season: ${season}`);
  const [year, month] = season.split('-');
  return `${SEASON_WORD} ${MONTHS[Number(month) - 1]} ${year}`;
}

/** The tier of a points total. */
export function tierOf(points: number): Tier {
  let tier = Tier.Bronze;
  for (const t of TIER_ORDER) if (points >= TIER_FLOOR[t]) tier = t;
  return tier;
}

function rankOf(tier: Tier): number {
  return TIER_ORDER.indexOf(tier);
}

/** The higher of two tiers. */
export function higherTier(a: Tier, b: Tier): Tier {
  return rankOf(a) >= rankOf(b) ? a : b;
}

/** The tier after tier, or null at the top. */
export function nextTier(tier: Tier): Tier | null {
  return TIER_ORDER[rankOf(tier) + 1] ?? null;
}

/** A new player's ladder in a season. */
export function freshLadder(season: string): LadderState {
  return { season, points: 0, peak: Tier.Bronze, wins: 0, losses: 0, streak: 0, rewards: [] };
}

/** True when the player has fought at least once this season. */
export function hasPlayed(state: Readonly<LadderState>): boolean {
  return state.wins + state.losses > 0;
}

/**
 * The ladder in season: unchanged in the same season; otherwise the old season's peak becomes a reward (when the player
 * fought in it), points are carried over at SEASON_CARRY and the record starts again.
 */
export function rollSeason(state: Readonly<LadderState>, season: string): LadderState {
  if (state.season === season) return { ...state, rewards: [...state.rewards] };
  const rewards = hasPlayed(state) ? [...state.rewards, { season: state.season, tier: state.peak }] : [...state.rewards];
  const points = Math.floor(state.points * SEASON_CARRY);
  return { season, points, peak: tierOf(points), wins: 0, losses: 0, streak: 0, rewards };
}

/** The points a win is worth with streak wins already in a row. */
export function winPoints(streak: number): number {
  return WIN_POINTS + Math.min(streak * STREAK_STEP, STREAK_BONUS_MAX);
}

/** The ladder after one fight. */
export function applyResult(state: Readonly<LadderState>, won: boolean): LadderChange {
  const before = tierOf(state.points);
  const floor = TIER_FLOOR[before];
  const points = won ? state.points + winPoints(state.streak) : Math.max(floor, state.points - LOSS_POINTS);
  const after = tierOf(points);
  const next: LadderState = {
    ...state,
    points,
    peak: higherTier(state.peak, after),
    wins: state.wins + (won ? 1 : 0),
    losses: state.losses + (won ? 0 : 1),
    streak: won ? state.streak + 1 : 0,
    rewards: [...state.rewards],
  };
  return {
    state: next,
    delta: points - state.points,
    promoted: after !== before ? after : null,
  };
}

/** Progress inside the current tier: points into it and its width, or null width at the top tier. */
export function tierProgress(points: number): { tier: Tier; next: Tier | null; into: number; span: number | null } {
  const tier = tierOf(points);
  const next = nextTier(tier);
  return { tier, next, into: points - TIER_FLOOR[tier], span: next ? TIER_FLOOR[next] - TIER_FLOOR[tier] : null };
}
