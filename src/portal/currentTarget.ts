/**
 * The build target this bundle was built for, fixed at build time by the Vite config's defines (portalPlugin.ts).
 * Vitest and `npm run dev` load the same config, so without a `PORTAL_TARGET` they see the direct web site.
 * Game code reads TARGET's switches (online play, share links, rewarded ads) from here; CURRENT_TARGET and
 * SERVICE_WORKER_BUILD are plain constants so the bundler drops other portals' adapters and, on portals, the worker code.
 */
import { TARGET_CONFIGS, type PortalTarget, type TargetConfig } from './portalTargets';

/** Replaced by the Vite config with the target's name as a string literal. */
declare const __PORTAL_TARGET__: PortalTarget;
/** Replaced by the Vite config with the target's serviceWorker switch as a boolean literal. */
declare const __PORTAL_SERVICE_WORKER__: boolean;

/** The target of this build. */
export const CURRENT_TARGET: PortalTarget = __PORTAL_TARGET__;

/** True when this build registers the offline service worker (TARGET.serviceWorker, as a constant). */
export const SERVICE_WORKER_BUILD: boolean = __PORTAL_SERVICE_WORKER__;

/** The switches of this build's target. */
export const TARGET: TargetConfig = TARGET_CONFIGS[CURRENT_TARGET];
