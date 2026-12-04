/**
 * The "update available" banner: a small strip at the top of the menus offering Reload or Later.
 * It sits above every menu screen, is a named region with real buttons (mouse, touch, Tab and screen readers), and
 * announces itself through the menus' live region when it appears.
 * The update flow decides when it shows; this module only draws it and reports the choice.
 */
import { make } from '@utku/engine';
import { announce } from './liveRegion';
import { injectStyle } from './injectStyle';
import { MENU_CSS } from './menuStyles';
import { button } from './screenKit';
import { THEME } from './theme';

/** The player's two answers. */
export interface UpdateBannerActions {
  onReload(): void;
  onLater(): void;
}

const BANNER_CLASS = 'update-banner';
const REGION_ROLE = 'region';
/** Spoken name of the banner and its announcement. */
export const UPDATE_TITLE = 'Update available';
export const UPDATE_TEXT = 'A new version of Ballot Brawl is ready. Reload to play it; your saves are kept.';
const RELOAD_LABEL = 'Reload';
const LATER_LABEL = 'Later';

/** Above every menu screen and overlay, which stack in document order without a z-index. */
const BANNER_CSS = `
.${BANNER_CLASS} { position: fixed; z-index: 1000; top: max(8px, env(safe-area-inset-top)); left: 50%; transform: translateX(-50%);
  display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; max-width: min(640px, calc(100% - 16px));
  box-sizing: border-box; padding: 8px 12px; border-radius: 12px; background: ${THEME.panel}; border: 2px solid ${THEME.gold};
  color: ${THEME.ink}; font-family: ${THEME.bodyFont}; font-size: 14px; text-align: center; }
`;

/** Draws the banner in parent and returns its root; the caller removes it. */
export function showUpdateBanner(parent: HTMLElement, actions: UpdateBannerActions): HTMLElement {
  injectStyle('menu', MENU_CSS);
  injectStyle('update', BANNER_CSS);
  const root = make('div', BANNER_CLASS, null, parent);
  root.setAttribute('role', REGION_ROLE);
  root.setAttribute('aria-label', UPDATE_TITLE);
  make('span', '', UPDATE_TEXT, root);
  button(root, RELOAD_LABEL, actions.onReload, 'small primary');
  button(root, LATER_LABEL, actions.onLater, 'small');
  announce(`${UPDATE_TITLE}. ${UPDATE_TEXT}`);
  return root;
}
