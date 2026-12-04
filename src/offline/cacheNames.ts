/**
 * Names the service worker's caches and picks the old ones to delete when a new version activates.
 * Every cache this game owns starts with one prefix and ends with the build version, so a new build never reads an
 * old build's files and caches of other apps on the same origin are left alone.
 * The module is pure; the worker passes in the cache names the browser reports.
 */

/** Prefix of every cache the game's service worker creates. */
export const CACHE_PREFIX = 'ballot-brawl-';

const PRECACHE_KIND = 'precache-';

/** The cache that holds a build version's files. */
export function precacheName(version: string): string {
  return `${CACHE_PREFIX}${PRECACHE_KIND}${version}`;
}

/** The game's caches other than current, which activation deletes; other apps' caches are never listed. */
export function staleCaches(existing: readonly string[], current: string): string[] {
  return existing.filter((name) => name.startsWith(CACHE_PREFIX) && name !== current);
}
