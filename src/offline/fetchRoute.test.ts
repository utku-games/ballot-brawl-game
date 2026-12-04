/**
 * Tests for the service worker's routing: which requests come from the cache first, which from the network first,
 * and which pass through untouched and uncached.
 * Cross-origin requests, PeerJS signalling (on any host), other methods and unknown same-origin files are never cached.
 * The routing is pure, so the tests pass plain request descriptions.
 */
import { describe, expect, it } from 'vitest';
import { FetchStrategy, isPeerTraffic, routeRequest, scopePath, type RouteContext } from './fetchRoute';

const SCOPE = 'https://brawl.example/';
const CONTEXT: RouteContext = { scope: SCOPE, precached: new Set(['index.html', 'assets/index-AbC123.js', 'faces/goat.webp', 'manifest.webmanifest']) };

function route(url: string, navigate = false, method = 'GET'): FetchStrategy {
  return routeRequest({ method, url, navigate }, CONTEXT);
}

describe('routeRequest', () => {
  it('serves precached build files and faces from the cache first', () => {
    expect(route(`${SCOPE}assets/index-AbC123.js`)).toBe(FetchStrategy.CacheFirst);
    expect(route(`${SCOPE}manifest.webmanifest`)).toBe(FetchStrategy.CacheFirst);
    expect(route(`${SCOPE}faces/goat.webp`)).toBe(FetchStrategy.CacheFirst);
    expect(route(`${SCOPE}faces/someone-new.webp`)).toBe(FetchStrategy.CacheFirst);
  });

  it('fetches the page from the network first, including shared links with a query', () => {
    expect(route(SCOPE, true)).toBe(FetchStrategy.NetworkFirst);
    expect(route(`${SCOPE}?replay=abc`, true)).toBe(FetchStrategy.NetworkFirst);
    expect(route(`${SCOPE}index.html`)).toBe(FetchStrategy.NetworkFirst);
    expect(route(SCOPE)).toBe(FetchStrategy.NetworkFirst);
  });

  it('never caches cross-origin requests', () => {
    expect(route('https://fonts.googleapis.com/css2?family=Bungee')).toBe(FetchStrategy.Bypass);
    expect(route('https://0.peerjs.com/peerjs/id?ts=1')).toBe(FetchStrategy.Bypass);
    expect(route('https://other.example/assets/index-AbC123.js')).toBe(FetchStrategy.Bypass);
    expect(route('http://brawl.example/assets/index-AbC123.js')).toBe(FetchStrategy.Bypass);
  });

  it('never caches PeerJS signalling on the same origin, even on a navigation', () => {
    expect(route(`${SCOPE}peerjs/id?ts=1`)).toBe(FetchStrategy.Bypass);
    expect(route(`${SCOPE}signal/peerjs/abc/offer`, true)).toBe(FetchStrategy.Bypass);
  });

  it('passes through other methods, unknown files and unparseable URLs', () => {
    expect(route(`${SCOPE}assets/index-AbC123.js`, false, 'POST')).toBe(FetchStrategy.Bypass);
    expect(route(SCOPE, true, 'post')).toBe(FetchStrategy.Bypass);
    expect(route(`${SCOPE}api/stats`)).toBe(FetchStrategy.Bypass);
    expect(route(`${SCOPE}assets/index-Old999.js`)).toBe(FetchStrategy.Bypass);
    expect(route('not a url')).toBe(FetchStrategy.Bypass);
  });

  it('respects a sub-path scope', () => {
    const context = { ...CONTEXT, scope: 'https://brawl.example/game/' };
    expect(routeRequest({ method: 'GET', url: 'https://brawl.example/game/faces/goat.webp', navigate: false }, context)).toBe(FetchStrategy.CacheFirst);
    expect(routeRequest({ method: 'GET', url: 'https://brawl.example/other/', navigate: true }, context)).toBe(FetchStrategy.Bypass);
  });
});

describe('scopePath', () => {
  it('gives the path relative to the scope or null', () => {
    expect(scopePath(`${SCOPE}faces/goat.webp?x=1`, SCOPE)).toBe('faces/goat.webp');
    expect(scopePath('https://elsewhere.example/a', SCOPE)).toBeNull();
    expect(scopePath(`${SCOPE}a`, 'not a url')).toBeNull();
  });
});

describe('isPeerTraffic', () => {
  it('spots the PeerJS segment only as a whole segment', () => {
    expect(isPeerTraffic('peerjs/id')).toBe(true);
    expect(isPeerTraffic('faces/peerjs-fan.webp')).toBe(false);
  });
});
