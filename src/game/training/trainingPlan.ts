/**
 * The match plan of a Training session: Player 1's fighter on the left against a dummy fighter on the right.
 * The dummy is the Pig (the Goat when the player picks the Pig), driven by the CPU only in the dummy's CPU mode;
 * the arena has walls, so nobody can be rung out, and items and hazards are off.
 * Pure; trainingRules.ts holds the rules that keep the session going.
 */
import { DIFFICULTY_LEVEL, Difficulty } from '../../ai/aiProfile';
import { slotIdFor } from '../../fight/matchSetup';
import { PlayerId } from '../../input/controlFrame';
import { ArenaKind } from '../../view/arenaKinds';
import { PLAIN_FIGHT, type MatchPlan, type SlotPlan } from '../matchPlan';
import type { TrainingSlots } from './trainingRules';

/** The dummy fighter, and the one used when the player picks the dummy fighter. */
export const TRAINING_DUMMY_ID = 'pig';
export const ALTERNATE_DUMMY_ID = 'goat';
/** Arena of every Training session; it must not have ring-outs. */
export const TRAINING_ARENA = ArenaKind.Studio;
/** Intro banner of a Training session. */
export const TRAINING_BANNER = 'TRAINING';
/** CPU skill of the dummy in its CPU mode. */
const DUMMY_CPU_LEVEL = DIFFICULTY_LEVEL[Difficulty.Normal];
/** Damage multiplier of both fighters: the roster's own numbers. */
const NORMAL_DAMAGE = 1;
/** Player 1 is the first fighter of team 0 and the dummy the first of team 1, so they come first and second in the state. */
export const TRAINING_SLOTS: Readonly<TrainingSlots> = { player: 0, dummy: 1 };
export const TRAINING_PLAYER_SLOT = slotIdFor(0, 0);

/** The dummy for a player's fighter. */
export function dummyFor(fighterId: string): string {
  return fighterId === TRAINING_DUMMY_ID ? ALTERNATE_DUMMY_ID : TRAINING_DUMMY_ID;
}

function slot(fighterId: string, player: PlayerId | null, cpuLevel: number): SlotPlan {
  return { fighterId, player, cpuLevel, damageScale: NORMAL_DAMAGE, boss: false };
}

/** A Training plan for a fighter; seed seeds the dummy's CPU mode. */
export function trainingPlan(fighterId: string, seed: number): MatchPlan {
  return {
    ...PLAIN_FIGHT,
    teams: [[slot(fighterId, PlayerId.One, DUMMY_CPU_LEVEL)], [slot(dummyFor(fighterId), null, DUMMY_CPU_LEVEL)]],
    arena: TRAINING_ARENA,
    seed,
    banner: TRAINING_BANNER,
  };
}
