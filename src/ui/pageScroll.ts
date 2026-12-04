/**
 * Keeps a portal page from scrolling while the game, inside the portal's frame, is played with the arrow keys or space.
 * Portals embed the game in a longer page, where these keys would scroll that page by default (Poki's HTML5 guide asks
 * games to prevent it); text fields and sliders keep their keys, so a room code can still be typed and a slider
 * stepped, and a focused button keeps space, which presses it.
 * The wheel is left alone so long menus still scroll; index.html's overscroll-behavior stops it reaching the portal page.
 */

/** The space bar's key value: it presses a focused button. */
const SPACE_KEY = ' ';
/** Keys whose default action scrolls the page. */
const SCROLL_KEYS: ReadonlySet<string> = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', SPACE_KEY]);
const KEYDOWN = 'keydown';

/** True when key's default action on target must stay: any key in a field or slider, space on a button. */
function keepsKey(target: EventTarget | null, key: string): boolean {
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLButtonElement && key === SPACE_KEY;
}

/** Cancels the page-scrolling defaults of the arrow keys and space on win. */
export function preventPageScroll(win: Window): void {
  win.addEventListener(KEYDOWN, (e: KeyboardEvent) => {
    if (SCROLL_KEYS.has(e.key) && !keepsKey(e.target, e.key)) e.preventDefault();
  });
}
