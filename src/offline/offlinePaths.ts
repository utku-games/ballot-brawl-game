/**
 * Names and shapes shared by the offline build step (scripts/sw), the service worker and the page that registers it.
 * Paths are relative to the site's base path (Vite's BASE_URL), which is also the service worker's scope.
 * The module has no imports, so the Node build scripts can load it as well as the browser code.
 */

/** The page every navigation falls back to when the network is gone. */
export const INDEX_FILE = 'index.html';

/** The service worker script written at the root of the build output. */
export const SERVICE_WORKER_FILE = 'sw.js';

/** A path segment PeerJS uses for its signalling requests; such requests are never cached. */
export const PEER_PATH_SEGMENT = 'peerjs';

/** The message the page posts to a waiting service worker when the player accepts the update. */
export const SKIP_WAITING_MESSAGE = 'skip-waiting';

/** What the build gives the service worker: the build-specific cache version and the paths to fetch on install. */
export interface PrecacheManifest {
  readonly version: string;
  readonly urls: readonly string[];
}
