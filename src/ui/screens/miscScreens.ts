/**
 * Smaller screens: the pause menu (with Move list and Audio buttons), the brawl result with its Share and Share replay buttons, the credits list and the full screen help.
 * Credits show every face with its source, author and licence, generated from the face pipeline's credits file (as
 * plain text on build targets without outbound links).
 * All of them are built from the shared screen kit so they look and navigate like the rest of the menus.
 */
import { make } from '@utku/engine';
import { TARGET } from '../../portal/currentTarget';
import { FACE_CREDITS } from '../../roster/credits';
import { fighterById } from '../../roster/roster';
import type { ShareCard } from '../../share/shareCards';
import { button, focusFirst, markBack, openScreen, portrait, type Screen } from '../screenKit';
import { shareReplayButton, shareResultButton } from '../shareButtons';

/** The pause menu; onMoves opens Player 1's move list and onAudio the Audio settings, each null to leave its button out. */
export function pauseScreen(parent: HTMLElement, onResume: () => void, onQuit: () => void, onMoves: (() => void) | null,
  onAudio: (() => void) | null): Screen {
  const root = openScreen(parent, true);
  make('h2', '', 'PAUSED', root);
  const col = make('div', 'menu-col', null, root);
  markBack(button(col, 'Resume', onResume, 'primary'));
  if (onMoves) button(col, 'Move list', onMoves);
  if (onAudio) button(col, 'Audio', onAudio);
  button(col, 'Quit to menu', onQuit);
  focusFirst(root);
  return { root };
}

export interface BrawlResultActions {
  onAgain: () => void;
  onSetup: () => void;
  onMenu: () => void;
}

/** The Brawl or Party result; replay is the fight's replay link text, or null when it is too long to share. */
export function brawlResultScreen(parent: HTMLElement, title: string, card: Readonly<ShareCard>, replay: string | null, actions: BrawlResultActions): Screen {
  const root = openScreen(parent, true);
  make('h2', '', title, root);
  const col = make('div', 'menu-col', null, root);
  button(col, 'Rematch', actions.onAgain, 'primary');
  shareResultButton(col, card);
  shareReplayButton(col, replay);
  button(col, 'Change setup', actions.onSetup);
  button(col, 'Main menu', actions.onMenu);
  focusFirst(root);
  return { root };
}

/** A link opening href in a new tab, or plain text when there is no href or the build target hides outbound links. */
function link(parent: HTMLElement, text: string, href: string): void {
  if (!href || !TARGET.outboundLinks) {
    make('span', '', text, parent);
    return;
  }
  const a = make('a', '', text, parent);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
}

const FULLSCREEN_HELP = [
  'This browser cannot hide its bars for a web page.',
  'On iPhone: tap Share, then Add to Home Screen, and open Ballot Brawl from your home screen. It opens full screen.',
  'Turning the phone sideways also gives the fight more room.',
] as const;

/** Explains how to play full screen where the browser cannot do it directly (iPhone Safari). */
export function fullscreenHelpScreen(parent: HTMLElement, onBack: () => void): Screen {
  const root = openScreen(parent, false);
  make('h2', '', 'Full screen', root);
  for (const line of FULLSCREEN_HELP) make('p', '', line, root);
  markBack(button(root, 'Back', onBack, 'primary'));
  focusFirst(root);
  return { root };
}

export function creditsScreen(parent: HTMLElement, onBack: () => void): Screen {
  const root = openScreen(parent, false);
  make('h2', '', 'Credits', root);
  make('p', '', 'Ballot Brawl is an unofficial parody. Nobody depicted endorses it. Face images are cropped, resized and masked '
    + 'from public domain or freely licensed photos on Wikimedia Commons and keep their original licences.', root);
  markBack(button(root, 'Back', onBack, 'small'));
  const list = make('div', 'credits', null, root);
  for (const c of FACE_CREDITS) {
    const row = make('div', 'credit', null, list);
    portrait(row, c.id, fighterById(c.id).name);
    const info = make('div', '', null, row);
    make('strong', '', `${fighterById(c.id).name}: `, info);
    link(info, c.file, c.sourceUrl);
    make('span', '', ` by ${c.author}, `, info);
    link(info, c.license, c.licenseUrl);
  }
  make('p', 'disclaimer', 'Code: MIT licence. Built on Three.js and the Utku engine. Title font: Bungee by David Jonathan Ross, '
    + 'SIL Open Font Licence 1.1.', root);
  focusFirst(root);
  return { root };
}
