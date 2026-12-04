/**
 * Tests for the portal session with a fake adapter across a simulated visit: loading, a match, pause, results, a
 * rewarded ad and the next match, checking that every gameplayStart is followed by a gameplayStop and never repeated.
 * Ads mute the game only while they play and report gameplay stopped, and a target without rewarded ads never asks.
 * The portal's own mute setting silences the game independently of ads.
 */
import { describe, expect, it } from 'vitest';
import { AdResult, type PortalAdapter, type PortalMuteListener } from './portalAdapter';
import { PortalSession } from './portalSession';

/** A fake adapter that records its calls and answers ads with result. */
class FakeAdapter implements PortalAdapter {
  readonly calls: string[] = [];
  muteListener: PortalMuteListener | null = null;
  constructor(private readonly result: AdResult | Error) {}
  init(): Promise<void> { this.calls.push('init'); return Promise.resolve(); }
  loadingStart(): void { this.calls.push('loadingStart'); }
  loadingStop(): void { this.calls.push('loadingStop'); }
  gameplayStart(): void { this.calls.push('gameplayStart'); }
  gameplayStop(): void { this.calls.push('gameplayStop'); }
  happyTime(): void { this.calls.push('happyTime'); }
  requestRewardedAd(onStart: () => void): Promise<AdResult> {
    this.calls.push('rewardedAd');
    onStart();
    return this.result instanceof Error ? Promise.reject(this.result) : Promise.resolve(this.result);
  }
  watchMute(listener: PortalMuteListener): void { this.muteListener = listener; }
}

function session(result: AdResult | Error, rewardedAds = true): { s: PortalSession; fake: FakeAdapter; mutes: boolean[] } {
  const fake = new FakeAdapter(result);
  const mutes: boolean[] = [];
  return { s: new PortalSession(fake, rewardedAds, (m) => mutes.push(m)), fake, mutes };
}

/** Frames of a match: n frames with inPlay as given. */
function frames(s: PortalSession, inPlay: boolean, n: number): void {
  for (let i = 0; i < n; i += 1) s.frame(inPlay);
}

describe('PortalSession', () => {
  it('pairs every gameplay start with a stop across a whole visit', async () => {
    const { s, fake } = session(AdResult.Rewarded);
    await s.start();
    frames(s, false, 3);
    s.loaded();
    frames(s, true, 5);
    frames(s, false, 2);
    frames(s, true, 4);
    frames(s, false, 3);
    expect(await s.rewardedAd()).toBe(AdResult.Rewarded);
    frames(s, true, 2);
    frames(s, false, 1);
    s.celebrate();
    expect(fake.calls).toEqual([
      'init', 'loadingStart', 'loadingStop', 'gameplayStart', 'gameplayStop', 'gameplayStart', 'gameplayStop',
      'rewardedAd', 'gameplayStart', 'gameplayStop', 'happyTime',
    ]);
  });

  it('mutes only while the ad plays, also when the ad fails', async () => {
    const ok = session(AdResult.Rewarded);
    await ok.s.start();
    await ok.s.rewardedAd();
    expect(ok.mutes).toEqual([true, false]);
    const failed = session(new Error('sdk'));
    await failed.s.start();
    expect(await failed.s.rewardedAd()).toBe(AdResult.Unavailable);
    expect(failed.mutes).toEqual([true, false]);
  });

  it('never asks for an ad on a target without rewarded ads', async () => {
    const { s, fake } = session(AdResult.Rewarded, false);
    await s.start();
    expect(await s.rewardedAd()).toBe(AdResult.Unavailable);
    expect(fake.calls).not.toContain('rewardedAd');
  });

  it('honours the portal mute setting on top of ads', async () => {
    const { s, fake, mutes } = session(AdResult.Rewarded);
    await s.start();
    fake.muteListener?.(true);
    await s.rewardedAd();
    fake.muteListener?.(false);
    expect(mutes).toEqual([true, true, true, false]);
  });
});
