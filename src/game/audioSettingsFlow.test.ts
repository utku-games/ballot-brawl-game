/**
 * Tests for the Audio settings flow on real DOM with a fake audio context and in-memory storage.
 * Moving a slider or flipping a toggle saves the setting at once and sets the matching bus gain at once.
 * The Subtitles switch is read live, and the screen opens as a page from the title and as a dialog from the pause menu.
 *
 * @vitest-environment jsdom
 */
import { AUDIO_DEFAULTS } from '@utku/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioMixer } from '../audio/audioMixer';
import { asAudioContext, FakeAudioContext, type FakeNode } from '../audio/fakeAudioContext';
import { GameAudio } from '../audio/gameAudio';
import type { Screen } from '../ui/screenKit';
import { AudioSettingsFlow } from './audioSettingsFlow';
import { loadSave } from './saveData';

interface Rig {
  flow: AudioSettingsFlow;
  music: FakeNode;
  effects: FakeNode;
  shown: { screen: Screen; overlay: boolean }[];
  back: string[];
}

function rig(): Rig {
  const mixer = new AudioMixer(() => asAudioContext(new FakeAudioContext()));
  const buses = mixer.buses as unknown as { music: FakeNode; effects: FakeNode };
  const shown: Rig['shown'] = [];
  const host = {
    show: (make: (p: HTMLElement) => Screen) => void shown.push({ screen: make(document.body), overlay: false }),
    showOverlay: (make: (p: HTMLElement) => Screen) => void shown.push({ screen: make(document.body), overlay: true }),
  };
  const flow = new AudioSettingsFlow(loadSave(), new GameAudio(mixer), host);
  return { flow, music: buses.music, effects: buses.effects, shown, back: [] };
}

function sliders(screen: Screen): HTMLInputElement[] {
  return [...screen.root.querySelectorAll<HTMLInputElement>('input[type="range"]')];
}

function buttonNamed(screen: Screen, prefix: string): HTMLButtonElement {
  const found = [...screen.root.querySelectorAll('button')].find((b) => b.textContent?.startsWith(prefix));
  expect(found, prefix).toBeDefined();
  return found as HTMLButtonElement;
}

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('AudioSettingsFlow', () => {
  it('applies a slider move to its own bus and saves it', () => {
    const r = rig();
    r.flow.open(false, () => r.back.push('title'));
    const [music, effects] = sliders(r.shown[0].screen);
    music.value = '50';
    music.dispatchEvent(new Event('input'));
    expect(r.music.gain.value).toBeCloseTo(AUDIO_DEFAULTS.MUSIC_BUS_GAIN * 0.25);
    expect(r.effects.gain.value).toBeCloseTo(AUDIO_DEFAULTS.SFX_BUS_GAIN);
    effects.value = '0';
    effects.dispatchEvent(new Event('input'));
    expect(r.effects.gain.value).toBe(0);
    expect(loadSave().audio).toEqual({ music: 50, effects: 0, subtitles: false });
  });

  it('mutes both buses from the Sound toggle and keeps the volumes for later', () => {
    const r = rig();
    expect(r.flow.toggleMute()).toBe(true);
    expect([r.music.gain.value, r.effects.gain.value]).toEqual([0, 0]);
    expect(loadSave().muted).toBe(true);
    r.flow.open(false, () => undefined);
    buttonNamed(r.shown[0].screen, 'Sound').click();
    expect(r.music.gain.value).toBeCloseTo(AUDIO_DEFAULTS.MUSIC_BUS_GAIN);
    expect(loadSave().muted).toBe(false);
  });

  it('switches Subtitles live and saves them', () => {
    const r = rig();
    expect(r.flow.subtitles).toBe(false);
    r.flow.open(true, () => undefined);
    buttonNamed(r.shown[0].screen, 'Subtitles').click();
    expect(r.flow.subtitles).toBe(true);
    expect(loadSave().audio?.subtitles).toBe(true);
  });

  it('opens as a page or a dialog and goes back where it came from', () => {
    const r = rig();
    r.flow.open(false, () => r.back.push('title'));
    r.flow.open(true, () => r.back.push('pause'));
    expect(r.shown.map((s) => [s.overlay, s.screen.root.getAttribute('role')])).toEqual([[false, 'region'], [true, 'dialog']]);
    for (const s of r.shown) buttonNamed(s.screen, 'Back').click();
    expect(r.back).toEqual(['title', 'pause']);
  });

  it('starts the saved levels on the buses', () => {
    localStorage.setItem('ballot-brawl-save-v1', JSON.stringify({ muted: false, audio: { music: 0, effects: 50, subtitles: true } }));
    const r = rig();
    expect(r.music.gain.value).toBe(0);
    expect(r.effects.gain.value).toBeCloseTo(AUDIO_DEFAULTS.SFX_BUS_GAIN * 0.25);
    expect(r.flow.subtitles).toBe(true);
  });
});
