/**
 * The player-facing sentences for replay links: one per ReplayFailure, plus the note shown when a replay diverged.
 * Every ReplayFailure has exactly one entry, so adding a failure without explaining it is a type error.
 * The texts tell the player what to do next (ask for a new link, update the page) rather than what went wrong inside.
 */
import { ReplayError, ReplayFailure } from '../../core/errors';

const FAILURE_TEXT: Readonly<Record<ReplayFailure, string>> = {
  [ReplayFailure.TooLong]: 'This replay link is too long to play. Ask your friend to share the fight again.',
  [ReplayFailure.Corrupt]: 'This replay link is damaged or cut short. Ask your friend to copy the whole link again.',
  [ReplayFailure.Incompatible]:
    'This replay comes from a different version of Ballot Brawl. Reload the page, or ask for a link from the current version.',
};

/** Shown after a replay whose final state differs from the recorded one. */
export const DIVERGED_TEXT = 'This replay was recorded with a different version of the game, so the fight may have played out differently.';

/** The sentence for failure. */
export function replayFailureText(failure: ReplayFailure): string {
  return FAILURE_TEXT[failure];
}

/** The sentence for an error thrown while opening a replay; anything that is not a ReplayError counts as corrupt. */
export function replayErrorText(error: unknown): string {
  return replayFailureText(error instanceof ReplayError ? error.failure : ReplayFailure.Corrupt);
}
