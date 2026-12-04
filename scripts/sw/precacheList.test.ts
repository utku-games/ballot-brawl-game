/**
 * Tests for the precache list builder: which build and public files are kept, how paths are normalised and sorted,
 * and how the build-specific version follows the files' contents.
 * The version must change when any cached file changes and stay put for an identical build in any order.
 * The builder is pure, so the tests pass plain file lists.
 */
import { describe, expect, it } from 'vitest';
import { INDEX_FILE, SERVICE_WORKER_FILE } from '../../src/offline/offlinePaths.ts';
import { buildManifest, buildPrecacheList, isPrecacheable, normalizePath, precacheVersion } from './precacheList.ts';

const BUNDLE = ['index.html', 'assets/index-AbC123.js', 'assets/vendor-XyZ789.js', 'assets/index-AbC123.js.map', SERVICE_WORKER_FILE];
const PUBLIC = ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'faces/goat.webp', 'faces/barack-obama.webp'];

describe('buildPrecacheList', () => {
  it('keeps every hashed asset, index.html, the manifest, icons and faces, sorted', () => {
    expect(buildPrecacheList(BUNDLE, PUBLIC)).toEqual([
      'assets/index-AbC123.js', 'assets/vendor-XyZ789.js', 'faces/barack-obama.webp', 'faces/goat.webp',
      'icons/icon-192.png', 'icons/icon-512.png', INDEX_FILE, 'manifest.webmanifest',
    ]);
  });

  it('drops source maps, the worker itself, hidden folders and empty paths', () => {
    const list = buildPrecacheList([...BUNDLE, '.vite/manifest.json', 'faces/.DS_Store', ''], []);
    expect(list).not.toContain('assets/index-AbC123.js.map');
    expect(list).not.toContain(SERVICE_WORKER_FILE);
    expect(list.some((p) => p.includes('.vite') || p.includes('.DS_Store'))).toBe(false);
    expect(list).not.toContain('');
  });

  it('normalises Windows separators and leading slashes and removes duplicates', () => {
    expect(buildPrecacheList(['/index.html', './index.html'], ['faces\\goat.webp', 'faces/goat.webp'])).toEqual(['faces/goat.webp', INDEX_FILE]);
    expect(normalizePath('\\icons\\icon-192.png')).toBe('icons/icon-192.png');
  });

  it('judges single paths the same way', () => {
    expect(isPrecacheable('assets/a.js')).toBe(true);
    expect(isPrecacheable('/sw.js')).toBe(false);
    expect(isPrecacheable('assets/a.js.map')).toBe(false);
  });
});

describe('precacheVersion', () => {
  const entries = [{ url: INDEX_FILE, revision: 'aaa' }, { url: 'faces/goat.webp', revision: 'bbb' }];

  it('is an 8-digit hex string that ignores entry order', () => {
    const version = precacheVersion(entries);
    expect(version).toMatch(/^[0-9a-f]{8}$/);
    expect(precacheVersion([...entries].reverse())).toBe(version);
  });

  it('changes when any file content or path changes', () => {
    const version = precacheVersion(entries);
    expect(precacheVersion([entries[0], { url: 'faces/goat.webp', revision: 'ccc' }])).not.toBe(version);
    expect(precacheVersion([entries[0], { url: 'faces/pig.webp', revision: 'bbb' }])).not.toBe(version);
    expect(precacheVersion([...entries, { url: 'icons/icon-192.png', revision: 'ddd' }])).not.toBe(version);
  });
});

describe('buildManifest', () => {
  it('lists the precacheable entries and versions only those', () => {
    const kept = [{ url: INDEX_FILE, revision: 'a' }, { url: 'assets/x.js', revision: 'b' }];
    const manifest = buildManifest([...kept, { url: 'assets/x.js.map', revision: 'c' }, { url: SERVICE_WORKER_FILE, revision: 'd' }]);
    expect(manifest.urls).toEqual(['assets/x.js', INDEX_FILE]);
    expect(manifest.version).toBe(precacheVersion(kept));
  });

  it('gives an empty list for an empty build', () => {
    expect(buildManifest([]).urls).toEqual([]);
  });
});
