/**
 * The in-memory shape of a recorded match: the plan it started from, how many ticks it ran and each slot's controls.
 * Controls are stored per fighter slot as runs of one SlotControl repeated for a number of ticks, which keeps CPU slots
 * to a single run and player slots to one run per change of stick or button.
 * finalHash is the state hash after the last tick, so a viewer can tell when its simulation played the fight differently.
 */
import type { MatchPlan } from '../matchPlan';
import type { SlotControl } from './slotControl';

/** Version of the replay link format; links of any other version are rejected as incompatible. */
export const REPLAY_FORMAT_VERSION = 2;

/** One control held for length consecutive ticks. */
export interface ControlRun {
  control: SlotControl;
  length: number;
}

export interface ReplayLog {
  /** The match plan (the banner is not recorded). */
  plan: MatchPlan;
  /** Simulation ticks played. */
  ticks: number;
  /** Control runs per fighter slot, in the match's fighter order; each slot's run lengths add up to ticks. */
  slots: readonly (readonly ControlRun[])[];
  /** hashState of the state after the last tick. */
  finalHash: number;
}
