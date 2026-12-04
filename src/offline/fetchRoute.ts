/**
 * Decides how the service worker answers each request: from the cache first, from the network first, or not at all.
 * Hashed build files and faces come from the cache first, the page itself from the network first with the cached
 * index.html as the offline fallback, and everything else (other methods, other origins, PeerJS) passes through uncached.
 * The module is pure: the worker passes in the request's method, URL and mode plus its scope and precache list.
 */
import { FACE_FOLDER } from '../core/assets';
import { INDEX_FILE, PEER_PATH_SEGMENT } from './offlinePaths';

/** How a request is answered. */
export enum FetchStrategy {
  /** Not handled by the worker: the browser fetches it and nothing is cached. */
  Bypass = 'bypass',
  /** Served from the cache; a miss is fetched and stored. */
  CacheFirst = 'cache-first',
  /** Fetched from the network so updates arrive; the cached index.html answers when that fails. */
  NetworkFirst = 'network-first',
}

/** The parts of a request the routing looks at. */
export interface RouteRequest {
  readonly method: string;
  readonly url: string;
  /** True for page navigations (the request's mode is "navigate"). */
  readonly navigate: boolean;
}

/** The worker's scope URL and the paths (relative to it) in its precache list. */
export interface RouteContext {
  readonly scope: string;
  readonly precached: ReadonlySet<string>;
}

const GET_METHOD = 'GET';
const PATH_SEPARATOR = '/';
/** Face images are cached even when a face is missing from the precache list. */
const FACES_PREFIX = `${FACE_FOLDER}${PATH_SEPARATOR}`;

/** The parsed URL, or null when text is not an absolute URL (URL.canParse is missing in older Safari workers). */
function parseUrl(text: string): URL | null {
  try {
    return new URL(text);
  } catch (e) {
    if (e instanceof TypeError) return null;
    throw e;
  }
}

/** The URL's path relative to scope, or null when it is on another origin, outside the scope or not a URL. */
export function scopePath(url: string, scope: string): string | null {
  const target = parseUrl(url);
  const base = parseUrl(scope);
  if (!target || !base || target.origin !== base.origin || !target.pathname.startsWith(base.pathname)) return null;
  return target.pathname.slice(base.pathname.length);
}

/** True for PeerJS signalling requests, whichever server or path the build configures. */
export function isPeerTraffic(path: string): boolean {
  return path.split(PATH_SEPARATOR).includes(PEER_PATH_SEGMENT);
}

/** The strategy for request under the worker's context. */
export function routeRequest(request: Readonly<RouteRequest>, context: Readonly<RouteContext>): FetchStrategy {
  if (request.method.toUpperCase() !== GET_METHOD) return FetchStrategy.Bypass;
  const path = scopePath(request.url, context.scope);
  if (path === null || isPeerTraffic(path)) return FetchStrategy.Bypass;
  if (request.navigate || path === '' || path === INDEX_FILE) return FetchStrategy.NetworkFirst;
  if (context.precached.has(path) || path.startsWith(FACES_PREFIX)) return FetchStrategy.CacheFirst;
  return FetchStrategy.Bypass;
}
