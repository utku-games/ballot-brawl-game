/**
 * Turns the day's Daily Challenge into a MatchPlan: Player 1 on the left team against one or two CPU opponents.
 * The plan carries the challenge's arena, twist, items setting and seed unchanged, so every player gets the same fight.
 * Pure, so the plan and the MatchSetup it builds can be tested without rendering.
 */
import { DIFFICULTY_LEVEL } from '../ai/aiProfile';
import type { DailyChallenge } from '../daily/dailyTypes';
import { PlayerId } from '../input/controlFrame';
import type { MatchPlan, SlotPlan } from './matchPlan';

/** Banner shown instead of "READY?" during the intro. */
export const DAILY_BANNER = 'Daily Challenge';
/** Damage multiplier for every fighter; the challenge is an even fight apart from its twist. */
const EVEN_DAMAGE = 1;

function slot(fighterId: string, player: PlayerId | null, level: number): SlotPlan {
  return { fighterId, player, cpuLevel: level, damageScale: EVEN_DAMAGE, boss: false };
}

export function dailyMatchPlan(challenge: Readonly<DailyChallenge>): MatchPlan {
  const level = DIFFICULTY_LEVEL[challenge.difficulty];
  return {
    teams: [[slot(challenge.playerId, PlayerId.One, level)], challenge.opponentIds.map((id) => slot(id, null, level))],
    arena: challenge.arena,
    seed: challenge.seed,
    banner: DAILY_BANNER,
    twist: challenge.twist,
    extras: challenge.extras,
  };
}
