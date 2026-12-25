/**
 * Picks the next Ranked fight: the CPU opponent, arena, CPU difficulty and seed for a season, a fight number and a tier.
 * Every choice hashes the season and fight number (FNV-1a from the Daily Challenge, one salt per choice), so the same
 * fight is the same on every device and the ladder can show the opponent before the player picks a fighter.
 * Pure; the opponent moves on to the next open fighter when the player picks the same one or a forbidden pairing.
 */
import { Difficulty } from '../ai/aiProfile';
import { hashText } from '../daily/dailyChallenge';
import { FORBIDDEN_PAIRS } from '../rivalry/rivalries';
import { ROSTER } from '../roster/roster';
import { ARENA_ORDER, type ArenaKind } from '../view/arenaKinds';
import { Tier } from './rankedLadder';

/** The CPU's skill in each tier: the ladder gets harder as the player climbs. */
export const TIER_DIFFICULTY: Readonly<Record<Tier, Difficulty>> = {
  [Tier.Bronze]: Difficulty.Easy,
  [Tier.Silver]: Difficulty.Normal,
  [Tier.Gold]: Difficulty.Normal,
  [Tier.Platinum]: Difficulty.Hard,
  [Tier.Diamond]: Difficulty.Hard,
  [Tier.Champion]: Difficulty.Hard,
};

/** CPU damage multiplier per tier: from Diamond up the CPU also hits harder. */
export const TIER_DAMAGE: Readonly<Record<Tier, number>> = {
  [Tier.Bronze]: 1,
  [Tier.Silver]: 1,
  [Tier.Gold]: 1,
  [Tier.Platinum]: 1,
  [Tier.Diamond]: 1.15,
  [Tier.Champion]: 1.3,
};

export interface RankedFight {
  opponentId: string;
  arena: ArenaKind;
  difficulty: Difficulty;
  /** CPU damage multiplier. */
  damageScale: number;
  seed: number;
}

enum Salt {
  Opponent = 'ranked-opponent',
  Arena = 'ranked-arena',
  Seed = 'ranked-seed',
}
const SALT_SEPARATOR = ':';

function hashFor(season: string, fight: number, salt: Salt): number {
  return hashText(`${season}${SALT_SEPARATOR}${fight}${SALT_SEPARATOR}${salt}`);
}

function forbiddenWith(a: string, b: string): boolean {
  return FORBIDDEN_PAIRS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

/** Fighters open to everyone (bosses are locked behind Story), in roster order. */
function openFighters(): string[] {
  return ROSTER.filter((f) => !f.boss).map((f) => f.id);
}

/** The opponent for a fight; playerId null previews it before the player picks. */
function opponentFor(season: string, fight: number, playerId: string | null): string {
  const pool = openFighters();
  const start = hashFor(season, fight, Salt.Opponent) % pool.length;
  for (let step = 0; step < pool.length; step += 1) {
    const id = pool[(start + step) % pool.length];
    if (playerId === null || (id !== playerId && !forbiddenWith(id, playerId))) return id;
  }
  return pool[start];
}

/** Fight number fight (0 for the season's first) of season in tier, against playerId (null for a preview). */
export function rankedFight(season: string, fight: number, tier: Tier, playerId: string | null): RankedFight {
  return {
    opponentId: opponentFor(season, fight, playerId),
    arena: ARENA_ORDER[hashFor(season, fight, Salt.Arena) % ARENA_ORDER.length],
    difficulty: TIER_DIFFICULTY[tier],
    damageScale: TIER_DAMAGE[tier],
    seed: hashFor(season, fight, Salt.Seed),
  };
}
