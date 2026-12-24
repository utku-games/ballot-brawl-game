/**
 * Picks the spectator kit body a crowd member wears from their seat: seated or standing, calm or cheering, and their look's body value.
 * Calm spectators share out the average and heavy builds, clapping and (standing) the long coat; cheering ones raise both fists or one.
 * Pure: a lookup over the kit's node names, so the same seat always gets the same body and tests can check exact picks.
 */
import { SpectatorNode } from './spectatorKit';
import { pickFrom } from './spectatorLooks';

/** Bodies by pose, listed with repeats where a body should come up more often. */
export const SEATED_CALM: readonly SpectatorNode[] = [SpectatorNode.Seated, SpectatorNode.Seated, SpectatorNode.SeatedBroad, SpectatorNode.SeatedClap];
export const SEATED_CHEER: readonly SpectatorNode[] = [SpectatorNode.SeatedCheer];
export const STANDING_CALM: readonly SpectatorNode[] = [SpectatorNode.Standing, SpectatorNode.StandingBroad, SpectatorNode.StandingCoat, SpectatorNode.StandingClap];
export const STANDING_CHEER: readonly SpectatorNode[] = [SpectatorNode.StandingCheer, SpectatorNode.StandingCheer, SpectatorNode.StandingPoint];

/** The body node for a spectator who is `standing` or seated, `cheer`ing or calm, with look value `body` in 0..1. */
export function spectatorBody(standing: boolean, cheer: boolean, body: number): SpectatorNode {
  if (standing) return pickFrom(cheer ? STANDING_CHEER : STANDING_CALM, body);
  return pickFrom(cheer ? SEATED_CHEER : SEATED_CALM, body);
}
