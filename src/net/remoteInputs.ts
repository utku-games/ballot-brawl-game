/**
 * Routes the guests' control frames on the host to the fighters they play, one RemoteInput buffer per guest seat.
 * A frame from a seat that plays no fighter is ignored, so a guest can only ever move its own fighter.
 * Dropping a seat forgets its buffer, and its fighter then gets no remote frame, which hands it to the CPU; restoring
 * a seat (a guest that rejoined) gives it a fresh buffer for the same fighter.
 */
import type { ControlFrame } from '../input/controlFrame';
import { RemoteInput } from './remoteInput';

export class RemoteInputs {
  private readonly bySeat = new Map<number, { slotId: string; input: RemoteInput }>();

  /** fighters maps each guest seat to the slot id of the fighter it plays. */
  constructor(fighters: ReadonlyMap<number, string>) {
    for (const [seat, slotId] of fighters) this.bySeat.set(seat, { slotId, input: new RemoteInput() });
  }

  /** Buffers a frame from seat; frames from seats without a fighter are ignored. */
  push(seat: number, frame: Readonly<ControlFrame>): void {
    this.bySeat.get(seat)?.input.push(frame);
  }

  /** Gives seat back the fighter in slotId with an empty buffer. */
  restore(seat: number, slotId: string): void {
    this.bySeat.set(seat, { slotId, input: new RemoteInput() });
  }

  /** Forgets seat: its fighter receives no more remote frames. */
  drop(seat: number): void {
    this.bySeat.delete(seat);
  }

  /** One tick's frames by slot id, for every seat still playing. */
  take(): Map<string, ControlFrame> {
    const out = new Map<string, ControlFrame>();
    for (const { slotId, input } of this.bySeat.values()) out.set(slotId, input.take());
    return out;
  }
}
