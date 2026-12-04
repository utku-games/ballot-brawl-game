/**
 * The network side of an online match as the match session sees it, independent of how messages travel.
 * The host takes every guest's controls once per tick, keyed by the fighter slot each guest plays, and publishes every
 * new state to all guests; a guest sends its controls every frame and shows the states the host streamed.
 * Defining the interface here keeps the match session free of PeerJS and lets tests drive it with plain objects.
 */
import type { MatchState } from '../fight/fightTypes';
import type { ControlFrame } from '../input/controlFrame';

export enum NetRole {
  Host = 'host',
  Guest = 'guest',
}

export interface MatchNet {
  readonly role: NetRole;
  /** True while another player's page is hidden (an app switch); the host holds the fight until they return. */
  readonly peerAway: boolean;
  /**
   * Host: the guests' controls for the next tick by fighter slot id. A guest that dropped out has no entry, so the CPU
   * drives its fighter.
   */
  takeRemoteFrames(): ReadonlyMap<string, ControlFrame>;
  /** Host: sends a state to every guest after each tick. */
  publish(state: Readonly<MatchState>): void;
  /** Guest: sends this frame's local controls. */
  sendFrame(frame: Readonly<ControlFrame>): void;
  /** Guest: the streamed states to show this frame, oldest first; clockSteps is how far the guest's clock advanced. */
  takeStates(clockSteps: number): MatchState[];
}
