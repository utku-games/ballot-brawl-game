/**
 * Tests for the rewarded Story continue rule: offered only for a lost run, only on builds with rewarded ads and only
 * once per run; a watched ad gives one life back at the same stage, and a failed or missing ad leaves the loss untouched.
 * storyAfterFight is checked through a whole run recorded fight by fight, as the Story flow does.
 * A web build (no rewarded ads) never reaches the offer.
 */
import { createRng } from '@utku/engine';
import { describe, expect, it } from 'vitest';
import { InvalidStateError } from '../core/errors';
import { Category } from '../roster/rosterTypes';
import { buildLadder } from './ladder';
import {
  canOfferContinue, FRESH_OFFER, grantContinue, REWARDED_CONTINUE_LIVES, settleContinue, storyAfterFight, StoryStep, USED_OFFER,
} from './rewardedContinue';
import { recordFight, RunStatus, runScore, startRun, STORY_CONTINUES, type StoryRun } from './storyRun';

const PLAYER = 'keir-starmer';
const SEED = 3;
const DAMAGE = 40;
const LOSS = { won: false, damageTaken: DAMAGE };
const WIN = { won: true, damageTaken: DAMAGE };

function freshRun(): StoryRun {
  return startRun(Category.Politicians, PLAYER, buildLadder(Category.Politicians, PLAYER, createRng(SEED)));
}

/** A run that won one fight and then lost every life. */
function lostRun(): StoryRun {
  let run = recordFight(freshRun(), WIN);
  for (let i = 0; i < STORY_CONTINUES; i += 1) run = recordFight(run, LOSS);
  return run;
}

describe('canOfferContinue', () => {
  it('offers only for a lost run with rewarded ads and an unused offer', () => {
    const lost = lostRun();
    expect(lost.status).toBe(RunStatus.Lost);
    expect(canOfferContinue(lost, FRESH_OFFER, true)).toBe(true);
    expect(canOfferContinue(lost, FRESH_OFFER, false)).toBe(false);
    expect(canOfferContinue(lost, USED_OFFER, true)).toBe(false);
    expect(canOfferContinue(freshRun(), FRESH_OFFER, true)).toBe(false);
  });
});

describe('storyAfterFight through a run', () => {
  it('goes on while lives remain, then offers once, then ends', () => {
    let run = freshRun();
    const steps: StoryStep[] = [];
    for (let i = 0; i < STORY_CONTINUES; i += 1) {
      run = recordFight(run, LOSS);
      steps.push(storyAfterFight(run, FRESH_OFFER, true));
    }
    expect(steps).toEqual([StoryStep.Continue, StoryStep.Continue, StoryStep.OfferContinue]);
    const settled = settleContinue(run, true);
    expect(settled.run.status).toBe(RunStatus.Fighting);
    expect(settled.run.continuesLeft).toBe(REWARDED_CONTINUE_LIVES);
    expect(settled.run.stageIndex).toBe(run.stageIndex);
    expect(settled.run.totalDamage).toBe(run.totalDamage);
    const again = recordFight(settled.run, LOSS);
    expect(storyAfterFight(again, settled.offer, true)).toBe(StoryStep.End);
  });

  it('never offers on the web build', () => {
    let run = freshRun();
    for (let i = 0; i < STORY_CONTINUES; i += 1) run = recordFight(run, LOSS);
    expect(storyAfterFight(run, FRESH_OFFER, false)).toBe(StoryStep.End);
  });

  it('ends a won run without an offer', () => {
    let run = freshRun();
    while (run.status === RunStatus.Fighting) run = recordFight(run, WIN);
    expect(storyAfterFight(run, FRESH_OFFER, true)).toBe(StoryStep.End);
  });
});

describe('settleContinue', () => {
  it('leaves a failed ad as the normal loss, with the same score, and uses the offer', () => {
    const lost = lostRun();
    const settled = settleContinue(lost, false);
    expect(settled.run).toEqual(lost);
    expect(runScore(settled.run)).toEqual(runScore(lost));
    expect(settled.offer).toEqual(USED_OFFER);
  });

  it('grants a continue only to a lost run', () => {
    expect(() => grantContinue(freshRun())).toThrow(InvalidStateError);
    expect(grantContinue(lostRun()).status).toBe(RunStatus.Fighting);
  });
});
