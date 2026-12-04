/**
 * Tests for finding Player 1's fighter in a match plan, which the pause menu's Move list button shows.
 * Player 1 may stand on any side and slot; a plan without Player 1 (none in the current modes) has no fighter.
 * Plans are built inline, so no modes or rendering are involved.
 */
import { describe, expect, it } from 'vitest';
import { PlayerId } from '../input/controlFrame';
import { ArenaKind } from '../view/arenaKinds';
import { PLAIN_FIGHT, playerOneFighter, type MatchPlan, type SlotPlan } from './matchPlan';

const CPU_LEVEL = 0.5;
const SEED = 3;

function slot(fighterId: string, player: PlayerId | null): SlotPlan {
  return { fighterId, player, cpuLevel: CPU_LEVEL, damageScale: 1, boss: false };
}

function plan(teams: SlotPlan[][]): MatchPlan {
  return { ...PLAIN_FIGHT, teams, arena: ArenaKind.Parliament, seed: SEED };
}

describe('playerOneFighter', () => {
  it('finds Player 1\'s fighter on any side', () => {
    expect(playerOneFighter(plan([[slot('goat', null)], [slot('pig', PlayerId.Two), slot('camel', PlayerId.One)]]))).toBe('camel');
  });

  it('is null when only the CPU and Player 2 fight', () => {
    expect(playerOneFighter(plan([[slot('goat', null)], [slot('pig', PlayerId.Two)]]))).toBeNull();
  });
});
