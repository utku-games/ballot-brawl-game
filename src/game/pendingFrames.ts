/**
 * Keeps each local player's controls between simulation ticks, so a press made on a frame that runs no tick is not lost.
 * Displays faster than the 60 Hz tick rate (120 Hz phones and laptops) poll several frames per tick; the presses of all of them, Swap included, reach the next tick, while the stick and Defend follow the latest frame.
 * Pure state built on RemoteInput, the host's merge for guest frames, plus Swap, which only local players use.
 */
import { EMPTY_FRAME, PlayerId, type ControlFrame } from '../input/controlFrame';
import { RemoteInput } from '../net/remoteInput';

const PLAYERS: readonly PlayerId[] = [PlayerId.One, PlayerId.Two];

export class PendingFrames {
  private readonly inputs: Readonly<Record<PlayerId, RemoteInput>> = {
    [PlayerId.One]: new RemoteInput(),
    [PlayerId.Two]: new RemoteInput(),
  };
  private swaps = new Set<PlayerId>();

  /** Adds one polled frame per player. */
  push(frames: Readonly<Record<PlayerId, ControlFrame>>): void {
    for (const p of PLAYERS) {
      const frame = frames[p] ?? EMPTY_FRAME;
      this.inputs[p].push(frame);
      if (frame.swap) this.swaps.add(p);
    }
  }

  /** The frames for one tick: every press since the last take, with the latest stick and Defend. */
  take(): Record<PlayerId, ControlFrame> {
    const take = (p: PlayerId): ControlFrame => ({ ...this.inputs[p].take(), swap: this.swaps.has(p) });
    const out = { [PlayerId.One]: take(PlayerId.One), [PlayerId.Two]: take(PlayerId.Two) };
    this.swaps = new Set();
    return out;
  }
}
