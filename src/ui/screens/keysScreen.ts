/**
 * The Keys screen: every keyboard action of Player 1 and Player 2 as a button showing its key, a status line, and
 * Reset and Back buttons.
 * Pressing an action's button asks for a key; the screen updates in place (so focus stays on that button) to show
 * "Press a key" while it waits and the new key once bound, and the status line is announced.
 * Thin DOM layer: the remap rules live in input/keyRemap.ts and the key capture in game/keysFlow.ts.
 */
import { make } from '@utku/engine';
import { PlayerId } from '../../input/controlFrame';
import { keyName } from '../../input/keyNames';
import { ACTION_LABEL, KEY_ACTIONS, PLAYERS, type KeyAction, type KeyLayouts } from '../../input/keyRemap';
import { announce } from '../liveRegion';
import { button, focusFirst, group, markBack, markStatus, openScreen, type Screen } from '../screenKit';

const TITLE = 'Keys';
export const KEYS_HINT = 'Pick an action, then press its new key; Esc cancels. A key already in use swaps with it. Esc, P, Enter, Space and Tab stay for pausing and the menus.';
const WAITING = 'Press a key';
const PLAYER_LABEL: Readonly<Record<PlayerId, string>> = { [PlayerId.One]: 'Player 1 keys', [PlayerId.Two]: 'Player 2 keys' };

export interface KeysView {
  layouts: KeyLayouts;
  /** The action waiting for a key, or null. */
  listening: { player: PlayerId; action: KeyAction } | null;
  /** The status line: what just changed, or the hint. */
  message: string;
}

export interface KeysActions {
  onPick: (player: PlayerId, action: KeyAction) => void;
  onReset: () => void;
  onBack: () => void;
}

export interface KeysScreen extends Screen {
  /** Redraws the key buttons and the status line without rebuilding the screen. */
  update(view: Readonly<KeysView>): void;
}

function caption(view: Readonly<KeysView>, player: PlayerId, action: KeyAction): string {
  const waiting = view.listening?.player === player && view.listening.action === action;
  return `${ACTION_LABEL[action]}: ${waiting ? WAITING : keyName(view.layouts[player][action])}`;
}

export function keysScreen(parent: HTMLElement, view: Readonly<KeysView>, actions: KeysActions): KeysScreen {
  const root = openScreen(parent, false);
  make('h2', '', TITLE, root);
  make('p', '', KEYS_HINT, root);
  const buttons = new Map<string, { player: PlayerId; action: KeyAction; el: HTMLButtonElement }>();
  for (const player of PLAYERS) {
    const row = group(root, 'menu-row', PLAYER_LABEL[player]);
    make('h3', '', PLAYER_LABEL[player], row);
    for (const action of KEY_ACTIONS) {
      const el = button(row, caption(view, player, action), () => actions.onPick(player, action), 'small');
      buttons.set(`${player}:${action}`, { player, action, el });
    }
  }
  const status = markStatus(make('p', 'tagline', view.message, root));
  const col = make('div', 'menu-col', null, root);
  button(col, 'Reset to defaults', actions.onReset);
  markBack(button(col, 'Back', actions.onBack, 'small'));
  focusFirst(root);
  return {
    root,
    update(next: Readonly<KeysView>): void {
      for (const b of buttons.values()) b.el.textContent = caption(next, b.player, b.action);
      if (status.textContent !== next.message) {
        status.textContent = next.message;
        announce(next.message);
      }
    },
  };
}
