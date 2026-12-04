/**
 * The menus' polite live region: one visually hidden status element on the page that screen readers read out when
 * its text changes, for screen changes, choices, room status and results.
 * It lives outside every screen, so it survives the screens being rebuilt after each change.
 * Repeating the same text appends or drops a no-break space, so the change still registers as new.
 */
import { injectA11yStyle, VISUALLY_HIDDEN_CLASS } from './a11yStyles';

/** Id of the live region element. */
export const LIVE_REGION_ID = 'menu-live';
const REPEAT_MARK = ' ';
const LIVE_POLITE = 'polite';
const STATUS_ROLE = 'status';

function region(): HTMLElement {
  const found = document.getElementById(LIVE_REGION_ID);
  if (found) return found;
  injectA11yStyle();
  const el = document.createElement('div');
  el.id = LIVE_REGION_ID;
  el.className = VISUALLY_HIDDEN_CLASS;
  el.setAttribute('role', STATUS_ROLE);
  el.setAttribute('aria-live', LIVE_POLITE);
  el.setAttribute('aria-atomic', 'true');
  document.body.appendChild(el);
  return el;
}

/** Says text politely (after what the screen reader is reading). */
export function announce(text: string): void {
  const el = region();
  const current = el.textContent ?? '';
  el.textContent = current === text ? `${text}${REPEAT_MARK}` : text;
}

/** The text currently in the live region (for tests and diagnostics). */
export function lastAnnouncement(): string {
  return (document.getElementById(LIVE_REGION_ID)?.textContent ?? '').replace(REPEAT_MARK, '');
}
