/**
 * Records a match for sharing: every simulation tick it takes one SlotControl per fighter and extends that slot's runs.
 * A control equal to the slot's previous one only lengthens the last run, so a long fight with few changes stays small.
 * finish seals the recording into a ReplayLog with the hash of the final state; it is pure and never touches the page.
 */
import { InvalidStateError } from '../../core/errors';
import type { MatchState } from '../../fight/fightTypes';
import type { MatchPlan } from '../matchPlan';
import type { SlotControl } from './slotControl';
import { hashState } from './stateHash';
import type { ControlRun, ReplayLog } from './replayTypes';

export class ReplayRecorder {
  private readonly runs: ControlRun[][];
  private ticks = 0;

  constructor(private readonly plan: Readonly<MatchPlan>) {
    this.runs = plan.teams.flatMap((team) => team.map(() => []));
  }

  /** Adds one tick: controls holds one SlotControl per fighter, in fighter order. */
  record(controls: readonly SlotControl[]): void {
    if (controls.length !== this.runs.length) {
      throw new InvalidStateError(`Replay tick has ${controls.length} controls for ${this.runs.length} fighters`);
    }
    controls.forEach((control, i) => {
      const slot = this.runs[i];
      const last = slot[slot.length - 1];
      if (last && last.control === control) last.length += 1;
      else slot.push({ control, length: 1 });
    });
    this.ticks += 1;
  }

  /** The finished recording, ending in final (the state after the last recorded tick). */
  finish(final: Readonly<MatchState>): ReplayLog {
    return {
      plan: { ...this.plan, banner: null },
      ticks: this.ticks,
      slots: this.runs.map((slot) => slot.map((run) => ({ ...run }))),
      finalHash: hashState(final),
    };
  }
}
