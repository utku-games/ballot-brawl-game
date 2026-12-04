/**
 * Tests for the volume model: parsing stored volumes, stepping the sliders, the level-to-gain curve and the master mute.
 * Out-of-range and off-grid volumes snap onto the 0 to 100 range in steps of 10, and corrupt values fall back.
 * Full volume is unity gain, so the default mix sounds the same as before the sliders existed.
 */
import { describe, expect, it } from 'vitest';
import { StepDelta } from '../core/rangeStep';
import { DEFAULT_MUSIC_VOLUME, mixGains, parseVolume, SILENT_GAIN, stepVolume, volumeGain, VOLUME_RANGE } from './volumeModel';

describe('parseVolume', () => {
  it('keeps a valid level and snaps or clamps the rest', () => {
    expect(parseVolume(70, DEFAULT_MUSIC_VOLUME)).toBe(70);
    expect(parseVolume(67, DEFAULT_MUSIC_VOLUME)).toBe(70);
    expect(parseVolume(-5, DEFAULT_MUSIC_VOLUME)).toBe(VOLUME_RANGE.min);
    expect(parseVolume(400, DEFAULT_MUSIC_VOLUME)).toBe(VOLUME_RANGE.max);
  });

  it('falls back for values that are not finite numbers', () => {
    for (const raw of ['70', null, undefined, Number.NaN, Number.POSITIVE_INFINITY, {}, true]) {
      expect(parseVolume(raw, 40), String(raw)).toBe(40);
    }
  });
});

describe('stepVolume', () => {
  it('moves in steps of 10 and stops at the ends', () => {
    expect(stepVolume(50, StepDelta.Up)).toBe(60);
    expect(stepVolume(50, StepDelta.Down)).toBe(40);
    expect(stepVolume(100, StepDelta.Up)).toBe(100);
    expect(stepVolume(0, StepDelta.Down)).toBe(0);
  });
});

describe('volumeGain', () => {
  it('maps the ends to silence and unity and follows the squared curve between', () => {
    expect(volumeGain(0)).toBe(0);
    expect(volumeGain(100)).toBe(1);
    expect(volumeGain(50)).toBeCloseTo(0.25);
    expect(volumeGain(150)).toBe(1);
  });

  it('rises with every step', () => {
    let last = -1;
    for (let v = VOLUME_RANGE.min; v <= VOLUME_RANGE.max; v += VOLUME_RANGE.step) {
      expect(volumeGain(v)).toBeGreaterThan(last);
      last = volumeGain(v);
    }
  });
});

describe('mixGains', () => {
  it('gives music and effects their own gains', () => {
    expect(mixGains({ music: 50, effects: 100, muted: false })).toEqual({ music: 0.25, effects: 1 });
    expect(mixGains({ music: 100, effects: 0, muted: false })).toEqual({ music: 1, effects: 0 });
  });

  it('silences both when muted', () => {
    expect(mixGains({ music: 100, effects: 100, muted: true })).toEqual({ music: SILENT_GAIN, effects: SILENT_GAIN });
  });
});
