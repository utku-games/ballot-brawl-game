/**
 * Tests that GameAudio routes music and effects through their own buses with their own volumes, on a fake audio context.
 * Effects must reach the effects bus and never the music bus; soundtrack notes must reach the music bus and never the effects bus.
 * The master mute silences both buses and schedules no effects, and a context that is not running plays nothing.
 */
import { AUDIO_DEFAULTS } from '@utku/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MoveKind } from '../fight/moves';
import { AudioMixer } from './audioMixer';
import { asAudioContext, FakeAudioContext, type FakeNode } from './fakeAudioContext';
import { GameAudio } from './gameAudio';
import { Sfx } from './sfxTable';
import { MENU_TRACK } from './songs';

/** Long enough for the music sequencer's timer to run a few times. */
const MUSIC_TICK_WAIT_MS = 100;
/** Audio-clock seconds the fake context jumps ahead, so the first bar's notes fall due. */
const MUSIC_PLAYED_SECONDS = 2;

interface Rig {
  ctx: FakeAudioContext;
  audio: GameAudio;
  music: FakeNode;
  effects: FakeNode;
}

function rig(): Rig {
  const ctx = new FakeAudioContext();
  const mixer = new AudioMixer(() => asAudioContext(ctx));
  const buses = mixer.buses as unknown as { music: FakeNode; effects: FakeNode };
  return { ctx, audio: new GameAudio(mixer), music: buses.music, effects: buses.effects };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('GameAudio routing', () => {
  it('sends sound effects to the effects bus only', () => {
    const { ctx, audio, music, effects } = rig();
    audio.play(Sfx.Punch);
    const sources = ctx.sources();
    expect(sources.length).toBeGreaterThan(0);
    for (const s of sources) {
      expect(s.reaches(effects)).toBe(true);
      expect(s.reaches(music)).toBe(false);
    }
  });

  it('sends the soundtrack to the music bus only', () => {
    const { ctx, audio, music, effects } = rig();
    audio.playTrack(MENU_TRACK);
    ctx.currentTime = MUSIC_PLAYED_SECONDS;
    vi.advanceTimersByTime(MUSIC_TICK_WAIT_MS);
    const sources = ctx.sources();
    expect(sources.length).toBeGreaterThan(0);
    for (const s of sources) {
      expect(s.reaches(music)).toBe(true);
      expect(s.reaches(effects)).toBe(false);
    }
  });

  it('sets each bus from its own volume', () => {
    const { audio, music, effects } = rig();
    audio.setLevels({ music: 50, effects: 100, muted: false });
    expect(music.gain.value).toBeCloseTo(AUDIO_DEFAULTS.MUSIC_BUS_GAIN * 0.25);
    expect(effects.gain.value).toBeCloseTo(AUDIO_DEFAULTS.SFX_BUS_GAIN);
    audio.setLevels({ music: 100, effects: 30, muted: false });
    expect(music.gain.value).toBeCloseTo(AUDIO_DEFAULTS.MUSIC_BUS_GAIN);
    expect(effects.gain.value).toBeCloseTo(AUDIO_DEFAULTS.SFX_BUS_GAIN * 0.09);
  });

  it('starts at full volume on both buses, the mix from before the sliders', () => {
    const { music, effects } = rig();
    expect(music.gain.value).toBeCloseTo(AUDIO_DEFAULTS.MUSIC_BUS_GAIN);
    expect(effects.gain.value).toBeCloseTo(AUDIO_DEFAULTS.SFX_BUS_GAIN);
  });

  it('silences both buses and schedules no effects while muted or at zero effects', () => {
    const { ctx, audio, music, effects } = rig();
    audio.setLevels({ music: 100, effects: 100, muted: true });
    expect(music.gain.value).toBe(0);
    expect(effects.gain.value).toBe(0);
    audio.play(Sfx.Bell);
    audio.setLevels({ music: 100, effects: 0, muted: false });
    audio.playEvents([{ kind: 'block', attacker: 'a', target: 'b', move: MoveKind.Punch, x: 0, z: 0 }]);
    expect(ctx.sources()).toHaveLength(0);
  });

  it('silences both buses under a portal mute and restores the player levels after it', () => {
    const { ctx, audio, music, effects } = rig();
    audio.setLevels({ music: 50, effects: 100, muted: false });
    audio.setPortalMute(true);
    expect(music.gain.value).toBe(0);
    expect(effects.gain.value).toBe(0);
    audio.play(Sfx.Bell);
    expect(ctx.sources()).toHaveLength(0);
    audio.setLevels({ music: 100, effects: 100, muted: false });
    expect(music.gain.value).toBe(0);
    audio.setPortalMute(false);
    expect(music.gain.value).toBeCloseTo(AUDIO_DEFAULTS.MUSIC_BUS_GAIN);
    expect(effects.gain.value).toBeCloseTo(AUDIO_DEFAULTS.SFX_BUS_GAIN);
  });

  it('plays nothing before the context is unlocked, and unlocking resumes it', async () => {
    const { ctx, audio } = rig();
    ctx.state = 'suspended';
    audio.play(Sfx.Punch);
    expect(ctx.sources()).toHaveLength(0);
    audio.unlock();
    await vi.runAllTimersAsync();
    expect(ctx.resumed).toBe(1);
    audio.play(Sfx.Punch);
    expect(ctx.sources().length).toBeGreaterThan(0);
  });
});

describe('AudioMixer without Web Audio', () => {
  it('has no buses and ignores every call', async () => {
    const mixer = new AudioMixer(() => null);
    expect(mixer.buses).toBeNull();
    const audio = new GameAudio(mixer);
    audio.setLevels({ music: 10, effects: 10, muted: false });
    audio.play(Sfx.Punch);
    audio.playTrack(MENU_TRACK);
    audio.update();
    await mixer.unlock();
    expect(mixer.buses).toBeNull();
  });
});
