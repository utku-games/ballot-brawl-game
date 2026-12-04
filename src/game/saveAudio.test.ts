/**
 * Tests that the Audio settings persist in the save and that older saves load with the player's Sound choice intact.
 * A save written before the sliders, with sound on, off or no flag, loads with default volumes and the same mute.
 * Local storage is an in-memory stand-in on a stubbed window, since the save only needs getItem and setItem.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_AUDIO } from './audioSetting';
import { loadSave, storeSave } from './saveData';

const SAVE_KEY = 'ballot-brawl-save-v1';

let data: Map<string, string>;

beforeEach(() => {
  data = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
  vi.stubGlobal('window', { localStorage });
});

afterEach(() => vi.unstubAllGlobals());

const legacy = (extra: object): string => JSON.stringify({ best: {}, rivalriesWon: [], leaguesWon: [], controls: 'auto', ...extra });

describe('saved Audio settings', () => {
  it('start at the defaults with no save', () => {
    const save = loadSave();
    expect(save.audio).toEqual(DEFAULT_AUDIO);
    expect(save.muted).toBe(false);
  });

  it.each([
    ['sound on', { muted: false }, false],
    ['sound off', { muted: true }, true],
    ['no sound flag', {}, false],
  ])('migrate a save from before the sliders with %s', (_label, extra, muted) => {
    data.set(SAVE_KEY, legacy(extra));
    const save = loadSave();
    expect(save.muted).toBe(muted);
    expect(save.audio).toEqual(DEFAULT_AUDIO);
  });

  it('keep volumes and subtitles across a store and load', () => {
    const save = loadSave();
    save.audio = { music: 40, effects: 80, subtitles: true };
    save.muted = true;
    storeSave(save);
    const loaded = loadSave();
    expect(loaded.audio).toEqual({ music: 40, effects: 80, subtitles: true });
    expect(loaded.muted).toBe(true);
  });

  it('fall back to the defaults for a corrupt value', () => {
    data.set(SAVE_KEY, legacy({ audio: 'loud' }));
    expect(loadSave().audio).toEqual(DEFAULT_AUDIO);
  });
});
