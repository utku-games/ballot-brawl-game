/**
 * Small building blocks shared by every menu screen: the screen container, buttons, choice groups, toggles, portraits,
 * fighter cards and team badges, each with its accessible name, role and state.
 * Screens built from these share one stylesheet and behave the same with mouse, touch, keyboard, gamepad and screen readers.
 * Each helper returns the element it created so a screen can keep references it needs to update.
 */
import { make } from '@utku/engine';
import { faceUrl } from '../core/assets';
import { teamMarker } from '../core/teamMarkers';
import { STAT_MAX, type FighterDef } from '../roster/rosterTypes';
import { injectA11yStyle } from './a11yStyles';
import { injectStyle } from './injectStyle';
import { announce } from './liveRegion';
import { choiceAnnouncement } from './menuAnnouncement';
import { ANNOUNCE_ATTR, labelScreen, NAV_BACK_ATTR } from './menuFocus';
import { MENU_CSS } from './menuStyles';

export interface Screen {
  root: HTMLElement;
}

const DIALOG_ROLE = 'dialog';
const REGION_ROLE = 'region';
const GROUP_ROLE = 'group';
const IMG_ROLE = 'img';
const PRESSED_ATTR = 'aria-pressed';
const STAT_NAMES = { power: 'power', speed: 'speed', toughness: 'toughness' } as const;

/** Opens a screen: an overlay is a modal dialog over the fight, the rest are page regions; both are named by their heading. */
export function openScreen(parent: HTMLElement, overlay: boolean): HTMLElement {
  injectStyle('menu', MENU_CSS);
  injectA11yStyle();
  const root = make('div', overlay ? 'screen overlay' : 'screen', null, parent);
  root.setAttribute('role', overlay ? DIALOG_ROLE : REGION_ROLE);
  if (overlay) root.setAttribute('aria-modal', String(true));
  return root;
}

export function button(parent: HTMLElement, label: string, onClick: () => void, cls = ''): HTMLButtonElement {
  const b = make('button', `menu-btn ${cls}`.trim(), label, parent);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

/** Marks the control Escape and gamepad B press on this screen (Back, Resume, Cancel); returns it. */
export function markBack<T extends HTMLElement>(control: T): T {
  control.setAttribute(NAV_BACK_ATTR, '');
  return control;
}

/** Marks text the screen announces with its heading when it opens (a score, a waiting note); returns it. */
export function markStatus<T extends HTMLElement>(el: T): T {
  el.setAttribute(ANNOUNCE_ATTR, '');
  return el;
}

/** Sets the pressed state of a toggle or choice button. */
export function setPressed(b: HTMLButtonElement, pressed: boolean): void {
  b.setAttribute(PRESSED_ATTR, String(pressed));
}

/** A labelled group of controls (role group), for example a team panel or the fighter grid. */
export function group(parent: HTMLElement, cls: string, label: string): HTMLElement {
  const g = make('div', cls, null, parent);
  g.setAttribute('role', GROUP_ROLE);
  g.setAttribute('aria-label', label);
  return g;
}

/** One option of a choice group. */
export interface ChoiceOption {
  label: string;
  on: boolean;
  pick: () => void;
  /** False shows the option disabled. */
  allowed: boolean;
}

/**
 * A titled row of mutually exclusive options (difficulty, arena, items...): a group named by the title whose buttons
 * carry aria-pressed, announcing "title: option" when picked. Returns the buttons in order.
 */
export function choiceGroup(parent: HTMLElement, title: string, options: readonly ChoiceOption[]): HTMLButtonElement[] {
  make('p', 'tagline', title, parent);
  const row = group(parent, 'menu-row', title);
  return options.map((o) => {
    const b = button(row, o.label, () => {
      announce(choiceAnnouncement(title, o.label));
      o.pick();
    }, `small${o.on ? ' on' : ''}`);
    setPressed(b, o.on);
    b.disabled = !o.allowed;
    return b;
  });
}

/** A toggle button labelled by label(on), with aria-pressed; toggle flips the setting and returns the new state. */
export function toggleButton(parent: HTMLElement, label: (on: boolean) => string, on: boolean, toggle: () => boolean): HTMLButtonElement {
  const b = button(parent, label(on), () => {
    const now = toggle();
    b.textContent = label(now);
    setPressed(b, now);
    announce(label(now));
  }, 'small');
  setPressed(b, on);
  return b;
}

export function portrait(parent: HTMLElement, fighterId: string, alt: string): HTMLImageElement {
  const img = make('img', '', null, parent);
  img.src = faceUrl(fighterId);
  img.alt = alt;
  img.loading = 'lazy';
  return img;
}

/** A team badge: the side's colour, shape and letter, named for screen readers (for example "Team A (blue circle)"). */
export function teamBadge(parent: HTMLElement, team: number): HTMLElement {
  const marker = teamMarker(team);
  const badge = make('span', `team-badge ${marker.shape}`, marker.letter, parent);
  badge.style.setProperty('--team', marker.css);
  badge.setAttribute('role', IMG_ROLE);
  badge.setAttribute('aria-label', marker.name);
  return badge;
}

function statRow(parent: HTMLElement, label: string, value: number): void {
  make('span', '', label, parent);
  const bar = make('div', 'stat-bar', null, parent);
  make('div', '', null, bar).style.width = `${(value / STAT_MAX) * 100}%`;
}

/** A fighter's name for screen readers: name, nickname (BOSS first for bosses) and the three stats out of STAT_MAX. */
export function fighterLabel(def: FighterDef): string {
  const s = def.stats;
  const stats = `${STAT_NAMES.power} ${s.power}, ${STAT_NAMES.speed} ${s.speed}, ${STAT_NAMES.toughness} ${s.toughness} of ${STAT_MAX}`;
  return `${def.name}, ${def.boss ? 'boss, ' : ''}${def.nickname}. ${stats}`;
}

/** A tappable fighter card with portrait, name, nickname and stat bars. */
export function fighterCard(parent: HTMLElement, def: FighterDef, onPick: () => void): HTMLButtonElement {
  const card = button(parent, '', onPick, `card${def.boss ? ' boss' : ''}`);
  card.setAttribute('aria-label', fighterLabel(def));
  portrait(card, def.id, def.name);
  make('div', 'card-name', def.name, card);
  make('div', 'card-nick', def.boss ? `BOSS - ${def.nickname}` : def.nickname, card);
  const stats = make('div', 'stats', null, card);
  statRow(stats, 'POW', def.stats.power);
  statRow(stats, 'SPD', def.stats.speed);
  statRow(stats, 'TGH', def.stats.toughness);
  return card;
}

/** Names the screen by its heading and focuses its first control, so keyboard and gamepad players can start at once. */
export function focusFirst(root: HTMLElement): void {
  labelScreen(root);
  root.querySelector<HTMLButtonElement>('.menu-btn:not(:disabled)')?.focus({ preventScroll: true });
}
