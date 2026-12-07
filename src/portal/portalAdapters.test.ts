/**
 * Tests for the thin SDK adapters against fake SDK globals: each forwards the documented calls, turns the SDK's ad
 * answers into AdResult, runs commercial breaks, and never throws when the SDK script is missing or misbehaves.
 * The fakes follow the documented minimum of CrazyGames SDK v3 and Poki SDK v2.
 * The adapters read window, so the tests give the Node test run a window object of their own.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CrazyGamesAdapter } from './crazyGamesAdapter';
import { AdResult, NO_PORTAL } from './portalAdapter';
import { PokiAdapter } from './pokiAdapter';

const host = globalThis as unknown as { window?: Record<string, unknown> };

function setWindow(globals: Record<string, unknown>): void {
  host.window = globals;
}

afterEach(() => {
  delete host.window;
  vi.restoreAllMocks();
});

function crazySdk(ad: 'finish' | 'error' | 'throw') {
  const game = { loadingStart: vi.fn(), loadingStop: vi.fn(), gameplayStart: vi.fn(), gameplayStop: vi.fn(), happytime: vi.fn(),
    settings: { muteAudio: true }, addSettingsChangeListener: vi.fn() };
  const requestAd = vi.fn((_type: string, cb: { adStarted: () => void; adFinished: () => void; adError: (e: unknown) => void }) => {
    if (ad === 'throw') throw new Error('boom');
    cb.adStarted();
    if (ad === 'finish') cb.adFinished();
    else cb.adError({ code: 'unfilled' });
  });
  return { init: vi.fn(() => Promise.resolve()), game, ad: { requestAd } };
}

describe('CrazyGamesAdapter', () => {
  it('forwards lifecycle calls and reads the mute setting', async () => {
    const sdk = crazySdk('finish');
    setWindow({ CrazyGames: { SDK: sdk } });
    const a = new CrazyGamesAdapter();
    await a.init();
    a.loadingStart(); a.loadingStop(); a.gameplayStart(); a.gameplayStop(); a.happyTime();
    for (const f of Object.values(sdk.game).filter((v) => typeof v === 'function' && v !== sdk.game.addSettingsChangeListener)) expect(f).toHaveBeenCalledOnce();
    const muted: boolean[] = [];
    a.watchMute((m) => muted.push(m));
    expect(muted).toEqual([true]);
  });

  it('rewards a finished ad only', async () => {
    for (const [mode, result] of [['finish', AdResult.Rewarded], ['error', AdResult.Unavailable], ['throw', AdResult.Unavailable]] as const) {
      setWindow({ CrazyGames: { SDK: crazySdk(mode) } });
      const a = new CrazyGamesAdapter();
      await a.init();
      const started = vi.fn();
      expect(await a.requestRewardedAd(started)).toBe(result);
    }
  });

  it('runs a break as a midgame ad and always lets the game go on', async () => {
    for (const mode of ['finish', 'error', 'throw'] as const) {
      const sdk = crazySdk(mode);
      setWindow({ CrazyGames: { SDK: sdk } });
      const a = new CrazyGamesAdapter();
      await a.init();
      await expect(a.requestBreak(() => undefined)).resolves.toBeUndefined();
      expect(sdk.ad.requestAd).toHaveBeenCalledWith('midgame', expect.any(Object));
    }
  });

  it('is inert without the SDK or after a failed init', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    setWindow({});
    const missing = new CrazyGamesAdapter();
    await missing.init();
    missing.gameplayStart();
    expect(await missing.requestRewardedAd(() => undefined)).toBe(AdResult.Unavailable);
    const sdk = crazySdk('finish');
    sdk.init = vi.fn(() => Promise.reject(new Error('init')));
    setWindow({ CrazyGames: { SDK: sdk } });
    const failed = new CrazyGamesAdapter();
    await failed.init();
    failed.gameplayStart();
    expect(sdk.game.gameplayStart).not.toHaveBeenCalled();
    expect(await failed.requestRewardedAd(() => undefined)).toBe(AdResult.Unavailable);
  });
});

describe('PokiAdapter', () => {
  function pokiSdk(shown: boolean | Error) {
    return {
      init: vi.fn(() => Promise.resolve()), gameLoadingFinished: vi.fn(), gameplayStart: vi.fn(), gameplayStop: vi.fn(),
      rewardedBreak: vi.fn((before?: () => void) => {
        before?.();
        return shown instanceof Error ? Promise.reject(shown) : Promise.resolve(shown);
      }),
      commercialBreak: vi.fn((before?: () => void) => {
        before?.();
        return shown instanceof Error ? Promise.reject(shown) : Promise.resolve();
      }),
    };
  }

  it('forwards loading and gameplay calls', async () => {
    const sdk = pokiSdk(true);
    setWindow({ PokiSDK: sdk });
    const a = new PokiAdapter();
    await a.init();
    a.loadingStart(); a.loadingStop(); a.gameplayStart(); a.gameplayStop(); a.happyTime();
    expect(sdk.gameLoadingFinished).toHaveBeenCalledOnce();
    expect(sdk.gameplayStart).toHaveBeenCalledOnce();
    expect(sdk.gameplayStop).toHaveBeenCalledOnce();
  });

  it('rewards only a shown rewarded break', async () => {
    for (const [shown, result] of [[true, AdResult.Rewarded], [false, AdResult.Unavailable], [new Error('x'), AdResult.Unavailable]] as const) {
      setWindow({ PokiSDK: pokiSdk(shown) });
      const a = new PokiAdapter();
      await a.init();
      const started = vi.fn();
      expect(await a.requestRewardedAd(started)).toBe(result);
      expect(started).toHaveBeenCalledOnce();
    }
  });

  it('runs a commercial break and survives a failing one', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    for (const shown of [true, new Error('x')]) {
      const sdk = pokiSdk(shown);
      setWindow({ PokiSDK: sdk });
      const a = new PokiAdapter();
      await a.init();
      const started = vi.fn();
      await expect(a.requestBreak(started)).resolves.toBeUndefined();
      expect(sdk.commercialBreak).toHaveBeenCalledOnce();
      expect(started).toHaveBeenCalledOnce();
    }
  });

  it('is inert without the SDK', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    setWindow({});
    const a = new PokiAdapter();
    await a.init();
    a.gameplayStart();
    expect(await a.requestRewardedAd(() => undefined)).toBe(AdResult.Unavailable);
    await expect(a.requestBreak(() => undefined)).resolves.toBeUndefined();
  });
});

describe('NO_PORTAL', () => {
  it('never has an ad', async () => {
    await NO_PORTAL.init();
    expect(await NO_PORTAL.requestRewardedAd(() => undefined)).toBe(AdResult.Unavailable);
    const started = vi.fn();
    await NO_PORTAL.requestBreak(started);
    expect(started).not.toHaveBeenCalled();
  });
});
