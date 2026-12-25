/**
 * Turns a Ranked fight into a MatchPlan: Player 1's fighter on the left against the tier's CPU opponent on the right.
 * Ranked fights are plain one-on-one fights (no twist, no items or hazards), so only skill and the tier's CPU decide them.
 * Pure, so the plan and the MatchSetup it builds can be tested without rendering.
 */
import { DIFFICULTY_LEVEL } from '../ai/aiProfile';
import { PlayerId } from '../input/controlFrame';
import type { RankedFight } from '../ranked/rankedMatch';
import { PLAIN_FIGHT, type MatchPlan } from './matchPlan';

/** Banner shown instead of "READY?" during the intro. */
export const RANKED_BANNER = 'RANKED';
/** Damage multiplier of the player's fighter: the roster's own numbers. */
const PLAYER_DAMAGE = 1;

export function rankedMatchPlan(playerId: string, fight: Readonly<RankedFight>): MatchPlan {
  const level = DIFFICULTY_LEVEL[fight.difficulty];
  return {
    ...PLAIN_FIGHT,
    teams: [
      [{ fighterId: playerId, player: PlayerId.One, cpuLevel: level, damageScale: PLAYER_DAMAGE, boss: false }],
      [{ fighterId: fight.opponentId, player: null, cpuLevel: level, damageScale: fight.damageScale, boss: false }],
    ],
    arena: fight.arena,
    seed: fight.seed,
    banner: RANKED_BANNER,
  };
}
