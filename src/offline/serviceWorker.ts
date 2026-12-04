/**
 * The offline service worker: on install it caches the build's precache list under a versioned cache, on activate it
 * deletes the game's older caches, and on fetch it answers each request with the strategy fetchRoute picks.
 * It waits after installing until the page posts the skip-waiting message, which the page does only when the player
 * accepts the update prompt, so a running game is never switched to new files behind its back.
 * The build step bundles this file on its own as sw.js and injects the precache manifest; the logic lives in pure modules.
 */
import { precacheName, staleCaches } from './cacheNames';
import { FetchStrategy, routeRequest, type RouteContext } from './fetchRoute';
import { INDEX_FILE, SKIP_WAITING_MESSAGE, type PrecacheManifest } from './offlinePaths';

/** Injected by the build step (scripts/sw/serviceWorkerPlugin.ts). */
declare const __PRECACHE_MANIFEST__: PrecacheManifest;

/** The parts of the service worker events and global scope used here (the DOM lib lacks the WebWorker types). */
interface ExtendableEventLike extends Event {
  waitUntil(work: Promise<unknown>): void;
}
interface FetchEventLike extends ExtendableEventLike {
  readonly request: Request;
  respondWith(response: Promise<Response>): void;
}
interface MessageEventLike extends Event {
  readonly data: unknown;
}
interface WorkerScope {
  readonly registration: { readonly scope: string };
  skipWaiting(): Promise<void>;
  readonly clients: { claim(): Promise<void> };
  addEventListener(type: 'install' | 'activate', listener: (e: ExtendableEventLike) => void): void;
  addEventListener(type: 'fetch', listener: (e: FetchEventLike) => void): void;
  addEventListener(type: 'message', listener: (e: MessageEventLike) => void): void;
}

/** How long a page navigation waits for the network before the cached page answers, in milliseconds. */
const NETWORK_TIMEOUT_MS = 3000;
const NAVIGATE_MODE = 'navigate';
/** Bypasses the HTTP cache on install, so a new version never stores an old file. */
const RELOAD_CACHE_MODE: RequestCache = 'reload';

const worker = self as unknown as WorkerScope;
const manifest = __PRECACHE_MANIFEST__;
const cacheName = precacheName(manifest.version);
const context: RouteContext = { scope: worker.registration.scope, precached: new Set(manifest.urls) };
const indexUrl = new URL(INDEX_FILE, worker.registration.scope).href;

async function precache(): Promise<void> {
  const cache = await caches.open(cacheName);
  await cache.addAll(manifest.urls.map((url) => new Request(new URL(url, context.scope).href, { cache: RELOAD_CACHE_MODE })));
}

async function removeStaleCaches(): Promise<void> {
  await Promise.all(staleCaches(await caches.keys(), cacheName).map((name) => caches.delete(name)));
  await worker.clients.claim();
}

/** The cached copy, else the network's (stored for next time when it is a good same-origin response). */
async function cacheFirst(request: Request): Promise<Response> {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

/** The network's page within the timeout, else the cached index.html; network pages are not stored, so the
 *  cached page always matches the cached build files. */
async function networkFirst(request: Request): Promise<Response> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), NETWORK_TIMEOUT_MS); });
  const network = fetch(request).catch(() => null);
  const response = await Promise.race([network, timeout]);
  clearTimeout(timer);
  if (response) return response;
  const cached = await caches.match(indexUrl, { cacheName });
  return cached ?? (await network) ?? Response.error();
}

worker.addEventListener('install', (e) => e.waitUntil(precache()));
worker.addEventListener('activate', (e) => e.waitUntil(removeStaleCaches()));
worker.addEventListener('message', (e) => {
  if (e.data === SKIP_WAITING_MESSAGE) void worker.skipWaiting();
});
worker.addEventListener('fetch', (e) => {
  const { request } = e;
  const strategy = routeRequest({ method: request.method, url: request.url, navigate: request.mode === NAVIGATE_MODE }, context);
  if (strategy === FetchStrategy.CacheFirst) e.respondWith(cacheFirst(request));
  else if (strategy === FetchStrategy.NetworkFirst) e.respondWith(networkFirst(request));
});
