/**
 * Turns a live tick's player control frames into one FighterInput per fighter, recording them when a recorder is given.
 * Fresh presses count only on a rendered frame's first simulation step; the CPU drives every slot without a frame.
 * When recording, each player's frame is packed into a SlotControl first and the fight uses the unpacked input, so the
 * recorded match replays exactly; without a recorder (online) the frames go to the fight unchanged.
 */
import type { FighterInput, MatchState } from '../../fight/fightTypes';
import { EMPTY_FRAME, toFighterInput, type ControlFrame } from '../../input/controlFrame';
import { CpuPilot } from './cpuPilot';
import type { ReplayRecorder } from './replayRecorder';
import { controlOf, CPU_CONTROL, inputOf, type SlotControl } from './slotControl';

/** frame as it counts on a later step of the same rendered frame: stick and held defend only. */
function heldOnly(frame: Readonly<ControlFrame>): ControlFrame {
  return { ...EMPTY_FRAME, moveX: frame.moveX, moveY: frame.moveY, defend: frame.defend };
}

export class LiveInputs {
  private readonly pilot: CpuPilot;

  /** levels and seed configure the CPU (see CpuPilot); recorder is null when the match is not recorded. */
  constructor(levels: ReadonlyMap<string, number>, seed: number, private readonly recorder: ReplayRecorder | null) {
    this.pilot = new CpuPilot(levels, seed);
  }

  /** Inputs for the next tick; bySlot holds the frame of every player-driven slot, first is the frame's first step. */
  inputs(state: Readonly<MatchState>, bySlot: ReadonlyMap<string, ControlFrame>, first: boolean): FighterInput[] {
    const human = new Map<string, FighterInput>();
    const controls = new Map<string, SlotControl>();
    for (const [slot, frame] of bySlot) {
      const counted = first ? frame : heldOnly(frame);
      if (!this.recorder) {
        human.set(slot, toFighterInput(counted));
        continue;
      }
      const control = controlOf(counted);
      controls.set(slot, control);
      human.set(slot, inputOf(control));
    }
    this.recorder?.record(state.fighters.map((f) => controls.get(f.slotId) ?? CPU_CONTROL));
    return this.pilot.inputs(state, human);
  }
}
