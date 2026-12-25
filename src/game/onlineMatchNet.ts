/**
 * The MatchNet of a live online match, carried by the room's PeerJS connections.
 * On the host it routes each guest's controls to that guest's fighter and sends every new state to all guests; on a
 * guest it sends controls to the host and buffers the host's states for the match session to show.
 * Incoming match messages reach it through receive; a streamed state that fails the deep check throws NetProtocolError.
 */
import type { MatchState } from '../fight/fightTypes';
import type { ControlFrame } from '../input/controlFrame';
import { MsgKind, type NetMessage } from '../net/protocol';
import { RemoteInputs } from '../net/remoteInputs';
import { SnapshotQueue } from '../net/snapshotQueue';
import { checkState } from '../net/stateCheck';
import { NetRole, type MatchNet } from './matchNet';

export class OnlineMatchNet implements MatchNet {
  private readonly states = new SnapshotQueue<MatchState>();
  private readonly remote: RemoteInputs;

  /**
   * send delivers a message to every other page in the match (the guests on the host, the host on a guest); fighters
   * are the match's fighter ids in slot order, which every streamed state must match; guestSlots maps each connected
   * guest's seat to its fighter's slot id (empty on a guest); peerAway is whether another page was hidden at the start.
   */
  constructor(
    readonly role: NetRole,
    private readonly send: (m: Readonly<NetMessage>) => void,
    private readonly fighters: readonly string[],
    guestSlots: ReadonlyMap<number, string>,
    public peerAway: boolean,
  ) {
    this.remote = new RemoteInputs(guestSlots);
  }

  /** Takes a match message from seat (a guest's controls on the host, the host's state on a guest). */
  receive(seat: number, m: Readonly<NetMessage>): void {
    if (m.kind === MsgKind.Input && this.role === NetRole.Host) this.remote.push(seat, m.frame);
    else if (m.kind === MsgKind.State && this.role === NetRole.Guest) this.states.push(checkState(m.state, this.fighters));
  }

  /** Host: seat left mid-match, so the CPU drives its fighter from the next tick on. */
  dropGuest(seat: number): void {
    this.remote.drop(seat);
  }

  /** Host: seat rejoined, so its controls drive the fighter in slotId again. */
  restoreGuest(seat: number, slotId: string): void {
    this.remote.restore(seat, slotId);
  }

  takeRemoteFrames(): Map<string, ControlFrame> {
    return this.remote.take();
  }

  publish(state: Readonly<MatchState>): void {
    this.send({ kind: MsgKind.State, state });
  }

  sendFrame(frame: Readonly<ControlFrame>): void {
    this.send({ kind: MsgKind.Input, frame });
  }

  takeStates(clockSteps: number): MatchState[] {
    return this.states.take(clockSteps);
  }
}
