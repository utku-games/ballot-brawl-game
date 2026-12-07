/**
 * Tests that the Reduced motion setting persists in the save and defaults for older saves, and that a stored value
 * that is not an object at all (null, a number, a list) loads as a fresh save instead of crashing.
 * A save written before the setting existed, or holding a corrupt value, loads as following the system.
 * Local storage is an in-memory stand-in on a stubbed window, since the save only needs getItem and setItem.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionPreference } from './motionSetting';
import { loadSave, storeSave } from './saveData';

const SAVE_KEY = 'ballot-brawl-save-v1';

/** A minimal in-memory Storage. */
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length(): number { return data.size; },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => [...data.keys()][index] ?? null,
    removeItem: (key: string) => void data.delete(key),
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

let localStorage: Storage;

beforeEach(() => {
  localStorage = memoryStorage();
  vi.stubGlobal('window', { localStorage });
});

afterEach(() => vi.unstubAllGlobals());

describe('saved Reduced motion setting', () => {
  it('defaults to following the system with no save', () => {
    expect(loadSave().motion).toBe(MotionPreference.System);
  });

  it('defaults to following the system for a save from before the setting', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ best: {}, rivalriesWon: [], leaguesWon: [], muted: true, controls: 'auto' }));
    const save = loadSave();
    expect(save.motion).toBe(MotionPreference.System);
    expect(save.muted).toBe(true);
  });

  it('ignores a corrupt value', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ motion: 'sideways' }));
    expect(loadSave().motion).toBe(MotionPreference.System);
  });

  it('keeps an explicit choice across a store and load', () => {
    const save = loadSave();
    save.motion = MotionPreference.Reduced;
    storeSave(save);
    expect(loadSave().motion).toBe(MotionPreference.Reduced);
  });
});

describe('a save that is not an object', () => {
  it.each(['null', '42', '[1,2]', '"text"'])('loads %s as a fresh save', (stored) => {
    localStorage.setItem(SAVE_KEY, stored);
    const save = loadSave();
    expect(save.best).toEqual({});
    expect(save.rivalriesWon).toEqual([]);
    expect(save.motion).toBe(MotionPreference.System);
  });
});
