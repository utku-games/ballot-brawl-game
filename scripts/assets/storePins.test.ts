/**
 * Tests the store pin parser against the real pin file and against broken ones.
 * Every broken field must raise AssetPinError, never fetch something else.
 * Reads store-assets.json once; no network.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AssetPinError, parseStorePins } from './storePins.ts';

describe('parseStorePins', () => {
  it('reads the repository pin file', () => {
    const pins = parseStorePins(JSON.parse(readFileSync('store-assets.json', 'utf8')));
    expect(pins.tag).toMatch(/^v\d+\.\d+\.\d+$/);
    expect(pins.ids.length).toBeGreaterThan(0);
  });

  it.each([
    null,
    { tag: '0.11.0', ids: ['a'] },
    { tag: 'v0.11.0', ids: [] },
    { tag: 'v0.11.0', ids: ['Bad Id'] },
    { tag: 'v0.11.0', ids: ['a', 'a'] },
  ])('refuses %j', (data) => {
    expect(() => parseStorePins(data)).toThrow(AssetPinError);
  });
});
