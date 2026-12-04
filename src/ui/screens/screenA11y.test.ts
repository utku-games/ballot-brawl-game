/**
 * Accessibility tests over the generated menu DOM: every screen's controls are named, reachable by keyboard and gamepad
 * focus steps, and the screen is a named region or modal dialog with initial focus inside it.
 * Representative screens (title, fighter pick, settings rows of Brawl setup, results) are checked for their roles,
 * states and live announcements.
 * Runs in jsdom, so reachability is checked through the order-based focus steps used when there is no layout.
 *
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from 'vitest';
import { ROSTER } from '../../roster/roster';
import { NavDirection, nextFocus } from '../focusNav';
import { lastAnnouncement } from '../liveRegion';
import { NAV_BACK_ATTR, navigableElements } from '../menuFocus';
import { accessibleName, interactiveElements, SCREEN_BUILDERS } from './screenTestKit';

const PRESSED = 'aria-pressed';
const NO_LAYOUT = { x: 0, y: 0, width: 0, height: 0 };

function build(name: string): HTMLElement {
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  return SCREEN_BUILDERS[name](parent).root;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe.each(Object.keys(SCREEN_BUILDERS))('%s screen', (name) => {
  it('is a region or modal dialog named by its heading', () => {
    const root = build(name);
    expect(['region', 'dialog']).toContain(root.getAttribute('role'));
    if (root.classList.contains('overlay')) expect(root.getAttribute('aria-modal')).toBe('true');
    expect(accessibleName(root)).not.toBe('');
  });

  it('names every control, and every enabled control is reachable', () => {
    const root = build(name);
    const reachable = navigableElements(root);
    for (const el of interactiveElements(root)) {
      expect(accessibleName(el), el.outerHTML.slice(0, 120)).not.toBe('');
      if (!(el as HTMLButtonElement).disabled) expect(reachable).toContain(el);
    }
  });

  it('reaches every control by repeated focus steps and wraps back to the first', () => {
    const root = build(name);
    const count = navigableElements(root).length;
    const boxes = Array.from({ length: count }, () => NO_LAYOUT);
    const seen = new Set<number>();
    let at = nextFocus(boxes, -1, NavDirection.Down);
    for (let i = 0; i < count; i += 1) {
      seen.add(at);
      at = nextFocus(boxes, at, NavDirection.Down);
    }
    expect(seen.size).toBe(count);
    expect(at).toBe(count > 0 ? 0 : -1);
  });

  it('starts with focus inside the screen', () => {
    const root = build(name);
    if (navigableElements(root).some((el) => el.classList.contains('menu-btn'))) expect(root.contains(document.activeElement)).toBe(true);
  });

  it('gives every pressed-state button a true or false state and at most one Back control', () => {
    const root = build(name);
    for (const b of root.querySelectorAll(`[${PRESSED}]`)) expect(['true', 'false']).toContain(b.getAttribute(PRESSED));
    expect(root.querySelectorAll(`[${NAV_BACK_ATTR}]`).length).toBeLessThanOrEqual(1);
  });
});

describe('title screen', () => {
  it('groups the settings and exposes toggles with pressed states', () => {
    const root = build('title');
    const settings = root.querySelector('[role="group"]');
    expect(settings?.getAttribute('aria-label')).toBe('Settings');
    const motion = [...root.querySelectorAll('button')].find((b) => b.textContent?.startsWith('Reduced motion'));
    expect(motion?.getAttribute(PRESSED)).toBe('false');
    motion?.click();
    expect(motion?.textContent).toBe('Reduced motion: On');
    expect(motion?.getAttribute(PRESSED)).toBe('true');
    expect(lastAnnouncement()).toBe('Reduced motion: On');
  });

  it('shows sound as pressed while it is on', () => {
    const root = build('title');
    const sound = [...root.querySelectorAll('button')].find((b) => b.textContent?.startsWith('Sound'));
    expect(sound?.getAttribute(PRESSED)).toBe('true');
    sound?.click();
    expect(sound?.getAttribute(PRESSED)).toBe('false');
    expect(sound?.textContent).toBe('Sound: Off');
  });
});

describe('fighter pick screen', () => {
  it('names the grid and labels each card with name, nickname and stats', () => {
    const root = build('fighterPick');
    const grid = root.querySelector('[role="group"]');
    expect(grid?.getAttribute('aria-label')).toBe('Fighters');
    const cards = [...(grid?.querySelectorAll('button') ?? [])];
    expect(accessibleName(cards[0])).toBe('Random fighter: surprise me');
    expect(accessibleName(cards[1])).toMatch(/power \d, speed \d, toughness \d of \d/);
  });

  it('keeps locked fighters out of focus but says why they are locked', () => {
    const root = build('fighterPick');
    const locked = [...root.querySelectorAll<HTMLButtonElement>('button.locked')];
    expect(locked.length).toBeGreaterThan(0);
    for (const b of locked) {
      expect(b.disabled).toBe(true);
      expect(accessibleName(b)).toContain('Locked: Win the league');
    }
  });

  it('marks Back as the Escape target', () => {
    const root = build('fighterPick');
    expect(root.querySelector(`[${NAV_BACK_ATTR}]`)?.textContent).toBe('Back');
  });
});

describe('brawl setup settings', () => {
  it('exposes each choice row as a named group with exactly one pressed option', () => {
    const root = build('brawlSetup');
    const groups = [...root.querySelectorAll('.menu-row[role="group"]')];
    expect(groups.map((g) => g.getAttribute('aria-label'))).toEqual(['Team size', 'CPU difficulty', 'Items and hazards', 'Arena']);
    for (const g of groups) expect(g.querySelectorAll(`[${PRESSED}="true"]`).length).toBe(1);
  });

  it('announces a picked option', () => {
    const root = build('brawlSetup');
    const arena = root.querySelector('[aria-label="Arena"]');
    const option = arena?.querySelectorAll('button')[1];
    option?.click();
    expect(lastAnnouncement()).toBe(`Arena: ${option?.textContent}`);
  });

  it('names the icon-like controls and marks teams with a badge, not colour alone', () => {
    const root = build('brawlSetup');
    const names = [...root.querySelectorAll('button')].map(accessibleName);
    expect(names).toContain('One fighter more on the left team');
    expect(names).toContain('One fighter fewer on the right team');
    expect(names).toContain('Right team fighter 1 played by P2');
    const badges = [...root.querySelectorAll('.team-badge')];
    expect(badges.map((b) => [b.getAttribute('role'), b.textContent])).toEqual([['img', 'A'], ['img', 'B']]);
    expect(badges[0].classList.contains('circle') && badges[1].classList.contains('square')).toBe(true);
    expect(accessibleName(badges[1])).toBe('Team B (red square)');
  });
});

describe('result screens', () => {
  it('opens the brawl result as a modal dialog named by its title', () => {
    const root = build('brawlResult');
    expect(root.getAttribute('role')).toBe('dialog');
    expect(accessibleName(root)).toBe('LEFT TEAM WINS!');
    expect(document.activeElement?.textContent).toBe('Rematch');
  });

  it('marks a fight result score and lives as status lines', () => {
    const root = build('fightResult');
    expect([...root.querySelectorAll('[data-announce]')].map((el) => el.textContent)).toEqual(['Damage taken this fight: 12']);
  });

  it('speaks the story rank with a hidden prefix', () => {
    const root = build('storyEnd');
    expect(root.querySelector('.rank')?.textContent).toMatch(/^Rank /);
  });

  it('marks the daily score as status lines', () => {
    const root = build('dailyResult');
    expect([...root.querySelectorAll('[data-announce]')].map((el) => el.textContent)).toEqual(['500 points', 'New best for today!']);
  });
});

describe('online lobby', () => {
  it('announces the seats and the waiting note as status, and names the code box', () => {
    const root = build('lobby');
    const status = [...root.querySelectorAll('[data-announce]')].map((el) => el.textContent);
    expect(status).toContain(`You: ${ROSTER[0].name}; Guest: Choosing...`);
    expect(status).toContain('Waiting for a guest');
    const menu = build('onlineMenu');
    expect(accessibleName(menu.querySelector('input') as HTMLInputElement)).toBe('Room code');
  });
});

describe('audio screen', () => {
  it('groups the settings with a named mute toggle, two named sliders and a Subtitles toggle', () => {
    const root = build('audio');
    expect(root.getAttribute('role')).toBe('region');
    expect(root.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Audio settings');
    const sliders = [...root.querySelectorAll<HTMLInputElement>('input[type="range"]')];
    expect(sliders.map(accessibleName)).toEqual(['Music volume', 'Effects volume']);
    expect(sliders.map((s) => s.getAttribute('aria-valuetext'))).toEqual(['70%', '100%']);
    expect(sliders.map((s) => [s.min, s.max, s.step])).toEqual([['0', '100', '10'], ['0', '100', '10']]);
    const toggles = [...root.querySelectorAll('button')].filter((b) => b.hasAttribute(PRESSED)).map((b) => [b.textContent, b.getAttribute(PRESSED)]);
    expect(toggles).toEqual([['Sound: On', 'true'], ['Subtitles: Off', 'false']]);
    expect(root.querySelector(`[${NAV_BACK_ATTR}]`)?.textContent).toBe('Back');
  });

  it('reaches both sliders by focus steps and announces a slider change', () => {
    const root = build('audio');
    const reachable = navigableElements(root);
    for (const s of root.querySelectorAll('input[type="range"]')) expect(reachable).toContain(s);
    const effects = root.querySelectorAll<HTMLInputElement>('input[type="range"]')[1];
    effects.value = '60';
    effects.dispatchEvent(new Event('input'));
    expect(effects.getAttribute('aria-valuetext')).toBe('60%');
    expect(lastAnnouncement()).toBe('Effects volume: 60%');
  });

  it('announces the Subtitles toggle and opens over a fight as a modal dialog', () => {
    const root = build('audio');
    const subtitles = [...root.querySelectorAll('button')].find((b) => b.textContent?.startsWith('Subtitles'));
    subtitles?.click();
    expect(subtitles?.getAttribute(PRESSED)).toBe('true');
    expect(lastAnnouncement()).toBe('Subtitles: On');
    const overlay = build('audioOverlay');
    expect(overlay.getAttribute('role')).toBe('dialog');
    expect(accessibleName(overlay)).toBe('AUDIO');
  });

  it('is reached from the title settings and the pause menu', () => {
    const title = build('title');
    expect([...title.querySelectorAll('[aria-label="Settings"] button')].map((b) => b.textContent)).toContain('Audio');
    const pause = build('pause');
    expect([...pause.querySelectorAll('button')].map((b) => b.textContent)).toContain('Audio');
  });
});
