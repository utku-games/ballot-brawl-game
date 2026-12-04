/**
 * The rewarded Story continue: when a run is lost on a build with rewarded ads, the player may watch one ad for one
 * extra life and retry the stage that ended the run, at most once per run.
 * The offer is optional and never pushed twice: declining, a failed ad or no ad at all ends the run exactly as a
 * normal loss (same score, no penalty), and a build without rewarded ads (the direct web site) never offers it.
 * storyAfterFight is the Story flow's decision after every fight; the module is pure.
 */
import { InvalidStateError } from '../core/errors';
import { RunStatus, type StoryRun } from './storyRun';

/** Lives a watched ad gives back: one more try at the stage that ended the run. */
export const REWARDED_CONTINUE_LIVES = 1;

/** Whether the run's one rewarded continue has been offered and settled. */
export interface ContinueOffer {
  readonly used: boolean;
}

/** A new run has not used its offer. */
export const FRESH_OFFER: ContinueOffer = { used: false };
/** The offer was answered (accepted or declined) or the ad was tried; it is never offered again in this run. */
export const USED_OFFER: ContinueOffer = { used: true };

/** What the Story flow shows after a fight. */
export enum StoryStep {
  /** The run goes on: the fight's result, then the next stage or a retry. */
  Continue = 'continue',
  /** The run was just lost and may be saved by watching an ad. */
  OfferContinue = 'offer-continue',
  /** The run is over (won, or lost without an offer): the end screen. */
  End = 'end',
}

/** True when a lost run may offer its rewarded continue. */
export function canOfferContinue(run: Readonly<StoryRun>, offer: Readonly<ContinueOffer>, rewardedAds: boolean): boolean {
  return rewardedAds && !offer.used && run.status === RunStatus.Lost;
}

/** The step after recording a fight into run. */
export function storyAfterFight(run: Readonly<StoryRun>, offer: Readonly<ContinueOffer>, rewardedAds: boolean): StoryStep {
  if (run.status === RunStatus.Fighting) return StoryStep.Continue;
  return canOfferContinue(run, offer, rewardedAds) ? StoryStep.OfferContinue : StoryStep.End;
}

/** The lost run brought back to its last stage with REWARDED_CONTINUE_LIVES; InvalidStateError unless it was lost. */
export function grantContinue(run: Readonly<StoryRun>): StoryRun {
  if (run.status !== RunStatus.Lost) throw new InvalidStateError('Only a lost story run can be continued');
  return { ...run, status: RunStatus.Fighting, continuesLeft: REWARDED_CONTINUE_LIVES };
}

/** The run and offer after the ad: rewarded gives the extra life, anything else leaves the loss as it was. */
export function settleContinue(run: Readonly<StoryRun>, rewarded: boolean): { run: StoryRun; offer: ContinueOffer } {
  return { run: rewarded ? grantContinue(run) : { ...run }, offer: USED_OFFER };
}
