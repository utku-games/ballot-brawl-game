/**
 * The build targets the game ships to (the direct web site, itch.io, CrazyGames, Poki and the offline desktop app) and what each one switches on.
 * A target fixes the base path, whether the offline service worker and web fonts are built in, which portal SDK script
 * is injected, and whether online play, share links, outbound links and the rewarded Story continue are offered.
 * The module has no imports and no enums, so the Vite config and the Node build scripts can load it as well as the game.
 */

/** Each target's name, as `PORTAL_TARGET` and the build script's argument spell it (plain constants, which the bundler inlines). */
export const WEB_TARGET = 'web';
export const ITCH_TARGET = 'itch';
export const CRAZYGAMES_TARGET = 'crazygames';
export const POKI_TARGET = 'poki';
export const DESKTOP_TARGET = 'desktop';

/** Every build target. */
export const PortalTarget = {
  Web: WEB_TARGET,
  Itch: ITCH_TARGET,
  CrazyGames: CRAZYGAMES_TARGET,
  Poki: POKI_TARGET,
  Desktop: DESKTOP_TARGET,
} as const;

export type PortalTarget = (typeof PortalTarget)[keyof typeof PortalTarget];

/** The environment variable that selects the target of a Vite build. */
export const PORTAL_TARGET_ENV = 'PORTAL_TARGET';

/** The target of a build that names none: the direct web site, unchanged from before portal builds existed. */
export const DEFAULT_TARGET: PortalTarget = PortalTarget.Web;

/** Base path of the direct web site, served from the domain root. */
export const ROOT_BASE = '/';
/** Base path of portal builds: portals serve the game from a subfolder or an iframe, so every path is relative. */
export const RELATIVE_BASE = './';

/** The CrazyGames HTML5 SDK v3 (https://docs.crazygames.com/sdk/intro/). */
export const CRAZYGAMES_SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
/** The Poki HTML5 SDK v2 (https://developers.poki.com/guide/sdk-html5). */
export const POKI_SDK_URL = 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js';

/** What one build target turns on and off. */
export interface TargetConfig {
  /** Vite's base path: ROOT_BASE for the web site, RELATIVE_BASE for portals. */
  readonly base: string;
  /** Builds and registers the offline service worker (sw.js). */
  readonly serviceWorker: boolean;
  /** The portal SDK script injected into index.html at build time, or null for none. */
  readonly sdkScript: string | null;
  /** Offers Online play (PeerJS through a public signalling server). */
  readonly online: boolean;
  /** Offers Share buttons and opens shared links (they lead to the page's own address). */
  readonly shareLinks: boolean;
  /** Renders the credits' source and licence links as links (otherwise as plain text). */
  readonly outboundLinks: boolean;
  /** Offers the rewarded-ad continue after a lost Story run. */
  readonly rewardedAds: boolean;
  /** Stops arrow keys, space and the wheel from scrolling the portal page around the game frame. */
  readonly preventPageScroll: boolean;
}

/** The direct web site: offline play, online, sharing and links, no SDK and no ads. */
const WEB: TargetConfig = {
  base: ROOT_BASE, serviceWorker: true, sdkScript: null, online: true, shareLinks: true,
  outboundLinks: true, rewardedAds: false, preventPageScroll: false,
};

/** Shared by every portal: relative paths, no service worker (the portal hosts and caches the files). */
const PORTAL_BASE = { base: RELATIVE_BASE, serviceWorker: false, preventPageScroll: true } as const;

/**
 * Per target settings. itch.io allows external requests and links, so it keeps online play and credit links,
 * but share links would point at its iframe's CDN address, so they are hidden. CrazyGames forbids links to a playable
 * web version and Poki blocks every external request, so both drop online play (PeerJS's public server and
 * room links) and outbound links, and both offer the rewarded continue through their SDK.
 */
export const TARGET_CONFIGS: Readonly<Record<PortalTarget, TargetConfig>> = {
  [PortalTarget.Web]: WEB,
  [PortalTarget.Itch]: {
    ...PORTAL_BASE, sdkScript: null, online: true, shareLinks: false, outboundLinks: true, rewardedAds: false,
  },
  [PortalTarget.CrazyGames]: {
    ...PORTAL_BASE, sdkScript: CRAZYGAMES_SDK_URL, online: false, shareLinks: false, outboundLinks: false,
    rewardedAds: true,
  },
  [PortalTarget.Poki]: {
    ...PORTAL_BASE, sdkScript: POKI_SDK_URL, online: false, shareLinks: false, outboundLinks: false,
    rewardedAds: true,
  },
  /**
   * The desktop app (scripts/desktop): the game's files inside an Electron shell, so it plays with no network. The shell
   * serves them itself, so there is no service worker; online play still works when the computer is online, share
   * links would point at the app's own address so they are hidden, and credit links open in the system browser.
   */
  [PortalTarget.Desktop]: {
    ...PORTAL_BASE, sdkScript: null, online: true, shareLinks: false, outboundLinks: true, rewardedAds: false,
  },
};

/** Every target, the web site first. */
export const ALL_TARGETS: readonly PortalTarget[] = Object.values(PortalTarget);

/** Every portal target (all but the web site). */
export const PORTAL_TARGETS: readonly PortalTarget[] = ALL_TARGETS.filter((t) => t !== PortalTarget.Web);

/** True when raw names a target. */
export function isPortalTarget(raw: string): raw is PortalTarget {
  return (ALL_TARGETS as readonly string[]).includes(raw);
}

/** The target named by raw (an environment variable or argument); DEFAULT_TARGET when empty, null when unknown. */
export function parsePortalTarget(raw: string | undefined): PortalTarget | null {
  const name = (raw ?? '').trim().toLowerCase();
  if (name === '') return DEFAULT_TARGET;
  return isPortalTarget(name) ? name : null;
}
