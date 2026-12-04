/**
 * Pure bookkeeping of which fighter each player controls during a match.
 * A local player keeps their fighter until they press Swap or it is knocked out; then control moves to the next living
 * teammate that no other player holds, and the fighter they left is taken over by the CPU. Online guests' frames arrive
 * keyed by fighter slot and are merged in by framesBySlot.
 * Everything here is pure so swaps, knockouts and control routing can be tested without a browser.
 */
import type { FighterState } from '../fight/fightTypes';
import { isAlive } from '../fight/matchQueries';
import { nextTeammate } from '../fight/teamSwap';
import type { ControlFrame, PlayerId } from '../input/controlFrame';

export type Assignment = ReadonlyMap<PlayerId, string>;

/** Moves control for one player when they asked to swap or their fighter is down; other players are unchanged. */
export function updateAssignment(
  assignment: Assignment,
  fighters: readonly FighterState[],
  player: PlayerId,
  wantsSwap: boolean,
): Map<PlayerId, string> {
  const next = new Map(assignment);
  const current = assignment.get(player);
  if (current === undefined) return next;
  const fighter = fighters.find((f) => f.slotId === current);
  if (!fighter || (!wantsSwap && isAlive(fighter))) return next;
  const taken = new Set([...assignment].filter(([p]) => p !== player).map(([, slot]) => slot));
  const target = nextTeammate(fighters, fighter.team, current, taken);
  if (target === null) next.delete(player);
  else next.set(player, target);
  return next;
}

/** Slot ids currently driven by a player. */
export function playerSlots(assignment: Assignment): Set<string> {
  return new Set(assignment.values());
}

/**
 * The control frame for each player-driven slot: the frames of the given local players on their assigned slots, then
 * the remote (online guest) frames by slot. Slots missing from the result are driven by the CPU.
 */
export function framesBySlot(
  assignment: Assignment,
  frames: Readonly<Record<PlayerId, ControlFrame>>,
  localPlayers: readonly PlayerId[],
  remote: ReadonlyMap<string, ControlFrame>,
): Map<string, ControlFrame> {
  const out = new Map<string, ControlFrame>();
  for (const [player, slot] of assignment) {
    if (localPlayers.includes(player)) out.set(slot, frames[player]);
  }
  for (const [slot, frame] of remote) out.set(slot, frame);
  return out;
}
