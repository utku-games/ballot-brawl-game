/**
 * Picks the portal adapter of this build's target: CrazyGames, Poki, or NO_PORTAL for the web site and itch.io.
 * The target is a build-time constant, so the bundler drops the adapters of the other portals from each build.
 * It is the only module that knows every adapter.
 */
import { CrazyGamesAdapter } from './crazyGamesAdapter';
import { CURRENT_TARGET } from './currentTarget';
import { NO_PORTAL, type PortalAdapter } from './portalAdapter';
import { PokiAdapter } from './pokiAdapter';
import { CRAZYGAMES_TARGET, POKI_TARGET } from './portalTargets';

/** A new adapter for this build's portal. */
export function adapterForTarget(): PortalAdapter {
  if (CURRENT_TARGET === CRAZYGAMES_TARGET) return new CrazyGamesAdapter();
  if (CURRENT_TARGET === POKI_TARGET) return new PokiAdapter();
  return NO_PORTAL;
}
