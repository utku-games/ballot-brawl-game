/**
 * Online screens: the online menu (host, quick match, join by code or rejoin a dropped fight), the lobby with the room code and invite button where everyone
 * picks a fighter and the host picks the mode (1v1, 2v2 or Party), arena and items, status messages and the result.
 * The code box keeps its key presses to itself, so typing letters never reaches the fight controls or menu keys.
 * Every screen is built from the shared screen kit so it navigates like the other menus.
 */
import { make } from '@utku/engine';
import { fighterById } from '../../roster/roster';
import type { ShareCard } from '../../share/shareCards';
import { ShareKind } from '../../share/shareLink';
import type { OnlineMode } from '../../net/protocol';
import { ROOM_CODE_LENGTH } from '../../net/roomCode';
import { ARENA_ORDER, ARENA_STYLES, type ArenaKind } from '../../view/arenaKinds';
import { VISUALLY_HIDDEN_CLASS } from '../a11yStyles';
import { injectStyle } from '../injectStyle';
import { button, choiceGroup, focusFirst, markBack, markStatus, openScreen, portrait, type Screen } from '../screenKit';
import { shareChallengeButton, shareResultButton } from '../shareButtons';
import { THEME } from '../theme';

const ONLINE_CSS = `
.code-input { font: 700 28px ${THEME.font}; letter-spacing: 6px; text-align: center; text-transform: uppercase;
  width: 9em; max-width: 80vw; padding: 10px; border-radius: 12px; border: 2px solid ${THEME.panelEdge};
  background: ${THEME.panel}; color: ${THEME.ink}; }
.code-input:focus { outline: none; border-color: ${THEME.gold}; }
.room-code { font: 48px ${THEME.font}; color: ${THEME.gold}; letter-spacing: 8px; margin: 8px 0; }
.lobby-side { display: flex; flex-direction: column; align-items: center; gap: 6px; min-width: 120px; }
.lobby-team { display: flex; flex-direction: column; gap: 10px; }
.lobby-side img { width: 96px; height: 96px; border-radius: 50%; object-fit: cover; border: 3px solid ${THEME.panelEdge}; }
`;
const ENTER_KEY = 'Enter';
const INVITE_TEXT = 'Fight me in Ballot Brawl, online.';
/** Shown for a CPU slot whose fighter the host's page draws at the start. */
const RANDOM_LABEL = 'Random';
/** Spoken name of the room code box. */
const CODE_LABEL = 'Room code';
const SEAT_SEPARATOR = '; ';

function openOnline(parent: HTMLElement, overlay: boolean): HTMLElement {
  injectStyle('online', ONLINE_CSS);
  return openScreen(parent, overlay);
}

export interface OnlineMenuActions {
  onHost: () => void;
  /** Finds an opponent in the public quick-match rooms. */
  onQuick: () => void;
  onJoin: (typed: string) => void;
  /** Rejoins the fight whose link dropped, or null when there is none to rejoin. */
  onRejoin: (() => void) | null;
  onBack: () => void;
}

/** The online menu; error is shown above the buttons (a failed join, a lost connection) or null. */
export function onlineMenuScreen(parent: HTMLElement, error: string | null, actions: OnlineMenuActions): Screen {
  const root = openOnline(parent, false);
  make('h2', '', 'Online', root);
  make('p', '', 'Play friends on other devices: a 1v1, a 2v2 or a Party of up to four. One of you hosts a room and shares its code, or find a 1v1 opponent with Quick match.', root);
  if (error) markStatus(make('p', 'tagline', error, root));
  const col = make('div', 'menu-col', null, root);
  if (actions.onRejoin) button(col, 'Rejoin the fight', actions.onRejoin, 'primary');
  button(col, 'Host a room', actions.onHost, actions.onRejoin ? '' : 'primary');
  button(col, 'Quick match', actions.onQuick);
  const input = make('input', 'code-input', null, col);
  input.maxLength = ROOM_CODE_LENGTH + 2;
  input.placeholder = 'CODE';
  input.autocomplete = 'off';
  input.setAttribute('aria-label', CODE_LABEL);
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === ENTER_KEY) actions.onJoin(input.value);
  });
  input.addEventListener('keyup', (e) => e.stopPropagation());
  button(col, 'Join with code', () => actions.onJoin(input.value));
  markBack(button(col, 'Back', actions.onBack, 'small'));
  focusFirst(root);
  return { root };
}

/** A message with one button, for connecting, failures and lost connections. */
export function statusScreen(parent: HTMLElement, title: string, message: string, label: string, onButton: () => void): Screen {
  const root = openOnline(parent, false);
  make('h2', '', title, root);
  markStatus(make('p', '', message, root));
  markBack(button(root, label, onButton, 'small'));
  focusFirst(root);
  return { root };
}

/** One fighter slot in the lobby: who plays it and their pick (null while choosing, or Random for a CPU slot). */
export interface LobbyEntry {
  label: string;
  fighterId: string | null;
  /** True for a person, false for a CPU slot. */
  human: boolean;
  /** False while that person is choosing a fighter or still on the result screen. */
  here: boolean;
}

/** A mode button the host can press; allowed is false when the mode cannot seat everyone already in the room. */
export interface ModeChoice {
  label: string;
  mode: OnlineMode;
  sides: number;
  on: boolean;
  allowed: boolean;
}

/** What the lobby shows. */
export interface LobbyView {
  host: boolean;
  /** The room code to share, or null when unknown. */
  code: string | null;
  /** This page's own pick, or null while unchosen. */
  mine: string | null;
  /** Every side's slots, in order. */
  sides: LobbyEntry[][];
  /** The room's mode in words, for guests. */
  modeLabel: string;
  /** The host's mode buttons (empty for guests). */
  modes: ModeChoice[];
  canStart: boolean;
  /** Why the host cannot start yet, or null. */
  waiting: string | null;
  arena: ArenaKind;
  extras: boolean;
}

export interface LobbyActions {
  onPick: () => void;
  onMode: (mode: OnlineMode, sides: number) => void;
  onArena: (a: ArenaKind) => void;
  onExtras: (on: boolean) => void;
  onStart: () => void;
  onLeave: () => void;
}

/** What a lobby slot shows under its label: the pick, Choosing... or Random, noting a person away from the lobby. */
function entryText(entry: Readonly<LobbyEntry>): string {
  const name = entry.fighterId ? fighterById(entry.fighterId).name : entry.human ? 'Choosing...' : RANDOM_LABEL;
  return entry.human && !entry.here ? `${name} (away from lobby)` : name;
}

function entryBox(parent: HTMLElement, entry: Readonly<LobbyEntry>): void {
  const box = make('div', 'lobby-side', null, parent);
  make('div', 'card-nick', entry.label, box);
  if (entry.fighterId) portrait(box, entry.fighterId, fighterById(entry.fighterId).name);
  make('div', 'card-name', entryText(entry), box);
}

function sidesRow(root: HTMLElement, sides: readonly (readonly LobbyEntry[])[]): void {
  const seats = sides.flat().map((e) => `${e.label}: ${entryText(e)}`).join(SEAT_SEPARATOR);
  markStatus(make('p', VISUALLY_HIDDEN_CLASS, seats, root));
  const row = make('div', 'menu-row', null, root);
  sides.forEach((side, i) => {
    if (i > 0) make('span', 'tagline', 'VS', row);
    const col = make('div', 'lobby-team', null, row);
    for (const entry of side) entryBox(col, entry);
  });
}

function roomCode(root: HTMLElement, code: string): void {
  markStatus(make('div', 'room-code', code, root));
  const row = make('div', 'menu-row', null, root);
  shareChallengeButton(row, 'Share invite', INVITE_TEXT, { kind: ShareKind.Join, code });
}

function hostSettings(root: HTMLElement, view: Readonly<LobbyView>, actions: LobbyActions): void {
  choiceGroup(root, 'Mode', view.modes.map((m) => ({ label: m.label, on: m.on, pick: () => actions.onMode(m.mode, m.sides), allowed: m.allowed })));
  choiceGroup(root, 'Arena', ARENA_ORDER.map((a) => ({ label: ARENA_STYLES[a].label, on: view.arena === a, pick: () => actions.onArena(a), allowed: true })));
  choiceGroup(root, 'Items and hazards', [true, false].map((on) => ({
    label: on ? 'ON' : 'OFF', on: view.extras === on, pick: () => actions.onExtras(on), allowed: true,
  })));
}

export function lobbyScreen(parent: HTMLElement, view: Readonly<LobbyView>, actions: LobbyActions): Screen {
  const root = openOnline(parent, false);
  make('h2', '', 'Online lobby', root);
  if (view.code) roomCode(root, view.code);
  sidesRow(root, view.sides);
  button(root, view.mine ? 'Change fighter' : 'Choose fighter', actions.onPick, view.mine ? '' : 'primary');
  if (view.host) {
    hostSettings(root, view, actions);
    const start = button(root, 'Start fight', actions.onStart, 'primary');
    start.disabled = !view.canStart;
    if (view.waiting) markStatus(make('p', '', view.waiting, root));
  } else {
    const items = view.extras ? 'items on' : 'items off';
    markStatus(make('p', 'tagline', `${view.modeLabel}, ${ARENA_STYLES[view.arena].label}, ${items}. The host starts the fight.`, root));
  }
  button(root, 'Leave', actions.onLeave, 'small');
  focusFirst(root);
  return { root };
}

export function onlineResultScreen(parent: HTMLElement, title: string, card: Readonly<ShareCard>, onLobby: () => void, onLeave: () => void): Screen {
  const root = openScreen(parent, true);
  make('h2', '', title, root);
  const col = make('div', 'menu-col', null, root);
  button(col, 'Back to lobby', onLobby, 'primary');
  shareResultButton(col, card);
  button(col, 'Leave', onLeave);
  focusFirst(root);
  return { root };
}
