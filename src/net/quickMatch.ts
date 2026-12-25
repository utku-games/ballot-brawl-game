/**
 * Quick match without a game server: a handful of well-known PeerJS ids act as public rooms, one per slot and game
 * protocol version, so players of the same version find each other on the shared signalling server.
 * A searcher joins slot 0 first; an empty slot is claimed as a new 1v1 room, a full or fighting one sends it on to the
 * next slot, and a slot another searcher claimed a moment earlier is joined instead of claimed.
 * Pure: the flow runs the PeerJS calls and asks nextQuickStep what to try after each outcome.
 */
import { LinkFailure } from './linkFailure';
import { PROTOCOL_VERSION } from './protocol';
import { PEER_ID_PREFIX } from './roomCode';

/** Public rooms tried before giving up; each holds one 1v1 at a time. */
export const QUICK_SLOTS = 6;
/** Shown in the lobby in place of a room code. */
export const QUICK_LABEL = 'QUICK';

/** The PeerJS id of quick-match slot. */
export function quickPeerId(slot: number, version: number = PROTOCOL_VERSION): string {
  return `${PEER_ID_PREFIX}quick-v${version}-${slot}`;
}

/** The searcher's next move. */
export enum QuickAction {
  /** Connect to the slot as a guest. */
  Join = 'join',
  /** Open the slot as the host and wait for an opponent. */
  Host = 'host',
  /** Every slot is busy or the network failed. */
  GiveUp = 'give-up',
}

export interface QuickStep {
  action: QuickAction;
  slot: number;
}

/** The first try: join slot 0. */
export const FIRST_QUICK_STEP: QuickStep = { action: QuickAction.Join, slot: 0 };

/** What the last try was and how it ended: a LinkFailure, or Full when the room turned the searcher away. */
export type QuickOutcome = LinkFailure | 'full';

/** The next step after step ended with outcome; null outcome never reaches here (a connection is a success). */
export function nextQuickStep(step: Readonly<QuickStep>, outcome: QuickOutcome): QuickStep {
  const next = (action: QuickAction, slot: number): QuickStep => (slot < QUICK_SLOTS ? { action, slot } : { action: QuickAction.GiveUp, slot });
  if (step.action === QuickAction.Join) {
    if (outcome === LinkFailure.RoomNotFound) return { action: QuickAction.Host, slot: step.slot };
    if (outcome === 'full' || outcome === LinkFailure.Unreachable) return next(QuickAction.Join, step.slot + 1);
    return { action: QuickAction.GiveUp, slot: step.slot };
  }
  if (step.action === QuickAction.Host && outcome === LinkFailure.CodeTaken) return { action: QuickAction.Join, slot: step.slot };
  return { action: QuickAction.GiveUp, slot: step.slot };
}
