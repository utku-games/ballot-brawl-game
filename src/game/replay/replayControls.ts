/**
 * The replay viewer's control state: playing or paused and the playback speed, with the labels its buttons show.
 * Speed cycles through SPEEDS (normal, double, half) and scales the time the match session advances each frame.
 * Restarting keeps the chosen speed and starts playing; the state is an immutable value and the module is pure.
 */

/** Playback speeds in the order the speed button cycles through them; the first is the starting speed. */
export const SPEEDS: readonly number[] = [1, 2, 0.5];
const PLAY_LABEL = 'Play';
const PAUSE_LABEL = 'Pause';
const SPEED_SUFFIX = 'x';

export interface ReplayControlState {
  playing: boolean;
  /** Index into SPEEDS. */
  speedIndex: number;
}

/** A replay starts playing at normal speed. */
export const START_CONTROLS: Readonly<ReplayControlState> = { playing: true, speedIndex: 0 };

export function togglePlaying(s: Readonly<ReplayControlState>): ReplayControlState {
  return { ...s, playing: !s.playing };
}

export function nextSpeed(s: Readonly<ReplayControlState>): ReplayControlState {
  return { ...s, speedIndex: (s.speedIndex + 1) % SPEEDS.length };
}

/** The state after a restart: playing, at the same speed. */
export function restarted(s: Readonly<ReplayControlState>): ReplayControlState {
  return { ...s, playing: true };
}

/** Multiplier for the time the match advances per rendered frame. */
export function speedOf(s: Readonly<ReplayControlState>): number {
  return SPEEDS[s.speedIndex] ?? SPEEDS[0];
}

/** Label of the play/pause button: the action it performs. */
export function playLabel(s: Readonly<ReplayControlState>): string {
  return s.playing ? PAUSE_LABEL : PLAY_LABEL;
}

/** Label of the speed button, such as "2x". */
export function speedLabel(s: Readonly<ReplayControlState>): string {
  return `${speedOf(s)}${SPEED_SUFFIX}`;
}
