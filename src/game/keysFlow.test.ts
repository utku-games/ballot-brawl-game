/**
 * Tests for the Keys flow on real DOM with in-memory storage: picking an action and pressing a key binds and saves it,
 * a key in use swaps, Escape cancels, a menu key is refused and Reset restores the defaults.
 * The captured key press never reaches the other window listeners, so the menus and the fight do not see it.
 * Storage is an in-memory stand-in for localStorage, and the layouts go back to the defaults after each test.
 *
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlayerId } from '../input/controlFrame';
import { activeLayouts, setActiveLayouts } from '../input/keyBindings';
import { KEY_LAYOUTS } from '../input/keyboardMapping';
import { defaultLayouts } from '../input/keyRemap';
import type { Screen } from '../ui/screenKit';
import { KeysFlow } from './keysFlow';
import { loadKeys } from './keySave';

interface Rig {
  flow: KeysFlow;
  screen: () => Screen;
  backs: number[];
}

function rig(): Rig {
  let shown: Screen | null = null;
  const backs: number[] = [];
  const flow = new KeysFlow({ show: (make) => void (shown = make(document.body)) }, window);
  flow.open(() => backs.push(1));
  return { flow, screen: () => shown as unknown as Screen, backs };
}

function buttonNamed(screen: Screen, prefix: string): HTMLButtonElement {
  const found = [...screen.root.querySelectorAll('button')].find((b) => b.textContent?.startsWith(prefix));
  expect(found, prefix).toBeDefined();
  return found as HTMLButtonElement;
}

function press(code: string): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
}

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  setActiveLayouts(defaultLayouts());
  document.body.innerHTML = '';
});

describe('KeysFlow', () => {
  it('binds the next key press, saves it and hides it from other listeners', () => {
    const r = rig();
    const others = vi.fn();
    window.addEventListener('keydown', others);
    buttonNamed(r.screen(), 'Punch: J').click();
    expect(buttonNamed(r.screen(), 'Punch: Press a key')).toBeDefined();
    press('KeyF');
    window.removeEventListener('keydown', others);
    expect(others).not.toHaveBeenCalled();
    expect(activeLayouts()[PlayerId.One].punch).toBe('KeyF');
    expect(loadKeys()[PlayerId.One].punch).toBe('KeyF');
    expect(buttonNamed(r.screen(), 'Punch: F')).toBeDefined();
    press('KeyG');
    expect(activeLayouts()[PlayerId.One].punch).toBe('KeyF');
  });

  it('swaps a key in use and says so', () => {
    const r = rig();
    buttonNamed(r.screen(), 'Punch: J').click();
    press(KEY_LAYOUTS[PlayerId.One].kick);
    expect(activeLayouts()[PlayerId.One]).toMatchObject({ punch: 'KeyK', kick: 'KeyJ' });
    expect(r.screen().root.textContent).toContain('P1 Kick moved to J');
  });

  it('cancels on Escape, refuses menu keys and resets to the defaults', () => {
    const r = rig();
    buttonNamed(r.screen(), 'Kick: K').click();
    press('Escape');
    expect(activeLayouts()[PlayerId.One].kick).toBe('KeyK');
    expect(r.screen().root.textContent).toContain('Cancelled');
    buttonNamed(r.screen(), 'Kick: K').click();
    press('Enter');
    expect(activeLayouts()[PlayerId.One].kick).toBe('KeyK');
    expect(r.screen().root.textContent).toContain('stays for pausing');
    buttonNamed(r.screen(), 'Kick: K').click();
    press('KeyM');
    buttonNamed(r.screen(), 'Reset to defaults').click();
    expect(activeLayouts()).toEqual(defaultLayouts());
    buttonNamed(r.screen(), 'Back').click();
    expect(r.backs).toEqual([1]);
  });
});
