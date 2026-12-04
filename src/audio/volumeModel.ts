/**
 * The volume model behind the Audio settings: music and effects levels from 0 to 100 in steps of 10, plus a master mute.
 * Levels map to Web Audio gains through a squared curve, so each slider step sounds like an even change in loudness.
 * Pure rules over numbers, shared by the settings screen, the save data and GameAudio's mixer.
 */
import { snapToRange, stepInRange, type RangeSpec, type StepDelta } from '../core/rangeStep';

/** Slider range of both volumes, in percent. */
export const VOLUME_RANGE: Readonly<RangeSpec> = { min: 0, max: 100, step: 10 };
/** Music volume of a new or migrated save: full, which matches the mix before the sliders existed. */
export const DEFAULT_MUSIC_VOLUME = 100;
/** Effects volume of a new or migrated save: full, which matches the mix before the sliders existed. */
export const DEFAULT_EFFECTS_VOLUME = 100;
/** Exponent of the level-to-gain curve; 2 makes equal slider steps sound roughly even. */
export const GAIN_CURVE_EXPONENT = 2;
/** Gain of a silent bus. */
export const SILENT_GAIN = 0;

/** The player's audio levels: both volumes in percent and the master mute. */
export interface AudioLevels {
  music: number;
  effects: number;
  muted: boolean;
}

/** Linear gains (0..1) for the music and effects buses. */
export interface MixGains {
  music: number;
  effects: number;
}

/** A stored volume snapped onto the slider range; anything that is not a finite number gives fallback. */
export function parseVolume(raw: unknown, fallback: number): number {
  return typeof raw === 'number' && Number.isFinite(raw) ? snapToRange(raw, VOLUME_RANGE) : snapToRange(fallback, VOLUME_RANGE);
}

/** The volume one slider step up or down, clamped to the range. */
export function stepVolume(level: number, delta: StepDelta): number {
  return stepInRange(level, VOLUME_RANGE, delta);
}

/** The bus gain (0..1) for a volume level, on the squared loudness curve. */
export function volumeGain(level: number): number {
  const span = VOLUME_RANGE.max - VOLUME_RANGE.min;
  const share = (snapToRange(level, VOLUME_RANGE) - VOLUME_RANGE.min) / span;
  return share ** GAIN_CURVE_EXPONENT;
}

/** The music and effects gains for the levels; the master mute silences both. */
export function mixGains(levels: Readonly<AudioLevels>): MixGains {
  if (levels.muted) return { music: SILENT_GAIN, effects: SILENT_GAIN };
  return { music: volumeGain(levels.music), effects: volumeGain(levels.effects) };
}
