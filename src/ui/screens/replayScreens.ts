/**
 * Replay viewer screens: the control bar shown over a playing replay, the screen after it ends and the error screen.
 * The bar holds play/pause, speed, restart and exit buttons; the game updates its labels from the viewer state.
 * The error screen explains why a replay link cannot be played, with the sentence chosen by the replay module.
 */
import { make } from '@utku/engine';
import { injectStyle } from '../injectStyle';
import { button, focusFirst, markBack, markStatus, openScreen, type Screen } from '../screenKit';
import { THEME } from '../theme';

const REPLAY_CSS = `
.replay-bar { position: fixed; left: 50%; transform: translateX(-50%); bottom: max(12px, env(safe-area-inset-bottom));
  display: flex; gap: 8px; align-items: center; padding: 6px 10px; border-radius: 14px; background: rgba(10,8,30,0.72);
  font-family: ${THEME.bodyFont}; color: ${THEME.ink}; }
.replay-bar .replay-tag { font-family: ${THEME.font}; color: ${THEME.gold}; margin-right: 4px; }
`;
const REPLAY_TAG = 'REPLAY';

export interface ReplayBarActions {
  onPlay: () => void;
  onSpeed: () => void;
  onRestart: () => void;
  onExit: () => void;
}

export interface ReplayBar extends Screen {
  /** Shows the play/pause and speed button labels. */
  setLabels(play: string, speed: string): void;
}

/** The control bar of a playing replay. */
export function replayBar(parent: HTMLElement, actions: ReplayBarActions): ReplayBar {
  injectStyle('replay', REPLAY_CSS);
  const root = make('div', 'replay-bar', null, parent);
  make('span', 'replay-tag', REPLAY_TAG, root);
  const play = button(root, '', actions.onPlay, 'small');
  const speed = button(root, '', actions.onSpeed, 'small');
  button(root, 'Restart', actions.onRestart, 'small');
  button(root, 'Exit', actions.onExit, 'small');
  return {
    root,
    setLabels(playLabel: string, speedLabel: string): void {
      play.textContent = playLabel;
      speed.textContent = speedLabel;
    },
  };
}

export interface ReplayEndActions {
  onAgain: () => void;
  onMenu: () => void;
}

/** After a replay; note explains a replay that played out differently, or is null. */
export function replayEndScreen(parent: HTMLElement, note: string | null, actions: ReplayEndActions): Screen {
  const root = openScreen(parent, true);
  make('h2', '', 'END OF REPLAY', root);
  if (note) markStatus(make('p', '', note, root));
  const col = make('div', 'menu-col', null, root);
  button(col, 'Watch again', actions.onAgain, 'primary');
  button(col, 'Main menu', actions.onMenu);
  focusFirst(root);
  return { root };
}

/** Explains why a replay link cannot be played. */
export function replayErrorScreen(parent: HTMLElement, message: string, onBack: () => void): Screen {
  const root = openScreen(parent, false);
  make('h2', '', 'Replay unavailable', root);
  markStatus(make('p', '', message, root));
  markBack(button(root, 'Main menu', onBack, 'primary'));
  focusFirst(root);
  return { root };
}
