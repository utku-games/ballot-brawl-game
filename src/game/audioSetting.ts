/**
 * The saved Audio settings: music and effects volumes and the Subtitles switch, next to the save's master mute.
 * Saves from before the sliders only hold the Sound On/Off flag: it stays the master mute and both volumes start at
 * their defaults, so a player who had sound off still hears nothing and one who had it on hears the usual mix.
 * Pure rules over the stored values, so the migration and the fallbacks for corrupt data are unit tested.
 */
import { DEFAULT_EFFECTS_VOLUME, DEFAULT_MUSIC_VOLUME, parseVolume, type AudioLevels } from '../audio/volumeModel';

export interface AudioSettings {
  /** Music volume in percent (0 to 100 in steps of 10). */
  music: number;
  /** Sound effects volume in percent (0 to 100 in steps of 10). */
  effects: number;
  /** Shows captions for the announced special and finisher names during fights. */
  subtitles: boolean;
}

/** Subtitles start off: the banner already shows each name, captions add who fired it. */
export const DEFAULT_SUBTITLES = false;
/** What a save without Audio settings means. */
export const DEFAULT_AUDIO: Readonly<AudioSettings> = {
  music: DEFAULT_MUSIC_VOLUME, effects: DEFAULT_EFFECTS_VOLUME, subtitles: DEFAULT_SUBTITLES,
};

/** The audio fields as they may sit in storage: anything, from any game version. */
export interface StoredAudio {
  audio?: unknown;
  muted?: unknown;
}

/** The audio part of a loaded save: the settings and the master mute. */
export interface LoadedAudio {
  audio: AudioSettings;
  muted: boolean;
}

function field(raw: unknown, key: keyof AudioSettings): unknown {
  return typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>)[key] : undefined;
}

/** Reads stored Audio settings, falling back to the default for each missing or corrupt value. */
export function parseAudio(raw: unknown): AudioSettings {
  const subtitles = field(raw, 'subtitles');
  return {
    music: parseVolume(field(raw, 'music'), DEFAULT_AUDIO.music),
    effects: parseVolume(field(raw, 'effects'), DEFAULT_AUDIO.effects),
    subtitles: typeof subtitles === 'boolean' ? subtitles : DEFAULT_AUDIO.subtitles,
  };
}

/** Loads the audio fields of a save of any version: the old Sound flag becomes the master mute, unchanged. */
export function migrateAudio(stored: Readonly<StoredAudio>): LoadedAudio {
  return { audio: parseAudio(stored.audio), muted: stored.muted === true };
}

/** The levels GameAudio applies for the settings and the master mute. */
export function audioLevels(settings: Readonly<AudioSettings>, muted: boolean): AudioLevels {
  return { music: settings.music, effects: settings.effects, muted };
}
