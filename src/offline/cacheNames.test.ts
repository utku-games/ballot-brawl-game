/**
 * Tests for the cache names: each build version gets its own cache under the game's prefix.
 * Activation must delete every older cache of the game and keep the current one and other apps' caches.
 * The rules are pure, so the tests pass plain name lists.
 */
import { describe, expect, it } from 'vitest';
import { CACHE_PREFIX, precacheName, staleCaches } from './cacheNames';

describe('precacheName', () => {
  it('puts the version under the game prefix', () => {
    expect(precacheName('03e8d900')).toBe(`${CACHE_PREFIX}precache-03e8d900`);
    expect(precacheName('a')).not.toBe(precacheName('b'));
  });
});

describe('staleCaches', () => {
  it('lists the older game caches only', () => {
    const current = precacheName('new');
    const names = [precacheName('old'), current, precacheName('older'), 'other-app-cache', 'workbox-precache'];
    expect(staleCaches(names, current)).toEqual([precacheName('old'), precacheName('older')]);
  });

  it('lists nothing when only the current cache exists', () => {
    expect(staleCaches([precacheName('v1')], precacheName('v1'))).toEqual([]);
    expect(staleCaches([], precacheName('v1'))).toEqual([]);
  });
});
