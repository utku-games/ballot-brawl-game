/**
 * Tests for the build targets and their switches: the web site keeps everything it had (service worker, fonts, online,
 * sharing, root paths) and no SDK or ads, while every portal gets relative paths and no service worker.
 * CrazyGames and Poki carry their own SDK and the rewarded continue and drop online play, fonts and outbound links.
 * Unknown target names are rejected; the test run itself is a web build, as `npm run dev` is.
 */
import { describe, expect, it } from 'vitest';
import { CURRENT_TARGET, SERVICE_WORKER_BUILD, TARGET } from './currentTarget';
import {
  CRAZYGAMES_SDK_URL, DEFAULT_TARGET, parsePortalTarget, POKI_SDK_URL, PORTAL_TARGETS, PortalTarget, RELATIVE_BASE, ROOT_BASE, TARGET_CONFIGS,
} from './portalTargets';

describe('target configs', () => {
  it('keeps the web site as it was', () => {
    expect(TARGET_CONFIGS[PortalTarget.Web]).toEqual({
      base: ROOT_BASE, serviceWorker: true, webFonts: true, sdkScript: null, online: true, shareLinks: true,
      outboundLinks: true, rewardedAds: false, preventPageScroll: false,
    });
  });

  it.each(PORTAL_TARGETS)('gives %s relative paths, no service worker and no share links', (target) => {
    const config = TARGET_CONFIGS[target];
    expect(config.base).toBe(RELATIVE_BASE);
    expect(config.serviceWorker).toBe(false);
    expect(config.shareLinks).toBe(false);
    expect(config.preventPageScroll).toBe(true);
  });

  it('loads each SDK only on its own portal, with the rewarded continue only there', () => {
    expect(TARGET_CONFIGS[PortalTarget.CrazyGames].sdkScript).toBe(CRAZYGAMES_SDK_URL);
    expect(TARGET_CONFIGS[PortalTarget.Poki].sdkScript).toBe(POKI_SDK_URL);
    expect(TARGET_CONFIGS[PortalTarget.Itch].sdkScript).toBeNull();
    for (const t of Object.values(PortalTarget)) expect(TARGET_CONFIGS[t].rewardedAds).toBe(TARGET_CONFIGS[t].sdkScript !== null);
  });

  it('drops online play, fonts and outbound links where the portal forbids external requests or links', () => {
    for (const t of [PortalTarget.CrazyGames, PortalTarget.Poki]) {
      expect(TARGET_CONFIGS[t]).toMatchObject({ online: false, webFonts: false, outboundLinks: false });
    }
    expect(TARGET_CONFIGS[PortalTarget.Itch]).toMatchObject({ online: true, webFonts: true, outboundLinks: true });
  });
});

describe('parsePortalTarget', () => {
  it('reads every target name, ignoring case and spaces', () => {
    for (const t of Object.values(PortalTarget)) expect(parsePortalTarget(` ${t.toUpperCase()} `)).toBe(t);
  });

  it('falls back to the web site when unset or empty and rejects unknown names', () => {
    expect(parsePortalTarget(undefined)).toBe(DEFAULT_TARGET);
    expect(parsePortalTarget('')).toBe(PortalTarget.Web);
    expect(parsePortalTarget('kongregate')).toBeNull();
  });
});

describe('current target', () => {
  it('is the web site in tests, with the service worker constant matching its config', () => {
    expect(CURRENT_TARGET).toBe(PortalTarget.Web);
    expect(TARGET).toBe(TARGET_CONFIGS[PortalTarget.Web]);
    expect(SERVICE_WORKER_BUILD).toBe(TARGET.serviceWorker);
  });
});
