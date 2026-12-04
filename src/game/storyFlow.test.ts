/**
 * Tests for the Story flow's rewarded continue with a fake shell and a fake portal.
 * After the last life is lost a rewarded-ads build offers one continue, and a watched ad retries the same stage with one
 * life, while a failed ad, a declined offer or a web build ends the run on the normal game over screen.
 * Screens are built into jsdom only to read which one the flow showed.
 *
 * @vitest-environment jsdom
 */
import { createRng } from '@utku/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdResult } from '../portal/portalAdapter';
import { Category } from '../roster/rosterTypes';
import { RunStatus, STORY_CONTINUES } from '../story/storyRun';
import type { Screen } from '../ui/screenKit';
import type { MatchOutcome } from './matchSession';
import { loadSave } from './saveData';
import { StoryFlow, type StoryPortal, type StoryShell } from './storyFlow';

const SEED = 5;
const PLAYER = 'keir-starmer';
const LOSS = { winner: 1, playerTeamDamage: 30, final: null, replay: null } as unknown as MatchOutcome;

type Make = (parent: HTMLElement) => Screen;

/** The heading of the last screen shown through fn. */
function lastHeading(fn: ReturnType<typeof vi.fn>): string {
  const make = fn.mock.calls.at(-1)?.[0] as Make;
  const root = make(document.body).root;
  return root.querySelector('h1, h2')?.textContent ?? '';
}

function rig(rewardedAds: boolean, result: AdResult) {
  const shell = { show: vi.fn(), showOverlay: vi.fn(), startMatch: vi.fn(), showTitle: vi.fn(), play: vi.fn() };
  const portal = { rewardedAds, rewardedAd: vi.fn(() => Promise.resolve(result)), celebrate: vi.fn() };
  const flow = new StoryFlow(shell as StoryShell, loadSave(), createRng(SEED), portal as StoryPortal);
  flow.begin(Category.Politicians, PLAYER);
  return { flow, shell, portal };
}

/** Loses every life of the run. */
function loseAll(flow: StoryFlow): void {
  for (let i = 0; i < STORY_CONTINUES; i += 1) flow.fightEnded(LOSS);
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('StoryFlow rewarded continue', () => {
  it('offers a continue after the last life on a rewarded-ads build', () => {
    const { flow, shell } = rig(true, AdResult.Rewarded);
    loseAll(flow);
    expect(lastHeading(shell.showOverlay)).toBe('OUT OF LIVES');
    expect(flow.current?.status).toBe(RunStatus.Lost);
  });

  it('retries the same stage with one life after a watched ad, and does not offer twice', async () => {
    const { flow, shell, portal } = rig(true, AdResult.Rewarded);
    loseAll(flow);
    const stage = flow.current?.stageIndex;
    await flow.acceptContinue();
    expect(portal.rewardedAd).toHaveBeenCalledOnce();
    expect(lastHeading(shell.showOverlay)).toBe('EXTRA LIFE!');
    expect(flow.current).toMatchObject({ status: RunStatus.Fighting, continuesLeft: 1, stageIndex: stage });
    flow.fightEnded(LOSS);
    expect(flow.current?.status).toBe(RunStatus.Lost);
    expect(lastHeading(shell.show)).toBe('GAME OVER');
    await flow.acceptContinue();
    expect(portal.rewardedAd).toHaveBeenCalledOnce();
  });

  it('ends the run normally when the ad fails', async () => {
    const { flow, shell } = rig(true, AdResult.Unavailable);
    loseAll(flow);
    const before = flow.current;
    await flow.acceptContinue();
    expect(flow.current).toEqual(before);
    expect(lastHeading(shell.show)).toBe('GAME OVER');
  });

  it('ends the run normally when the offer is declined', () => {
    const { flow, shell, portal } = rig(true, AdResult.Rewarded);
    loseAll(flow);
    flow.declineContinue();
    expect(portal.rewardedAd).not.toHaveBeenCalled();
    expect(lastHeading(shell.show)).toBe('GAME OVER');
  });

  it('never offers on the web build', () => {
    const { flow, shell } = rig(false, AdResult.Rewarded);
    loseAll(flow);
    expect(lastHeading(shell.show)).toBe('GAME OVER');
    expect(shell.showOverlay.mock.calls.map(([make]) => (make as Make)(document.body).root.querySelector('h2')?.textContent))
      .not.toContain('OUT OF LIVES');
  });
});
