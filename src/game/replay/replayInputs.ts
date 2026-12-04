/**
 * The input source of a replay: it reads each tick's recorded slot controls in order instead of live controllers.
 * Player-driven slots get their recorded input and CPU slots are decided again by a CpuPilot with the plan's seed, which
 * reproduces the recorded decisions because the simulation and the brain are deterministic.
 * Past the end of the recording every slot falls back to the CPU, which only happens when a replay plays out differently.
 */
import type { FighterInput, MatchState } from '../../fight/fightTypes';
import { cpuLevels } from '../matchPlan';
import { CpuPilot } from './cpuPilot';
import type { ControlRun, ReplayLog } from './replayTypes';
import { CPU_CONTROL, inputOf, type SlotControl } from './slotControl';

/** A read cursor over one slot's runs. */
interface SlotCursor {
  runs: readonly ControlRun[];
  run: number;
  used: number;
}

function nextControl(cursor: SlotCursor): SlotControl {
  while (cursor.run < cursor.runs.length && cursor.used >= cursor.runs[cursor.run].length) {
    cursor.run += 1;
    cursor.used = 0;
  }
  if (cursor.run >= cursor.runs.length) return CPU_CONTROL;
  cursor.used += 1;
  return cursor.runs[cursor.run].control;
}

export class ReplayInputs {
  private readonly pilot: CpuPilot;
  private readonly cursors: SlotCursor[];
  private tick = 0;

  constructor(private readonly log: Readonly<ReplayLog>) {
    this.pilot = new CpuPilot(cpuLevels(log.plan), log.plan.seed);
    this.cursors = log.slots.map((runs) => ({ runs, run: 0, used: 0 }));
  }

  /** Ticks read so far. */
  get played(): number {
    return this.tick;
  }

  /** True once every recorded tick has been read. */
  get done(): boolean {
    return this.tick >= this.log.ticks;
  }

  /** Inputs for the next tick of the recording. */
  inputs(state: Readonly<MatchState>): FighterInput[] {
    const human = new Map<string, FighterInput>();
    state.fighters.forEach((f, i) => {
      const cursor = this.cursors[i];
      const control = cursor ? nextControl(cursor) : CPU_CONTROL;
      if (control !== CPU_CONTROL) human.set(f.slotId, inputOf(control));
    });
    this.tick += 1;
    return this.pilot.inputs(state, human);
  }
}
