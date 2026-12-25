/**
 * Tests the Ranked match plan: Player 1 against the tier's CPU opponent in a plain one-on-one fight.
 * The plan carries the fight's arena, seed and CPU damage, and builds a valid MatchSetup.
 * Pure: plans come from rankedFight and buildMatchSetup.
 */
import { describe, expect, it } from 'vitest';
import { DIFFICULTY_LEVEL } from '../ai/aiProfile';
import { PlayerId } from '../input/controlFrame';
import { Tier } from '../ranked/rankedLadder';
import { rankedFight } from '../ranked/rankedMatch';
import { Twist } from '../rivalry/rivalryTypes';
import { buildMatchSetup } from './matchPlan';
import { RANKED_BANNER, rankedMatchPlan } from './rankedPlan';

describe('ranked plan', () => {
  it('puts Player 1 against the CPU opponent in a plain fight', () => {
    const fight = rankedFight('2026-12', 2, Tier.Diamond, 'goat');
    const plan = rankedMatchPlan('goat', fight);
    expect(plan.teams[0][0]).toMatchObject({ fighterId: 'goat', player: PlayerId.One, damageScale: 1 });
    expect(plan.teams[1][0]).toMatchObject({ fighterId: fight.opponentId, player: null, cpuLevel: DIFFICULTY_LEVEL[fight.difficulty], damageScale: fight.damageScale });
    expect(plan).toMatchObject({ arena: fight.arena, seed: fight.seed, banner: RANKED_BANNER, twist: Twist.None, extras: false });
    expect(buildMatchSetup(plan).teams).toHaveLength(2);
  });
});
