/**
 * Screens of the rewarded Story continue on portal builds: the offer after a lost run, the wait while the ad plays and
 * the confirmation of the extra life.
 * The offer follows the portals' rewarded-ad rules: the normal "No thanks" choice comes first and is at least as large
 * as the ad choice, both show together, and the ad button carries a video icon and says what the player gets.
 * The wait screen has no controls, so no input reaches the game while the ad covers it.
 */
import { make } from '@utku/engine';
import { button, focusFirst, markBack, markStatus, openScreen, type Screen } from '../screenKit';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** A film-camera pictogram (24 by 24 viewBox): a body and a lens wedge. */
const VIDEO_ICON_PATH = 'M3 6h12a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zm14 4 5-3v10l-5-3z';
const VIDEO_ICON_VIEWBOX = '0 0 24 24';
const VIDEO_ICON_SIZE = '1em';
const ICON_CLASS = 'ad-icon';
const HIDDEN = 'true';
/** The icon takes the button's text colour. */
const ICON_FILL = 'currentColor';

/** What the offer's buttons do. */
export interface ContinueOfferActions {
  /** Ends the run as a normal loss. */
  onDecline: () => void;
  /** Plays the rewarded ad. */
  onWatch: () => void;
}

/** A decorative video icon in front of the ad button's text (hidden from screen readers, which read the label). */
function videoIcon(parent: HTMLElement): void {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', VIDEO_ICON_VIEWBOX);
  svg.setAttribute('width', VIDEO_ICON_SIZE);
  svg.setAttribute('height', VIDEO_ICON_SIZE);
  svg.setAttribute('aria-hidden', HIDDEN);
  svg.setAttribute('class', ICON_CLASS);
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', VIDEO_ICON_PATH);
  path.setAttribute('fill', ICON_FILL);
  svg.append(path);
  parent.prepend(svg);
}

/** Offers lives extra lives for one rewarded ad after the run's last life was lost. */
export function continueOfferScreen(parent: HTMLElement, lives: number, actions: Readonly<ContinueOfferActions>): Screen {
  const root = openScreen(parent, true);
  make('h2', '', 'OUT OF LIVES', root);
  markStatus(make('p', 'tagline', `Watch an ad for ${lives} extra life and retry this fight, or end the run here.`, root));
  const row = make('div', 'menu-row', null, root);
  markBack(button(row, 'No thanks', actions.onDecline, 'primary'));
  videoIcon(button(row, `Watch ad: +${lives} life`, actions.onWatch));
  focusFirst(root);
  return { root };
}

/** Shown while the ad plays: no controls, so the game takes no input until the ad is over. */
export function adWaitScreen(parent: HTMLElement): Screen {
  const root = openScreen(parent, true);
  make('h2', '', 'AD PLAYING', root);
  markStatus(make('p', 'tagline', 'The game continues when the ad ends.', root));
  return { root };
}

/** Confirms the extra life before the retry. */
export function continueGrantedScreen(parent: HTMLElement, lives: number, onRetry: () => void, onQuit: () => void): Screen {
  const root = openScreen(parent, true);
  make('h2', '', 'EXTRA LIFE!', root);
  markStatus(make('p', 'tagline', `+${lives} life: one more try at this fight.`, root));
  const row = make('div', 'menu-row', null, root);
  button(row, 'Retry', onRetry, 'primary');
  button(row, 'Quit', onQuit, 'small');
  focusFirst(root);
  return { root };
}
