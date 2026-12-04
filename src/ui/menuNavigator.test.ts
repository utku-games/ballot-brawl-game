/**
 * Tests for the menu navigator on real DOM: keys and gamepad frames move focus, confirm and go back, confirm and Back
 * wait out the lock after a screen opens, and focus is restored when a screen is shown again until a match resets it.
 * Opening screens announces their heading and status in the polite live region.
 * Runs in jsdom, where nothing has layout, so arrows follow the controls' order.
 *
 * @vitest-environment jsdom
 */
import { make } from '@utku/engine';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_FRAME, type ControlFrame } from '../input/controlFrame';
import { lastAnnouncement, LIVE_REGION_ID } from './liveRegion';
import { MENU_CONFIRM_LOCK_SECONDS, MenuNavigator } from './menuNavigator';
import { button, focusFirst, markBack, markStatus, openScreen } from './screenKit';

const AFTER_LOCK = MENU_CONFIRM_LOCK_SECONDS + 0.1;
const FRAME_SECONDS = 1 / 60;

interface Built {
  root: HTMLElement;
  clicks: string[];
}

/** A screen with a heading, a status line, three buttons (the last one Back). */
function screen(heading: string, status: string): Built {
  const clicks: string[] = [];
  const root = openScreen(document.body, false);
  make('h2', '', heading, root);
  if (status) markStatus(make('p', '', status, root));
  for (const label of ['One', 'Two']) button(root, label, () => clicks.push(label));
  markBack(button(root, 'Back', () => clicks.push('Back')));
  focusFirst(root);
  return { root, clicks };
}

function key(nav: MenuNavigator, root: HTMLElement | null, k: string): void {
  nav.key(new KeyboardEvent('keydown', { key: k }), root);
}

function pad(over: Partial<ControlFrame>): ControlFrame {
  return { ...EMPTY_FRAME, ...over };
}

const focused = (): string => document.activeElement?.textContent ?? '';

let moves = 0;
let nav: MenuNavigator;

beforeEach(() => {
  moves = 0;
  nav = new MenuNavigator(() => {
    moves += 1;
  });
});

afterEach(() => {
  document.body.innerHTML = '';
  document.documentElement.className = '';
});

describe('MenuNavigator keys', () => {
  it('moves focus with the arrows, wrapping, and plays the move sound', () => {
    const { root } = screen('Menu', '');
    nav.enter(root);
    key(nav, root, 'ArrowDown');
    expect(focused()).toBe('Two');
    key(nav, root, 'ArrowRight');
    key(nav, root, 'ArrowDown');
    expect(focused()).toBe('One');
    key(nav, root, 'ArrowUp');
    expect(focused()).toBe('Back');
    expect(moves).toBe(4);
    expect(document.documentElement.classList.contains('nav-focus')).toBe(true);
  });

  it('ignores Enter and Escape during the lock after a screen opens, then clicks', () => {
    const { root, clicks } = screen('Menu', '');
    nav.enter(root);
    key(nav, root, 'Enter');
    key(nav, root, 'Escape');
    expect(clicks).toEqual([]);
    nav.frame(AFTER_LOCK, EMPTY_FRAME, root);
    key(nav, root, 'Enter');
    key(nav, root, 'Escape');
    expect(clicks).toEqual(['One', 'Back']);
  });

  it('does nothing without a menu on top', () => {
    const { root, clicks } = screen('Menu', '');
    nav.frame(AFTER_LOCK, EMPTY_FRAME, null);
    key(nav, null, 'Enter');
    key(nav, null, 'ArrowDown');
    expect(clicks).toEqual([]);
    expect(root.contains(document.activeElement)).toBe(true);
    expect(focused()).toBe('One');
  });
});

describe('MenuNavigator gamepad', () => {
  it('moves with the D-pad, confirms with A and goes back with B', () => {
    const { root, clicks } = screen('Menu', '');
    nav.enter(root);
    nav.frame(AFTER_LOCK, EMPTY_FRAME, root);
    nav.frame(FRAME_SECONDS, pad({ moveY: -1 }), root);
    expect(focused()).toBe('Two');
    nav.frame(FRAME_SECONDS, pad({ moveY: -1, kick: true }), root);
    expect(clicks).toEqual(['Two']);
    nav.frame(FRAME_SECONDS, pad({ taunt: true }), root);
    expect(clicks).toEqual(['Two', 'Back']);
  });

  it('ignores A during the lock after a screen opens', () => {
    const { root, clicks } = screen('Menu', '');
    nav.enter(root);
    nav.frame(FRAME_SECONDS, pad({ kick: true }), root);
    expect(clicks).toEqual([]);
  });
});

describe('MenuNavigator focus memory', () => {
  it('restores the focused control when a screen is shown again, until reset', () => {
    const first = screen('Title', '');
    nav.enter(first.root);
    key(nav, first.root, 'ArrowDown');
    nav.leave(first.root);
    first.root.remove();
    const other = screen('Credits', '');
    nav.enter(other.root);
    nav.leave(other.root);
    other.root.remove();
    const again = screen('Title', '');
    nav.enter(again.root);
    expect(focused()).toBe('Two');
    nav.leave(again.root);
    again.root.remove();
    nav.reset();
    const fresh = screen('Title', '');
    nav.enter(fresh.root);
    expect(focused()).toBe('One');
  });
});

describe('MenuNavigator announcements', () => {
  it('announces a new screen with its status, and only changed status on a redraw', () => {
    const lobby = screen('Online lobby', 'Waiting for a guest');
    nav.enter(lobby.root);
    expect(lastAnnouncement()).toBe('Online lobby. Waiting for a guest');
    lobby.root.remove();
    const joined = screen('Online lobby', 'Guest joined');
    nav.enter(joined.root);
    expect(lastAnnouncement()).toBe('Guest joined');
    const region = document.getElementById(LIVE_REGION_ID);
    expect(region?.getAttribute('aria-live')).toBe('polite');
    expect(region?.getAttribute('role')).toBe('status');
  });

  it('labels the screen by its heading', () => {
    const { root } = screen('Settings', '');
    nav.enter(root);
    const id = root.getAttribute('aria-labelledby');
    expect(id && document.getElementById(id)?.textContent).toBe('Settings');
  });
});
