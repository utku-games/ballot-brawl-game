/**
 * Tests for the saved Audio settings: migrating the old Sound On/Off flag and reading corrupt or partial values.
 * Sound on, sound off and a missing flag must each keep the player's choice, with both volumes at their defaults.
 * Every stored field falls back to its own default, so one bad value never resets the others.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_EFFECTS_VOLUME, DEFAULT_MUSIC_VOLUME } from '../audio/volumeModel';
import { audioLevels, DEFAULT_AUDIO, migrateAudio, parseAudio } from './audioSetting';

describe('migrateAudio from a save with only the Sound toggle', () => {
  it('keeps sound on as unmuted with the default volumes', () => {
    expect(migrateAudio({ muted: false })).toEqual({ audio: DEFAULT_AUDIO, muted: false });
  });

  it('keeps sound off as muted, so the game stays silent', () => {
    const loaded = migrateAudio({ muted: true });
    expect(loaded.muted).toBe(true);
    expect(loaded.audio).toEqual(DEFAULT_AUDIO);
    expect(audioLevels(loaded.audio, loaded.muted).muted).toBe(true);
  });

  it('treats a missing or corrupt flag as sound on', () => {
    expect(migrateAudio({})).toEqual({ audio: DEFAULT_AUDIO, muted: false });
    expect(migrateAudio({ muted: 'yes' })).toEqual({ audio: DEFAULT_AUDIO, muted: false });
  });

  it('keeps saved settings next to the flag', () => {
    const loaded = migrateAudio({ muted: true, audio: { music: 30, effects: 70, subtitles: true } });
    expect(loaded).toEqual({ audio: { music: 30, effects: 70, subtitles: true }, muted: true });
  });
});

describe('parseAudio', () => {
  it('defaults when nothing usable is stored', () => {
    for (const raw of [undefined, null, 'loud', 42, []]) expect(parseAudio(raw), String(raw)).toEqual(DEFAULT_AUDIO);
  });

  it('falls back field by field', () => {
    expect(parseAudio({ music: 'max', effects: 40, subtitles: 1 })).toEqual({ music: DEFAULT_MUSIC_VOLUME, effects: 40, subtitles: false });
    expect(parseAudio({ music: 20 })).toEqual({ music: 20, effects: DEFAULT_EFFECTS_VOLUME, subtitles: false });
  });

  it('snaps out-of-range volumes onto the slider', () => {
    expect(parseAudio({ music: 999, effects: -3, subtitles: true })).toEqual({ music: 100, effects: 0, subtitles: true });
  });
});

describe('audioLevels', () => {
  it('carries both volumes and the mute', () => {
    expect(audioLevels({ music: 20, effects: 90, subtitles: false }, false)).toEqual({ music: 20, effects: 90, muted: false });
  });
});
