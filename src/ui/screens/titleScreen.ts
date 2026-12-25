/**
 * The title screen: the game name, a one-line pitch, the parody disclaimer and the main menu.
 * Story, Rivalry Battles, Daily Challenge, Ranked, Training, Brawl, Party and Online start the modes; Credits lists every face image's author and licence; Audio opens the volume and subtitle settings, and toggles mute sound and reduce motion.
 * Online is listed only on build targets that allow it (not on CrazyGames or Poki).
 * A short controls hint (the keys as remapped, how to trigger directional moves and menu keys) and a Controls setting button adapt to touch screens, which also get a Full screen button until the game is full screen; Keys remaps the keyboard and Input display shows recent inputs in fights.
 */
import { schemeLabel, type ControlScheme } from '../../input/controlScheme';
import { make } from '@utku/engine';
import { TARGET } from '../../portal/currentTarget';
import { announce } from '../liveRegion';
import { button, focusFirst, group, openScreen, toggleButton, type Screen } from '../screenKit';

export interface TitleActions {
  onStory: () => void;
  onRivalry: () => void;
  onDaily: () => void;
  /** Opens the Ranked ladder. */
  onRanked: () => void;
  onTraining: () => void;
  onBrawl: () => void;
  onParty: () => void;
  onOnline: () => void;
  onTrophies: () => void;
  onCredits: () => void;
  onToggleMute: () => boolean;
  /** Opens the Audio settings (music and effects volumes, subtitles). */
  onAudio: () => void;
  /** Moves to the next Controls setting and returns it. */
  onCycleControls: () => ControlScheme;
  /** Flips the Reduced motion setting and returns whether motion is now reduced. */
  onToggleMotion: () => boolean;
  /** Opens the Keys screen to remap the keyboard. */
  onKeys: () => void;
  /** Flips the Input display setting and returns whether it is now on. */
  onToggleInputDisplay: () => boolean;
  /** Flips the touch layout between right- and left-handed and returns whether it is now left-handed. */
  onToggleLeftHanded: () => boolean;
  onFullscreen: () => void;
}

/** The title screen's settings and device facts. */
export interface TitleSettings {
  muted: boolean;
  controls: ControlScheme;
  reducedMotion: boolean;
  inputDisplay: boolean;
  leftHanded: boolean;
  /** The keyboard players' keys as remapped, for the controls hint. */
  keysHint: string;
  /** True on touch screens, which hide the keyboard hint. */
  touch: boolean;
  /** Shows the Full screen button (touch devices not yet full screen). */
  offerFullscreen: boolean;
}

const DISCLAIMER = 'Unofficial parody. Not affiliated with or endorsed by anyone depicted. No gore: losers just fall over.';
const MENU_HINT = 'Gamepads work too. Menus: arrows or D-pad, Enter or A, Escape or B goes back.';
const BUTTONS_HINT = 'Or use the on-screen buttons: drag the left side to move; Punch, Kick, Defend, Special and Taunt on the right.';
const MOVES_HINT = 'Punch or Kick while moving toward your rival for a charge move (flying punch, dropkick...), or away for an evasive one (backflip kick, spin kick...). Special fires your signature move, then recharges. Training lists every fighter\'s moves.';

const SETTINGS_LABEL = 'Settings';
const AUDIO_LABEL = 'Audio';
const soundLabel = (on: boolean): string => (on ? 'Sound: On' : 'Sound: Off');
const motionLabel = (on: boolean): string => (on ? 'Reduced motion: On' : 'Reduced motion: Off');
const inputDisplayLabel = (on: boolean): string => (on ? 'Input display: On' : 'Input display: Off');
const KEYS_LABEL = 'Keys';
const handLabel = (left: boolean): string => (left ? 'Touch: Left-handed' : 'Touch: Right-handed');

function settingsRow(col: HTMLElement, actions: TitleActions, settings: Readonly<TitleSettings>): void {
  const extras = group(col, 'menu-row', SETTINGS_LABEL);
  if (settings.offerFullscreen) button(extras, 'Full screen', actions.onFullscreen, 'small');
  toggleButton(extras, soundLabel, !settings.muted, () => !actions.onToggleMute());
  button(extras, AUDIO_LABEL, actions.onAudio, 'small');
  toggleButton(extras, motionLabel, settings.reducedMotion, actions.onToggleMotion);
  toggleButton(extras, inputDisplayLabel, settings.inputDisplay, actions.onToggleInputDisplay);
  if (!settings.touch) button(extras, KEYS_LABEL, actions.onKeys, 'small');
  else toggleButton(extras, handLabel, settings.leftHanded, actions.onToggleLeftHanded);
  const scheme = button(extras, schemeLabel(settings.controls), () => {
    scheme.textContent = schemeLabel(actions.onCycleControls());
    announce(scheme.textContent);
  }, 'small');
}

export function titleScreen(parent: HTMLElement, actions: TitleActions, settings: Readonly<TitleSettings>): Screen {
  const root = openScreen(parent, false);
  make('h1', '', 'BALLOT BRAWL', root);
  make('p', 'tagline', 'Politicians, tycoons and legends settle it the old-fashioned way.', root);
  const col = make('div', 'menu-col', null, root);
  button(col, 'Story', actions.onStory, 'primary');
  button(col, 'Rivalry Battles', actions.onRivalry);
  button(col, 'Daily Challenge', actions.onDaily);
  button(col, 'Ranked', actions.onRanked);
  button(col, 'Training', actions.onTraining);
  button(col, 'Brawl (up to 4v4)', actions.onBrawl);
  button(col, 'Party (free-for-all)', actions.onParty);
  if (TARGET.online) button(col, 'Online', actions.onOnline);
  button(col, 'Trophies', actions.onTrophies);
  button(col, 'Credits', actions.onCredits);
  settingsRow(col, actions, settings);
  if (!settings.touch) make('p', 'controls-hint', `${settings.keysHint} ${MENU_HINT}`, root);
  make('p', 'controls-hint', BUTTONS_HINT, root);
  make('p', 'controls-hint', MOVES_HINT, root);
  make('p', 'disclaimer', DISCLAIMER, root);
  focusFirst(root);
  return { root };
}
