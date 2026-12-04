/**
 * The player-facing sentence for each way an online link can fail, shown on the online menu or status screens.
 * Every LinkFailure has exactly one entry, so adding a failure without explaining it is a type error.
 * The Unreachable text names strict office, school and mobile networks, the usual cause of a connection that never opens,
 * and the Offline text says online play needs a connection while the other modes keep working.
 */
import { LinkFailure } from '../net/linkFailure';

const FAILURE_TEXT: Readonly<Record<LinkFailure, string>> = {
  [LinkFailure.CodeTaken]: 'Could not open a room. Please try again.',
  [LinkFailure.RoomNotFound]: 'No room with that code. Check the code and that your friend is still hosting.',
  [LinkFailure.Network]: 'Could not reach the other player. Check your connection and try again.',
  [LinkFailure.Protocol]: 'The other game sent something unexpected, perhaps from a different version. Both of you reload the page.',
  [LinkFailure.Silent]: 'Connection lost. Your opponent may have lost signal or closed the game.',
  [LinkFailure.Unreachable]:
    'Could not connect in time. Strict office, school or mobile networks can block direct connections between players; '
    + 'try another network, such as a phone hotspot.',
  [LinkFailure.Offline]: 'You are offline. Online play needs an internet connection; every other mode works offline.',
};

/** The sentence the online screens show for failure. */
export function failureText(failure: LinkFailure): string {
  return FAILURE_TEXT[failure];
}
