/**
 * The Audio settings screen: the master Sound toggle, Music and Effects volume sliders and the Subtitles toggle.
 * It opens from the title screen as a page and from the pause menu as a dialog over the fight; Back returns to either.
 * Every control is keyboard and gamepad operable (left and right step a slider) and announces its new value.
 */
import { make } from '@utku/engine';
import type { RangeSpec } from '../../core/rangeStep';
import { button, focusFirst, group, markBack, openScreen, toggleButton, type Screen } from '../screenKit';
import { slider } from '../sliderControl';

/** What the Audio screen shows: the mute, both volumes on their slider range and the Subtitles switch. */
export interface AudioScreenSettings {
  muted: boolean;
  music: number;
  effects: number;
  range: Readonly<RangeSpec>;
  subtitles: boolean;
}

export interface AudioActions {
  /** Flips the master mute and returns whether sound is now muted. */
  onToggleMute: () => boolean;
  /** Sets the music volume and returns the value kept. */
  onMusic: (value: number) => number;
  /** Sets the effects volume and returns the value kept. */
  onEffects: (value: number) => number;
  /** Flips Subtitles and returns whether they are now on. */
  onToggleSubtitles: () => boolean;
  onBack: () => void;
}

const HEADING = 'AUDIO';
const GROUP_LABEL = 'Audio settings';
const MUSIC_LABEL = 'Music volume';
const EFFECTS_LABEL = 'Effects volume';
const SUBTITLES_HINT = 'Subtitles show who fired each special and finisher during a fight.';
const PERCENT = '%';
const percent = (value: number): string => `${value}${PERCENT}`;
const soundLabel = (on: boolean): string => (on ? 'Sound: On' : 'Sound: Off');
const subtitlesLabel = (on: boolean): string => (on ? 'Subtitles: On' : 'Subtitles: Off');

/** Builds the Audio screen; overlay makes it a dialog over a paused fight. */
export function audioScreen(parent: HTMLElement, settings: Readonly<AudioScreenSettings>, actions: AudioActions, overlay: boolean): Screen {
  const root = openScreen(parent, overlay);
  make('h2', '', HEADING, root);
  const col = group(root, 'menu-col', GROUP_LABEL);
  toggleButton(col, soundLabel, !settings.muted, () => !actions.onToggleMute());
  slider(col, { label: MUSIC_LABEL, range: settings.range, value: settings.music, valueText: percent }, actions.onMusic);
  slider(col, { label: EFFECTS_LABEL, range: settings.range, value: settings.effects, valueText: percent }, actions.onEffects);
  toggleButton(col, subtitlesLabel, settings.subtitles, actions.onToggleSubtitles);
  make('p', 'controls-hint', SUBTITLES_HINT, root);
  markBack(button(make('div', 'menu-col', null, root), 'Back', actions.onBack));
  focusFirst(root);
  return { root };
}
