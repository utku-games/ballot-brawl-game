/**
 * DOM side of menu focus: finds a screen's controls, moves focus between them by the pure focusNav rules, clicks the
 * focused one or the screen's Back control, and remembers and restores the focused control by its name.
 * It also reads what a screen should announce (its heading and status lines) and labels the screen by its heading.
 * Mouse and touch users never need it, since every control is an ordinary button, input or link.
 */
import { nextFocus, NO_FOCUS, restoreIndex, type NavBox, type NavDirection, type SavedFocus } from './focusNav';
import type { ScreenSummary } from './menuAnnouncement';

/** Attribute marking the control that Escape or gamepad B presses (Back, Resume, Cancel). */
export const NAV_BACK_ATTR = 'data-nav-back';
/** Attribute marking status text a screen announces with its heading (a score, the lobby's waiting note). */
export const ANNOUNCE_ATTR = 'data-announce';
const NAVIGABLE_SELECTOR = 'button:not(:disabled), input:not(:disabled), a[href]';
const HEADING_SELECTOR = 'h1, h2';
const HIDDEN_SELECTOR = '[hidden], [aria-hidden="true"]';
const HEADING_ID_PREFIX = 'screen-heading-';
const LABELLED_BY = 'aria-labelledby';
const STATUS_SEPARATOR = ' ';
let headingCount = 0;

function hasLayout(el: HTMLElement): boolean {
  return el.getClientRects().length > 0;
}

/** Every enabled control of a screen in document order, without hidden ones. */
export function navigableElements(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(NAVIGABLE_SELECTOR)].filter((el) => !el.closest(HIDDEN_SELECTOR));
}

/** The controls focus can move to: the drawn ones, or all of them when the page has no layout (tests, hidden page). */
function liveControls(root: HTMLElement): HTMLElement[] {
  const all = navigableElements(root);
  const drawn = all.filter(hasLayout);
  return drawn.length > 0 ? drawn : all;
}

function box(el: HTMLElement): NavBox {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, width: r.width, height: r.height };
}

/** The name a control is remembered by: its aria-label, else its text. */
export function focusKey(el: Element): string {
  return (el.getAttribute('aria-label') ?? el.textContent ?? '').trim();
}

function focusAt(list: readonly HTMLElement[], index: number): void {
  if (index === NO_FOCUS) return;
  list[index].focus({ preventScroll: true });
  list[index].scrollIntoView?.({ block: 'nearest' });
}

/** Moves focus one step in a direction; with nothing focused in the screen, focuses its first control. */
export function moveFocus(root: HTMLElement, dir: NavDirection): void {
  const list = liveControls(root);
  focusAt(list, nextFocus(list.map(box), list.indexOf(document.activeElement as HTMLElement), dir));
}

/** Clicks the focused control, or focuses the first one when focus is outside the screen. */
export function activateFocus(root: HTMLElement): void {
  const focused = document.activeElement;
  if (focused instanceof HTMLElement && focused !== document.body && root.contains(focused)) {
    focused.click();
    return;
  }
  const list = liveControls(root);
  focusAt(list, list.length > 0 ? 0 : NO_FOCUS);
}

/** Clicks the screen's Back control; false when the screen has none. */
export function goBack(root: HTMLElement): boolean {
  const back = root.querySelector<HTMLElement>(`[${NAV_BACK_ATTR}]:not(:disabled)`);
  back?.click();
  return back !== null;
}

/** The focused control of a screen by name and position, or null when focus is elsewhere. */
export function rememberFocus(root: HTMLElement): SavedFocus | null {
  const list = navigableElements(root);
  const index = list.indexOf(document.activeElement as HTMLElement);
  return index < 0 ? null : { key: focusKey(list[index]), index };
}

/** Focuses the control a screen had when it was left. */
export function restoreFocus(root: HTMLElement, saved: Readonly<SavedFocus>): void {
  const list = navigableElements(root);
  focusAt(list, restoreIndex(list.map(focusKey), saved));
}

/** A screen's heading and announced status lines. */
export function screenSummary(root: HTMLElement): ScreenSummary {
  const heading = root.querySelector(HEADING_SELECTOR)?.textContent?.trim() ?? '';
  const status = [...root.querySelectorAll(`[${ANNOUNCE_ATTR}]`)].map((el) => el.textContent?.trim() ?? '').filter(Boolean);
  return { heading, status: status.join(STATUS_SEPARATOR) };
}

/** Names the screen after its first heading (aria-labelledby), so a dialog or region is announced by its title. */
export function labelScreen(root: HTMLElement): void {
  const heading = root.querySelector<HTMLElement>(HEADING_SELECTOR);
  if (!heading) return;
  if (!heading.id) {
    headingCount += 1;
    heading.id = `${HEADING_ID_PREFIX}${headingCount}`;
  }
  root.setAttribute(LABELLED_BY, heading.id);
}
